import 'dotenv/config';

/** Adresse de la base de test. Refuse toute base dont le nom ne contient pas « test » : les tests la VIDENT. */
export function urlBaseTest(): string {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) {
    throw new Error(
      'DATABASE_URL_TEST manquante. Exemple : postgresql://postgres:motdepasse@localhost:5432/flowmanage_test (base vide à créer)',
    );
  }
  const nom = new URL(url).pathname.slice(1);
  if (!/test/i.test(nom))
    throw new Error(`Refus : la base « ${nom} » n'est pas une base de test (son nom doit contenir « test »)`);
  return url;
}
