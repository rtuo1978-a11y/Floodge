import { bornesPeriode, classerQuartiers, moisEntre } from './calculs.js';

const maintenant = new Date('2026-12-27T10:00:00Z');

describe('Rapports', () => {
  it('prend 90 jours par défaut et inclut le dernier jour en entier', () => {
    const { debut, fin } = bornesPeriode(undefined, undefined, maintenant);
    expect(fin.toISOString()).toBe('2026-12-28T00:00:00.000Z');
    expect((fin.getTime() - debut.getTime()) / 86_400_000).toBe(90);
  });

  it('refuse les dates impossibles ou inversées', () => {
    expect(() => bornesPeriode('2026-02-31', '2026-03-05', maintenant)).toThrow();
    expect(() => bornesPeriode('2026-06-02', '2026-06-01', maintenant)).toThrow();
    expect(() => bornesPeriode('2010-01-01', '2026-06-01', maintenant)).toThrow();
  });

  it('liste tous les mois, même au passage de l’année', () => {
    const { debut, fin } = bornesPeriode('2025-11-15', '2026-01-31', maintenant);
    expect(moisEntre(debut, fin)).toEqual(['2025-11', '2025-12', '2026-01']);
  });

  it('classe les quartiers par inondations et ne compte que les points noirs ouverts', () => {
    const q = (quartier: string | null) => ({ commune: 'Cocody', quartier });
    const r = classerQuartiers(
      [
        { ...q('Angré'), niveau: 'FAIBLE' },
        { ...q('Palmeraie'), niveau: 'ELEVE' },
        { ...q('Palmeraie'), niveau: 'FAIBLE' },
        { ...q(null), niveau: 'FAIBLE' },
      ],
      [
        { ...q('Angré'), statut: 'EN_COURS' },
        { ...q('Palmeraie'), statut: 'TRAITE' },
      ],
    );
    expect(r.map((x) => [x.quartier, x.inondations, x.dangers, x.pointsNoirsOuverts])).toEqual([
      ['Palmeraie', 2, 1, 0],
      ['Angré', 1, 0, 1],
      ['Cocody (hors zone suivie)', 1, 0, 0],
    ]);
  });
});
