import { adresseBase } from './adresse.js';

describe('Adresse de la base', () => {
  it('passe du Transaction pooler au Session pooler de Supabase', () => {
    expect(adresseBase(' postgresql://postgres.abc:mdp@aws-0-eu-central-1.pooler.supabase.com:6543/postgres\n')).toBe(
      'postgresql://postgres.abc:mdp@aws-0-eu-central-1.pooler.supabase.com:5432/postgres',
    );
  });

  it('ne touche pas aux autres adresses', () => {
    for (const url of ['postgresql://u:p@localhost:6543/base', 'postgresql://u:6543@localhost:5432/base', '']) {
      expect(adresseBase(url)).toBe(url);
    }
  });
});
