import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Réglages communs au serveur (main.ts) et aux tests d'intégration. */
export function configurer(app: NestExpressApplication) {
  app.setGlobalPrefix('api/v1');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Photos enregistrées en local quand Supabase Storage n'est pas configuré
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  // Version web de l'application (dossier `mobile` exporté), servie à la même adresse que l'API
  const web = process.env.WEB_DIR && resolve(process.env.WEB_DIR);
  if (web && existsSync(join(web, 'index.html'))) {
    app.useStaticAssets(web);
    app.use((req: Request, res: Response, next: NextFunction) => {
      const page = req.method === 'GET' && !/^\/(api|docs|uploads)(\/|-|$)/.test(req.path) && !/\.\w+$/.test(req.path);
      return page ? res.sendFile(join(web, 'index.html')) : next();
    });
  }
  return app;
}
