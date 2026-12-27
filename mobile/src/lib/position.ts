import * as Location from 'expo-location';
import type { Point } from './types';

/** Centre d'Abidjan, utilisé si la position n'est pas disponible. */
export const ABIDJAN: Point = { latitude: 5.345, longitude: -4.01 };

let connue: Point | null = null;
/** Dernière position obtenue depuis l'ouverture de l'app, sans attendre le GPS. */
export const positionConnue = () => connue;

const point = (p: Location.LocationObject): Point => ({ latitude: p.coords.latitude, longitude: p.coords.longitude });
/** `null` si la réponse n'arrive pas à temps : un GPS muet ne doit jamais bloquer un écran. */
const auPlus = <T,>(ms: number, p: Promise<T>): Promise<T | null> =>
  Promise.race([p, new Promise<null>((fin) => setTimeout(() => fin(null), ms))]);

/** Position GPS actuelle (demande l'autorisation si besoin). null si refusée ou introuvable. */
export async function positionActuelle(): Promise<Point | null> {
  const droit = await auPlus(30_000, Location.requestForegroundPermissionsAsync());
  if (droit?.status !== 'granted') return null;
  const gps = await auPlus(12_000, Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null));
  // Sans réponse du GPS : la dernière position du téléphone, si elle a moins de 10 minutes
  const p = gps ?? (await auPlus(3_000, Location.getLastKnownPositionAsync({ maxAge: 600_000 }).catch(() => null)));
  if (p) connue = point(p);
  return p ? point(p) : null;
}

/** Décode une polyline Google (itinéraires). */
export function decoderPolyline(encodee: string): Point[] {
  const points: Point[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const suivant = () => {
    let resultat = 0;
    let decalage = 0;
    let octet: number;
    do {
      octet = encodee.charCodeAt(index++) - 63;
      resultat |= (octet & 0x1f) << decalage;
      decalage += 5;
    } while (octet >= 0x20);
    return resultat & 1 ? ~(resultat >> 1) : resultat >> 1;
  };
  while (index < encodee.length) {
    lat += suivant();
    lng += suivant();
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}
