import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { POINTS } from '../badges/bareme.js';
import { BadgesService } from '../badges/badges.service.js';
import type { UtilisateurConnecte } from '../common/decorators.js';
import { boiteAutour, distanceMetres } from '../common/geo.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { StatutCause } from '../generated/prisma/enums.js';
import { IaClient } from '../integrations/ia.client.js';
import { LocalisationService } from '../integrations/localisation.service.js';
import { NotificationsService } from '../integrations/notifications.service.js';
import { StockageService } from '../integrations/stockage.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreerCauseDto, FiltreCausesDto, ModererCauseDto, TransmettreCauseDto } from './dto.js';
import { LIBELLES_TYPE, prioriteInitiale, STATUTS_ACTIFS, STATUTS_PUBLICS, TRANSITIONS } from './regles-causes.js';

const ORGANISATION = { select: { id: true, nom: true, type: true } } as const;

/**
 * Champs publics d'un point noir. L'auteur n'y figure JAMAIS : dénoncer une construction
 * illégale ne doit pas exposer un habitant.
 */
export const CAUSE_PUBLIQUE = {
  id: true,
  type: true,
  description: true,
  photoUrl: true,
  latitude: true,
  longitude: true,
  commune: true,
  quartier: true,
  priorite: true,
  statut: true,
  organisation: ORGANISATION,
  modereeLe: true,
  clotureeLe: true,
  createdAt: true,
} satisfies Prisma.CauseSelect;

const CAUSE_GESTION = {
  ...CAUSE_PUBLIQUE,
  auteur: { select: { id: true, nom: true } },
  motifRejet: true,
  analyseIa: true,
  zone: { select: { nom: true, niveau: true } },
  interventions: {
    orderBy: { demandeeLe: 'desc' },
    include: { organisation: ORGANISATION },
  },
} satisfies Prisma.CauseSelect;

const estGestionnaire = (u?: UtilisateurConnecte) => u?.role === 'AUTORITE' || u?.role === 'ADMIN';

@Injectable()
export class CausesService {
  private readonly logger = new Logger(CausesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly localisation: LocalisationService,
    private readonly stockage: StockageService,
    private readonly ia: IaClient,
    private readonly notifications: NotificationsService,
    private readonly badges: BadgesService,
  ) {}

  // ---------- Citoyen ----------

  async creer(dto: CreerCauseDto, auteurId: string) {
    this.stockage.exigerPhotoInterne(dto.photoUrl);
    const lieu = await this.localisation.localiser(dto);
    const commune = dto.commune?.trim() || lieu.commune;
    const quartier = dto.quartier?.trim() || null;
    if (!commune && !quartier) throw new BadRequestException('Indiquez la commune ou le quartier');

    const cause = await this.prisma.cause.create({
      data: {
        type: dto.type,
        latitude: dto.latitude,
        longitude: dto.longitude,
        photoUrl: dto.photoUrl,
        description: dto.description?.trim() || null,
        commune,
        quartier,
        zoneId: lieu.zoneId,
        priorite: prioriteInitiale(dto.type, lieu.niveauZone),
        auteurId,
        evenements: {
          create: {
            statut: 'A_VERIFIER',
            libelle: 'Signalement envoyé',
            acteurId: auteurId,
          },
        },
      },
      select: CAUSE_PUBLIQUE,
    });

    void this.analyser(cause.id, dto);
    void this.notifications
      .envoyerA(
        { role: { in: ['AUTORITE', 'ADMIN'] } },
        {
          titre: `Point noir à vérifier : ${LIBELLES_TYPE[cause.type]}`,
          corps: [cause.quartier, cause.commune].filter(Boolean).join(', '),
          donnees: { type: 'cause_a_verifier', causeId: cause.id },
        },
      )
      .catch((e: Error) => this.logger.warn(e.message));
    return cause;
  }

  miennes(auteurId: string) {
    return this.prisma.cause.findMany({
      where: { auteurId },
      select: { ...CAUSE_PUBLIQUE, motifRejet: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ---------- Carte publique ----------

  lister(f: FiltreCausesDto) {
    const statuts = f.statut ? STATUTS_PUBLICS.filter((s) => s === f.statut) : STATUTS_PUBLICS;
    return this.rechercher(f, statuts, CAUSE_PUBLIQUE);
  }

  /** Espace autorités : tous les statuts, avec l'auteur et l'analyse IA. */
  gestion(f: FiltreCausesDto) {
    return this.rechercher(f, f.statut ? [f.statut] : undefined, CAUSE_GESTION);
  }

  private async rechercher<S extends Prisma.CauseSelect>(f: FiltreCausesDto, statuts: StatutCause[] | undefined, select: S) {
    const where: Prisma.CauseWhereInput = {
      type: f.type,
      priorite: f.priorite,
      commune: f.commune,
      statut: statuts ? { in: statuts } : undefined,
    };
    const ici = f.lat !== undefined && f.lng !== undefined ? { latitude: f.lat, longitude: f.lng } : null;
    if (ici && f.rayonKm) {
      const b = boiteAutour(ici, f.rayonKm * 1000);
      where.latitude = { gte: b.latMin, lte: b.latMax };
      where.longitude = { gte: b.lonMin, lte: b.lonMax };
    }
    const causes = await this.prisma.cause.findMany({
      where,
      select,
      orderBy: [{ priorite: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
    if (!ici || !f.rayonKm) return causes;
    const rayonM = f.rayonKm * 1000;
    return causes.filter((c) => distanceMetres(ici, c as unknown as { latitude: number; longitude: number }) <= rayonM);
  }

  /** Détail : le contenu dépend de qui regarde (public, auteur, organisation responsable, autorité). */
  async trouver(id: string, u?: UtilisateurConnecte) {
    const cause = await this.prisma.cause.findUnique({
      where: { id },
      select: {
        ...CAUSE_GESTION,
        auteurId: true,
        organisationId: true,
        evenements: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, statut: true, libelle: true, createdAt: true },
        },
      },
    });
    const { auteurId, organisationId, ...detail } = cause ?? {};
    const gestion = estGestionnaire(u);
    const estAuteur = !!u && auteurId === u.id;
    const visible = !!cause && (gestion || estAuteur || STATUTS_PUBLICS.includes(cause.statut));
    // Même réponse que pour un identifiant inconnu : on ne révèle pas qu'un dossier existe
    if (!cause || !visible) throw new NotFoundException('Point noir introuvable');
    if (gestion) return { ...(detail as typeof cause), estAuteur };

    const estPartenaire = !!u && !!organisationId && (await this.organisationDe(u.id)) === organisationId;
    const { auteur: _a, analyseIa: _i, motifRejet, interventions, ...publique } = detail as typeof cause;
    return {
      ...publique,
      estAuteur,
      motifRejet: estAuteur ? motifRejet : undefined,
      interventions: interventions
        .filter((i) => i.statut !== 'REFUSEE')
        .map(({ consigne, motifRefus: _r, recetteFcfa, ...i }) => (estPartenaire ? { ...i, consigne, recetteFcfa } : i)),
    };
  }

  /** Bilan public : combien de points noirs traités, combien de plastique sorti des caniveaux. */
  async bilan(commune?: string) {
    const [parStatut, parType, recyclage] = await Promise.all([
      this.prisma.cause.groupBy({
        by: ['statut'],
        where: { commune, statut: { in: STATUTS_PUBLICS } },
        _count: true,
      }),
      this.prisma.cause.groupBy({
        by: ['type'],
        where: { commune, statut: { in: STATUTS_PUBLICS } },
        _count: true,
      }),
      this.prisma.intervention.aggregate({
        where: { statut: 'CLOTUREE', cause: { commune } },
        _sum: { plastiqueKg: true, recetteFcfa: true },
      }),
    ]);
    const nb = (s: StatutCause) => parStatut.find((x) => x.statut === s)?._count ?? 0;
    return {
      signales: parStatut.reduce((t, s) => t + s._count, 0),
      aTraiter: nb('VALIDE') + nb('TRANSMIS'),
      enCours: nb('EN_COURS'),
      traites: nb('TRAITE'),
      plastiqueKg: recyclage._sum.plastiqueKg ?? 0,
      recetteFcfa: recyclage._sum.recetteFcfa ?? 0,
      parType: Object.fromEntries(parType.map((t) => [t.type, t._count])),
    };
  }

  /** Pour le service cartographie : points noirs qui aggravent le risque d'une zone. */
  actifs() {
    return this.prisma.cause.findMany({
      where: { statut: { in: STATUTS_ACTIFS } },
      select: {
        id: true,
        latitude: true,
        longitude: true,
        type: true,
        priorite: true,
      },
      take: 2000,
    });
  }

  // ---------- Modération et suivi (autorité) ----------

  async moderer(id: string, dto: ModererCauseDto, u: UtilisateurConnecte) {
    if (dto.decision === 'REJETE' && !dto.motif) throw new BadRequestException('Indiquez le motif du rejet');
    const avant = await this.exiger(id);
    await this.prisma.$transaction((tx) =>
      this.avancer(tx, id, avant.statut, dto.decision, {
        acteurId: u.id,
        libelle: dto.decision === 'VALIDE' ? 'Vérifié par FlowManage' : 'Signalement non retenu',
        data: {
          moderateurId: u.id,
          modereeLe: new Date(),
          ...(dto.priorite ? { priorite: dto.priorite } : {}),
          ...(dto.decision === 'REJETE' ? { motifRejet: dto.motif } : {}),
        },
      }),
    );
    if (dto.decision === 'VALIDE') {
      await this.badges.ajouterPoints(avant.auteurId, POINTS.CAUSE_VALIDEE);
    } else {
      // Rejeté après validation : les points gagnés sont repris
      await this.badges.ajouterPoints(
        avant.auteurId,
        POINTS.CAUSE_REJETEE - (avant.statut === 'VALIDE' ? POINTS.CAUSE_VALIDEE : 0),
      );
    }
    await this.prevenirAuteur(
      avant,
      dto.decision === 'VALIDE' ? 'Votre point noir est validé' : "Votre signalement n'a pas été retenu",
      dto.decision === 'VALIDE'
        ? `${LIBELLES_TYPE[avant.type]} : il est maintenant visible sur la carte. +${POINTS.CAUSE_VALIDEE} points.`
        : dto.motif!,
    );
    return this.trouver(id, u);
  }

  async transmettre(id: string, dto: TransmettreCauseDto, u: UtilisateurConnecte) {
    const cause = await this.exiger(id);
    const organisation = await this.prisma.organisation.findUnique({
      where: { id: dto.organisationId },
    });
    if (!organisation?.actif) throw new BadRequestException('Organisation introuvable ou inactive');

    const intervention = await this.prisma.$transaction(async (tx) => {
      await this.avancer(tx, id, cause.statut, 'TRANSMIS', {
        acteurId: u.id,
        libelle: `Transmis à ${organisation.nom}`,
        data: { organisationId: organisation.id },
      });
      return tx.intervention.create({
        data: {
          causeId: id,
          organisationId: organisation.id,
          consigne: dto.consigne?.trim() || null,
        },
      });
    });
    await this.notifications.envoyerA(
      { organisationId: organisation.id },
      {
        titre: `Nouvelle intervention : ${LIBELLES_TYPE[cause.type]}`,
        corps: [cause.quartier, cause.commune].filter(Boolean).join(', '),
        donnees: {
          type: 'intervention',
          interventionId: intervention.id,
          causeId: id,
        },
        urgent: cause.priorite === 'URGENTE',
      },
    );
    return this.trouver(id, u);
  }

  /** L'autorité clôture le dossier une fois la preuve de traitement reçue. */
  async cloturer(id: string, u: UtilisateurConnecte) {
    const cause = await this.exiger(id);
    await this.prisma.$transaction(async (tx) => {
      const maintenant = new Date();
      const { count } = await tx.intervention.updateMany({
        where: { causeId: id, statut: 'PREUVE_ENVOYEE' },
        data: { statut: 'CLOTUREE', clotureeLe: maintenant },
      });
      if (!count) throw new ConflictException("Aucune preuve de traitement n'a encore été envoyée");
      await this.avancer(tx, id, cause.statut, 'TRAITE', {
        acteurId: u.id,
        libelle: 'Traité, dossier clôturé',
        data: { clotureeLe: maintenant },
      });
    });
    await this.badges.ajouterPoints(cause.auteurId, POINTS.CAUSE_TRAITEE);
    await this.prevenirAuteur(
      cause,
      'Point noir traité, merci !',
      `${LIBELLES_TYPE[cause.type]} : le problème est réglé grâce à vous. +${POINTS.CAUSE_TRAITEE} points.`,
    );
    return this.trouver(id, u);
  }

  // ---------- Outils partagés avec InterventionsService ----------

  /**
   * Change le statut seulement si personne ne l'a changé entre-temps (deux agents qui cliquent
   * en même temps), et ajoute une ligne à l'historique.
   */
  async avancer(
    tx: Prisma.TransactionClient,
    id: string,
    de: StatutCause,
    vers: StatutCause,
    o: {
      acteurId: string;
      libelle: string;
      data?: Prisma.CauseUncheckedUpdateManyInput;
    },
  ) {
    if (!TRANSITIONS[de].includes(vers)) throw new ConflictException(`Passage impossible de ${de} à ${vers}`);
    const { count } = await tx.cause.updateMany({
      where: { id, statut: de },
      data: { ...o.data, statut: vers },
    });
    if (!count) throw new ConflictException('Ce dossier vient d’être modifié par quelqu’un d’autre. Actualisez.');
    await tx.evenementCause.create({
      data: {
        causeId: id,
        statut: vers,
        libelle: o.libelle,
        acteurId: o.acteurId,
      },
    });
  }

  prevenirAuteur(cause: { id: string; auteurId: string }, titre: string, corps: string) {
    return this.notifications.envoyerA({ id: cause.auteurId }, { titre, corps, donnees: { type: 'cause', causeId: cause.id } });
  }

  async organisationDe(userId: string) {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { organisationId: true },
    });
    return u?.organisationId ?? null;
  }

  private async exiger(id: string) {
    const cause = await this.prisma.cause.findUnique({ where: { id } });
    if (!cause) throw new NotFoundException('Point noir introuvable');
    return cause;
  }

  /** L'IA regarde la photo en arrière-plan : elle aide le modérateur, elle ne décide pas. */
  private async analyser(id: string, dto: CreerCauseDto) {
    try {
      const photo = await this.stockage.lirePhoto(dto.photoUrl);
      const analyse = photo && (await this.ia.analyserCause(photo, dto.type, dto.description));
      if (analyse)
        await this.prisma.cause.update({
          where: { id },
          data: { analyseIa: { ...analyse } },
        });
    } catch (e) {
      this.logger.warn(`Analyse IA du point noir ${id} : ${(e as Error).message}`);
    }
  }
}
