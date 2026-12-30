/**
 * Design system FlowManage — jetons (tokens).
 * Documentation : design/design-system.md
 *
 * Règle : aucun écran n'utilise de couleur, taille ou espacement « en dur ».
 * Tout passe par ces jetons pour que la charte reste cohérente.
 *
 * Contrastes vérifiés (WCAG AA, texte normal ≥ 4,5:1) : voir design/design-system.md.
 */

// ---------- Couleurs de base ----------
// Blanc et bleu profond (l'eau) dominent ; vert, orange et rouge sont gardés pour les niveaux.
const palette = {
  blanc: '#FFFFFF',
  // bleu ciel : grands blocs, fonds, bordures
  ciel: '#0B3FA0',
  cielVif: '#4DA3FF',
  ciel200: '#CFE0FF',
  ciel100: '#E6EFFF',
  ciel50: '#F4F8FF',
  // bleu marine : titres, boutons, liens
  marine: '#0A2E73',
  marinePresse: '#0B45AD',
  // niveaux et retours
  vert: '#2E7D32',
  vert50: '#EAF6EB',
  orangeClair: '#FFB454',
  orangeTexte: '#8A4B00', // l'orange clair est illisible en texte
  orange25: '#FFF4E2',
  orange: '#C2410C',
  orange50: '#FFEDE3',
  rouge: '#C62828',
  rougePresse: '#A31F1F',
  rouge50: '#FDECEC',
  rouge100: '#FBDADA',
  // textes
  gris500: '#5A6A85',
  gris600: '#4A5A75',
  encre: '#0F1B33',
};

// ---------- Couleurs sémantiques (à utiliser dans les écrans) ----------
const clair = {
  // actions : bleu vif
  primaire: '#1259D6',
  primaireFonce: palette.marine,
  primairePresse: palette.marinePresse,
  primaireDoux: palette.ciel100,
  primaireTresDoux: palette.ciel50,
  secondairePresse: palette.ciel200,
  surPrimaire: palette.blanc,
  /** Tranche sous les boutons, qui leur donne du relief */
  primaireTranche: palette.marine,
  // grand dégradé d'eau en haut des écrans
  eauHaut: '#0A2E73',
  eauBas: '#1F7BEA',
  verre: 'rgba(255, 255, 255, 0.16)',
  verreBord: 'rgba(255, 255, 255, 0.28)',
  surEauDoux: '#D5E4FF',
  // signalement : fond plein écran de chaque choix
  choixEau: '#1259D6',
  choixPointNoir: palette.marine,
  // grands blocs bleu profond, avec du texte blanc
  heros: palette.ciel,
  surHeros: palette.blanc,
  herosVague: '#1F6FE0',
  herosVoile: 'rgba(255, 255, 255, 0.16)',
  // bloc marine, pour le second choix d'un écran
  marine: palette.marine,
  marineVague: '#1B4FA8',
  // marqueur de point noir sur la carte
  pointNoir: palette.marine,
  surPointNoir: palette.blanc,
  // prévention et recyclage : vert
  secondaire: palette.vert,
  secondairePlein: palette.vert,
  secondaireDoux: palette.vert50,
  // voiles blancs posés sur le marine ou le rouge
  voileClair: 'rgba(255, 255, 255, 0.12)',
  voileClairFort: 'rgba(255, 255, 255, 0.18)',
  contourClair: 'rgba(255, 255, 255, 0.7)',

  // récompenses (badges, podium)
  or: palette.orangeTexte,
  orDoux: palette.orange25,
  argent: palette.gris600,
  bronze: palette.orange,

  // surfaces : blanc, relevé de bleu ciel
  fond: '#EEF3FB',
  surface: palette.blanc,
  barre: palette.blanc,
  surfaceAlt: palette.ciel100,
  segmentActif: palette.blanc,
  bordure: '#E0E9F7',
  bordureForte: '#A9BEDF',

  // texte
  titre: palette.marine,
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

  // niveaux : vert → orange clair → orange → rouge, toujours avec une icône et un mot
  info: palette.marine,
  infoDoux: palette.ciel100,
  sure: palette.vert,
  sureDoux: palette.vert50,
  vigilance: palette.orangeTexte,
  vigilancePlein: palette.orangeClair,
  vigilanceDoux: palette.orange25,
  surVigilance: palette.encre,
  risque: palette.orange,
  risqueDoux: palette.orange50,
  danger: palette.rouge,
  dangerDoux: palette.rouge50,

  // graphiques : deux séries distinguables par les daltoniens
  serieEau: '#1F7BEA',
  serieCauses: palette.vert,

  // eau dessinée (illustrations)
  eauClaire: palette.cielVif,
  eauProfonde: '#1F7BEA',

  voile: 'rgba(11, 42, 76, 0.55)',
};

export type Couleurs = typeof clair;

/**
 * Version de nuit. Les couleurs de texte sont éclaircies pour garder
 * au moins 4,5:1 ; les niveaux restent vert, orange clair, orange, rouge.
 */
const nuit: Couleurs = {
  ...clair,
  primaire: '#8DBBFF',
  primaireFonce: '#D3E3FF',
  primairePresse: '#A9CBFF',
  primaireDoux: '#17315F',
  primaireTranche: '#4E7FBF',
  eauHaut: '#071A40',
  eauBas: '#12479B',
  choixEau: '#17629B',
  choixPointNoir: '#1D4B7A',
  primaireTresDoux: '#132F4A',
  secondairePresse: '#1F4A73',
  surPrimaire: '#081226',
  heros: '#0E2F6E',
  surHeros: '#FFFFFF',
  herosVague: '#184A9E',
  herosVoile: 'rgba(255, 255, 255, 0.1)',
  marine: '#17395A',
  marineVague: '#235A8C',
  pointNoir: '#E3EDF5',
  surPointNoir: '#0F2A43',
  secondaire: '#86D08B',
  secondairePlein: '#4CA653',
  secondaireDoux: '#17392A',
  or: '#FFD9A3',
  orDoux: '#3D2D16',
  argent: '#C3CFDA',
  bronze: '#FF9D66',
  fond: '#081226',
  surface: '#101E38',
  barre: '#1D315A',
  surfaceAlt: '#182A4B',
  segmentActif: '#2A4676',
  bordure: '#22365B',
  bordureForte: '#4A628F',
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
  info: '#8DBBFF',
  infoDoux: '#17315F',
  sure: '#86D08B',
  sureDoux: '#17392A',
  vigilance: '#FFD9A3',
  vigilanceDoux: '#3D2D16',
  risque: '#FF9D66',
  risqueDoux: '#46291D',
  danger: '#FF9C96',
  dangerDoux: '#47202A',
  serieEau: '#4C9BE0',
  serieCauses: '#3F9B46',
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
// Une seule famille, Plus Jakarta Sans : nette, ouverte, lisible en petit et en plein soleil
export const polices = {
  titre: 'PlusJakartaSans_800ExtraBold',
  titreDemi: 'PlusJakartaSans_700Bold',
  texte: 'PlusJakartaSans_500Medium',
  texteGras: 'PlusJakartaSans_700Bold',
};

export const typo = {
  affiche: { fontFamily: polices.titre, fontSize: 34, lineHeight: 42, letterSpacing: -0.8 },
  titre1: { fontFamily: polices.titre, fontSize: 27, lineHeight: 34, letterSpacing: -0.6 },
  titre2: { fontFamily: polices.titreDemi, fontSize: 21, lineHeight: 27, letterSpacing: -0.4 },
  titre3: { fontFamily: polices.titreDemi, fontSize: 17, lineHeight: 23, letterSpacing: -0.2 },
  corps: { fontFamily: polices.texte, fontSize: 16, lineHeight: 24 },
  corpsGras: { fontFamily: polices.texteGras, fontSize: 16, lineHeight: 24 },
  petit: { fontFamily: polices.texte, fontSize: 14, lineHeight: 20 },
  petitGras: { fontFamily: polices.texteGras, fontSize: 14, lineHeight: 20 },
  legende: { fontFamily: polices.texteGras, fontSize: 12, lineHeight: 16 },
  bouton: { fontFamily: polices.titreDemi, fontSize: 17, lineHeight: 23 },
  boutonPetit: { fontFamily: polices.titreDemi, fontSize: 15, lineHeight: 20 },
} as const;

export type VarianteTypo = keyof typeof typo;

// ---------- Espacements (rythme de 4 / 8) ----------
export const espace = { xxs: 2, xs: 4, s: 8, sm: 12, m: 16, l: 24, xl: 32, xxl: 48 };

// ---------- Rayons ----------
export const rayon = { s: 10, m: 16, l: 22, xl: 30, rond: 999 };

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
    shadowColor: '#0A2E73',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  moyenne: {
    shadowColor: '#0A2E73',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  forte: {
    shadowColor: '#0A2E73',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};

// ---------- Mouvement ----------
export const duree = { rapide: 120, normale: 200, lente: 320 };

/** Barre d'onglets flottante : les écrans laissent cette place en bas de leur contenu. */
export const barre = { hauteur: 68, marge: 12 };
export const placeBarre = (bas: number) => barre.hauteur + barre.marge * 2 + bas;
