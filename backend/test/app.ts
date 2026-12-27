import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import type { Role } from '../src/generated/prisma/enums.js';
import { urlBaseTest } from './base.js';

export const CLE = 'cle-interne-de-test';

/** Démarre l'API complète. Seuls les services extérieurs (IA, cartographie, push) sont simulés. */
export async function demarrer() {
  process.env.DATABASE_URL = urlBaseTest();
  process.env.JWT_SECRET = 'secret-de-test';
  process.env.INTERNAL_API_KEY = CLE;
  process.env.PUBLIC_URL = 'http://localhost:3000';
  process.env.IA_URL = '';
  process.env.CARTO_URL = '';
  process.env.SUPABASE_URL = '';

  const { AppModule } = await import('../src/app.module.js');
  const { configurer } = await import('../src/configurer.js');
  const { IaClient } = await import('../src/integrations/ia.client.js');
  const { NotificationsService } = await import('../src/integrations/notifications.service.js');
  const { PrismaService } = await import('../src/prisma/prisma.service.js');

  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = configurer(module.createNestApplication<NestExpressApplication>({ logger: ['error'] }));
  const prisma = app.get(PrismaService);
  const ia = app.get(IaClient);
  const push = vi.spyOn(app.get(NotificationsService), 'envoyerA').mockResolvedValue(0);
  await app.init();

  async function vider() {
    await prisma.$executeRaw`TRUNCATE "User", "Organisation", "ZoneRisque", "Alerte", "ObservationMeteo", "Badge" CASCADE`;
    push.mockClear();
  }

  let n = 0;
  /** Crée un compte par l'API, puis lui donne un rôle comme le ferait un administrateur. */
  async function compte(role: Role = 'CITOYEN', organisationId?: string) {
    const email = `test${++n}@exemple.ci`;
    const motDePasse = 'motdepasse-de-test';
    await http()
      .post('/api/v1/auth/inscription')
      .send({ nom: `Test ${n}`, email, motDePasse })
      .expect(201);
    const { id } = await prisma.user.update({ where: { email }, data: { role, organisationId } });
    const { body } = await http().post('/api/v1/auth/connexion').send({ email, motDePasse }).expect(200);
    return { id, jeton: body.accessToken as string };
  }

  const http = () => request(app.getHttpServer());
  type Methode = 'get' | 'post' | 'patch';
  /** Appel d'API : appel('post', '/causes', compte, corps) */
  function appel(methode: Methode, chemin: string, qui?: { jeton: string } | null, corps?: object) {
    const r = http()[methode](`/api/v1${chemin}`);
    if (qui) r.set('authorization', `Bearer ${qui.jeton}`);
    return corps ? r.send(corps) : r;
  }
  const interne = (methode: Methode, chemin: string, corps?: object) => {
    const r = http()[methode](`/api/v1${chemin}`).set('x-api-key', CLE);
    return corps ? r.send(corps) : r;
  };

  // Plus petit PNG valide (1 × 1 pixel)
  const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  async function envoyerPhoto(qui: { jeton: string }, chemin = '/causes/photo') {
    const { body } = await http()
      .post(`/api/v1${chemin}`)
      .set('authorization', `Bearer ${qui.jeton}`)
      .attach('photo', PNG, { filename: 'photo.png', contentType: 'image/png' })
      .expect(201);
    return body.url as string;
  }

  return { app, prisma, ia, push, vider, compte, appel, interne, envoyerPhoto };
}

export type Banc = Awaited<ReturnType<typeof demarrer>>;
export const PALMERAIE = { latitude: 5.3705, longitude: -3.9625 };
