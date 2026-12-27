import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AlertesService } from '../alertes/alertes.service.js';
import { POINTS } from '../badges/bareme.js';
import { BadgesService } from '../badges/badges.service.js';
import { boiteAutour, distanceMetres } from '../common/geo.js';
import type { Prisma } from '../generated/prisma/client.js';
import { IaClient } from '../integrations/ia.client.js';
import { LocalisationService } from '../integrations/localisation.service.js';
import { StockageService } from '../integrations/stockage.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { evaluer, SEUILS, type SignalementRegle } from '../regles/regles.js';
import { ChangerStatutDto, CreerSignalementDto, FiltreSignalementsDto } from './dto.js';

const AVEC_AUTEUR = {
  auteur: { select: { id: true, nom: true } },
  _count: { select: { confirmations: true } },
} satisfies Prisma.SignalementInclude;

/** La description est facultative : dans l'urgence, le niveau d'eau et la position suffisent. */
const DESCRIPTION_DEFAUT: Record<CreerSignalementDto['niveau'], string> = {
  FAIBLE: 'Eau peu profonde, on peut encore passer.',
  MODERE: "De l'eau jusqu'aux genoux, circulation perturbée.",
  ELEVE: 'Niveau dangereux : ne pas passer.',
};

@Injectable()
export class SignalementsService {
  private readonly logger = new Logger(SignalementsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly localisation: LocalisationService,
    private readonly stockage: StockageService,
    private readonly ia: IaClient,
    private readonly alertes: AlertesService,
    private readonly badges: BadgesService,
  ) {}

  async creer(dto: CreerSignalementDto, auteurId: string) {
    if (dto.photoUrl) this.stockage.exigerPhotoInterne(dto.photoUrl);
    const description = dto.description?.trim() || DESCRIPTION_DEFAUT[dto.niveau];

    // 1. Où est-ce ? (commune + zone à risque)
    const { zoneId, commune } = await this.localisation.localiser(dto);

    const signalement = await this.prisma.signalement.create({
      data: {
        ...dto,
        description,
        commune: dto.commune ?? commune,
        zoneId,
        auteurId,
      },
      include: AVEC_AUTEUR,
    });

    // 2. Points citoyens + mise à jour de la dernière position (ciblage des alertes)
    await this.prisma.user.update({
      where: { id: auteurId },
      data: { latitude: dto.latitude, longitude: dto.longitude },
    });
    await this.badges.ajouterPoints(auteurId, POINTS.SIGNALEMENT_CREE);

    // 3. Analyse IA en arrière-plan (ne bloque pas la réponse)
    void this.analyser(signalement.id, { ...dto, description }, signalement.commune);

    // 4. Moteur de règles : faut-il proposer une alerte ?
    await this.appliquerRegles(signalement.id);

    return signalement;
  }

  async lister(f: FiltreSignalementsDto) {
    const depuis = new Date(Date.now() - (f.heures ?? 48) * 3_600_000);
    const where: Prisma.SignalementWhereInput = {
      createdAt: { gte: depuis },
      statut: f.statut ?? { not: 'REJETE' },
      commune: f.commune,
    };
    const ici = f.lat !== undefined && f.lng !== undefined ? { latitude: f.lat, longitude: f.lng } : null;
    if (ici && f.rayonKm) {
      const b = boiteAutour(ici, f.rayonKm * 1000);
      where.latitude = { gte: b.latMin, lte: b.latMax };
      where.longitude = { gte: b.lonMin, lte: b.lonMax };
    }
    const resultats = await this.prisma.signalement.findMany({
      where,
      include: AVEC_AUTEUR,
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return ici && f.rayonKm ? resultats.filter((s) => distanceMetres(ici, s) <= f.rayonKm! * 1000) : resultats;
  }

  mesSignalements(userId: string) {
    return this.prisma.signalement.findMany({
      where: { auteurId: userId },
      include: AVEC_AUTEUR,
      orderBy: { createdAt: 'desc' },
    });
  }

  async trouver(id: string) {
    const s = await this.prisma.signalement.findUnique({
      where: { id },
      include: {
        ...AVEC_AUTEUR,
        zone: { select: { nom: true, niveau: true } },
      },
    });
    if (!s) throw new NotFoundException('Signalement introuvable');
    return s;
  }

  /** « Je vois aussi l'eau ici » : un autre citoyen confirme. */
  async confirmer(id: string, userId: string) {
    const s = await this.trouver(id);
    if (s.auteurId === userId) throw new ForbiddenException('Vous ne pouvez pas confirmer votre propre signalement');
    if (s.statut === 'REJETE' || s.statut === 'RESOLU') {
      throw new BadRequestException('Ce signalement est clos');
    }
    const deja = await this.prisma.confirmation.findUnique({
      where: { signalementId_userId: { signalementId: id, userId } },
    });
    if (!deja) {
      await this.prisma.confirmation.create({
        data: { signalementId: id, userId },
      });
      await this.badges.ajouterPoints(userId, POINTS.CONFIRMATION_DONNEE);
      await this.appliquerRegles(id);
    }
    return this.trouver(id);
  }

  /** Vérification par une autorité. */
  async changerStatut(id: string, dto: ChangerStatutDto, verificateurId: string) {
    const avant = await this.trouver(id);
    const s = await this.prisma.signalement.update({
      where: { id },
      data: { statut: dto.statut, verificateurId, verifieLe: new Date() },
      include: AVEC_AUTEUR,
    });
    if (avant.statut === 'EN_ATTENTE') {
      if (dto.statut === 'CONFIRME') await this.badges.ajouterPoints(s.auteurId, POINTS.SIGNALEMENT_CONFIRME_PAR_AUTORITE);
      if (dto.statut === 'REJETE') await this.badges.ajouterPoints(s.auteurId, POINTS.SIGNALEMENT_REJETE);
    }
    return s;
  }

  /** Points inondés actifs (pour les itinéraires sûrs et le calcul de risque). */
  async pointsInondes(heures = 12) {
    return this.prisma.signalement.findMany({
      where: {
        createdAt: { gte: new Date(Date.now() - heures * 3_600_000) },
        statut: { in: ['EN_ATTENTE', 'CONFIRME'] },
        niveau: { in: ['MODERE', 'ELEVE'] },
      },
      select: {
        id: true,
        latitude: true,
        longitude: true,
        niveau: true,
        statut: true,
        commune: true,
        createdAt: true,
      },
    });
  }

  private async appliquerRegles(id: string) {
    try {
      const nouveau = await this.prisma.signalement.findUniqueOrThrow({
        where: { id },
        include: { confirmations: { select: { userId: true } } },
      });
      const depuis = new Date(Date.now() - SEUILS.FENETRE_H * 3_600_000);
      const b = boiteAutour(nouveau, SEUILS.RAYON_M);
      const recents = await this.prisma.signalement.findMany({
        where: {
          createdAt: { gte: depuis },
          latitude: { gte: b.latMin, lte: b.latMax },
          longitude: { gte: b.lonMin, lte: b.lonMax },
        },
        include: { confirmations: { select: { userId: true } } },
      });
      const versRegle = (s: typeof nouveau): SignalementRegle => ({
        ...s,
        confirmateurs: s.confirmations.map((c) => c.userId),
      });
      const existantes = await this.alertes.recentesPres(nouveau, new Date(Date.now() - SEUILS.ANTI_DOUBLON_H * 3_600_000));
      const decision = evaluer(
        versRegle(nouveau),
        recents.map(versRegle),
        existantes.flatMap((a) =>
          a.latitude !== null && a.longitude !== null
            ? [
                {
                  latitude: a.latitude,
                  longitude: a.longitude,
                  createdAt: a.createdAt,
                },
              ]
            : [],
        ),
      );
      if (decision.declencher) {
        const concernes = recents.filter((s) => decision.signalementIds.includes(s.id));
        const alerte = await this.alertes.creerAutomatique(decision, {
          commune: nouveau.commune ?? concernes.find((s) => s.commune)?.commune,
          zoneId: nouveau.zoneId ?? concernes.find((s) => s.zoneId)?.zoneId,
        });
        this.logger.log(`Alerte automatique proposée (${alerte.niveau}) : ${alerte.id}`);
      }
    } catch (e) {
      this.logger.error(`Moteur de règles : ${(e as Error).message}`);
    }
  }

  /** Analyse du texte et de la photo. L'IA aide à trier, l'humain décide. */
  private async analyser(id: string, dto: CreerSignalementDto & { description: string }, commune: string | null) {
    try {
      const image = dto.photoUrl ? await this.stockage.lirePhoto(dto.photoUrl) : null;
      const [texte, photo] = await Promise.all([
        this.ia.analyserSignalement({
          description: dto.description,
          niveau: dto.niveau,
          commune,
        }),
        image ? this.ia.analyserPhoto(image) : null,
      ]);
      if (!texte && !photo) return;
      // Des personnes en danger sur la photo comptent autant que dans la description
      const besoinSecours = !!texte?.besoinSecours || !!photo?.personnesEnDanger;
      const analyseIa = {
        ...texte,
        besoinSecours,
        ...(photo ? { photo: { ...photo } } : {}),
      };
      await this.prisma.signalement.update({
        where: { id },
        data: { analyseIa },
      });
    } catch (e) {
      this.logger.warn(`Analyse IA du signalement ${id} : ${(e as Error).message}`);
    }
  }
}
