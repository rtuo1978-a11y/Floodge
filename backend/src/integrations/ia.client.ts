import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AnalyseSignalement {
  graviteEstimee: 'FAIBLE' | 'MODERE' | 'ELEVE';
  credibilite: number; // 0 → 1
  resume: string;
  motsCles: string[];
  besoinSecours: boolean;
  source: 'ollama' | 'regles';
}

export interface AnalysePhoto {
  inondee: boolean;
  niveau: 'FAIBLE' | 'MODERE' | 'ELEVE';
  confiance: number; // 0 → 1 ; 0 = l'IA n'a pas pu regarder la photo
  resume: string;
  personnesEnDanger: boolean;
  source: 'ollama' | 'regles';
}

export interface AnalyseCause {
  causeVisible: boolean;
  typeEstime: string;
  prioriteSuggeree: string;
  confiance: number;
  resume: string;
  /** Un visage ou une plaque est reconnaissable : à vérifier avant de rendre la photo publique */
  personneIdentifiable: boolean;
  source: 'ollama' | 'regles';
}

export interface Photo {
  contenu: Buffer;
  type: string;
}

const CONSIGNE = `Tu es l'assistant de FlowManage, une application de prévention des inondations en Côte d'Ivoire.
Réponds en français simple, en 2 à 4 phrases courtes, sans liste ni mise en forme : la réponse peut être lue à voix haute.
Donne d'abord l'action à faire. Parle seulement d'inondations, de sécurité, d'hygiène après une inondation et de l'application ; sinon, dis-le gentiment.
Ne conseille jamais de traverser l'eau ni de toucher l'électricité les pieds dans l'eau.
Numéros : sapeurs-pompiers 180, SAMU 185, police 110, 111 ou 170. N'en donne aucun autre.
N'invente ni alerte, ni météo, ni lieu d'accueil : utilise seulement les alertes ci-dessous, et dis quand tu ne sais pas.
L'application permet de signaler une inondation ou un point noir (caniveau bouché, ordures) avec une photo, de voir la carte, et d'envoyer sa position aux secours avec le bouton Urgence.`;

/**
 * Client du service IA (dossier ia/, FastAPI + Ollama).
 * Toutes les méthodes renvoient null si le service est indisponible :
 * l'application continue de fonctionner sans IA.
 */
@Injectable()
export class IaClient {
  private readonly logger = new Logger(IaClient.name);
  private readonly baseUrl: string | undefined;
  private readonly cle: string | undefined;
  /** IA hébergée compatible OpenAI (ex. Groq) : facultative, seulement pour discuter */
  private readonly hebergee: { url: string; cle: string; modele: string } | null;

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>('IA_URL');
    this.cle = config.get<string>('INTERNAL_API_KEY');
    const cle = config.get<string>('IA_CHAT_CLE')?.trim();
    this.hebergee = cle
      ? {
          cle,
          url: config.get<string>('IA_CHAT_URL') || 'https://api.groq.com/openai/v1',
          modele: config.get<string>('IA_CHAT_MODELE') || 'openai/gpt-oss-120b',
        }
      : null;
  }

  analyserSignalement(body: { description: string; niveau: string; commune?: string | null }) {
    return this.post<AnalyseSignalement>('/analyse-signalement', body, 30_000);
  }

  /** Y a-t-il de l'eau sur la photo, et à quel niveau ? */
  analyserPhoto(photo: Photo) {
    return this.envoyer<AnalysePhoto>('/analyse-photo', this.formulaire(photo), 90_000);
  }

  /** La photo montre-t-elle bien un caniveau bouché, des ordures… ? */
  analyserCause(photo: Photo, type: string, description?: string | null) {
    const form = this.formulaire(photo);
    form.append('type', type);
    if (description) form.append('description', description);
    return this.envoyer<AnalyseCause>('/analyse-cause', form, 90_000);
  }

  texteVocal(body: { titre: string; message: string; niveau: string; commune?: string | null }) {
    return this.post<{ texte: string }>('/texte-vocal', body, 30_000);
  }

  conseils(body: { situation: string; commune?: string | null; niveauRisque?: string | null }) {
    return this.post<{ conseils: string[]; source: string }>('/conseils', body, 60_000);
  }

  /** Ollama d'abord (dossier ia/), puis l'IA hébergée si une clé est configurée. `contexte` : alertes en cours. */
  async discuter(body: { messages: { role: 'user' | 'assistant'; content: string }[] }, contexte = '') {
    return (await this.post<{ reponse: string; source: string }>('/chat', body, 60_000)) ?? this.discuterHebergee(body.messages, contexte);
  }

  private async discuterHebergee(messages: { role: 'user' | 'assistant'; content: string }[], contexte: string) {
    if (!this.hebergee) return null;
    const { url, cle, modele } = this.hebergee;
    try {
      const res = await fetch(`${url}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${cle}` },
        body: JSON.stringify({
          model: modele,
          temperature: 0.3,
          max_completion_tokens: 800,
          messages: [{ role: 'system', content: `${CONSIGNE}\n\n${contexte}` }, ...messages],
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const donnees = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const reponse = donnees.choices?.[0]?.message?.content?.replace(/[*_#`]/g, '').trim();
      return reponse ? { reponse, source: 'ia' } : null;
    } catch (e) {
      this.logger.warn(`IA hébergée indisponible : ${(e as Error).message}`);
      return null;
    }
  }

  private formulaire(photo: Photo) {
    const form = new FormData();
    form.append('photo', new Blob([new Uint8Array(photo.contenu)], { type: photo.type }), 'photo');
    return form;
  }

  private post<T>(chemin: string, body: unknown, timeoutMs: number) {
    return this.envoyer<T>(chemin, JSON.stringify(body), timeoutMs);
  }

  private async envoyer<T>(chemin: string, body: string | FormData, timeoutMs: number): Promise<T | null> {
    if (!this.baseUrl) return null;
    try {
      const res = await fetch(`${this.baseUrl}${chemin}`, {
        method: 'POST',
        headers: {
          ...(typeof body === 'string' ? { 'content-type': 'application/json' } : {}),
          'x-api-key': this.cle ?? '',
        },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (e) {
      this.logger.warn(`Service IA indisponible (${chemin}) : ${(e as Error).message}`);
      return null;
    }
  }
}
