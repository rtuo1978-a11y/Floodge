/**
 * Petite mémoire à durée limitée. Les demandes simultanées pour la même clé partagent un seul appel,
 * et une panne du service extérieur renvoie la dernière valeur connue si elle est assez récente.
 */
export class Memoire<T> {
  private readonly valeurs = new Map<string, { valeur: T; le: number }>();
  private readonly enCours = new Map<string, Promise<T>>();

  constructor(
    private readonly dureeMs: number,
    private readonly secoursMs = dureeMs * 6,
    private readonly max = 500,
  ) {}

  async lire(cle: string, charger: () => Promise<T>): Promise<T> {
    const connue = this.valeurs.get(cle);
    if (connue && Date.now() - connue.le < this.dureeMs) return connue.valeur;
    let p = this.enCours.get(cle);
    if (!p) {
      p = charger()
        .then((valeur) => {
          this.valeurs.delete(cle);
          this.valeurs.set(cle, { valeur, le: Date.now() });
          if (this.valeurs.size > this.max) this.valeurs.delete(this.valeurs.keys().next().value!);
          return valeur;
        })
        .finally(() => this.enCours.delete(cle));
      this.enCours.set(cle, p);
    }
    try {
      return await p;
    } catch (e) {
      if (connue && Date.now() - connue.le < this.secoursMs) return connue.valeur;
      throw e;
    }
  }
}

/** fetch avec délai maximum ; une réponse en erreur lève une exception. */
export async function telecharger(url: string, delaiMs = 6_000) {
  const res = await fetch(url, { headers: { 'user-agent': 'FlowManage/1.0 (projet etudiant ESATIC, Abidjan)' }, signal: AbortSignal.timeout(delaiMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}
