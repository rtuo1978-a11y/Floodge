import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const TYPES_AUTORISES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Chemin de nos photos : dossier/date/uuid.ext (rien d'autre n'est lu ni accepté). */
const CHEMIN_PHOTO = /^(signalements|causes)\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

/**
 * Stockage des photos de signalement.
 *  - Supabase Storage si SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont définis (bucket public "photos")
 *  - sinon dossier local ./uploads (développement)
 */
@Injectable()
export class StockageService {
  private readonly logger = new Logger(StockageService.name);
  private readonly supabase: SupabaseClient | null;
  private readonly bucket: string;
  private readonly urlPublique: string;

  constructor(config: ConfigService) {
    const url = config.get<string>('SUPABASE_URL');
    const cle = config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    this.supabase = url && cle ? createClient(url, cle) : null;
    this.bucket = config.get<string>('SUPABASE_BUCKET') ?? 'photos';
    this.urlPublique = config.get<string>('PUBLIC_URL') ?? config.get<string>('RENDER_EXTERNAL_URL') ?? `http://localhost:${config.get('PORT') ?? 3000}`;
    if (!this.supabase) this.logger.warn('Supabase Storage non configuré : photos enregistrées dans ./uploads');
  }

  async enregistrerPhoto(
    fichier: { buffer: Buffer; mimetype: string; size: number },
    dossier: 'signalements' | 'causes' = 'signalements',
  ): Promise<string> {
    const ext = TYPES_AUTORISES[fichier.mimetype];
    if (!ext) throw new BadRequestException('Format accepté : JPEG, PNG ou WebP');
    if (fichier.size > 8 * 1024 * 1024) throw new BadRequestException('Photo trop lourde (8 Mo maximum)');

    const nom = `${dossier}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;

    if (this.supabase) {
      const { error } = await this.supabase.storage
        .from(this.bucket)
        .upload(nom, fichier.buffer, { contentType: fichier.mimetype });
      if (error) throw new BadRequestException(`Envoi de la photo impossible : ${error.message}`);
      return this.supabase.storage.from(this.bucket).getPublicUrl(nom).data.publicUrl;
    }

    const chemin = join(process.cwd(), 'uploads', nom);
    await mkdir(join(chemin, '..'), { recursive: true });
    await writeFile(chemin, fichier.buffer);
    return `${this.urlPublique}/uploads/${nom}`;
  }

  /** Refuse une photo hébergée ailleurs : le serveur ne doit jamais télécharger une adresse choisie par un utilisateur. */
  exigerPhotoInterne(url: string) {
    if (!this.cheminInterne(url)) throw new BadRequestException("Photo inconnue : envoyez-la d'abord par la route /photo");
  }

  /** Contenu d'une de nos photos (pour l'analyse IA). null si elle est introuvable. */
  async lirePhoto(url: string): Promise<{ contenu: Buffer; type: string } | null> {
    const nom = this.cheminInterne(url);
    if (!nom) return null;
    const ext = nom.split('.').pop()!;
    const type = Object.entries(TYPES_AUTORISES).find(([, e]) => e === ext)![0];
    if (this.supabase) {
      const { data } = await this.supabase.storage.from(this.bucket).download(nom);
      return data ? { contenu: Buffer.from(await data.arrayBuffer()), type } : null;
    }
    const contenu = await readFile(join(process.cwd(), 'uploads', nom)).catch(() => null);
    return contenu ? { contenu, type } : null;
  }

  private cheminInterne(url: string): string | null {
    const base = this.supabase
      ? this.supabase.storage.from(this.bucket).getPublicUrl('').data.publicUrl.replace(/\/*$/, '/')
      : `${this.urlPublique}/uploads/`;
    if (!url.startsWith(base)) return null;
    const nom = url.slice(base.length);
    return CHEMIN_PHOTO.test(nom) ? nom : null;
  }
}
