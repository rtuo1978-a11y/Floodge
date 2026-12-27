export const NIVEAU_EAU = { FAIBLE: 'Pieds mouillés', MODERE: "Jusqu'aux genoux", ELEVE: 'Danger' } as const;
export const STATUT_EAU = { EN_ATTENTE: 'En vérification', CONFIRME: 'Confirmé', REJETE: 'Rejeté', RESOLU: 'Résolu' } as const;
export const RISQUE = { FAIBLE: 'Faible', MODERE: 'Modéré', ELEVE: 'Élevé', TRES_ELEVE: 'Très élevé' } as const;
export const PRIORITE = { BASSE: 'Basse', MOYENNE: 'Moyenne', HAUTE: 'Haute', URGENTE: 'Urgente' } as const;
export const STATUT_CAUSE = {
  A_VERIFIER: 'En vérification',
  VALIDE: 'À confier',
  TRANSMIS: 'Transmis',
  EN_COURS: 'En cours',
  TRAITE: 'Traité',
  REJETE: 'Non retenu',
} as const;

const deux = (n: number) => String(n).padStart(2, '0');
export const dateFr = (d: Date) => `${deux(d.getUTCDate())}/${deux(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const moisFr = (m: string) => `${MOIS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
/** 12 345 — avec une espace insécable ordinaire : celle de toLocaleString n'existe pas dans les polices PDF de base. */
export const nombreFr = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/\s/g, '\u00a0');
