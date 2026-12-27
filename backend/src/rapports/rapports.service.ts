import { BadRequestException, Injectable } from '@nestjs/common';
import { LIBELLES_TYPE, STATUTS_ACTIFS } from '../causes/regles-causes.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { bornesPeriode, classerQuartiers, moisEntre } from './calculs.js';

export interface FiltreRapport {
  debut?: string;
  fin?: string;
  commune?: string;
}

export type Rapport = Awaited<ReturnType<RapportsService['construire']>>;

/** Au-delà, l'export demanderait trop de mémoire : on demande de réduire la période plutôt que de tronquer en silence. */
const MAX_LIGNES = 20_000;

/**
 * Données du tableau de bord de la mairie et des exports.
 * Aucun nom, téléphone ni texte libre de citoyen : un rapport circule en réunion et par e-mail.
 */
@Injectable()
export class RapportsService {
  constructor(private readonly prisma: PrismaService) {}

  async construire(f: FiltreRapport, maintenant = new Date()) {
    const { debut, fin } = bornesPeriode(f.debut, f.fin, maintenant);
    const commune = f.commune?.trim() || undefined;
    const creeDans = { gte: debut, lt: fin };
    const where = { commune, createdAt: creeDans };
    const whereEau: Prisma.SignalementWhereInput = { ...where, statut: { not: 'REJETE' } };
    const whereCause: Prisma.CauseWhereInput = { ...where, statut: { notIn: ['A_VERIFIER', 'REJETE'] } };

    const [nbEau, nbCauses] = await Promise.all([
      this.prisma.signalement.count({ where: whereEau }),
      this.prisma.cause.count({ where: whereCause }),
    ]);
    if (nbEau > MAX_LIGNES || nbCauses > MAX_LIGNES) {
      throw new BadRequestException('Trop de données : choisissez une période plus courte ou une seule commune');
    }

    const zoneNom = { select: { nom: true } } as const;
    const [inondations, points, alertes, zones, communes] = await Promise.all([
      this.prisma.signalement.findMany({
        where: whereEau,
        orderBy: { createdAt: 'desc' },
        select: {
          createdAt: true,
          commune: true,
          niveau: true,
          statut: true,
          latitude: true,
          longitude: true,
          zone: zoneNom,
          _count: { select: { confirmations: true } },
        },
      }),
      this.prisma.cause.findMany({
        where: whereCause,
        orderBy: [{ priorite: 'desc' }, { createdAt: 'desc' }],
        select: {
          createdAt: true,
          clotureeLe: true,
          type: true,
          commune: true,
          quartier: true,
          priorite: true,
          statut: true,
          latitude: true,
          longitude: true,
          zone: zoneNom,
          organisation: { select: { nom: true } },
          interventions: { where: { statut: 'CLOTUREE' }, select: { plastiqueKg: true, recetteFcfa: true } },
        },
      }),
      this.prisma.alerte.groupBy({ by: ['niveau'], where: { commune, publieeLe: creeDans }, _count: true }),
      this.prisma.zoneRisque.findMany({
        where: { commune },
        orderBy: { score: 'desc' },
        select: { nom: true, commune: true, niveau: true, score: true, geometrie: true, estDemo: true },
      }),
      this.prisma.zoneRisque.findMany({ distinct: ['commune'], select: { commune: true }, orderBy: { commune: 'asc' } }),
    ]);

    const lignesEau = inondations.map(({ zone, _count, ...s }) => ({
      ...s,
      quartier: zone?.nom ?? null,
      confirmations: _count.confirmations,
    }));
    const lignesCauses = points.map(({ zone, organisation, interventions, quartier, ...c }) => ({
      ...c,
      libelle: LIBELLES_TYPE[c.type],
      quartier: quartier ?? zone?.nom ?? null,
      // La zone sert au regroupement : « Riviera 3 » et « Palmeraie » saisis à la main sont la même zone
      zone: zone?.nom ?? quartier ?? null,
      organisation: organisation?.nom ?? null,
      plastiqueKg: interventions.reduce((t, i) => t + (i.plastiqueKg ?? 0), 0),
      recetteFcfa: interventions.reduce((t, i) => t + (i.recetteFcfa ?? 0), 0),
    }));
    const compter = <T>(l: T[], garde: (x: T) => boolean) => l.filter(garde).length;

    return {
      periode: { debut, fin: new Date(fin.getTime() - 1), commune: commune ?? null, genereLe: maintenant },
      communes: communes.map((c) => c.commune),
      totaux: {
        inondations: lignesEau.length,
        dangers: compter(lignesEau, (s) => s.niveau === 'ELEVE'),
        alertes: alertes.reduce((t, a) => t + a._count, 0),
        pointsNoirs: lignesCauses.length,
        pointsNoirsTraites: compter(lignesCauses, (c) => c.statut === 'TRAITE'),
        pointsNoirsOuverts: compter(lignesCauses, (c) => STATUTS_ACTIFS.includes(c.statut)),
        plastiqueKg: lignesCauses.reduce((t, c) => t + c.plastiqueKg, 0),
        recetteFcfa: lignesCauses.reduce((t, c) => t + c.recetteFcfa, 0),
      },
      evolution: moisEntre(debut, fin).map((mois) => ({
        mois,
        inondations: compter(lignesEau, (s) => s.createdAt.toISOString().startsWith(mois)),
        pointsNoirs: compter(lignesCauses, (c) => c.createdAt.toISOString().startsWith(mois)),
      })),
      quartiers: classerQuartiers(
        lignesEau,
        lignesCauses.map((c) => ({ ...c, quartier: c.zone })),
      ),
      zones,
      inondations: lignesEau,
      pointsNoirs: lignesCauses,
    };
  }
}
