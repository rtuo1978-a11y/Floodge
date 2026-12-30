import type { Point } from '../common/geo.js';
import type { NiveauAlerte } from '../generated/prisma/enums.js';

/**
 * Lecture du flux d'alertes officiel de la SODEXAM (fonctions pures, testées dans sodexam.spec.ts).
 * Format CAP, adresse publiée au registre de l'Organisation météorologique mondiale :
 * https://alertingauthority.wmo.int/authorities.php?recId=38
 */
export const FLUX_SODEXAM = 'https://cap-sources.s3.amazonaws.com/ci-sodexam-fr/rss.xml';

export interface VigilanceSodexam {
  id: string;
  titre: string;
  message: string;
  niveau: NiveauAlerte;
  zones: string[];
  polygones: Point[][];
  debut: string | null;
  expire: string | null;
}

const NIVEAUX: Record<string, NiveauAlerte> = { extreme: 'DANGER', severe: 'RISQUE', moderate: 'VIGILANCE' };

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const propre = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (tout, d, h, nom) =>
      d ? String.fromCodePoint(Number(d)) : h ? String.fromCodePoint(parseInt(h, 16)) : (ENTITES[nom] ?? tout),
    )
    .trim();

/** Contenu de toutes les balises <nom>, avec ou sans préfixe (cap:nom). */
const balises = (xml: string, nom: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${nom}>`, 'gi'))].map((m) => m[1]);
const balise = (xml: string, nom: string) => propre(balises(xml, nom)[0] ?? '');

/** Liens des alertes du flux. On ne suit que le domaine du flux : rien d'autre n'a à être téléchargé. */
export function liensDuFlux(rss: string): string[] {
  const hote = new URL(FLUX_SODEXAM).host;
  return balises(rss, 'item')
    .map((i) => balise(i, 'link'))
    .filter((l) => {
      try {
        const u = new URL(l);
        return u.protocol === 'https:' && u.host === hote;
      } catch {
        return false;
      }
    })
    .slice(0, 20);
}

const date = (s: string) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : null);

/** Dernière mise à jour annoncée par le flux. */
export const dateDuFlux = (rss: string) => date(balise(rss, 'lastBuildDate') || balise(rss, 'pubDate'));

/** Un message CAP → une vigilance, ou null si elle est terminée, annulée ou de test. */
export function lireCap(xml: string, maintenant = new Date()): VigilanceSodexam | null {
  if (balise(xml, 'status').toLowerCase() !== 'actual' || balise(xml, 'msgType').toLowerCase() === 'cancel') return null;
  const infos = balises(xml, 'info');
  const info = infos.find((i) => balise(i, 'language').toLowerCase().startsWith('fr')) ?? infos[0];
  if (!info) return null;
  const expire = date(balise(info, 'expires'));
  // Sans date de fin, une vieille alerte resterait affichée pour toujours : 24 h au plus
  const fin = expire ? Date.parse(expire) : Date.parse(balise(xml, 'sent')) + 24 * 3_600_000;
  if (!(fin > maintenant.getTime())) return null;
  const zones = balises(info, 'area');
  return {
    id: balise(xml, 'identifier'),
    titre: balise(info, 'headline') || balise(info, 'event') || 'Vigilance météo',
    message: [balise(info, 'description'), balise(info, 'instruction')].filter(Boolean).join(' '),
    niveau: NIVEAUX[balise(info, 'severity').toLowerCase()] ?? 'INFO',
    zones: zones.map((z) => balise(z, 'areaDesc')).filter(Boolean),
    polygones: zones
      .flatMap((z) => balises(z, 'polygon'))
      .map((p) =>
        propre(p)
          .split(/\s+/)
          .map((c) => c.split(',').map(Number))
          .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b))
          .map(([latitude, longitude]) => ({ latitude, longitude })),
      )
      .filter((p) => p.length > 2),
    debut: date(balise(info, 'onset') || balise(info, 'effective') || balise(xml, 'sent')),
    expire,
  };
}
