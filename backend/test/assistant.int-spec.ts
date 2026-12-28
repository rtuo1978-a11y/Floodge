import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { demarrer, type Banc } from './app.js';

let ctx: Banc;

describe('Assistant et personnage', () => {
  beforeAll(async () => {
    ctx = await demarrer();
  });
  beforeEach(() => ctx.vider());
  afterAll(() => ctx.app.close());

  it("répond sans service d'IA, et met le danger en premier", async () => {
    const c = await ctx.compte();
    const demander = (content: string) => ctx.appel('post', '/ia/chat', c, { messages: [{ role: 'user', content }] });
    expect((await demander('Nous sommes bloqués, au secours')).body).toMatchObject({ urgence: true });
    expect((await demander('Comment préparer un sac ?')).body.reponse).toContain('lampe');
    expect((await demander('Y a-t-il une alerte ?')).body.reponse).toContain('Aucune alerte');
  });

  it('enregistre le personnage et refuse une valeur inconnue', async () => {
    const c = await ctx.compte();
    expect((await ctx.appel('patch', '/utilisateurs/moi', c, { avatar: '2-1-0-3' })).body.avatar).toBe('2-1-0-3');
    expect((await ctx.appel('get', '/utilisateurs/moi', c)).body.avatar).toBe('2-1-0-3');
    expect((await ctx.appel('patch', '/utilisateurs/moi', c, { avatar: '<script>' })).status).toBe(400);
  });
});
