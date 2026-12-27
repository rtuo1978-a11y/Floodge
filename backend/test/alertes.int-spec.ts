import { demarrer, PALMERAIE, type Banc } from './app.js';

let b: Banc;
let autorite: { id: string; jeton: string }, citoyen: { id: string; jeton: string };
beforeAll(async () => void (b = await demarrer()));
afterAll(() => b?.app.close());
beforeEach(async () => {
  await b.vider();
  [autorite, citoyen] = await Promise.all([b.compte('AUTORITE'), b.compte()]);
  b.push.mockClear();
});

const brouillon = { titre: 'Eau à Palmeraie', message: 'Évitez le secteur', niveau: 'DANGER', commune: 'Cocody' };
/** Envois aux habitants (les notifications internes aux autorités ne comptent pas) */
const envois = () => b.push.mock.calls.filter(([, m]) => m.donnees?.type === 'alerte').length;

describe('Alertes : brouillons', () => {
  it('ne montre un brouillon ou une archive qu’aux autorités', async () => {
    const { body: a } = await b.appel('post', '/alertes', autorite, brouillon).expect(201);
    const lire = (qui?: typeof citoyen) => b.appel('get', `/alertes/${a.id}`, qui);
    await lire().expect(404);
    await lire(citoyen).expect(404);
    await lire(autorite).expect(200);
    expect((await b.appel('get', '/alertes')).body).toEqual([]);

    await b.appel('patch', `/alertes/${a.id}/publier`, autorite).expect(200);
    await lire().expect(200);
    await b.appel('patch', `/alertes/${a.id}/archiver`, autorite).expect(200);
    await lire().expect(404);
  });
});

describe('Alertes : publication unique', () => {
  it("n'envoie qu'une notification même avec 5 appuis simultanés", async () => {
    const { body: a } = await b.appel('post', '/alertes', autorite, brouillon);
    const r = await Promise.all([1, 2, 3, 4, 5].map(() => b.appel('patch', `/alertes/${a.id}/publier`, autorite)));
    expect(r.map((x) => x.status).sort()).toEqual([200, 409, 409, 409, 409]);
    await b.appel('patch', `/alertes/${a.id}/publier`, autorite).expect(409);
    expect(envois()).toBe(1);
  });

  it('refuse une copie identique tant que la première est en cours', async () => {
    const creer = () => b.appel('post', '/alertes', autorite, { ...brouillon, publier: true });
    const r = await Promise.all([creer(), creer(), creer()]);
    expect(r.map((x) => x.status).sort()).toEqual([201, 409, 409]);
    expect(envois()).toBe(1);
    expect((await b.appel('get', '/alertes/brouillons', autorite)).body).toEqual([]);

    await b.appel('patch', `/alertes/${r.find((x) => x.status === 201)!.body.id}/archiver`, autorite);
    await creer().expect(201);
    await b.appel('post', '/alertes', autorite, { ...brouillon, commune: 'Yopougon', publier: true }).expect(201);
  });
});

describe('Alertes : seuils de pluie', () => {
  const mesure = (pluieMm: number, ilYaMin = 0, stationCode = 'ST1') => ({
    stationCode,
    stationNom: 'Station test',
    ...PALMERAIE,
    pluieMm,
    periodeH: 1,
    observeLe: new Date(Date.now() - ilYaMin * 60_000 - 1000).toISOString(),
  });
  const importer = async (...observations: object[]) =>
    (await b.interne('post', '/interne/meteo/observations', { observations }).expect(201)).body
      .alertesProposees as string[];
  const alertes = () => b.prisma.alerte.findMany({ orderBy: { createdAt: 'asc' } });

  it('propose un brouillon et prévient les autorités, sans alerter le public', async () => {
    expect(await importer(mesure(8))).toEqual([]);
    expect(await importer(mesure(38, 5, 'ST2'))).toHaveLength(1);
    expect(await alertes()).toMatchObject([
      { niveau: 'RISQUE', statut: 'BROUILLON', origine: 'AUTOMATIQUE', type: 'PREVENTION' },
    ]);
    expect(b.push).toHaveBeenCalledTimes(1);
    expect(envois()).toBe(0);
    expect((await b.appel('get', '/alertes')).body).toEqual([]);
  });

  it('exige la clé interne', () =>
    b.appel('post', '/interne/meteo/observations', autorite, { observations: [] }).expect(401));

  it('ne répète pas, mais relève le brouillon si la pluie empire', async () => {
    await importer(mesure(22, 30));
    expect(await importer(mesure(1, 20))).toEqual([]);
    expect(await importer(mesure(55, 10))).toHaveLength(1);
    expect(await alertes()).toMatchObject([{ niveau: 'DANGER', statut: 'BROUILLON' }]);
  });

  it('propose une nouvelle alerte si la pluie empire après publication', async () => {
    const [id] = await importer(mesure(22, 30));
    await b.appel('patch', `/alertes/${id}/publier`, autorite).expect(200);
    await importer(mesure(55, 10));
    expect(await alertes()).toMatchObject([
      { niveau: 'VIGILANCE', statut: 'PUBLIEE' },
      { niveau: 'DANGER', statut: 'BROUILLON' },
    ]);
  });

  it('ne crée qu’une alerte pour des imports simultanés', async () => {
    await Promise.all([1, 2, 3, 4].map((i) => importer(mesure(51, i))));
    expect(await alertes()).toHaveLength(1);
  });

  it("n'alerte pas sur un import d'historique", async () => {
    expect(await importer(mesure(100, 60 * 24 * 5))).toEqual([]);
  });

  it("n'empêche pas l'alerte sur des signalements concordants", async () => {
    await importer(mesure(22));
    for (let i = 0; i < 3; i++) {
      await b.appel('post', '/signalements', await b.compte(), { ...PALMERAIE, niveau: 'ELEVE' }).expect(201);
    }
    expect((await alertes()).map((a) => [a.type, a.niveau])).toEqual([
      ['PREVENTION', 'VIGILANCE'],
      ['INONDATION', 'DANGER'],
    ]);
  });
});
