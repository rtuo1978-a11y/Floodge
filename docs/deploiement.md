# Mettre FlowManage en ligne gratuitement

**Supabase** garde la base et les photos, **Render** fait tourner l'API et la version web à une seule adresse. Compter 30 minutes.

## 1. Supabase

1. Créer un projet sur https://supabase.com (région `Central EU (Frankfurt)`, la même que Render) et noter le mot de passe de la base.
2. *Storage* : créer un bucket **public** nommé `photos`.
3. *Connect* : copier deux adresses.
   - **Transaction pooler** (port 6543) → `DATABASE_URL`, en ajoutant `?pgbouncer=true` à la fin
   - **Session pooler** (port 5432) → `DIRECT_URL`. Ne pas prendre *Direct connection* : elle demande IPv6, que Render n'a pas.
4. *Project Settings → API* : copier l'adresse du projet (`SUPABASE_URL`) et la clé `service_role` (`SUPABASE_SERVICE_ROLE_KEY`). Cette clé donne tous les droits : ne jamais la mettre dans le code ni dans un message.

## 2. Render

1. Se connecter à https://render.com avec GitHub.
2. *New → Blueprint*, choisir le dépôt `Floodge` et la branche `integration` : Render lit `render.yaml`.
3. Coller les quatre valeurs de Supabase, puis lancer.
4. Ouvrir l'adresse `https://….onrender.com`. Sur téléphone, *Ajouter à l'écran d'accueil* l'installe comme une application.
5. Mot de passe des comptes de démonstration : *Environment → MOT_DE_PASSE_DEMO*. Celui du README ne marche pas en ligne, exprès.

Chaque envoi sur la branche `integration` met le site à jour.

## Limites du gratuit

- **Render** s'endort après 15 minutes sans visite ; le réveil prend environ une minute. Ouvrir le site quelques minutes avant une présentation.
- **Supabase** met le projet en pause après une semaine sans activité : le relancer depuis son tableau de bord.
- Endormi, le serveur ne lance pas la tâche du 1er du mois (badge « Meilleur citoyen »).
- **L'IA (Ollama)** a besoin de plusieurs Go de mémoire : elle ne tourne pas sur un serveur gratuit. L'app fonctionne sans, avec ses réponses de secours.
- **Une vraie alerte ne doit pas dépendre d'un serveur qui dort** : pour un usage réel, prendre une offre payante.

## Envoyer la pluie vers le site en ligne

Le service cartographie peut rester sur un ordinateur. Dans `cartographie/.env` : `BACKEND_URL=https://….onrender.com/api/v1` et `INTERNAL_API_KEY` = la valeur affichée dans Render. Puis `npm run zones:envoyer` et `npm run sodexam:importer -- fichier.csv`.

## Application Android reliée au site

Dans `mobile/.env` : `EXPO_PUBLIC_API_URL=https://….onrender.com/api/v1`, puis `npx expo start` ou un build EAS.
