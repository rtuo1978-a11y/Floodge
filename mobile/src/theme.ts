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
export const couleurs = {
  // marque : bleu = « je peux agir et je peux faire confiance »
  primaire: palette.eau,
  primaireFonce: palette.nuit,
  primairePresse: palette.eauPresse,
  primaireDoux: palette.eau100,
  primaireTresDoux: palette.eau50,
  secondairePresse: palette.eauPresseDoux,
  surPrimaire: palette.blanc,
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
  bordure: palette.gris200,
  bordureForte: palette.gris300,

  // texte
  titre: palette.nuit,
  texte: palette.encre,
  texteSecondaire: palette.gris600,
  texteDesactive: palette.gris500,
  surFonce: palette.blanc,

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

  // eau dessinée (illustrations)
  eauClaire: '#5BA7DE',
  eauProfonde: '#1F78BF',

  voile: 'rgba(15, 42, 67, 0.5)',
};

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
