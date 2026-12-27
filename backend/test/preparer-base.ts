import { execSync } from 'node:child_process';
import { urlBaseTest } from './base.js';

/** Avant les tests : applique les migrations versionnées (on teste donc aussi les migrations). */
export default function () {
  const url = urlBaseTest();
  if (process.env.SANS_MIGRATION === '1') return; // base déjà migrée
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  });
}
