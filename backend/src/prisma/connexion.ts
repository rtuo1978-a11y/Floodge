import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Connexion à PostgreSQL. Vers Supabase, le trafic passe par internet : on le chiffre.
 * Le « Session pooler » gratuit accepte 15 connexions : 5 par serveur laissent passer un déploiement.
 * (Leur certificat n'est pas signé par une autorité publique, d'où l'absence de vérification.)
 */
export function adaptateur(url: string) {
  const supabase = /\.supabase\.(co|com)$/.test(new URL(url).hostname);
  return new PrismaPg({ connectionString: url, ...(supabase ? { ssl: { rejectUnauthorized: false }, max: 5 } : {}) });
}
