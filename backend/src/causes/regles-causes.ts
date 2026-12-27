import { StatutCause, type NiveauRisque, type PrioriteCause, type TypeCause } from '../generated/prisma/enums.js';

/**
 * Règles métier des points noirs (fonctions pures, testées dans regles-causes.spec.ts).
 *
 *   A_VERIFIER ─▶ VALIDE ─▶ TRANSMIS ─▶ EN_COURS ─▶ TRAITE
 *        │          ▲          │           │  ▲
 *        ▼          └─ refus ──┴───────────┘  └─ preuve insuffisante (reste EN_COURS)
 *      REJETE
 */
export const TRANSITIONS: Record<StatutCause, StatutCause[]> = {
  A_VERIFIER: ['VALIDE', 'REJETE'],
  VALIDE: ['TRANSMIS', 'REJETE'],
  TRANSMIS: ['EN_COURS', 'VALIDE'], // VALIDE : l'organisation refuse, on réaffecte
  EN_COURS: ['TRAITE', 'VALIDE'],
  TRAITE: [],
  REJETE: [],
};

/** Statuts visibles par tout le monde : rien n'est public avant la modération. */
export const STATUTS_PUBLICS: StatutCause[] = ['VALIDE', 'TRANSMIS', 'EN_COURS', 'TRAITE'];
/** Points noirs qui aggravent encore le risque (pas encore traités). */
export const STATUTS_ACTIFS: StatutCause[] = ['VALIDE', 'TRANSMIS', 'EN_COURS'];

export const LIBELLES_TYPE: Record<TypeCause, string> = {
  CANIVEAU_BOUCHE: 'Caniveau bouché',
  ORDURES_CANAL: 'Ordures dans un canal',
  CONSTRUCTION_BAS_FOND: 'Construction en bas-fond',
  PONT_ABIME: 'Pont abîmé',
  AUTRE: 'Autre cause',
};

const ECHELLE: PrioriteCause[] = ['BASSE', 'MOYENNE', 'HAUTE', 'URGENTE'];
const PRIORITE_TYPE: Record<TypeCause, PrioriteCause> = {
  CANIVEAU_BOUCHE: 'MOYENNE',
  ORDURES_CANAL: 'MOYENNE',
  CONSTRUCTION_BAS_FOND: 'MOYENNE',
  PONT_ABIME: 'HAUTE', // danger direct pour les passants
  AUTRE: 'BASSE',
};

/** Priorité proposée : selon le type, un cran de plus dans une zone à risque élevé. L'autorité peut la changer. */
export function prioriteInitiale(type: TypeCause, niveauZone?: NiveauRisque | null): PrioriteCause {
  const base = ECHELLE.indexOf(PRIORITE_TYPE[type]);
  const bonus = niveauZone === 'ELEVE' || niveauZone === 'TRES_ELEVE' ? 1 : 0;
  return ECHELLE[Math.min(base + bonus, ECHELLE.length - 1)];
}
