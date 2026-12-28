# Mettre FlowManage en ligne gratuitement

**Supabase** garde la base et les photos, **Render** fait tourner l'API et la version web à une seule adresse. Compter 30 minutes.

## 1. Supabase

1. Créer un projet sur https://supabase.com (région `Central EU (Frankfurt)`, la même que Render).
2. *Storage* : créer un bucket **public** nommé `photos`.
3. *Connect → Session pooler* : copier l'adresse (port 5432) et y mettre le mot de passe de la base → `DATABASE_URL`. Ne pas prendre *Direct connection* : elle demande IPv6, que Render n'a pas. Mot de passe oublié : *Reset database password*, avec des lettres et des chiffres seulement.
4. *Settings → API Keys* : copier la clé **secrète** → `SUPABASE_SERVICE_ROLE_KEY`. Elle donne tous les droits : ne jamais la mettre dans le code ni dans un message.
5. Dans `render.yaml`, mettre l'adresse du projet dans `SUPABASE_URL`.

## 2. Render

1. Se connecter à https://render.com avec GitHub.
2. *New → Blueprint*, choisir le dépôt `Floodge` et la branche `integration` : Render lit `render.yaml`.
3. Coller les deux secrets, puis valider.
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

## Brancher une vraie IA pour l'aide (facultatif, gratuit)

Sans clé, l'aide de l'écran Conseils répond avec des réponses préparées (`backend/src/conseils/reponses.ts`). Pour une vraie IA :

1. Créer un compte sur https://console.groq.com, puis une clé (**API Keys**).
2. Render → service → **Environment** → ajouter `IA_CHAT_CLE` avec cette clé. Ne jamais la mettre dans le code ni dans un message.
3. Enregistrer : le site redémarre.

Le quota gratuit est limité par jour et peut changer. Quand il est dépassé, l'aide revient seule aux réponses préparées. Les questions sont envoyées à Groq : ne pas y mettre de données personnelles. Les messages de danger (« bloqué », « au secours »…) reçoivent toujours la réponse préparée, avec le 180.
