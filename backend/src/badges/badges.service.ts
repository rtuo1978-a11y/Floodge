import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { STATUTS_PUBLICS } from '../causes/regles-causes.js';
import { NotificationsService } from '../integrations/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { badgesMerites, bornesMois, classer, MEILLEUR_CITOYEN, PALIERS, periodeMois, type ActiviteMensuelle, type Totaux } from './bareme.js';

@Injectable()
export class BadgesService {
  private readonly logger = new Logger(BadgesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Ajoute (ou retire) des points, sans descendre sous zéro, puis vérifie les badges. */
  async ajouterPoints(userId: string, points: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { points: true },
    });
    if (!user) return;
    await this.prisma.user.update({
      where: { id: userId },
      data: { points: Math.max(0, user.points + points) },
    });
    await this.verifierBadges(userId);
  }

  private async totaux(userId: string): Promise<Totaux> {
    const [signalementsCrees, signalementsConfirmes, confirmationsDonnees, causesValidees, causesTraitees] = await Promise.all([
      this.prisma.signalement.count({ where: { auteurId: userId, statut: { not: 'REJETE' } } }),
      this.prisma.signalement.count({ where: { auteurId: userId, statut: { in: ['CONFIRME', 'RESOLU'] } } }),
      this.prisma.confirmation.count({ where: { userId } }),
      this.prisma.cause.count({ where: { auteurId: userId, statut: { in: STATUTS_PUBLICS } } }),
      this.prisma.cause.count({ where: { auteurId: userId, statut: 'TRAITE' } }),
    ]);
    return { signalementsCrees, signalementsConfirmes, confirmationsDonnees, causesValidees, causesTraitees };
  }

  async verifierBadges(userId: string, totaux?: Totaux) {
    for (const code of badgesMerites(totaux ?? (await this.totaux(userId)))) await this.attribuer(userId, code, '');
  }

  /** Tous les badges, gagnés ou non, avec l'avancement vers chacun. */
  async miens(userId: string) {
    const totaux = await this.totaux(userId);
    await this.verifierBadges(userId, totaux);
    const [badges, gagnes] = await Promise.all([
      this.prisma.badge.findMany(),
      this.prisma.badgeUtilisateur.findMany({ where: { userId }, orderBy: { obtenuLe: 'asc' } }),
    ]);
    return [...PALIERS, { code: MEILLEUR_CITOYEN, compteur: null, cible: 1 }].flatMap((p) => {
      const b = badges.find((x) => x.code === p.code);
      if (!b) return [];
      const g = gagnes.filter((x) => x.badgeId === b.id);
      return [{ code: b.code, nom: b.nom, description: b.description, obtenuLe: g[0]?.obtenuLe ?? null, fois: g.length, valeur: Math.min(p.cible, p.compteur ? (totaux[p.compteur] ?? 0) : g.length ? 1 : 0), cible: p.cible }];
    });
  }

  /** Classement d'un mois ("2026-11"), par défaut le mois en cours. */
  async classement(periode = periodeMois(new Date()), limite = 20) {
    const { debut, fin } = bornesMois(periode);
    const periodeFiltre = { gte: debut, lt: fin };

    const [crees, confirmes, rejetes, confirmations, causes] = await Promise.all([
      this.prisma.signalement.groupBy({
        by: ['auteurId'],
        where: { createdAt: periodeFiltre },
        _count: true,
      }),
      this.prisma.signalement.groupBy({
        by: ['auteurId'],
        where: {
          createdAt: periodeFiltre,
          statut: { in: ['CONFIRME', 'RESOLU'] },
        },
        _count: true,
      }),
      this.prisma.signalement.groupBy({
        by: ['auteurId'],
        where: { createdAt: periodeFiltre, statut: 'REJETE' },
        _count: true,
      }),
      this.prisma.confirmation.groupBy({
        by: ['userId'],
        where: { createdAt: periodeFiltre },
        _count: true,
      }),
      this.prisma.cause.groupBy({
        by: ['auteurId', 'statut'],
        where: { createdAt: periodeFiltre },
        _count: true,
      }),
    ]);

    const activites = new Map<string, ActiviteMensuelle>();
    const get = (userId: string) => {
      if (!activites.has(userId)) {
        activites.set(userId, {
          userId,
          signalementsCrees: 0,
          signalementsConfirmes: 0,
          signalementsRejetes: 0,
          confirmationsDonnees: 0,
        });
      }
      return activites.get(userId)!;
    };
    crees.forEach((r) => (get(r.auteurId).signalementsCrees = r._count));
    confirmes.forEach((r) => (get(r.auteurId).signalementsConfirmes = r._count));
    rejetes.forEach((r) => (get(r.auteurId).signalementsRejetes = r._count));
    confirmations.forEach((r) => (get(r.userId).confirmationsDonnees = r._count));

    for (const c of causes) {
      if (c.statut === 'A_VERIFIER') continue;
      const a = get(c.auteurId);
      if (c.statut === 'REJETE') a.causesRejetees = (a.causesRejetees ?? 0) + c._count;
      else a.causesValidees = (a.causesValidees ?? 0) + c._count;
      if (c.statut === 'TRAITE') a.causesTraitees = (a.causesTraitees ?? 0) + c._count;
    }

    const classes = classer([...activites.values()]).slice(0, limite);
    const users = await this.prisma.user.findMany({
      where: { id: { in: classes.map((c) => c.userId) } },
      select: { id: true, nom: true, commune: true, avatar: true, points: true, badges: { select: { badge: { select: { code: true } } } } },
    });
    const parId = new Map(users.map((u) => [u.id, u]));

    return {
      periode,
      classement: classes.map((c, i) => ({
        rang: i + 1,
        userId: c.userId,
        nom: parId.get(c.userId)?.nom ?? 'Citoyen',
        commune: parId.get(c.userId)?.commune ?? null,
        avatar: parId.get(c.userId)?.avatar ?? null,
        points: parId.get(c.userId)?.points ?? 0,
        badges: [...new Set(parId.get(c.userId)?.badges.map((b) => b.badge.code))],
        score: c.score,
        signalementsConfirmes: c.signalementsConfirmes,
      })),
    };
  }

  /** Le 1er de chaque mois à 6 h : badge « Meilleur citoyen » au 1er du mois précédent. */
  @Cron('0 6 1 * *', { timeZone: 'Africa/Abidjan' })
  async elireMeilleurCitoyen(reference = new Date()) {
    const moisPrecedent = new Date(reference.getFullYear(), reference.getMonth() - 1, 1);
    const periode = periodeMois(moisPrecedent);
    const { classement } = await this.classement(periode, 1);
    const gagnant = classement[0];
    if (!gagnant) return null;

    await this.attribuer(gagnant.userId, MEILLEUR_CITOYEN, periode);
    await this.notifications.envoyerA(
      { id: gagnant.userId },
      {
        titre: '🏅 Meilleur citoyen du mois !',
        corps: `Bravo ${gagnant.nom}, vos signalements ont aidé votre quartier en ${periode}.`,
      },
    );
    this.logger.log(`Meilleur citoyen ${periode} : ${gagnant.nom} (${gagnant.score} pts)`);
    return gagnant;
  }

  private async attribuer(userId: string, code: string, periode: string) {
    const badge = await this.prisma.badge.findUnique({ where: { code } });
    if (!badge) return;
    await this.prisma.badgeUtilisateur.upsert({
      where: { userId_badgeId_periode: { userId, badgeId: badge.id, periode } },
      create: { userId, badgeId: badge.id, periode },
      update: {},
    });
  }
}
