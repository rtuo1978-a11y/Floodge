import type { NiveauInondation, Point, Signalement } from './types';

/** Calculs du mode conduite (sans réseau ni affichage). */
const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function metres(a: Point, b: Point): number {
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Direction de a vers b, en degrés (0 = nord, 90 = est). */
export function cap(a: Point, b: Point): number {
  const dLng = rad(b.longitude - a.longitude);
  const y = Math.sin(dLng) * Math.cos(rad(b.latitude));
  const x = Math.cos(rad(a.latitude)) * Math.sin(rad(b.latitude)) - Math.sin(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Écart entre deux directions, de 0 à 180. */
export const ecart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Distance d'un point à une ligne brisée (projection plane, suffisante à l'échelle d'une ville). */
export function metresDuTrajet(p: Point, trajet: Point[]): number {
  if (!trajet.length) return Infinity;
  const kx = Math.cos(rad(p.latitude)) * rad(1) * R;
  const ky = rad(1) * R;
  const plan = trajet.map((t) => [(t.longitude - p.longitude) * kx, (t.latitude - p.latitude) * ky]);
  let min = Math.hypot(plan[0][0], plan[0][1]);
  for (let i = 1; i < plan.length; i++) {
    const [ax, ay] = plan[i - 1];
    const [dx, dy] = [plan[i][0] - ax, plan[i][1] - ay];
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return min;
}

export const PORTEE_M = 1500; // au-delà, on n'en parle pas au conducteur
const ANGLE_DEVANT = 60;
const TOUT_PRES_M = 150; // si près que la direction ne compte plus
export const MARGE_TRAJET_M = 150; // même marge que le service cartographie

export interface EauDevant {
  signalement: Pick<Signalement, 'id' | 'niveau'> & Point;
  metres: number;
}

/**
 * L'eau la plus proche qui concerne le conducteur : sur son trajet s'il en a un, sinon devant lui.
 * Sans direction connue (à l'arrêt), on regarde tout autour.
 */
export function eauDevant(
  ici: Point,
  direction: number | null,
  eaux: (Pick<Signalement, 'id' | 'statut'> & { niveau: NiveauInondation } & Point)[],
  trajet: Point[],
): EauDevant | null {
  let plus: EauDevant | null = null;
  for (const e of eaux) {
    if (e.statut === 'REJETE' || e.statut === 'RESOLU') continue;
    const d = metres(ici, e);
    if (d > PORTEE_M || (plus && d >= plus.metres)) continue;
    const devant = d <= TOUT_PRES_M || direction === null || ecart(cap(ici, e), direction) <= ANGLE_DEVANT;
    const surTrajet = !trajet.length || metresDuTrajet(e, trajet) <= MARGE_TRAJET_M;
    if (devant && surTrajet) plus = { signalement: e, metres: d };
  }
  return plus;
}

/** 340 → « 350 m » ; 1240 → « 1,2 km ». Arrondi : un conducteur n'a pas besoin du mètre près. */
export function distanceRoute(m: number) {
  return m < 975 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
