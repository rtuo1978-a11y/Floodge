/**
 * Design system FlowManage — jetons (tokens).
 * Documentation : design/design-system.md
 *
 * Règle : aucun écran n'utilise de couleur, taille ou espacement « en dur ».
 * Tout passe par ces jetons pour que la charte reste cohérente.
 *
 * Contrastes vérifiés (WCAG AA, texte normal ≥ 4,5:1) : voir design/design-system.md.
 */

// ---------- Couleurs de base (charte « Personas, affordance et couleurs ») ----------
const palette = {
  // marque
  nuit: '#0F2A43',
  eau: '#0B5FA5',
  eauPresse: '#094D87',
  eauPresseDoux: '#CFE3F4',
  eau100: '#E3EFF9',
  eau50: '#F1F7FC',
  turquoise: '#1B7F79',
  turquoiseTexte: '#14655F', // turquoise assombri : le #1B7F79 n'atteint pas 4,5:1 sur fond clair
  turquoise50: '#E3F3F2',
  // niveaux d'alerte
  vert: '#2E7D32',
  vert50: '#EDF7EE',
  jaune: '#F2C200',
  jauneTexte: '#7A5C00', // le jaune pur est illisible en texte
  jaune50: '#FFF6D6',
  orange: '#C2410C',
  orange50: '#FFF1EA',
  rouge: '#C62828',
  rougePresse: '#A31F1F',
  rouge50: '#FDECEC',
  rouge100: '#FBDADA',
  bordeaux: '#8E1B1B',
  violet: '#6A1B9A',
  violet50: '#F3E8F9',
  // neutres
  fond: '#F5F8FA',
  gris100: '#EAF0F5',
  gris200: '#DCE5EC',
  gris300: '#BECCD8',
  gris500: '#5B6B7B',
  gris600: '#4A5A6A',
  encre: '#1A1A1A',
  blanc: '#FFFFFF',
};

// ---------- Couleurs sémantiques (à utiliser dans les écrans) ----------
const clair = {
  // marque : bleu = « je peux agir et je peux faire confiance »
  primaire: palette.eau,
  primaireFonce: palette.nuit,
  primairePresse: palette.eauPresse,
  primaireDoux: palette.eau100,
  primaireTresDoux: palette.eau50,
  secondairePresse: palette.eauPresseDoux,
  surPrimaire: palette.blanc,
  // grands blocs colorés avec du texte blanc, de jour comme de nuit
  heros: palette.nuit,
  herosEau: palette.eau,
  herosTurquoise: palette.turquoise,
  // marqueur de point noir sur la carte
  pointNoir: palette.nuit,
  surPointNoir: palette.blanc,
  // éléments secondaires, prévention et recyclage
  secondaire: palette.turquoiseTexte,
  secondairePlein: palette.turquoise,
  secondaireDoux: palette.turquoise50,
  // voiles blancs posés sur un fond bleu ou rouge (statistiques, icônes)
  voileClair: 'rgba(255, 255, 255, 0.12)',
  voileClairFort: 'rgba(255, 255, 255, 0.18)',
  contourClair: 'rgba(255, 255, 255, 0.35)',

  // récompenses (badges, podium)
  or: '#8A6100',
  orDoux: palette.jaune50,
  argent: palette.gris600,
  bronze: '#9A3412',

  // surfaces
  fond: palette.fond,
  surface: palette.blanc,
  surfaceAlt: palette.gris100,
  segmentActif: palette.blanc,
  bordure: palette.gris200,
  bordureForte: palette.gris300,

  // texte
  titre: palette.nuit,
  texte: palette.encre,
  texteSecondaire: palette.gris600,
  texteDesactive: palette.gris500,
  surFonce: palette.blanc,
  /** Texte posé sur un aplat de niveau ou de statut (sombre la nuit, car ces couleurs y sont claires) */
  surAplat: palette.blanc,

  // retours
  succes: palette.vert,
  succesDoux: palette.vert50,
  erreur: palette.rouge,
  erreurDoux: palette.rouge50,

  // urgence : le rouge est RÉSERVÉ au danger et au SOS
  sos: palette.rouge,
  sosPresse: palette.rougePresse,
  sosDoux: palette.rouge100,

  // niveaux de danger : vert → jaune → orange → rouge, toujours avec une icône et un mot
  info: palette.eau,
  infoDoux: palette.eau100,
  sure: palette.vert,
  sureDoux: palette.vert50,
  vigilance: palette.jauneTexte,
  vigilancePlein: palette.jaune,
  vigilanceDoux: palette.jaune50,
  surVigilance: palette.encre,
  risque: palette.orange,
  risqueDoux: palette.orange50,
  danger: palette.rouge,
  dangerDoux: palette.rouge50,

  // violet : intervention en cours, dans l'espace secours seulement
  intervention: palette.violet,
  interventionDoux: palette.violet50,

  // graphiques : deux séries distinguables par les daltoniens
  serieEau: '#0B5FA5',
  serieCauses: '#2A9D8F',

  // eau dessinée (illustrations)
  eauClaire: '#5BA7DE',
  eauProfonde: '#1F78BF',

  voile: 'rgba(15, 42, 67, 0.5)',
};

export type Couleurs = typeof clair;

/**
 * Version de nuit (fond #0B1B2B de la charte). Les couleurs de texte sont éclaircies pour garder
 * au moins 4,5:1 ; les niveaux restent vert, jaune, orange, rouge.
 */
const nuit: Couleurs = {
  ...clair,
  primaire: '#7CBBF0',
  primaireFonce: '#D3E8FA',
  primairePresse: '#A3D0F5',
  primaireDoux: '#17395A',
  primaireTresDoux: '#132F4A',
  secondairePresse: '#1F4A73',
  surPrimaire: '#0B1B2B',
  heros: '#12385A',
  herosEau: '#0B4F8A',
  herosTurquoise: '#14655F',
  pointNoir: '#E3EDF5',
  surPointNoir: '#0F2A43',
  secondaire: '#74D0C8',
  secondairePlein: '#2FA39B',
  secondaireDoux: '#123F40',
  or: '#F0C75E',
  orDoux: '#3B3212',
  argent: '#C3CFDA',
  bronze: '#E9A27A',
  fond: '#0B1B2B',
  surface: '#13283C',
  surfaceAlt: '#1B344B',
  segmentActif: '#2B4C6B',
  bordure: '#27435C',
  bordureForte: '#4A6883',
  titre: '#F1F6FA',
  texte: '#E8EFF5',
  texteSecondaire: '#B1C1CF',
  texteDesactive: '#94A7B8',
  surAplat: '#0B1B2B',
  succes: '#86D08B',
  succesDoux: '#17392A',
  erreur: '#FF9C96',
  erreurDoux: '#47202A',
  sosDoux: '#47202A',
  info: '#7CBBF0',
  infoDoux: '#17395A',
  sure: '#86D08B',
  sureDoux: '#17392A',
  vigilance: '#F5D34D',
  vigilanceDoux: '#3B3212',
  risque: '#FFAC80',
  risqueDoux: '#46291D',
  danger: '#FF9C96',
  dangerDoux: '#47202A',
  intervention: '#D6A9EE',
  interventionDoux: '#38234A',
  serieEau: '#3B82D0',
  serieCauses: '#32B0A0',
  voile: 'rgba(5, 14, 24, 0.65)',
};

// ---------- Jour / nuit ----------
export type Mode = 'clair' | 'sombre';
const PALETTES: Record<Mode, Couleurs> = { clair, sombre: nuit };

/** Couleurs du mode en cours. L'objet est mis à jour sur place par `appliquerMode`. */
export const couleurs: Couleurs = { ...clair };
let modeActuel: Mode = 'clair';
export const modeSombre = () => modeActuel === 'sombre';

const recettes: (() => void)[] = [];

/**
 * Styles ou constantes qui dépendent des couleurs. À utiliser à la place d'un objet simple :
 *   const styles = selonMode(() => StyleSheet.create({ ... }));
 * La fabrique est rejouée quand le mode change. Écrire directement `couleurs.x` dans un composant marche aussi.
 */
export function selonMode<T extends object>(fabrique: () => T): T {
  const objet = { ...fabrique() };
  recettes.push(() => Object.assign(objet, fabrique()));
  return objet;
}

/** Appelé par ThemeProvider, qui remonte ensuite l'affichage. */
export function appliquerMode(mode: Mode) {
  if (mode === modeActuel) return;
  modeActuel = mode;
  Object.assign(couleurs, PALETTES[mode]);
  recettes.forEach((r) => r());
}

// ---------- Typographie ----------
// Titres : Lexend (conçue pour la lisibilité) — Texte : Atkinson Hyperlegible
// (conçue pour les personnes malvoyantes, très lisible au soleil et sur petit écran)
export const polices = {
  titre: 'Lexend_700Bold',
  titreDemi: 'Lexend_600SemiBold',
  texte: 'AtkinsonHyperlegible_400Regular',
  texteGras: 'AtkinsonHyperlegible_700Bold',
};

export const typo = {
  affiche: { fontFamily: polices.titre, fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  titre1: { fontFamily: polices.titre, fontSize: 26, lineHeight: 34, letterSpacing: -0.3 },
  titre2: { fontFamily: polices.titreDemi, fontSize: 20, lineHeight: 28 },
  titre3: { fontFamily: polices.titreDemi, fontSize: 17, lineHeight: 24 },
  corps: { fontFamily: polices.texte, fontSize: 16, lineHeight: 24 },
  corpsGras: { fontFamily: polices.texteGras, fontSize: 16, lineHeight: 24 },
  petit: { fontFamily: polices.texte, fontSize: 14, lineHeight: 20 },
  petitGras: { fontFamily: polices.texteGras, fontSize: 14, lineHeight: 20 },
  legende: { fontFamily: polices.texteGras, fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  bouton: { fontFamily: polices.titreDemi, fontSize: 18, lineHeight: 24 },
  boutonPetit: { fontFamily: polices.titreDemi, fontSize: 16, lineHeight: 22 },
} as const;

export type VarianteTypo = keyof typeof typo;

// ---------- Espacements (rythme de 4 / 8) ----------
export const espace = { xxs: 2, xs: 4, s: 8, sm: 12, m: 16, l: 24, xl: 32, xxl: 48 };

// ---------- Rayons ----------
export const rayon = { s: 8, m: 12, l: 16, xl: 24, rond: 999 };

// ---------- Tailles ----------
export const taille = {
  cible: 48, // zone tactile minimale (Android 48 dp, iOS 44 pt)
  bouton: 56, // idéal pour des mains mouillées ou sur une moto
  boutonPetit: 48,
  icone: { s: 16, m: 20, l: 24, xl: 32 },
  sos: 168,
};

// ---------- Ombres (élévation) ----------
export const ombre = {
  aucune: {},
  faible: {
    shadowColor: '#0F2A43',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  moyenne: {
    shadowColor: '#0F2A43',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  forte: {
    shadowColor: '#0F2A43',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};

// ---------- Mouvement ----------
export const duree = { rapide: 120, normale: 200, lente: 320 };
