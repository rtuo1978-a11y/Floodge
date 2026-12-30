import {
  Bridge,
  Building2,
  Car,
  CircleCheck,
  CircleExclamationPoint,
  CircleQuestionMark,
  Construction,
  Droplet,
  Droplets,
  Eye,
  Footprints,
  HardHat,
  Hourglass,
  Info,
  Landmark,
  OctagonExclamationPoint,
  Recycle,
  Send,
  ShieldCheck,
  Trash2,
  TriangleExclamationPoint,
  WavesHorizontal,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { couleurs, selonMode } from '../theme';
import type { Ciel, NiveauSituation, NiveauAlerte, NiveauInondation, NiveauRisque, PrioriteCause, StatutCause, StatutSecours, StatutSignalement, TypeCause, TypeOrganisation } from './types';

/** Un niveau est TOUJOURS affiché avec une icône et un texte, jamais par la couleur seule. */
export interface StyleNiveau {
  libelle: string;
  /** Texte et icône sur fond clair */
  couleur: string;
  doux: string;
  /** Aplat (marqueur, bandeau, bouton choisi), si différent de `couleur` : l'orange clair ne se lit pas en texte */
  plein?: string;
  /** Texte et icône posés sur l'aplat (blanc par défaut) */
  surPlein?: string;
  icone: LucideIcon;
}

export const aplat = (s: StyleNiveau) => ({ fond: s.plein ?? s.couleur, texte: s.surPlein ?? couleurs.surAplat });

// Les quatre crans de la charte : vert, orange clair, orange, rouge
const SUR = selonMode(() => ({ couleur: couleurs.sure, doux: couleurs.sureDoux }));
const ORANGE_CLAIR = selonMode(() => ({
  couleur: couleurs.vigilance,
  doux: couleurs.vigilanceDoux,
  plein: couleurs.vigilancePlein,
  surPlein: couleurs.surVigilance,
}));
const ORANGE = selonMode(() => ({ couleur: couleurs.risque, doux: couleurs.risqueDoux }));
const ROUGE = selonMode(() => ({ couleur: couleurs.danger, doux: couleurs.dangerDoux }));

export const NIVEAUX_INONDATION: Record<NiveauInondation, StyleNiveau & { aide: string }> = selonMode(() => ({
  FAIBLE: { libelle: 'Pieds mouillés', aide: "L'eau couvre les pieds, on passe encore", ...ORANGE_CLAIR, icone: Footprints },
  MODERE: { libelle: "Jusqu'aux genoux", aide: 'Les voitures ont du mal à passer', ...ORANGE, icone: Car },
  ELEVE: { libelle: 'Danger', aide: "Maisons envahies ou courant fort, ne pas passer", ...ROUGE, icone: WavesHorizontal },
}));

export const NIVEAUX_RISQUE: Record<NiveauRisque, StyleNiveau> = selonMode(() => ({
  FAIBLE: { libelle: 'Risque faible', ...SUR, icone: ShieldCheck },
  MODERE: { libelle: 'Risque modéré', ...ORANGE_CLAIR, icone: CircleExclamationPoint },
  ELEVE: { libelle: 'Risque élevé', ...ORANGE, icone: Droplet },
  TRES_ELEVE: { libelle: 'Risque très élevé', ...ROUGE, icone: OctagonExclamationPoint },
}));

export const NIVEAUX_ALERTE: Record<NiveauAlerte, StyleNiveau> = selonMode(() => ({
  INFO: { libelle: 'Information', couleur: couleurs.info, doux: couleurs.infoDoux, icone: Info },
  VIGILANCE: { libelle: 'Vigilance', ...ORANGE_CLAIR, icone: CircleExclamationPoint },
  RISQUE: { libelle: 'Risque élevé', ...ORANGE, icone: Droplet },
  DANGER: { libelle: 'Danger', ...ROUGE, icone: TriangleExclamationPoint },
}));

/** « Que se passe-t-il ici ? » */
export const NIVEAUX_SITUATION: Record<NiveauSituation, StyleNiveau> = selonMode(() => ({
  CALME: { libelle: 'Calme', ...SUR, icone: ShieldCheck },
  VIGILANCE: { libelle: 'Vigilance', ...ORANGE_CLAIR, icone: CircleExclamationPoint },
  RISQUE: { libelle: 'À éviter', ...ORANGE, icone: Droplets },
  DANGER: { libelle: 'Danger', ...ROUGE, icone: TriangleExclamationPoint },
}));

export const CIELS: Record<Ciel, string> = {
  SOLEIL: 'Ciel dégagé',
  NUAGES: 'Quelques nuages',
  COUVERT: 'Couvert',
  BRUME: 'Brume',
  BRUINE: 'Bruine',
  PLUIE: 'Pluie',
  FORTE_PLUIE: 'Forte pluie',
  ORAGE: 'Orage',
};

const JOURS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
// La Côte d'Ivoire est à l'heure universelle toute l'année
export const heureAbidjan = (iso: string) => `${new Date(iso).getUTCHours()} h`;
export const jourCourt = (iso: string, i: number) => (i === 0 ? 'Auj.' : JOURS[new Date(iso).getUTCDay()]);

/** Du plus grave au moins grave : ordre des listes et du bandeau d'alerte. */
export const ORDRE_ALERTES: NiveauAlerte[] = ['DANGER', 'RISQUE', 'VIGILANCE', 'INFO'];

export const TYPES_CAUSE: Record<TypeCause, { libelle: string; aide: string; icone: LucideIcon }> = {
  CANIVEAU_BOUCHE: { libelle: 'Caniveau bouché', aide: "L'eau ne s'écoule plus", icone: Droplets },
  ORDURES_CANAL: { libelle: 'Ordures dans un canal', aide: 'Plastique, gravats, déchets', icone: Trash2 },
  CONSTRUCTION_BAS_FOND: { libelle: 'Construction en bas-fond', aide: "Elle barre le passage de l'eau", icone: Building2 },
  PONT_ABIME: { libelle: 'Pont abîmé', aide: 'Pont ou dalot fragilisé', icone: Bridge },
  AUTRE: { libelle: 'Autre cause', aide: 'Décrivez-la en quelques mots', icone: CircleQuestionMark },
};

export const PRIORITES: Record<PrioriteCause, StyleNiveau> = selonMode(() => ({
  BASSE: { libelle: 'Basse', couleur: couleurs.texteSecondaire, doux: couleurs.surfaceAlt, icone: Info },
  MOYENNE: { libelle: 'Moyenne', ...ORANGE_CLAIR, icone: CircleExclamationPoint },
  HAUTE: { libelle: 'Haute', ...ORANGE, icone: TriangleExclamationPoint },
  URGENTE: { libelle: 'Urgente', ...ROUGE, icone: OctagonExclamationPoint },
}));

export const STATUTS_CAUSE: Record<StatutCause, StyleNiveau> = selonMode(() => ({
  A_VERIFIER: { libelle: 'En vérification', couleur: couleurs.texteSecondaire, doux: couleurs.surfaceAlt, icone: Hourglass },
  VALIDE: { libelle: 'Vérifié', couleur: couleurs.primaire, doux: couleurs.primaireDoux, icone: Eye },
  TRANSMIS: { libelle: 'Transmis', couleur: couleurs.primaireFonce, doux: couleurs.primaireDoux, icone: Send },
  EN_COURS: { libelle: 'Intervention en cours', ...ORANGE, icone: Construction },
  TRAITE: { libelle: 'Traité', couleur: couleurs.succes, doux: couleurs.succesDoux, icone: CircleCheck },
  REJETE: { libelle: 'Non retenu', couleur: couleurs.texteSecondaire, doux: couleurs.surfaceAlt, icone: X },
}));

export const TYPES_ORGANISATION: Record<TypeOrganisation, { libelle: string; icone: LucideIcon }> = {
  MAIRIE: { libelle: 'Mairie', icone: Landmark },
  ENTREPRISE_RECYCLAGE: { libelle: 'Entreprise de recyclage', icone: Recycle },
  SERVICE_TECHNIQUE: { libelle: 'Service technique', icone: HardHat },
};

export const lieuCause = (c: { quartier: string | null; commune: string | null }) =>
  [c.quartier, c.commune].filter(Boolean).join(', ') || 'Lieu non précisé';

export const nombre = (n: number) => Math.round(n).toLocaleString('fr-FR');

export const STATUTS_SIGNALEMENT: Record<StatutSignalement, StyleNiveau> = selonMode(() => ({
  EN_ATTENTE: { libelle: 'En vérification', couleur: couleurs.texteSecondaire, doux: couleurs.surfaceAlt, icone: Hourglass },
  CONFIRME: { libelle: 'Confirmé', couleur: couleurs.succes, doux: couleurs.succesDoux, icone: CircleCheck },
  REJETE: { libelle: 'Rejeté', couleur: couleurs.erreur, doux: couleurs.erreurDoux, icone: X },
  RESOLU: { libelle: 'Résolu', couleur: couleurs.primaire, doux: couleurs.primaireDoux, icone: ShieldCheck },
}));

export const STATUTS_SECOURS: Record<StatutSecours, StyleNiveau> = selonMode(() => ({
  EN_ATTENTE: { libelle: 'En attente', ...ROUGE, icone: Hourglass },
  PRISE_EN_CHARGE: { libelle: 'Secours en route', ...ORANGE, icone: Car },
  TERMINEE: { libelle: 'Terminée', couleur: couleurs.succes, doux: couleurs.succesDoux, icone: CircleCheck },
  ANNULEE: { libelle: 'Annulée', couleur: couleurs.texteSecondaire, doux: couleurs.surfaceAlt, icone: X },
}));

/** « à l'instant », « il y a 5 min », « il y a 2 h », « le 20/11 à 14:05 » */
export function ilYa(dateIso: string) {
  const minutes = Math.round((Date.now() - new Date(dateIso).getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60) return `il y a ${Math.round(minutes / 60)} h`;
  const d = new Date(dateIso);
  const deux = (n: number) => String(n).padStart(2, '0');
  return `le ${deux(d.getDate())}/${deux(d.getMonth() + 1)} à ${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

export function duree(secondes: number) {
  const min = Math.round(secondes / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}

export function distance(km: number | null | undefined) {
  if (km == null) return null;
  return km < 1 ? `à ${Math.round(km * 1000)} m` : `à ${km.toLocaleString('fr-FR')} km`;
}

export const rang = (n: number) => (n === 1 ? '1er' : `${n}e`);
