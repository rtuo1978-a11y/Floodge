import type { NiveauAlerte, NiveauInondation, NiveauRisque } from '../generated/prisma/enums.js';
import type { NiveauPluie } from './pluie.js';

/** « Que se passe-t-il ici ? » (fonction pure, testée dans situation.spec.ts). */
export type NiveauSituation = 'CALME' | 'VIGILANCE' | 'RISQUE' | 'DANGER';
export const RAYON_SITUATION_M = 1500;
/** Au-delà, l'eau a pu se retirer : le signalement reste listé, mais ne décide plus du niveau. */
export const FRAICHEUR_H = 6;

export interface EntreesSituation {
  signalements: { niveau: NiveauInondation; confirme: boolean; ageH: number }[];
  alertes: NiveauAlerte[];
  vigilances: NiveauAlerte[];
  pluiePrevue: NiveauPluie | null;
  zone: NiveauRisque | null;
}

const ORDRE: NiveauSituation[] = ['CALME', 'VIGILANCE', 'RISQUE', 'DANGER'];
const TITRES: Record<NiveauSituation, string> = {
  CALME: 'Rien à signaler',
  VIGILANCE: 'Restez attentif',
  RISQUE: 'Évitez ce secteur',
  DANGER: 'Danger, n’y allez pas',
};

export function evaluerSituation(e: EntreesSituation): { niveau: NiveauSituation; titre: string; raison: string } {
  const recents = e.signalements.filter((s) => s.ageH <= FRAICHEUR_H);
  const n = recents.length;
  const habitants = n === 1 ? '1 signalement d’eau près d’ici.' : `${n} signalements d’eau près d’ici.`;
  const raisons: { niveau: NiveauSituation; raison: string }[] = [
    { niveau: 'CALME', raison: 'Personne n’a signalé d’eau ici ces 6 dernières heures.' },
  ];
  const ajouter = (niveau: NiveauAlerte | NiveauSituation, raison: string) => niveau !== 'INFO' && raisons.push({ niveau, raison });

  if (n) {
    // Un seul message non vérifié ne suffit pas à annoncer un danger
    ajouter(
      recents.some((s) => s.niveau === 'ELEVE' && s.confirme) ? 'DANGER' : recents.some((s) => s.niveau !== 'FAIBLE') ? 'RISQUE' : 'VIGILANCE',
      habitants,
    );
  }
  e.alertes.forEach((a) => ajouter(a, 'Une alerte est en cours ici.'));
  e.vigilances.forEach((a) => ajouter(a, 'La SODEXAM a lancé une vigilance météo.'));
  if (e.pluiePrevue) {
    const basFond = e.zone === 'ELEVE' || e.zone === 'TRES_ELEVE';
    ajouter(basFond && e.pluiePrevue !== 'VIGILANCE' ? 'RISQUE' : 'VIGILANCE', basFond ? 'Fortes pluies prévues dans un quartier inondable.' : 'Fortes pluies prévues dans les 6 heures.');
  }
  const pire = raisons.reduce((a, b) => (ORDRE.indexOf(b.niveau) > ORDRE.indexOf(a.niveau) ? b : a));
  return { niveau: pire.niveau, titre: TITRES[pire.niveau], raison: pire.raison };
}
