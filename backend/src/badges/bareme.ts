/** Barème des points citoyens — modifiable en équipe. */
export const POINTS = {
  SIGNALEMENT_CREE: 5,
  SIGNALEMENT_CONFIRME_PAR_AUTORITE: 20,
  SIGNALEMENT_REJETE: -10,
  CONFIRMATION_DONNEE: 2,
  // Points noirs : rien à l'envoi, seulement quand le signalement s'avère utile
  CAUSE_VALIDEE: 15,
  CAUSE_TRAITEE: 10,
  CAUSE_REJETEE: -5,
} as const;

/** Compteurs cumulés d'un utilisateur. */
export interface Totaux {
  signalementsCrees: number;
  signalementsConfirmes: number;
  confirmationsDonnees: number;
  causesValidees?: number;
  causesTraitees?: number;
}

/**
 * Badges, du plus simple au plus rare. Hors premier pas, ils récompensent ce qui a servi aux autres
 * (signalement confirmé, caniveau nettoyé), jamais la simple quantité : sinon on inviterait aux fausses alertes.
 */
export const PALIERS: { code: string; compteur: keyof Totaux; cible: number }[] = [
  { code: 'SENTINELLE', compteur: 'signalementsCrees', cible: 1 },
  { code: 'VOISIN_ATTENTIF', compteur: 'confirmationsDonnees', cible: 1 },
  { code: 'OEIL_FIABLE', compteur: 'signalementsConfirmes', cible: 1 },
  { code: 'GARDIEN_CANIVEAUX', compteur: 'causesValidees', cible: 3 },
  { code: 'EAU_LIBRE', compteur: 'causesTraitees', cible: 1 },
  { code: 'SOLIDAIRE', compteur: 'confirmationsDonnees', cible: 10 },
  { code: 'VIGIE_QUARTIER', compteur: 'signalementsConfirmes', cible: 5 },
  { code: 'PILIER', compteur: 'signalementsConfirmes', cible: 15 },
];
/** 1er du classement du mois : attribué par la tâche mensuelle, pas par un palier. */
export const MEILLEUR_CITOYEN = 'MEILLEUR_CITOYEN';

export interface ActiviteMensuelle {
  userId: string;
  signalementsCrees: number;
  signalementsConfirmes: number;
  signalementsRejetes: number;
  confirmationsDonnees: number;
  causesValidees?: number; // validées, transmises, en cours ou traitées
  causesTraitees?: number;
  causesRejetees?: number;
}

/** Score d'un citoyen sur une période (classement « Meilleur citoyen »). */
export function scoreMensuel(a: ActiviteMensuelle): number {
  const score =
    a.signalementsCrees * POINTS.SIGNALEMENT_CREE +
    a.signalementsConfirmes * POINTS.SIGNALEMENT_CONFIRME_PAR_AUTORITE +
    a.signalementsRejetes * POINTS.SIGNALEMENT_REJETE +
    a.confirmationsDonnees * POINTS.CONFIRMATION_DONNEE +
    (a.causesValidees ?? 0) * POINTS.CAUSE_VALIDEE +
    (a.causesTraitees ?? 0) * POINTS.CAUSE_TRAITEE +
    (a.causesRejetees ?? 0) * POINTS.CAUSE_REJETEE;
  return Math.max(0, score);
}

/**
 * Classe les citoyens par score décroissant.
 * Égalité : celui qui a le plus de signalements confirmés passe devant.
 */
export function classer(activites: ActiviteMensuelle[]) {
  return activites
    .map((a) => ({ ...a, score: scoreMensuel(a) }))
    .filter((a) => a.score > 0)
    .sort((x, y) => y.score - x.score || y.signalementsConfirmes - x.signalementsConfirmes);
}

/** Badges débloqués par les compteurs cumulés d'un utilisateur. */
export const badgesMerites = (t: Totaux) => PALIERS.filter((p) => (t[p.compteur] ?? 0) >= p.cible).map((p) => p.code);

/** "2026-11" pour une date donnée. */
export function periodeMois(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function bornesMois(periode: string): { debut: Date; fin: Date } {
  const [annee, mois] = periode.split('-').map(Number);
  return { debut: new Date(annee, mois - 1, 1), fin: new Date(annee, mois, 1) };
}
