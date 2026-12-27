import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'node:path';

/** Réglages communs au serveur (main.ts) et aux tests d'intégration. */
export function configurer(app: NestExpressApplication) {
  app.setGlobalPrefix('api/v1');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Photos enregistrées en local quand Supabase Storage n'est pas configuré
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  return app;
}
