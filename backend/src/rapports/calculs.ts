import { BadRequestException } from '@nestjs/common';
import { STATUTS_ACTIFS } from '../causes/regles-causes.js';
import type { StatutCause } from '../generated/prisma/enums.js';

const JOUR = 86_400_000;
const MAX_JOURS = 3 * 366;

/** Du début du premier jour à la fin du dernier (exclue). Abidjan est à l'heure UTC. Défaut : 90 derniers jours. */
export function bornesPeriode(debut: string | undefined, fin: string | undefined, maintenant: Date) {
  const lire = (t: string) => {
    const d = new Date(`${t}T00:00:00.000Z`);
    // « 2026-02-31 » deviendrait le 3 mars : on refuse
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) throw new BadRequestException(`Date invalide : ${t}`);
    return d;
  };
  const dernier = lire(fin ?? maintenant.toISOString().slice(0, 10));
  const premier = debut ? lire(debut) : new Date(dernier.getTime() - 89 * JOUR);
  if (premier > dernier) throw new BadRequestException('La date de début est après la date de fin');
  if (dernier.getTime() - premier.getTime() > MAX_JOURS * JOUR)
    throw new BadRequestException('Période trop longue (3 ans maximum)');
  return { debut: premier, fin: new Date(dernier.getTime() + JOUR) };
}

/** ["2026-11", "2026-12"] : les mois sans donnée comptent aussi (barre à zéro). */
export function moisEntre(debut: Date, fin: Date): string[] {
  const mois: string[] = [];
  const d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), 1));
  while (d < fin) {
    mois.push(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return mois;
}

interface Lieu {
  commune: string | null;
  quartier: string | null;
}

/** Quartiers les plus touchés : par nombre d'inondations, puis de points noirs encore ouverts. */
export function classerQuartiers(eau: (Lieu & { niveau: string })[], causes: (Lieu & { statut: StatutCause })[]) {
  const lignes = new Map<
    string,
    { quartier: string; commune: string | null; inondations: number; dangers: number; pointsNoirsOuverts: number }
  >();
  const ligne = (l: Lieu) => {
    const quartier = l.quartier ?? `${l.commune ?? 'Lieu inconnu'} (hors zone suivie)`;
    const cle = `${l.commune}|${quartier}`;
    if (!lignes.has(cle)) lignes.set(cle, { quartier, commune: l.commune, inondations: 0, dangers: 0, pointsNoirsOuverts: 0 });
    return lignes.get(cle)!;
  };
  for (const s of eau) {
    const l = ligne(s);
    l.inondations++;
    if (s.niveau === 'ELEVE') l.dangers++;
  }
  for (const c of causes) if (STATUTS_ACTIFS.includes(c.statut)) ligne(c).pointsNoirsOuverts++;
  return [...lignes.values()].sort(
    (a, b) =>
      b.inondations - a.inondations ||
      b.dangers - a.dangers ||
      b.pointsNoirsOuverts - a.pointsNoirsOuverts ||
      a.quartier.localeCompare(b.quartier),
  );
}
