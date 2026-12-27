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

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>('IA_URL');
    this.cle = config.get<string>('INTERNAL_API_KEY');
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

  discuter(body: { messages: { role: 'user' | 'assistant'; content: string }[] }) {
    return this.post<{ reponse: string; source: string }>('/chat', body, 60_000);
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
