import { vi } from 'vitest';
import { demarrer, PALMERAIE, type Banc } from './app.js';

let b: Banc;
type Compte = Awaited<ReturnType<Banc['compte']>>;
let citoyen: Compte, autorite: Compte, agent: Compte, concurrent: Compte, admin: Compte;
let mairie: { id: string }, recycleur: { id: string };

beforeAll(async () => void (b = await demarrer()));
afterAll(() => b?.app.close());

beforeEach(async () => {
  await b.vider();
  await b.prisma.zoneRisque.create({
    data: {
      code: 'Z1',
      nom: 'Palmeraie',
      commune: 'Cocody',
      niveau: 'ELEVE',
      source: 'test',
      geometrie: {
        type: 'Polygon',
        coordinates: [
          [
            [-3.97, 5.36],
            [-3.95, 5.36],
            [-3.95, 5.38],
            [-3.97, 5.38],
            [-3.97, 5.36],
          ],
        ],
      },
    },
  });
  await b.prisma.badge.create({ data: { code: 'GARDIEN_CANIVEAUX', nom: 'Gardien', description: 'test' } });
  mairie = await b.prisma.organisation.create({ data: { nom: 'Mairie test', type: 'MAIRIE' } });
  recycleur = await b.prisma.organisation.create({ data: { nom: 'Recycleur test', type: 'ENTREPRISE_RECYCLAGE' } });
  [citoyen, autorite, admin, agent, concurrent] = await Promise.all([
    b.compte(),
    b.compte('AUTORITE'),
    b.compte('ADMIN'),
    b.compte('PARTENAIRE', recycleur.id),
    b.compte('PARTENAIRE', mairie.id),
  ]);
  b.push.mockClear();
});

const signaler = async (qui = citoyen, plus: object = {}) => {
  const photoUrl = await b.envoyerPhoto(qui);
  const { body } = await b
    .appel('post', '/causes', qui, { type: 'CANIVEAU_BOUCHE', ...PALMERAIE, photoUrl, ...plus })
    .expect(201);
  return body as { id: string; statut: string; priorite: string; commune: string };
};
const valider = (id: string) =>
  b.appel('patch', `/causes/${id}/moderation`, autorite, { decision: 'VALIDE' }).expect(200);
const transmettre = async (id: string, organisationId = recycleur.id) => {
  const { body } = await b
    .appel('post', `/causes/${id}/transmettre`, autorite, { organisationId, consigne: 'Avant vendredi' })
    .expect(201);
  return body.interventions[0].id as string;
};
const points = async (c: Compte) => (await b.prisma.user.findUniqueOrThrow({ where: { id: c.id } })).points;

describe('Points noirs : parcours complet', () => {
  it('va du signalement citoyen à la clôture, en 7 étapes', async () => {
    // 1. Le citoyen photographie
    const cause = await signaler();
    expect(cause).toMatchObject({ statut: 'A_VERIFIER', commune: 'Cocody', priorite: 'HAUTE' }); // zone à risque élevé : +1
    expect(await points(citoyen)).toBe(0);

    // 2. FlowManage vérifie
    await valider(cause.id);
    expect(await points(citoyen)).toBe(15);

    // 3-4. L'autorité affecte, le partenaire reçoit
    const interventionId = await transmettre(cause.id);
    expect(b.push).toHaveBeenCalledWith(
      { organisationId: recycleur.id },
      expect.objectContaining({ titre: expect.stringContaining('Caniveau bouché') }),
    );
    const { body: recues } = await b.appel('get', '/interventions', agent).expect(200);
    expect(recues).toHaveLength(1);
    expect(recues[0]).toMatchObject({ consigne: 'Avant vendredi', cause: { id: cause.id, statut: 'TRANSMIS' } });
    expect(JSON.stringify(recues)).not.toContain(citoyen.id);

    // 5. Il intervient
    await b.appel('patch', `/interventions/${interventionId}/commencer`, agent).expect(200);

    // 7 avant 6 : impossible de clôturer sans preuve
    await b.appel('patch', `/causes/${cause.id}/cloturer`, autorite).expect(409);

    // 6. Il prouve
    const preuve = await b.envoyerPhoto(agent);
    await b
      .appel('post', `/interventions/${interventionId}/preuve`, agent, {
        photoUrl: preuve,
        plastiqueKg: 42.5,
        recetteFcfa: 8000,
      })
      .expect(201);

    // 7. L'autorité clôture
    const { body: fin } = await b.appel('patch', `/causes/${cause.id}/cloturer`, autorite).expect(200);
    expect(fin).toMatchObject({ statut: 'TRAITE', interventions: [{ statut: 'CLOTUREE', preuvePhotoUrl: preuve }] });
    expect(fin.evenements.map((e: { statut: string }) => e.statut)).toEqual([
      'A_VERIFIER',
      'VALIDE',
      'TRANSMIS',
      'EN_COURS',
      'EN_COURS',
      'TRAITE',
    ]);
    expect(await points(citoyen)).toBe(25);

    const { body: bilan } = await b.appel('get', '/causes/bilan').expect(200);
    expect(bilan).toMatchObject({ signales: 1, traites: 1, enCours: 0, plastiqueKg: 42.5, recetteFcfa: 8000 });
  });

  it('laisse le partenaire refuser, puis l’autorité réaffecter', async () => {
    const { id } = await signaler();
    await valider(id);
    const i = await transmettre(id);
    await b.appel('patch', `/interventions/${i}/refuser`, agent, { motif: 'Pas de camion' }).expect(200);
    expect((await b.appel('get', `/causes/${id}`, autorite)).body).toMatchObject({
      statut: 'VALIDE',
      organisation: null,
    });
    const j = await transmettre(id, mairie.id);
    await b.appel('patch', `/interventions/${j}/commencer`, concurrent).expect(200);
  });

  it('permet de demander un complément quand la preuve ne suffit pas', async () => {
    const { id } = await signaler();
    await valider(id);
    const i = await transmettre(id);
    await b.appel('patch', `/interventions/${i}/commencer`, agent).expect(200);
    await b.appel('post', `/interventions/${i}/preuve`, agent, { commentaire: 'Fait' }).expect(201);
    await b.appel('patch', `/interventions/${i}/renvoyer`, autorite, { motif: 'Ajoutez une photo' }).expect(200);
    await b.appel('patch', `/causes/${id}/cloturer`, autorite).expect(409);
    await b
      .appel('post', `/interventions/${i}/preuve`, agent, {
        commentaire: 'Fait, avec photo',
        photoUrl: await b.envoyerPhoto(agent),
      })
      .expect(201);
    await b.appel('patch', `/causes/${id}/cloturer`, autorite).expect(200);
  });
});

describe('Points noirs : protection', () => {
  it('ne montre rien au public avant la modération', async () => {
    const { id } = await signaler();
    expect((await b.appel('get', '/causes')).body).toEqual([]);
    expect((await b.appel('get', '/causes?statut=A_VERIFIER')).body).toEqual([]);
    await b.appel('get', `/causes/${id}`).expect(404);
    await b.appel('get', `/causes/${id}`, concurrent).expect(404);
    await b.appel('get', `/causes/${id}`, citoyen).expect(200);
    await b.appel('get', `/causes/${id}`, autorite).expect(200);
  });

  it("ne révèle jamais l'auteur au public ni au partenaire", async () => {
    const { id } = await signaler();
    await valider(id);
    await transmettre(id);
    for (const qui of [null, agent, concurrent]) {
      for (const chemin of [`/causes/${id}`, '/causes']) {
        const texte = JSON.stringify((await b.appel('get', chemin, qui).expect(200)).body);
        expect(texte).not.toContain(citoyen.id);
        expect(texte).not.toMatch(/auteur"|acteurId/);
      }
    }
    expect((await b.appel('get', `/causes/${id}`, autorite)).body.auteur.id).toBe(citoyen.id);
  });

  it('réserve chaque action au bon rôle', async () => {
    const { id } = await signaler();
    await b.appel('post', '/causes', null, {}).expect(401);
    await b.appel('patch', `/causes/${id}/moderation`, citoyen, { decision: 'VALIDE' }).expect(403);
    await b.appel('get', '/causes/gestion', agent).expect(403);
    await valider(id);
    const i = await transmettre(id);
    await b.appel('patch', `/interventions/${i}/commencer`, citoyen).expect(403);
    await b.appel('patch', `/interventions/${i}/commencer`, concurrent).expect(404); // autre organisation
    await b.appel('patch', `/interventions/${i}/commencer`, autorite).expect(404);
    expect((await b.appel('get', '/interventions', concurrent)).body).toEqual([]);
  });

  it('exige une vraie photo de chez nous', async () => {
    const base = { type: 'PONT_ABIME', ...PALMERAIE };
    await b.appel('post', '/causes', citoyen, base).expect(400);
    for (const photoUrl of [
      'http://169.254.169.254/latest',
      'http://localhost:3000/uploads/../.env',
      'http://localhost:3000/uploads/causes/x.jpg',
    ]) {
      await b.appel('post', '/causes', citoyen, { ...base, photoUrl }).expect(400);
    }
    await b
      .appel('post', '/signalements', citoyen, {
        ...PALMERAIE,
        niveau: 'MODERE',
        photoUrl: 'http://evil.example/x.jpg',
      })
      .expect(400);
  });

  it('demande la commune quand la position ne suffit pas', async () => {
    const photoUrl = await b.envoyerPhoto(citoyen);
    const ailleurs = { type: 'AUTRE', latitude: 6.8, longitude: -5.2, photoUrl };
    await b.appel('post', '/causes', citoyen, ailleurs).expect(400);
    await b.appel('post', '/causes', citoyen, { ...ailleurs, commune: 'Yamoussoukro' }).expect(201);
  });

  it('exige un motif de rejet et retire les points', async () => {
    const { id } = await signaler();
    await b.appel('patch', `/causes/${id}/moderation`, autorite, { decision: 'REJETE' }).expect(400);
    await valider(id);
    await b.appel('patch', `/causes/${id}/moderation`, autorite, { decision: 'REJETE', motif: 'Doublon' }).expect(200);
    expect(await points(citoyen)).toBe(0);
    expect((await b.appel('get', '/causes/miennes', citoyen)).body[0]).toMatchObject({
      statut: 'REJETE',
      motifRejet: 'Doublon',
    });
    await b.appel('get', `/causes/${id}`).expect(404);
  });

  it('résiste à deux agents qui valident en même temps', async () => {
    const { id } = await signaler();
    const r = await Promise.all(
      [1, 2, 3, 4].map(() => b.appel('patch', `/causes/${id}/moderation`, autorite, { decision: 'VALIDE' })),
    );
    expect(r.map((x) => x.status).sort()).toEqual([200, 409, 409, 409]);
    expect(await points(citoyen)).toBe(15);
  });

  it('attribue le badge Gardien des caniveaux après 3 validations', async () => {
    for (let i = 0; i < 3; i++) await valider((await signaler()).id);
    const { body } = await b.appel('get', '/utilisateurs/moi', citoyen);
    expect(body.badges.map((x: { badge: { code: string } }) => x.badge.code)).toEqual(['GARDIEN_CANIVEAUX']);
    expect((await b.appel('get', '/classement')).body.classement[0]).toMatchObject({ userId: citoyen.id, score: 45 });
  });
});

describe('Partenaires', () => {
  it('sont créés et rattachés par un administrateur', async () => {
    const orga = { nom: 'Voirie', type: 'SERVICE_TECHNIQUE' };
    await b.appel('post', '/organisations', autorite, orga).expect(403);
    const { body } = await b.appel('post', '/organisations', admin, orga).expect(201);
    await b.appel('post', '/organisations', admin, orga).expect(409);
    await b.appel('patch', `/utilisateurs/${citoyen.id}/role`, admin, { role: 'PARTENAIRE' }).expect(400);
    await b
      .appel('patch', `/utilisateurs/${citoyen.id}/role`, admin, { role: 'PARTENAIRE', organisationId: body.id })
      .expect(200);
    const { body: apres } = await b
      .appel('patch', `/utilisateurs/${citoyen.id}/role`, admin, { role: 'CITOYEN' })
      .expect(200);
    expect(apres.organisationId).toBeNull();
  });

  it("n'accepte pas une organisation inactive", async () => {
    const { id } = await signaler();
    await valider(id);
    await b.appel('patch', `/organisations/${recycleur.id}`, admin, { actif: false }).expect(200);
    await b.appel('post', `/causes/${id}/transmettre`, autorite, { organisationId: recycleur.id }).expect(400);
  });
});

describe('Analyse IA des photos', () => {
  it("transmet la photo d'un point noir et garde l'avis pour l'autorité seule", async () => {
    const avis = {
      causeVisible: true,
      typeEstime: 'CANIVEAU_BOUCHE',
      prioriteSuggeree: 'HAUTE',
      confiance: 0.9,
      resume: 'Caniveau plein',
      personneIdentifiable: false,
      source: 'ollama' as const,
    };
    const espion = vi.spyOn(b.ia, 'analyserCause').mockResolvedValue(avis);
    const { id } = await signaler();
    await vi.waitFor(async () =>
      expect((await b.appel('get', `/causes/${id}`, autorite)).body.analyseIa).toEqual(avis),
    );
    expect(espion.mock.calls[0][0]).toMatchObject({ type: 'image/png' });
    expect((await b.appel('get', `/causes/${id}`, citoyen)).body.analyseIa).toBeUndefined();
    espion.mockRestore();
  });

  it("analyse aussi la photo d'une inondation", async () => {
    const photo = {
      inondee: true,
      niveau: 'ELEVE' as const,
      confiance: 0.8,
      resume: 'Rue sous l’eau',
      personnesEnDanger: true,
      source: 'ollama' as const,
    };
    const espion = vi.spyOn(b.ia, 'analyserPhoto').mockResolvedValue(photo);
    const photoUrl = await b.envoyerPhoto(citoyen, '/signalements/photo');
    const { body } = await b
      .appel('post', '/signalements', citoyen, { ...PALMERAIE, niveau: 'MODERE', photoUrl })
      .expect(201);
    expect(body.description).toContain('genoux');
    await vi.waitFor(async () =>
      expect((await b.appel('get', `/signalements/${body.id}`)).body.analyseIa).toMatchObject({
        besoinSecours: true,
        photo,
      }),
    );
    espion.mockRestore();
  });
});
