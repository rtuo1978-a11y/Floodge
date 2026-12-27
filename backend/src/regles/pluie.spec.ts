import { cumulFenetre, evaluerPluie, type MesurePluie } from './pluie.js';

const maintenant = new Date('2026-06-20T15:00:00Z');
const m = (ilYaH: number, pluieMm: number | null, periodeH = 1): MesurePluie => ({
  pluieMm,
  periodeH,
  observeLe: new Date(maintenant.getTime() - ilYaH * 3_600_000),
});

describe('Seuils de pluie', () => {
  it('ne déclenche rien sous les seuils ou sans mesure', () => {
    expect(evaluerPluie([], maintenant)).toBeNull();
    expect(evaluerPluie([m(0, 5), m(1, 5)], maintenant)).toBeNull();
    expect(evaluerPluie([m(0, null)], maintenant)).toBeNull();
  });

  it('distingue vigilance, risque et danger sur 1 h', () => {
    expect(evaluerPluie([m(0, 20)], maintenant)?.niveau).toBe('VIGILANCE');
    expect(evaluerPluie([m(0, 35)], maintenant)?.niveau).toBe('RISQUE');
    expect(evaluerPluie([m(0, 50)], maintenant)?.niveau).toBe('DANGER');
  });

  it('cumule une pluie longue et modérée', () => {
    const d = evaluerPluie(
      [0, 1, 2, 3, 4, 5].map((h) => m(h, 14)),
      maintenant,
    ); // 84 mm en 6 h
    expect(d).toEqual({ niveau: 'DANGER', fenetreH: 6, cumulMm: 84 });
  });

  it("n'additionne pas deux séries qui décrivent la même pluie", () => {
    const horaires = [0, 1, 2, 3, 4, 5].map((h) => m(h, 5)); // 30 mm
    expect(cumulFenetre([...horaires, m(0, 30, 6)], maintenant, 6)).toBe(30);
  });

  it("ne lit pas un cumul 6 h comme une pluie d'une heure", () => {
    expect(evaluerPluie([m(0, 36, 6)], maintenant)).toBeNull();
  });

  it("ignore l'historique et les dates futures", () => {
    expect(evaluerPluie([m(5, 100)], maintenant)).toBeNull();
    expect(evaluerPluie([m(-2, 100)], maintenant)).toBeNull();
  });
});
