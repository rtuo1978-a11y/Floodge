import { evaluerSituation, type EntreesSituation } from './situation.js';

const rien: EntreesSituation = { signalements: [], alertes: [], vigilances: [], pluiePrevue: null, zone: null };
const niveau = (e: Partial<EntreesSituation>) => evaluerSituation({ ...rien, ...e }).niveau;

describe('Que se passe-t-il ici ?', () => {
  it('dit ce qu’on sait, sans promettre que c’est sûr', () => {
    const s = evaluerSituation(rien);
    expect(s.niveau).toBe('CALME');
    expect(s.raison).toContain('Personne n’a signalé');
  });

  it('un signalement grave isolé donne « évitez », confirmé il donne « danger »', () => {
    expect(niveau({ signalements: [{ niveau: 'ELEVE', confirme: false, ageH: 1 }] })).toBe('RISQUE');
    expect(niveau({ signalements: [{ niveau: 'ELEVE', confirme: true, ageH: 1 }] })).toBe('DANGER');
    expect(niveau({ signalements: [{ niveau: 'FAIBLE', confirme: true, ageH: 1 }] })).toBe('VIGILANCE');
  });

  it('un vieux signalement ne décide plus', () => {
    expect(niveau({ signalements: [{ niveau: 'ELEVE', confirme: true, ageH: 7 }] })).toBe('CALME');
  });

  it('garde toujours le plus grave', () => {
    expect(niveau({ alertes: ['INFO'] })).toBe('CALME');
    expect(niveau({ alertes: ['VIGILANCE'], vigilances: ['DANGER'] })).toBe('DANGER');
    expect(niveau({ pluiePrevue: 'DANGER' })).toBe('VIGILANCE');
    expect(niveau({ pluiePrevue: 'RISQUE', zone: 'TRES_ELEVE' })).toBe('RISQUE');
  });
});
