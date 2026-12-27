import { demarrer, PALMERAIE, type Banc } from './app.js';

let b: Banc;
type Compte = Awaited<ReturnType<Banc['compte']>>;
let autorite: Compte, citoyen: Compte;
beforeAll(async () => void (b = await demarrer()));
afterAll(() => b?.app.close());

beforeEach(async () => {
  await b.vider();
  [autorite, citoyen] = await Promise.all([b.compte('AUTORITE'), b.compte()]);
  const auteurId = citoyen.id;
  const eau = (
    jour: string,
    commune: string,
    niveau: 'FAIBLE' | 'ELEVE',
    statut: 'CONFIRME' | 'REJETE' = 'CONFIRME',
  ) => ({
    auteurId,
    commune,
    niveau,
    statut,
    ...PALMERAIE,
    description: 'SECRET-TEXTE',
    createdAt: new Date(jour),
  });
  await b.prisma.signalement.createMany({
    data: [
      eau('2026-06-01T00:00:00Z', 'Cocody', 'ELEVE'),
      eau('2026-06-30T23:59:59Z', 'Cocody', 'FAIBLE'),
      eau('2026-07-01T00:00:00Z', 'Cocody', 'FAIBLE'), // hors période
      eau('2026-06-15T12:00:00Z', 'Abobo', 'FAIBLE'),
      eau('2026-06-15T12:00:00Z', 'Cocody', 'ELEVE', 'REJETE'),
    ],
  });
  const cause = {
    auteurId,
    type: 'CANIVEAU_BOUCHE' as const,
    ...PALMERAIE,
    photoUrl: 'x',
    commune: 'Cocody',
    priorite: 'HAUTE' as const,
    createdAt: new Date('2026-06-10'),
  };
  await b.prisma.cause.createMany({
    data: [
      { ...cause, statut: 'VALIDE' },
      { ...cause, statut: 'A_VERIFIER', description: 'SECRET-TEXTE' },
    ],
  });
});

const JUIN = 'debut=2026-06-01&fin=2026-06-30';
const telecharger = (chemin: string) =>
  b
    .appel('get', chemin, autorite)
    .buffer(true)
    .parse((res, fini) => {
      const m: Buffer[] = [];
      res.on('data', (c: Buffer) => m.push(c));
      res.on('end', () => fini(null, Buffer.concat(m)));
    });

describe('Rapports de la mairie', () => {
  it('compte juste, bornes de période et commune comprises', async () => {
    const { body } = await b.appel('get', `/rapports?${JUIN}`, autorite).expect(200);
    expect(body.totaux).toMatchObject({ inondations: 3, dangers: 1, pointsNoirs: 1, pointsNoirsOuverts: 1 });
    expect(body.evolution).toEqual([{ mois: '2026-06', inondations: 3, pointsNoirs: 1 }]);
    const cocody = (await b.appel('get', `/rapports?${JUIN}&commune=Cocody`, autorite).expect(200)).body;
    expect(cocody.totaux.inondations).toBe(2);
  });

  it('est réservé aux autorités et ne révèle aucun citoyen', async () => {
    for (const f of ['', '/export.pdf', '/export.xlsx']) {
      await b.appel('get', `/rapports${f}`).expect(401);
      await b.appel('get', `/rapports${f}`, citoyen).expect(403);
    }
    const texte = JSON.stringify((await b.appel('get', `/rapports?${JUIN}`, autorite)).body);
    expect(texte).not.toMatch(/SECRET-TEXTE|exemple\.ci|Test \d/);
  });

  it('produit un vrai PDF et un vrai fichier Excel', async () => {
    const pdf = await telecharger(`/rapports/export.pdf?${JUIN}`).expect(200);
    expect(pdf.headers['content-disposition']).toContain('flowmanage-2026-06-01-2026-06-30.pdf');
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    const xlsx = await telecharger(`/rapports/export.xlsx?${JUIN}`).expect(200);
    expect((xlsx.body as Buffer).subarray(0, 2).toString()).toBe('PK');
  });

  it('fonctionne aussi sans aucune donnée, et refuse une date fausse', async () => {
    await b.vider();
    autorite = await b.compte('AUTORITE');
    await telecharger('/rapports/export.pdf').expect(200);
    await telecharger('/rapports/export.xlsx').expect(200);
    await b.appel('get', '/rapports?debut=2026-13-45', autorite).expect(400);
    await b.appel('get', '/rapports?debut=hier', autorite).expect(400);
  });
});
