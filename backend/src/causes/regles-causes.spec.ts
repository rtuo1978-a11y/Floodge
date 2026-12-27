import { prioriteInitiale, STATUTS_PUBLICS, TRANSITIONS } from './regles-causes.js';

describe('Règles des points noirs', () => {
  it('augmente la priorité dans une zone à risque', () => {
    expect(prioriteInitiale('CANIVEAU_BOUCHE')).toBe('MOYENNE');
    expect(prioriteInitiale('CANIVEAU_BOUCHE', 'FAIBLE')).toBe('MOYENNE');
    expect(prioriteInitiale('CANIVEAU_BOUCHE', 'ELEVE')).toBe('HAUTE');
    expect(prioriteInitiale('PONT_ABIME', 'TRES_ELEVE')).toBe('URGENTE');
  });

  it('ne rend jamais public un dossier non vérifié ou rejeté', () => {
    expect(STATUTS_PUBLICS).not.toContain('A_VERIFIER');
    expect(STATUTS_PUBLICS).not.toContain('REJETE');
  });

  it('ne permet pas de sauter une étape ni de rouvrir un dossier clos', () => {
    expect(TRANSITIONS.A_VERIFIER).not.toContain('TRANSMIS');
    expect(TRANSITIONS.TRANSMIS).not.toContain('TRAITE');
    expect(TRANSITIONS.TRAITE).toEqual([]);
    expect(TRANSITIONS.REJETE).toEqual([]);
  });
});
