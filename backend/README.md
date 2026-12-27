# FlowManage — Back-end

API principale de FlowManage : comptes, signalements, alertes, secours, conseils, badges, zones à risque.
**NestJS 12 · Prisma 7 · Supabase (PostgreSQL + Storage) · notifications push Expo**

## Installation

```bash
cd backend
npm install            # génère aussi le client Prisma (postinstall)
cp .env.example .env   # puis remplir les valeurs Supabase
```

### Créer la base sur Supabase

1. Créer un projet sur [supabase.com](https://supabase.com) (région la plus proche : `eu-west`).
2. *Project Settings → Database* : copier les URL **Transaction pooler** (`DATABASE_URL`) et **Direct connection** (`DIRECT_URL`) dans `.env`.
3. *Storage* : créer un bucket **public** nommé `photos`, puis copier `SUPABASE_URL` et la clé `service_role` dans `.env`.
4. Créer les tables et les données de démonstration :

```bash
npm run prisma:deploy   # applique les migrations versionnées de prisma/migrations/
npm run seed
```

> **Base déjà créée avant les migrations versionnées ?** Dire à Prisma que la première est déjà appliquée, puis déployer la suite (sauvegarder la base avant) :
> `npx prisma migrate resolve --applied 20261117100000_init` puis `npm run prisma:deploy`.
> Pour modifier le schéma ensuite : `npm run prisma:migrate -- --name ma_modification`, et committer le dossier créé.

> Pas de Supabase sous la main ? Une base PostgreSQL locale marche aussi : mettre la même URL dans `DATABASE_URL` et `DIRECT_URL`.

## Lancer

```bash
npm run start:dev
```

- API : http://localhost:3000/api/v1
- Documentation interactive (Swagger) : http://localhost:3000/docs
- Pour tester depuis le téléphone, utiliser l'IP de l'ordinateur sur le Wi-Fi (ex. `http://192.168.1.20:3000/api/v1`).

Comptes de démonstration (mot de passe `FlowManage2026!`) :

| E-mail | Rôle |
|---|---|
| admin@flowmanage.ci | ADMIN |
| autorite@flowmanage.ci | AUTORITE (publie les alertes) |
| secours@flowmanage.ci | SECOURISTE |
| recyclage@flowmanage.ci, voirie@flowmanage.ci | PARTENAIRE (organisations fictives) |
| citoyen1@flowmanage.ci … citoyen3@flowmanage.ci | CITOYEN |

## Tests

```bash
npm test                    # règles, seuils de pluie, points noirs, badges, géographie (sans base)
npm run test:integration    # vraie API + vraie base PostgreSQL : renseigner DATABASE_URL_TEST
```

## Organisation du code

```
src/
├── auth/             inscription, connexion (JWT)
├── utilisateurs/     profil, jeton push, rôles (admin)
├── signalements/     signalement citoyen, photo, confirmation, vérification
├── causes/           points noirs, partenaires, interventions (module séparé)
├── rapports/         tableau de bord de la mairie, exports PDF et Excel
├── meteo/            seuils de pluie → alerte proposée
├── regles/           règles pures : signalements concordants, seuils de pluie
├── alertes/          brouillon → publication → notification push + texte vocal
├── secours/          bouton SOS, prise en charge par les secouristes
├── conseils/         conseils avant/pendant/après + conseils IA + assistant
├── badges/           points, badges, classement, « Meilleur citoyen du mois » (tâche mensuelle)
├── carte/            zones GeoJSON, météo SODEXAM, itinéraire sûr, routes internes
├── integrations/     clients IA et cartographie, notifications Expo, stockage photos
├── common/           garde d'authentification, décorateurs, calculs géographiques
└── prisma/           connexion à la base
prisma/
├── schema.prisma     modèle de données
└── seed.ts           données de démonstration
```

## Fonctionnement clé

**Signalement → alerte**
1. Un citoyen envoie un signalement (position, niveau, description, photo).
2. Le back-end retrouve la commune et la zone à risque (service cartographie, sinon zones de la base).
3. Le service IA analyse la description en arrière-plan (gravité, crédibilité, résumé).
4. Le moteur de règles (`src/regles/regles.ts`) vérifie : **≥ 3 personnes différentes à moins de 500 m en 2 h** (auteurs + confirmations, niveaux MODERE/ELEVE) → une alerte **brouillon** est créée et les autorités sont notifiées.
5. Une autorité vérifie puis **publie** : le texte vocal est généré par l'IA, la notification push part vers les habitants de la zone.

**Point noir → nettoyage**
1. Le citoyen envoie une photo et sa position → `A_VERIFIER` (invisible du public).
2. FlowManage vérifie → `VALIDE` (sur la carte) ou `REJETE` (avec motif).
3. L'autorité choisit une mairie, un recycleur ou un service technique → `TRANSMIS`.
4. Le partenaire commence → `EN_COURS`, puis envoie une preuve (photo ou commentaire, plastique en kg).
5. L'autorité clôture → `TRAITE`, ou demande un complément.

L'identité du citoyen n'est montrée qu'aux autorités, jamais au public ni au partenaire.

**Rapports de la mairie** (`GET /rapports`, `/rapports/export.pdf`, `/rapports/export.xlsx`) : chiffres, évolution, quartiers, carte de risque et points noirs, par période et par commune. Aucun nom ni texte libre de citoyen.

**Pluie → alerte** : à chaque import de mesures, les cumuls 1 h, 6 h et 24 h sont comparés aux seuils de `src/regles/pluie.ts` (Vigilance, Risque, Danger). Une alerte **brouillon** est créée et les autorités sont prévenues. ⚠️ Seuils de départ, à valider avec la SODEXAM.

**Points citoyens** (`src/badges/bareme.ts`) : signalement +5, confirmé par une autorité +20, rejeté −10, confirmation d'un autre signalement +2, point noir validé +15, traité +10, rejeté −5.
Le 1er de chaque mois, le premier du classement reçoit le badge **Meilleur citoyen du mois**.

## Routes internes

Les services `ia/` et `cartographie/` appellent `/api/v1/interne/...` avec l'en-tête `x-api-key: <INTERNAL_API_KEY>` :

- `POST /interne/zones/import` — zones à risque (GeoJSON)
- `PATCH /interne/zones/:code/risque` — nouveau niveau / score calculé
- `POST /interne/meteo/observations` — observations SODEXAM
- `GET /interne/signalements/recents?heures=12` — points inondés récents
- `GET /interne/causes/actives` — points noirs vérifiés et non traités

La liste complète des routes est dans [`docs/api.md`](https://github.com/rtuo1978-a11y/Floodge/blob/main/docs/api.md) (branche `main`).
