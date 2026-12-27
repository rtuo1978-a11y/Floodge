/**
 * Supabase propose deux adresses presque identiques. Celle du port 6543 (« Transaction pooler ») bloque
 * les migrations Prisma : on passe sur le port 5432 (« Session pooler »), même serveur et même mot de passe.
 */
export const adresseBase = (url: string) => url.trim().replace(/(\.pooler\.supabase\.com):6543\b/, '$1:5432');
