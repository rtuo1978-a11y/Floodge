import type { NiveauAlerte } from '../generated/prisma/enums.js';

/**
 * Alerte sur seuil de pluie (fonctions pures, testées dans pluie.spec.ts).
 *
 * ⚠️ Seuils de DÉPART, à valider avec la SODEXAM avant tout usage réel.
 * Cumul en mm sur une fenêtre glissante ; il suffit d'un seul seuil franchi.
 */
export type NiveauPluie = Exclude<NiveauAlerte, 'INFO'>;

export const SEUILS_PLUIE: {
  fenetreH: number;
  mm: Record<NiveauPluie, number>;
}[] = [
  { fenetreH: 1, mm: { VIGILANCE: 20, RISQUE: 35, DANGER: 50 } },
  { fenetreH: 6, mm: { VIGILANCE: 40, RISQUE: 60, DANGER: 80 } },
  { fenetreH: 24, mm: { VIGILANCE: 60, RISQUE: 90, DANGER: 120 } },
];

/** Une mesure plus vieille que ça ne déclenche rien (import d'historique). */
export const FRAICHEUR_MAX_H = 3;
/** Pas de nouvelle alerte de même niveau pour la même station pendant cette durée. */
export const ANTI_DOUBLON_PLUIE_H = 6;

const ORDRE: NiveauPluie[] = ['VIGILANCE', 'RISQUE', 'DANGER'];
export const rangNiveau = (n: NiveauAlerte) => ORDRE.indexOf(n as NiveauPluie);

export interface MesurePluie {
  pluieMm: number | null;
  periodeH: number;
  observeLe: Date;
}

export interface DepassementPluie {
  niveau: NiveauPluie;
  fenetreH: number;
  cumulMm: number;
}

const H = 3_600_000;

/**
 * Cumul sur une fenêtre qui se termine à `fin`.
 * Une mesure compte si toute sa période tient dans la fenêtre. Si la station envoie à la fois
 * des cumuls horaires et des cumuls 6 h, on ne les additionne pas : on garde la plus forte série.
 */
export function cumulFenetre(mesures: MesurePluie[], fin: Date, fenetreH: number): number {
  const debut = fin.getTime() - fenetreH * H;
  const parPeriode = new Map<number, number>();
  for (const m of mesures) {
    const t = m.observeLe.getTime();
    if (m.pluieMm === null || t > fin.getTime() || t - m.periodeH * H < debut) continue;
    parPeriode.set(m.periodeH, (parPeriode.get(m.periodeH) ?? 0) + m.pluieMm);
  }
  return Math.max(0, ...parPeriode.values());
}

/** Niveau d'alerte d'une station, ou null si aucun seuil n'est franchi. */
export function evaluerPluie(mesures: MesurePluie[], maintenant = new Date()): DepassementPluie | null {
  // Mesures datées du futur (erreur de saisie) : ignorées
  const valides = mesures.filter((m) => m.pluieMm !== null && m.observeLe.getTime() <= maintenant.getTime());
  if (!valides.length) return null;
  const derniere = new Date(Math.max(...valides.map((m) => m.observeLe.getTime())));
  if (maintenant.getTime() - derniere.getTime() > FRAICHEUR_MAX_H * H) return null;

  let pire: DepassementPluie | null = null;
  for (const { fenetreH, mm } of SEUILS_PLUIE) {
    const cumulMm = Math.round(cumulFenetre(valides, derniere, fenetreH) * 10) / 10;
    const niveau = [...ORDRE].reverse().find((n) => cumulMm >= mm[n]);
    if (niveau && (!pire || rangNiveau(niveau) > rangNiveau(pire.niveau))) pire = { niveau, fenetreH, cumulMm };
  }
  return pire;
}
