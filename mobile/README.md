# FlowManage — Application mobile

Application des habitants, des autorités et des secours.
**React Native · Expo SDK 58 · Expo Router · react-native-maps (Google Maps) · Lucide**

> **Logo** : `src/components/Logo.tsx` et icônes d'application dans `assets/` — règles de placement : `docs/marque/README.md` (branche `main`).
>
> **Design system** : style « accessible et rassurant » (bleu eau et bleu nuit, rouge réservé au danger et au SOS, icônes Lucide, polices Lexend + Atkinson Hyperlegible, contrastes WCAG AA vérifiés).
> - Jetons : `src/theme.ts` — composants : `src/components/ui.tsx`
> - Documentation : [`design/design-system.md`](design/design-system.md) et spécifications écran par écran : [`design/handoff.md`](design/handoff.md)
> - Règle d'équipe : aucune couleur, taille ou espacement « en dur » dans les écrans.

## Écrans

| Onglet / écran | Fichier | Fonction |
|---|---|---|
| Bienvenue | `src/app/bienvenue.tsx` | 3 pages de présentation à la première ouverture |
| Carte | `src/app/(onglets)/index.tsx` | Zones à risque colorées, **filtres** (signalements, niveaux de risque), bandeau d'alerte, **itinéraire sûr** (appui long = destination), bouton **SOS** |
| Alertes | `src/app/(onglets)/alertes.tsx` | Alertes en cours triées par distance, **filtres par niveau**, **lecture vocale**, rechargement toutes les minutes, lecture automatique des nouvelles alertes DANGER |
| Signaler | `src/app/(onglets)/signaler.tsx` | « L'eau monte » ou « Un point noir », puis **3 étapes** : photo, lieu, gravité ou type. Sans réseau, l'envoi est différé (`src/lib/fileAttente.tsx`) |
| Points noirs | `src/app/points-noirs.tsx` | Bilan (traités, plastique collecté) et suivi de mes signalements |
| Dossier | `src/app/cause/[id].tsx` | Avant / après, avancement, actions selon le rôle |
| Gestion | `src/app/gestion-causes.tsx` | Autorité : vérifier, affecter, suivre, clôturer |
| Mode conduite | `src/app/conduite.tsx` | Eau devant moi (distance, voix), signalement d'un geste annulable 5 s, nouveau trajet si la route est inondée |
| Tableau de bord | `src/app/tableau-de-bord.tsx` | Mairie : chiffres, évolution, quartiers, exports **PDF et Excel** |
| Espace partenaire | `src/app/partenaire.tsx` | Interventions reçues, preuve de traitement |
| Conseils | `src/app/(onglets)/conseils.tsx` | Conseils avant / pendant / après (écoute vocale), conseils personnalisés par l'IA |
| Profil | `src/app/(onglets)/profil.tsx` | Points, **prochain objectif** (barre de progression), **badges**, classement **Meilleur citoyen du mois**, mes signalements |
| SOS | `src/app/sos.tsx` | Alerte secours (**maintenir 1,5 s**) avec position, suivi de la prise en charge, numéros d'urgence (180, 185, 110) |
| Signalement | `src/app/signalement/[id].tsx` | Détail, « je vois aussi l'eau », vérification par les autorités, analyse IA |
| Assistant | `src/app/assistant.tsx` | Discussion avec l'IA FlowManage |
| Espace autorités | `src/app/autorite.tsx` | Publier les alertes proposées par le moteur de règles, vérifier les signalements |
| Espace secours | `src/app/secours.tsx` | Demandes SOS, prise en charge, itinéraire, appel |

Le code qui parle à l'API est regroupé dans `src/lib/api.ts` (même noms de routes que `docs/api.md`).

## Lancer l'application

1. Démarrer le back-end (branche `backend`) et noter l'adresse IP de l'ordinateur (`ipconfig` sur Windows).
2. Configurer et lancer :

   ```bash
   cd mobile
   npm install
   cp .env.example .env        # mettre l'IP : EXPO_PUBLIC_API_URL=http://192.168.x.x:3000/api/v1
   npx expo start
   ```

3. Scanner le QR code avec **Expo Go** (Android / iOS). Le téléphone et l'ordinateur doivent être sur le **même Wi-Fi**.

Comptes de test (après `npm run seed` côté back-end, mot de passe `FlowManage2026!`) : `citoyen1@flowmanage.ci`, `autorite@flowmanage.ci`, `secours@flowmanage.ci`, `recyclage@flowmanage.ci`.

## Voir l'application dans le navigateur (sans téléphone)

```bash
npm run web          # ouvre http://localhost:8081
```

Dans ce mode, la carte Google est remplacée par une **carte simplifiée** (zones et signalements dessinés sans fond de carte réel) : `react-native-maps` ne fonctionne que sur téléphone. Le reste de l'application est identique. Les remplacements sont dans `apercu-web/` et `metro.config.js`.
Pour l'aperçu web, mettre `EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1` dans `.env`.

## Notifications push et alertes vocales

- Dans **Expo Go**, les alertes sont rechargées toutes les minutes dans l'onglet Alertes et les nouvelles alertes DANGER sont **lues à voix haute** automatiquement.
- Les **notifications push** (alerte reçue téléphone verrouillé) ne fonctionnent pas dans Expo Go sur Android : il faut un *development build* :

  ```bash
  npm install -g eas-cli
  eas login
  eas init                     # copie l'identifiant dans EAS_PROJECT_ID du .env
  eas build --profile development --platform android
  ```

  Pour Android, configurer aussi les identifiants Firebase (FCM V1) : https://docs.expo.dev/push-notifications/fcm-credentials/
- Quand une notification d'alerte arrive, l'application lit le champ `texteVocal` à voix haute.

## Google Maps

Dans Expo Go, la carte fonctionne sans clé. Pour un build (APK), créer une clé **Maps SDK for Android** (et iOS) dans Google Cloud et la mettre dans `GOOGLE_MAPS_API_KEY` du `.env` (lue par `app.config.ts`).

## Vérifier le code

```bash
npm run typecheck
```

## À faire (suite du projet)

- [ ] Reporter les jetons du design system dans une bibliothèque Figma
- [ ] Mode sombre (jetons prêts, palette sombre à définir)
- [ ] Mode hors connexion : enregistrer le signalement et l'envoyer au retour du réseau
- [ ] Rédaction d'une alerte depuis l'espace autorités (aujourd'hui : publication des propositions, création via l'API)
- [ ] Choix de la destination par recherche d'adresse pour l'itinéraire sûr
- [ ] Langues locales pour les alertes vocales
