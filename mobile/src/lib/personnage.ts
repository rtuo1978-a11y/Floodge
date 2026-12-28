/** Personnage de chaque utilisateur : un visage choisi, et une tenue qui évolue avec les points. */
export interface Traits {
  peau: number;
  coiffure: number;
  accessoire: number;
  haut: number;
}
export const NB = { peau: 5, coiffure: 8, accessoire: 4, haut: 4 } as const;

export const GRADES = [
  { points: 0, nom: 'Nouveau voisin', tenue: 'Tenue de tous les jours' },
  { points: 10, nom: 'Éclaireur', tenue: 'Ciré de pluie' },
  { points: 50, nom: 'Gardien', tenue: 'Gilet orange' },
  { points: 120, nom: 'Protecteur', tenue: 'Casque et gilet' },
  { points: 250, nom: 'Héros du quartier', tenue: 'Cape et étoile d’or' },
] as const;

/** 0 → 4 */
export function grade(points = 0) {
  let g = 0;
  GRADES.forEach((x, i) => {
    if (points >= x.points) g = i;
  });
  return g;
}

/** « 2-1-0-3 » → traits. Sans choix enregistré, un visage stable est tiré du nom. */
export function lireTraits(avatar: string | null | undefined, nom: string): Traits {
  const [p, c, a, h] = (avatar ?? '').split('-').map(Number);
  if (h !== undefined && [p, c, a, h].every(Number.isInteger)) {
    return { peau: p % NB.peau, coiffure: c % NB.coiffure, accessoire: a % NB.accessoire, haut: h % NB.haut };
  }
  let n = 7;
  for (const l of nom) n = (n * 31 + l.charCodeAt(0)) >>> 0;
  return { peau: n % NB.peau, coiffure: (n >>> 3) % NB.coiffure, accessoire: 0, haut: (n >>> 9) % NB.haut };
}
export const ecrireTraits = (t: Traits) => `${t.peau}-${t.coiffure}-${t.accessoire}-${t.haut}`;
