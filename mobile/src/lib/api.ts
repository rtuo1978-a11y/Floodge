import { Platform } from 'react-native';
import type {
  Alerte,
  BilanCauses,
  Cause,
  CauseDetail,
  Classement,
  Conseil,
  DemandeSecours,
  Intervention,
  Lieu,
  Meteo,
  MonBadge,
  Situation,
  Itineraire,
  MomentConseil,
  NiveauInondation,
  Organisation,
  Point,
  PrioriteCause,
  ResumeRapport,
  Session,
  Signalement,
  StatutCause,
  StatutSecours,
  TypeCause,
  Utilisateur,
  ZoneFeature,
} from './types';

/**
 * Adresse de l'API (fichier .env) : sur un vrai téléphone, utiliser l'IP de l'ordinateur
 * sur le Wi-Fi, ex. EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

let jeton: string | null = null;
export const definirJeton = (t: string | null) => {
  jeton = t;
};

export const enTeteJeton = (): Record<string, string> => (jeton ? { authorization: `Bearer ${jeton}` } : {});

export class ErreurApi extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function requete<T>(chemin: string, options: { method?: string; body?: unknown; form?: FormData } = {}) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${chemin}`, {
      method: options.method ?? (options.body || options.form ? 'POST' : 'GET'),
      headers: {
        ...(options.body ? { 'content-type': 'application/json' } : {}),
        ...(jeton ? { authorization: `Bearer ${jeton}` } : {}),
      },
      body: options.form ?? (options.body ? JSON.stringify(options.body) : undefined),
    });
  } catch {
    throw new ErreurApi('Serveur injoignable. Vérifiez votre connexion internet.', 0);
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message = Array.isArray(json?.message) ? json.message[0] : json?.message;
    throw new ErreurApi(message ?? `Erreur ${res.status}`, res.status);
  }
  return json as T;
}

export const qs = (params: Record<string, string | number | undefined | null>) => {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return p.length ? `?${p.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}` : '';
};

async function envoyerPhoto(chemin: string, uri: string, mimeType: string) {
  const form = new FormData();
  const name = `photo.${mimeType.split('/')[1] ?? 'jpg'}`;
  if (Platform.OS === 'web') {
    form.append('photo', await (await fetch(uri)).blob(), name);
  } else {
    // Format attendu par React Native pour un fichier dans FormData
    form.append('photo', { uri, name, type: mimeType } as unknown as Blob);
  }
  return requete<{ url: string }>(chemin, { form });
}

export interface NouvelleCause extends Point {
  type: TypeCause;
  photoUrl: string;
  description?: string;
  commune?: string;
  quartier?: string;
}

export const api = {
  // Auth et profil
  connexion: (email: string, motDePasse: string) => requete<Session>('/auth/connexion', { body: { email, motDePasse } }),
  inscription: (d: { nom: string; email: string; motDePasse: string; telephone?: string; commune?: string }) =>
    requete<Session>('/auth/inscription', { body: d }),
  moi: () => requete<Utilisateur>('/utilisateurs/moi'),
  majProfil: (d: Partial<Pick<Utilisateur, 'nom' | 'telephone' | 'commune' | 'avatar'>> & { pushToken?: string } & Partial<Point>) =>
    requete<Utilisateur>('/utilisateurs/moi', { method: 'PATCH', body: d }),

  // Signalements
  envoyerPhoto: (uri: string, mimeType = 'image/jpeg') => envoyerPhoto('/signalements/photo', uri, mimeType),
  signaler: (d: Point & { niveau: NiveauInondation; description?: string; photoUrl?: string }) =>
    requete<Signalement>('/signalements', { body: d }),
  signalements: (f: { heures?: number; statut?: string } = {}) => requete<Signalement[]>(`/signalements${qs(f)}`),
  mesSignalements: () => requete<Signalement[]>('/signalements/miens'),
  signalement: (id: string) => requete<Signalement>(`/signalements/${id}`),
  confirmer: (id: string) => requete<Signalement>(`/signalements/${id}/confirmer`, { method: 'POST' }),
  changerStatutSignalement: (id: string, statut: 'CONFIRME' | 'REJETE' | 'RESOLU') =>
    requete<Signalement>(`/signalements/${id}/statut`, { method: 'PATCH', body: { statut } }),

  // Points noirs
  envoyerPhotoCause: (uri: string, mimeType = 'image/jpeg') => envoyerPhoto('/causes/photo', uri, mimeType),
  signalerCause: (d: NouvelleCause) => requete<Cause>('/causes', { body: d }),
  causes: (f: { type?: TypeCause; statut?: StatutCause } = {}) => requete<Cause[]>(`/causes${qs(f)}`),
  mesCauses: () => requete<Cause[]>('/causes/miennes'),
  cause: (id: string) => requete<CauseDetail>(`/causes/${id}`),
  bilanCauses: () => requete<BilanCauses>('/causes/bilan'),
  causesGestion: () => requete<(Cause & { interventions: Intervention[] })[]>('/causes/gestion'),
  modererCause: (id: string, d: { decision: 'VALIDE' | 'REJETE'; priorite?: PrioriteCause; motif?: string }) =>
    requete<CauseDetail>(`/causes/${id}/moderation`, { method: 'PATCH', body: d }),
  transmettreCause: (id: string, d: { organisationId: string; consigne?: string }) =>
    requete<CauseDetail>(`/causes/${id}/transmettre`, { body: d }),
  cloturerCause: (id: string) => requete<CauseDetail>(`/causes/${id}/cloturer`, { method: 'PATCH' }),

  // Tableau de bord de la mairie
  rapport: (f: { debut?: string; fin?: string; commune?: string }) => requete<ResumeRapport>(`/rapports${qs(f)}`),

  // Partenaires et interventions
  organisations: () => requete<Organisation[]>('/organisations'),
  interventions: () => requete<(Intervention & { cause: Cause })[]>('/interventions'),
  commencerIntervention: (id: string) => requete<Intervention>(`/interventions/${id}/commencer`, { method: 'PATCH' }),
  refuserIntervention: (id: string, motif: string) =>
    requete<Intervention>(`/interventions/${id}/refuser`, { method: 'PATCH', body: { motif } }),
  prouverIntervention: (id: string, d: { photoUrl?: string; commentaire?: string; plastiqueKg?: number; recetteFcfa?: number }) =>
    requete<Intervention>(`/interventions/${id}/preuve`, { body: d }),
  renvoyerIntervention: (id: string, motif: string) =>
    requete<Intervention>(`/interventions/${id}/renvoyer`, { method: 'PATCH', body: { motif } }),

  // Alertes
  alertes: (p?: Partial<Point>) => requete<Alerte[]>(`/alertes${qs({ lat: p?.latitude, lng: p?.longitude })}`),
  brouillons: () => requete<Alerte[]>('/alertes/brouillons'),
  publierAlerte: (id: string) => requete<Alerte & { destinataires: number }>(`/alertes/${id}/publier`, { method: 'PATCH' }),
  archiverAlerte: (id: string) => requete<Alerte>(`/alertes/${id}/archiver`, { method: 'PATCH' }),

  // Secours
  sos: (d: Point & { nbPersonnes?: number; description?: string; telephone?: string }) => requete<DemandeSecours>('/secours', { body: d }),
  mesDemandesSecours: () => requete<DemandeSecours[]>('/secours/miennes'),
  demandesSecours: () => requete<DemandeSecours[]>('/secours'),
  majSecours: (id: string, statut: StatutSecours) => requete<DemandeSecours>(`/secours/${id}`, { method: 'PATCH', body: { statut } }),

  // Carte
  localiser: (p: Point) => requete<{ commune: string | null }>(`/carte/localiser${qs({ latitude: p.latitude, longitude: p.longitude })}`),
  zones: () => requete<{ type: 'FeatureCollection'; features: ZoneFeature[] }>('/zones'),
  itineraireSur: (origine: Point, destination: Point, mode: 'driving' | 'walking' = 'driving') =>
    requete<{ itineraires: Itineraire[]; recommande: Itineraire | null; avertissement: string | null }>('/carte/itineraire-sur', {
      body: { origine, destination, mode },
    }),

  // Conseils et IA
  conseils: (moment?: MomentConseil) => requete<Conseil[]>(`/conseils${qs({ moment })}`),
  conseilsPersonnalises: (situation: string, commune?: string | null) =>
    requete<{ conseils: string[]; source: string }>('/conseils/personnalises', {
      body: { situation, commune: commune ?? undefined },
    }),
  discuter: (messages: { role: 'user' | 'assistant'; content: string }[]) =>
    requete<{ reponse: string; source: string }>('/ia/chat', { body: { messages } }),

  // Météo et endroits
  meteo: (p: Point) => requete<Meteo>(`/meteo${qs({ latitude: p.latitude, longitude: p.longitude })}`),
  situation: (p: Point) => requete<Situation>(`/lieux/situation${qs({ latitude: p.latitude, longitude: p.longitude })}`),
  /** `rapide` pendant la frappe : quartiers de FlowManage seulement */
  chercherLieu: (q: string, rapide = false) => requete<Lieu[]>(`/lieux${qs({ q, rapide: rapide ? 1 : undefined })}`),

  // Badges
  mesBadges: () => requete<MonBadge[]>('/badges/miens'),
  classement: () => requete<Classement>('/classement'),
};
