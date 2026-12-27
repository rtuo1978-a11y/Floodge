import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { UtilisateurConnecte } from '../common/decorators.js';
import { boiteAutour, distanceMetres, type Point } from '../common/geo.js';
import type { Alerte, Prisma } from '../generated/prisma/client.js';
import type { NiveauAlerte } from '../generated/prisma/enums.js';
import { IaClient } from '../integrations/ia.client.js';
import { NotificationsService } from '../integrations/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Decision } from '../regles/regles.js';
import { ANTI_DOUBLON_PLUIE_H, rangNiveau, type DepassementPluie, type NiveauPluie } from '../regles/pluie.js';
import { CreerAlerteDto, FiltreAlertesDto } from './dto.js';

type DecisionPositive = Extract<Decision, { declencher: true }>;

const PASTILLES: Record<NiveauAlerte, string> = {
  INFO: '🔵',
  VIGILANCE: '🟡',
  RISQUE: '🟠',
  DANGER: '🔴',
};

/** Une station représente la pluie autour d'elle. */
const RAYON_STATION_KM = 5;
const TITRES_PLUIE: Record<NiveauPluie, (lieu: string) => string> = {
  VIGILANCE: (l) => `Fortes pluies à ${l}`,
  RISQUE: (l) => `Risque d'inondation à ${l}`,
  DANGER: (l) => `Danger d'inondation à ${l}`,
};
const CONSIGNES_PLUIE: Record<NiveauPluie, string> = {
  VIGILANCE: 'Dégagez les caniveaux devant chez vous et mettez vos affaires en hauteur.',
  RISQUE: 'Évitez les bas-fonds et reportez vos déplacements.',
  DANGER: 'Quittez les bas-fonds, montez en hauteur et ne traversez pas les rues inondées.',
};

@Injectable()
export class AlertesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaClient,
    private readonly notifications: NotificationsService,
  ) {}

  /** Alertes publiées et non expirées — les plus proches d'abord si une position est donnée. */
  async actives(filtre: FiltreAlertesDto) {
    const maintenant = new Date();
    const alertes = await this.prisma.alerte.findMany({
      where: {
        statut: 'PUBLIEE',
        AND: [
          { OR: [{ expireLe: null }, { expireLe: { gt: maintenant } }] },
          ...(filtre.commune ? [{ OR: [{ commune: filtre.commune }, { commune: null }] }] : []),
        ],
      },
      include: {
        zone: { select: { id: true, nom: true, commune: true, niveau: true } },
      },
      orderBy: { publieeLe: 'desc' },
      take: 100,
    });

    if (filtre.lat === undefined || filtre.lng === undefined) return alertes;
    const ici = { latitude: filtre.lat, longitude: filtre.lng };
    return alertes
      .map((a) => ({
        ...a,
        distanceKm:
          a.latitude !== null && a.longitude !== null
            ? Math.round(
                distanceMetres(ici, {
                  latitude: a.latitude,
                  longitude: a.longitude,
                }) / 100,
              ) / 10
            : null,
      }))
      .sort((x, y) => (x.distanceKm ?? 9999) - (y.distanceKm ?? 9999));
  }

  brouillons() {
    return this.prisma.alerte.findMany({
      where: { statut: 'BROUILLON' },
      include: { zone: { select: { nom: true, commune: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async creer(dto: CreerAlerteDto, auteurId: string) {
    const { publier, expireLe, ...donnees } = dto;
    const alerte = await this.prisma.alerte.create({
      data: {
        ...donnees,
        expireLe: expireLe ? new Date(expireLe) : undefined,
        auteurId,
      },
    });
    if (!publier) return alerte;
    try {
      return await this.publier(alerte.id);
    } catch (e) {
      // Doublon refusé : ne pas laisser un brouillon fantôme derrière
      if (e instanceof ConflictException) await this.prisma.alerte.delete({ where: { id: alerte.id } }).catch(() => null);
      throw e;
    }
  }

  /**
   * Alerte proposée quand une station dépasse un seuil de pluie. Reste en brouillon : une autorité publie.
   *  - même station, même niveau ou plus bas dans les 6 h → rien (même si l'autorité l'a écartée)
   *  - brouillon existant et pluie plus forte → le brouillon est relevé
   *  - alerte déjà publiée et pluie plus forte → nouveau brouillon
   */
  async proposerPluie(
    station: {
      code: string;
      nom: string | null;
      commune: string | null;
      position: Point;
    },
    d: DepassementPluie,
  ) {
    const declencheur = `PLUIE:${station.code}`;
    const lieu = station.commune ?? station.nom ?? station.code;
    const donnees = {
      titre: TITRES_PLUIE[d.niveau](lieu),
      message: `${d.cumulMm.toLocaleString('fr-FR')} mm de pluie en ${d.fenetreH} h à ${lieu}. ${CONSIGNES_PLUIE[d.niveau]}`,
      niveau: d.niveau,
    };

    const alerte = await this.prisma.$transaction(async (tx) => {
      // Deux imports simultanés pour la même station passent l'un après l'autre
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${declencheur}))`;
      const recentes = await tx.alerte.findMany({
        where: {
          declencheur,
          createdAt: {
            gte: new Date(Date.now() - ANTI_DOUBLON_PLUIE_H * 3_600_000),
          },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (recentes.some((a) => rangNiveau(a.niveau) >= rangNiveau(d.niveau))) return null;
      const brouillon = recentes.find((a) => a.statut === 'BROUILLON');
      if (brouillon) {
        // statut dans le filtre : si une autorité vient de publier, on ne modifie pas son alerte
        const { count } = await tx.alerte.updateMany({
          where: { id: brouillon.id, statut: 'BROUILLON' },
          data: donnees,
        });
        if (count) return { ...brouillon, ...donnees };
      }
      return tx.alerte.create({
        data: {
          ...donnees,
          type: 'PREVENTION',
          statut: 'BROUILLON',
          origine: 'AUTOMATIQUE',
          declencheur,
          commune: station.commune,
          latitude: station.position.latitude,
          longitude: station.position.longitude,
          rayonKm: RAYON_STATION_KM,
        },
      });
    });
    if (!alerte) return null;

    await this.notifications.envoyerA(
      { role: { in: ['AUTORITE', 'ADMIN'] } },
      {
        titre: `À valider : ${alerte.titre}`,
        corps: `${d.cumulMm} mm en ${d.fenetreH} h (${station.nom ?? station.code}). Vérifiez avant de publier.`,
        donnees: { type: 'alerte_a_verifier', alerteId: alerte.id },
        urgent: d.niveau !== 'VIGILANCE',
      },
    );
    return alerte;
  }

  /** Alerte proposée par le moteur de règles : reste en brouillon, les autorités sont prévenues. */
  async creerAutomatique(decision: DecisionPositive, contexte: { commune?: string | null; zoneId?: string | null }) {
    const lieu = contexte.commune ? ` à ${contexte.commune}` : '';
    const alerte = await this.prisma.alerte.create({
      data: {
        titre: `Inondation probable${lieu}`,
        // Texte destiné aux habitants une fois l'alerte publiée
        message:
          `${decision.nbSources} habitants signalent de l'eau dans un rayon de 500 m${lieu}. ` +
          'Évitez le secteur, ne traversez pas les rues inondées et restez en hauteur.',
        niveau: decision.niveau,
        type: 'INONDATION',
        statut: 'BROUILLON',
        origine: 'AUTOMATIQUE',
        latitude: decision.position.latitude,
        longitude: decision.position.longitude,
        rayonKm: 1,
        commune: contexte.commune ?? undefined,
        zoneId: contexte.zoneId ?? undefined,
      },
    });

    await this.notifications.envoyerA(
      { role: { in: ['AUTORITE', 'ADMIN'] } },
      {
        titre: `À vérifier : ${alerte.titre}`,
        corps: `${decision.nbSources} sources concordantes. Vérifiez la situation avant de publier l'alerte.`,
        donnees: { type: 'alerte_a_verifier', alerteId: alerte.id },
        urgent: decision.niveau === 'DANGER',
      },
    );
    return alerte;
  }

  /** Publie une seule fois : un double appui ou deux agents en même temps n'envoient qu'une notification. */
  async publier(id: string) {
    const alerte = await this.exiger(id);
    this.exigerBrouillon(alerte);

    let texteVocal = alerte.texteVocal;
    if (!texteVocal) {
      const ia = await this.ia.texteVocal({
        titre: alerte.titre,
        message: alerte.message,
        niveau: alerte.niveau,
        commune: alerte.commune,
      });
      texteVocal = ia?.texte ?? `Alerte FlowManage. ${alerte.titre}. ${alerte.message}`.slice(0, 300);
    }

    const publiee = await this.prisma.$transaction(async (tx) => {
      // Verrou sur le contenu : deux copies identiques ne peuvent pas partir en même temps
      const cle = `PUBLIER:${alerte.niveau}:${alerte.commune ?? ''}:${alerte.titre}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${cle}))`;
      const actuelle = await tx.alerte.findUniqueOrThrow({ where: { id } });
      this.exigerBrouillon(actuelle);
      const jumelle = await tx.alerte.findFirst({
        where: {
          id: { not: id },
          statut: 'PUBLIEE',
          titre: actuelle.titre,
          message: actuelle.message,
          niveau: actuelle.niveau,
          commune: actuelle.commune,
          zoneId: actuelle.zoneId,
          OR: [{ expireLe: null }, { expireLe: { gt: new Date() } }],
        },
      });
      if (jumelle) throw new ConflictException('La même alerte est déjà en cours. Archivez-la avant de la republier.');
      // Le contenu a changé pendant la rédaction du texte vocal (pluie plus forte) : ne pas lire l'ancien
      if (actuelle.niveau !== alerte.niveau || actuelle.message !== alerte.message) {
        throw new ConflictException("Cette alerte vient d'être mise à jour. Relisez-la avant de publier.");
      }
      const { count } = await tx.alerte.updateMany({
        where: { id, statut: 'BROUILLON' },
        data: { statut: 'PUBLIEE', publieeLe: new Date(), texteVocal },
      });
      if (!count) throw new ConflictException('Alerte déjà publiée');
      return tx.alerte.findUniqueOrThrow({ where: { id } });
    });

    const destinataires = await this.notifications.envoyerA(this.cible(publiee), {
      titre: `${PASTILLES[publiee.niveau]} ${publiee.titre}`,
      corps: publiee.message,
      donnees: {
        type: 'alerte',
        alerteId: publiee.id,
        texteVocal,
        niveau: publiee.niveau,
      },
      urgent: publiee.niveau !== 'INFO',
    });
    return { ...publiee, destinataires };
  }

  async archiver(id: string) {
    await this.exiger(id);
    return this.prisma.alerte.update({
      where: { id },
      data: { statut: 'ARCHIVEE' },
    });
  }

  /** Lecture publique : un brouillon n'existe pas pour le public (même réponse qu'un identifiant inconnu). */
  async trouver(id: string, u?: UtilisateurConnecte) {
    const alerte = await this.exiger(id);
    const gestion = u?.role === 'AUTORITE' || u?.role === 'ADMIN';
    if (alerte.statut !== 'PUBLIEE' && !gestion) throw new NotFoundException('Alerte introuvable');
    return alerte;
  }

  private exigerBrouillon(a: Alerte) {
    if (a.statut === 'ARCHIVEE') throw new BadRequestException('Alerte archivée');
    if (a.statut === 'PUBLIEE') throw new ConflictException('Alerte déjà publiée');
  }

  private async exiger(id: string) {
    const alerte = await this.prisma.alerte.findUnique({
      where: { id },
      include: { zone: true },
    });
    if (!alerte) throw new NotFoundException('Alerte introuvable');
    return alerte;
  }

  /** Alertes automatiques ou publiées récentes (pour éviter les doublons). */
  recentesPres(p: Point, depuis: Date) {
    const b = boiteAutour(p, 2000);
    return this.prisma.alerte.findMany({
      where: {
        createdAt: { gte: depuis },
        statut: { in: ['BROUILLON', 'PUBLIEE'] },
        // Une alerte pluie n'empêche pas d'alerter sur une inondation réellement constatée
        declencheur: null,
        latitude: { gte: b.latMin, lte: b.latMax },
        longitude: { gte: b.lonMin, lte: b.lonMax },
      },
      select: { latitude: true, longitude: true, createdAt: true },
    });
  }

  /** Qui reçoit la notification : rayon autour du point, sinon commune, sinon tout le monde. */
  private cible(a: Alerte): Prisma.UserWhereInput {
    const filtres: Prisma.UserWhereInput[] = [];
    if (a.latitude !== null && a.longitude !== null && a.rayonKm) {
      // rectangle englobant : approximation suffisante pour cibler les notifications
      const b = boiteAutour({ latitude: a.latitude, longitude: a.longitude }, a.rayonKm * 1000);
      filtres.push({
        latitude: { gte: b.latMin, lte: b.latMax },
        longitude: { gte: b.lonMin, lte: b.lonMax },
      });
    }
    if (a.commune) filtres.push({ commune: a.commune });
    return filtres.length ? { OR: filtres } : {};
  }
}
