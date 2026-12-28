import { describe, expect, it } from 'vitest';
import { estUnDanger, parleDesAlertes, repondre } from './reponses.js';

describe("réponses de l'assistant sans IA", () => {
  it.each(['Nous sommes bloqués sur le toit', 'mon voisin est coincé', "J'ai de l'eau jusqu'au cou", 'Aidez-moi !'])('voit le danger : %s', (q) => {
    expect(estUnDanger(q)).toBe(true);
    expect(repondre(q)).toContain('180');
  });
  it.each([
    ["L'eau monte devant chez moi, je fais quoi ?", 'hauteur'],
    ['Est-ce que je peux traverser avec ma moto ?', 'demi-tour'],
    ["Comment préparer un sac d'urgence ?", 'lampe'],
    ['Le caniveau est bouché', 'point noir'],
    ["Peut-on boire l'eau du robinet ?", 'bouteille'],
    ['Comment gagner des points ?', 'grade'],
    ['Quel est le numéro des pompiers ?', '185'],
    ['Bonjour', 'Dites-moi'],
    ['Quelle est la capitale du Japon ?', "Je n'ai pas bien compris"],
  ])('%s', (q, attendu) => {
    expect(estUnDanger(q)).toBe(false);
    expect(repondre(q)).toContain(attendu);
  });
  it('reconnaît une question sur les alertes', () => {
    expect(parleDesAlertes('Y a-t-il une alerte à Cocody ?')).toBe(true);
    expect(parleDesAlertes('Comment préparer un sac ?')).toBe(false);
  });
});
