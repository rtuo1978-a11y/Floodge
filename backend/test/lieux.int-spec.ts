import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { demarrer, PALMERAIE, type Banc } from './app.js';

let b: Banc;
/** Réponses des services extérieurs, par morceau d'adresse. Aucun test ne sort sur internet. */
let dehors: Record<string, () => Response>;
const ici = `latitude=${PALMERAIE.latitude}&longitude=${PALMERAIE.longitude}`;
const json = (o: unknown) => () => new Response(JSON.stringify(o));

function openMeteo(pluie: number) {
  const t = Math.floor(Date.now() / 3_600_000) * 3600;
  const time = Array.from({ length: 54 }, (_, i) => t + (i - 24) * 3600);
  const n = (v: number) => time.map(() => v);
  return {
    current: { time: t, temperature_2m: 26.6, apparent_temperature: 30, relative_humidity_2m: 90, precipitation: 0, weather_code: 3, wind_speed_10m: 9, is_day: 1 },
    hourly: { time, temperature_2m: n(26), precipitation_probability: n(70), precipitation: n(pluie), weather_code: n(61), is_day: n(1) },
    daily: { time: [t], weather_code: [61], temperature_2m_max: [29], temperature_2m_min: [23], precipitation_sum: [12], precipitation_probability_max: [90] },
  };
}

beforeAll(async () => {
  b = await demarrer();
  vi.stubGlobal('fetch', async (u: string) => {
    const cle = Object.keys(dehors).find((k) => String(u).includes(k));
    if (!cle) throw new Error('hors ligne');
    return dehors[cle]();
  });
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await b.app.close();
});
beforeEach(async () => {
  await b.vider();
  dehors = {};
  const { MeteoService } = await import('../src/meteo/meteo.service.js');
  const m = b.app.get(MeteoService) as unknown as Record<string, { valeurs: Map<string, unknown> }>;
  m.previsions.valeurs.clear();
  m.vigilances.valeurs.clear();
  for (const [code, nom] of [['SENTINELLE', 'Sentinelle'], ['VOISIN_ATTENTIF', 'Voisin attentif'], ['OEIL_FIABLE', 'Œil fiable'], ['MEILLEUR_CITOYEN', 'Meilleur']])
    await b.prisma.badge.create({ data: { code, nom, description: nom } });
});

describe('Météo', () => {
  it('donne le temps d’un endroit, avec sa source', async () => {
    dehors = { 'open-meteo': json(openMeteo(1)) };
    const { body } = await b.appel('get', `/meteo?${ici}`).expect(200);
    expect(body).toMatchObject({ source: 'Open-Meteo', maintenant: { temperature: 27, ciel: 'COUVERT' }, pluie: { tombee24h: 24, prevue6h: 6 } });
    expect(body.heures).toHaveLength(24);
  });
  it('le dit quand la météo ne répond pas, et refuse une position fausse', async () => {
    await b.appel('get', `/meteo?${ici}`).expect(503);
    await b.appel('get', '/meteo?latitude=abc&longitude=1').expect(400);
  });
});

describe('Ce qui se passe à un endroit', () => {
  it('reste utile quand tous les services extérieurs sont en panne', async () => {
    const { body } = await b.appel('get', `/lieux/situation?${ici}`).expect(200);
    expect(body).toMatchObject({ niveau: 'CALME', sodexam: { aJour: false, vigilances: [] }, station: null, signalements: [] });
  });

  it('regroupe signalements, alerte et vigilance SODEXAM', async () => {
    const awa = await b.compte();
    await b.appel('post', '/signalements', awa, { ...PALMERAIE, niveau: 'MODERE', description: 'Eau au carrefour' }).expect(201);
    await b.appel('post', '/signalements', awa, { latitude: 5.31, longitude: -4.02, niveau: 'ELEVE', description: 'Eau ailleurs' }).expect(201);
    let { body } = await b.appel('get', `/lieux/situation?${ici}`).expect(200);
    expect(body.niveau).toBe('RISQUE');
    expect(body.signalements.map((s: { description: string }) => s.description)).toEqual(['Eau au carrefour']);

    dehors = {
      'rss.xml': () => new Response(`<rss><lastBuildDate>${new Date().toUTCString()}</lastBuildDate><item><link>https://cap-sources.s3.amazonaws.com/ci-sodexam-fr/1.xml</link></item></rss>`),
      '1.xml': () => new Response(`<alert><identifier>1</identifier><sent>${new Date().toISOString()}</sent><status>Actual</status><msgType>Alert</msgType><info><headline>Fortes pluies</headline><severity>Extreme</severity><area><areaDesc>Abidjan</areaDesc></area></info></alert>`),
    };
    const { MeteoService } = await import('../src/meteo/meteo.service.js');
    (b.app.get(MeteoService) as unknown as { vigilances: { valeurs: Map<string, unknown> } }).vigilances.valeurs.clear();
    ({ body } = await b.appel('get', `/lieux/situation?${ici}`).expect(200));
    expect(body.niveau).toBe('DANGER');
    expect(body.sodexam).toMatchObject({ aJour: true, vigilances: [{ titre: 'Fortes pluies', zones: ['Abidjan'] }] });
  });
});

describe('Recherche d’endroits', () => {
  it('trouve les quartiers pendant la frappe, puis les adresses', async () => {
    await b.prisma.zoneRisque.create({
      data: { code: 'Z', nom: 'Riviera Palmeraie', commune: 'Cocody', niveau: 'ELEVE', score: 70, source: 'test', estDemo: true, geometrie: { type: 'Polygon', coordinates: [[[-3.98, 5.36], [-3.94, 5.36], [-3.94, 5.38], [-3.98, 5.38], [-3.98, 5.36]]] } },
    });
    dehors = {
      nominatim: json([
        { lat: '5.37', lon: '-3.95', name: 'Pharmacie Palmeraie', display_name: 'Pharmacie Palmeraie, Palmeraie, Cocody, Abidjan, Côte d’Ivoire' },
        { lat: '5.37', lon: '-3.95', name: 'Pharmacie Palmeraie', display_name: 'Pharmacie Palmeraie, Palmeraie, Cocody, Abidjan, Côte d’Ivoire' },
      ]),
    };
    expect((await b.appel('get', '/lieux?q=palmer&rapide=1').expect(200)).body.map((l: { nom: string }) => l.nom)).toEqual(['Riviera Palmeraie']);
    const { body } = await b.appel('get', '/lieux?q=palmeraie').expect(200);
    expect(body.map((l: { nom: string }) => l.nom)).toEqual(['Riviera Palmeraie', 'Pharmacie Palmeraie']);
    expect(body[0].latitude).toBeCloseTo(5.37);
    expect(body[1].detail).toBe('Palmeraie, Cocody');
    expect((await b.appel('get', '/lieux?q=a').expect(200)).body).toEqual([]);
  });
});

describe('Badges', () => {
  it('montre l’avancement et les badges gagnés, y compris au classement', async () => {
    const [awa, yao] = [await b.compte(), await b.compte()];
    const { body: s } = await b.appel('post', '/signalements', awa, { ...PALMERAIE, niveau: 'MODERE', description: 'Eau sur la route' }).expect(201);
    await b.appel('post', `/signalements/${s.id}/confirmer`, yao).expect(201);
    const { body } = await b.appel('get', '/badges/miens', awa).expect(200);
    const parCode = Object.fromEntries(body.map((x: { code: string }) => [x.code, x]));
    expect(parCode.SENTINELLE).toMatchObject({ valeur: 1, cible: 1 });
    expect(parCode.SENTINELLE.obtenuLe).toBeTruthy();
    expect(parCode.OEIL_FIABLE).toMatchObject({ valeur: 0, obtenuLe: null });
    const { body: c } = await b.appel('get', '/classement').expect(200);
    expect(c.classement.find((x: { userId: string }) => x.userId === yao.id).badges).toEqual(['VOISIN_ATTENTIF']);
    await b.appel('get', '/badges/miens').expect(401);
  });
});
