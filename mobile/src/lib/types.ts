// Types alignés sur le contrat d'API (docs/api.md, branche main)

export type Role = 'CITOYEN' | 'SECOURISTE' | 'AUTORITE' | 'ADMIN' | 'PARTENAIRE';
export type NiveauInondation = 'FAIBLE' | 'MODERE' | 'ELEVE';
export type StatutSignalement = 'EN_ATTENTE' | 'CONFIRME' | 'REJETE' | 'RESOLU';
export type NiveauRisque = 'FAIBLE' | 'MODERE' | 'ELEVE' | 'TRES_ELEVE';
export type NiveauAlerte = 'INFO' | 'VIGILANCE' | 'RISQUE' | 'DANGER';
export type StatutSecours = 'EN_ATTENTE' | 'PRISE_EN_CHARGE' | 'TERMINEE' | 'ANNULEE';
export type MomentConseil = 'AVANT' | 'PENDANT' | 'APRES';

export interface Point {
  latitude: number;
  longitude: number;
}

export interface Utilisateur {
  id: string;
  nom: string;
  email: string;
  telephone: string | null;
  role: Role;
  commune: string | null;
  points: number;
  /** Personnage choisi, voir lib/personnage.ts */
  avatar?: string | null;
  createdAt: string;
  organisation?: Organisation | null;
  badges?: { id: string; periode: string; obtenuLe: string; badge: Badge }[];
}

export interface Session {
  accessToken: string;
  user: Utilisateur;
}

export interface Signalement extends Point {
  id: string;
  commune: string | null;
  niveau: NiveauInondation;
  statut: StatutSignalement;
  description: string;
  photoUrl: string | null;
  analyseIa: {
    // absents si l'IA n'a pu lire que la photo
    graviteEstimee?: NiveauInondation;
    credibilite?: number;
    resume?: string;
    besoinSecours: boolean;
    photo?: { inondee: boolean; niveau: NiveauInondation; confiance: number; resume: string; personnesEnDanger: boolean };
  } | null;
  auteur: { id: string; nom: string };
  _count: { confirmations: number };
  zone?: { nom: string; niveau: NiveauRisque } | null;
  createdAt: string;
}

export interface Alerte {
  id: string;
  titre: string;
  message: string;
  texteVocal: string | null;
  niveau: NiveauAlerte;
  type: 'PREVENTION' | 'INONDATION' | 'SECOURS';
  statut: 'BROUILLON' | 'PUBLIEE' | 'ARCHIVEE';
  origine: 'MANUELLE' | 'AUTOMATIQUE';
  commune: string | null;
  latitude: number | null;
  longitude: number | null;
  rayonKm: number | null;
  publieeLe: string | null;
  createdAt: string;
  distanceKm?: number | null;
  zone?: { nom: string; commune: string } | null;
}

export interface ZoneFeature {
  type: 'Feature';
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };
  properties: {
    id: string;
    code: string;
    nom: string;
    commune: string;
    niveau: NiveauRisque;
    score: number;
    estDemo: boolean;
  };
}

export interface DemandeSecours extends Point {
  id: string;
  nbPersonnes: number;
  description: string | null;
  telephone: string | null;
  statut: StatutSecours;
  createdAt: string;
  demandeur?: { nom: string; telephone: string | null };
  secouriste?: { nom: string; telephone?: string | null } | null;
}

export interface Conseil {
  id: string;
  titre: string;
  contenu: string;
  moment: MomentConseil;
}

export interface Badge {
  id: string;
  code: string;
  nom: string;
  description: string;
  icone: string | null;
}

export interface Classement {
  periode: string;
  classement: { rang: number; userId: string; nom: string; commune: string | null; score: number; avatar?: string | null; points?: number; badges?: string[] }[];
}

export interface Itineraire {
  description?: string;
  distanceMetres: number;
  dureeSecondes: number;
  polyline: string;
  sur: boolean;
  pointsInondesSurLeTrajet: Point[];
}

// ---------- Points noirs (causes d'inondation), partenaires, interventions ----------

export type TypeCause = 'CANIVEAU_BOUCHE' | 'ORDURES_CANAL' | 'CONSTRUCTION_BAS_FOND' | 'PONT_ABIME' | 'AUTRE';
export type PrioriteCause = 'BASSE' | 'MOYENNE' | 'HAUTE' | 'URGENTE';
export type StatutCause = 'A_VERIFIER' | 'VALIDE' | 'TRANSMIS' | 'EN_COURS' | 'TRAITE' | 'REJETE';
export type TypeOrganisation = 'MAIRIE' | 'ENTREPRISE_RECYCLAGE' | 'SERVICE_TECHNIQUE';
export type StatutIntervention = 'DEMANDEE' | 'EN_COURS' | 'PREUVE_ENVOYEE' | 'CLOTUREE' | 'REFUSEE';

export interface Organisation {
  id: string;
  nom: string;
  type: TypeOrganisation;
  commune?: string | null;
  actif?: boolean;
}

export interface Cause extends Point {
  id: string;
  type: TypeCause;
  description: string | null;
  photoUrl: string;
  commune: string | null;
  quartier: string | null;
  priorite: PrioriteCause;
  statut: StatutCause;
  organisation: Organisation | null;
  motifRejet?: string | null;
  clotureeLe: string | null;
  createdAt: string;
}

export interface Intervention {
  id: string;
  statut: StatutIntervention;
  organisation: Organisation;
  consigne?: string | null;
  motifRefus?: string | null;
  preuvePhotoUrl: string | null;
  commentaire: string | null;
  plastiqueKg: number | null;
  recetteFcfa?: number | null;
  demandeeLe: string;
  cause?: Cause;
}

/** Détail : certains champs n'arrivent que pour l'auteur, le partenaire ou l'autorité. */
export interface CauseDetail extends Cause {
  estAuteur: boolean;
  auteur?: { id: string; nom: string };
  zone?: { nom: string; niveau: NiveauRisque } | null;
  analyseIa?: {
    causeVisible: boolean;
    typeEstime: TypeCause;
    prioriteSuggeree: PrioriteCause;
    confiance: number;
    resume: string;
    personneIdentifiable: boolean;
  } | null;
  interventions: Intervention[];
  evenements: { id: string; statut: StatutCause; libelle: string; createdAt: string }[];
}

export interface BilanCauses {
  signales: number;
  aTraiter: number;
  enCours: number;
  traites: number;
  plastiqueKg: number;
  recetteFcfa: number;
}

export interface ResumeRapport {
  periode: { debut: string; fin: string; commune: string | null };
  communes: string[];
  totaux: {
    inondations: number;
    dangers: number;
    alertes: number;
    pointsNoirs: number;
    pointsNoirsTraites: number;
    pointsNoirsOuverts: number;
    plastiqueKg: number;
    recetteFcfa: number;
  };
  evolution: { mois: string; inondations: number; pointsNoirs: number }[];
  quartiers: { quartier: string; commune: string | null; inondations: number; dangers: number; pointsNoirsOuverts: number }[];
}

// ---------- Météo et situation d'un endroit ----------

export type Ciel = 'SOLEIL' | 'NUAGES' | 'COUVERT' | 'BRUME' | 'BRUINE' | 'PLUIE' | 'FORTE_PLUIE' | 'ORAGE';

export interface Meteo {
  maintenant: { temperature: number; ressenti: number; humidite: number; ventKmh: number; pluieMm: number; ciel: Ciel; jour: boolean; heure: string };
  heures: { heure: string; temperature: number; probabilite: number; pluieMm: number; ciel: Ciel; jour: boolean }[];
  jours: { date: string; ciel: Ciel; max: number; min: number; pluieMm: number; probabilite: number }[];
  pluie: { tombee24h: number; prevue6h: number };
  source: string;
}

export type NiveauSituation = 'CALME' | 'VIGILANCE' | 'RISQUE' | 'DANGER';

export interface Lieu extends Point {
  nom: string;
  detail: string;
}

/** Ce que l'on sait d'un endroit, maintenant. */
export interface Situation {
  niveau: NiveauSituation;
  titre: string;
  raison: string;
  lieu: { nom: string | null; detail: string | null };
  zone: { nom: string; commune: string; niveau: NiveauRisque; estDemo: boolean } | null;
  rayonM: number;
  signalements: (Signalement & { distanceKm: number })[];
  alertes: Alerte[];
  pointsNoirs: number;
  /** aJour faux : le flux est muet, « pas de vigilance » ne veut donc pas dire « pas de danger » */
  sodexam: { aJour: boolean; majLe: string | null; vigilances: { id: string; titre: string; message: string; niveau: NiveauAlerte; zones: string[]; expire: string | null }[] };
  station: { nom: string; source: string; pluieMm: number; periodeH: number; observeLe: string } | null;
  actualiseLe: string;
}

export interface MonBadge {
  code: string;
  nom: string;
  description: string;
  obtenuLe: string | null;
  fois: number;
  valeur: number;
  cible: number;
}
