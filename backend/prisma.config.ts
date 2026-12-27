import 'dotenv/config';
import { defineConfig } from 'prisma/config';
import { adresseBase } from './src/prisma/adresse';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Facultatif : une autre adresse pour les migrations. Sur Supabase, le « Session pooler » (port 5432) convient aux deux.
    // Valeur vide acceptée pour `prisma generate`, qui n'a pas besoin de la base.
    url: adresseBase(process.env.DIRECT_URL || process.env.DATABASE_URL || ''),
  },
});
