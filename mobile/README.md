# FlowManage — Application mobile

Application des habitants, des autorités et des secours.
**React Native · Expo SDK 58 · Expo Router · carte OpenStreetMap · Lucide**

> **Logo** : `src/components/Logo.tsx` et icônes d'application dans `assets/` — règles de placement : `docs/marque/README.md` (branche `main`).
>
> **Design system** : style « accessible et rassurant » (blanc et bleu ciel, actions en bleu marine, rouge réservé au danger et au SOS, icônes Lucide, polices Lexend + Atkinson Hyperlegible, contrastes WCAG AA vérifiés).
> - Jetons : `src/theme.ts` — composants : `src/components/ui.tsx`
> - Documentation : [`design/design-system.md`](design/design-system.md) et spécifications écran par écran : [`design/handoff.md`](design/handoff.md)
> - Règle d'équipe : aucune couleur, taille ou espacement « en dur » dans les écrans.

## Écrans

| Onglet / écran | Fichier | Fonction |
|---|---|---|
| Bienvenue | `src/app/bienvenue.tsx` | 3 pages de présentation à la première ouverture |
| Accueil | `src/app/(onglets)/index.tsx` | **Météo en direct** de l'endroit où l'on est, ce qui s'y passe, pluie heure par heure, SOS |
| Carte | `src/app/(onglets)/carte.tsx` | **Recherche d'un endroit**, fiche de l'endroit touché, trajet qui évite l'eau, filtres |
| Recherche, Lieu | `src/app/recherche.tsx`, `lieu.tsx` | Quartiers, rues, marchés ; situation, signalements et prévisions sur 5 jours |
| Alertes | `src/app/(onglets)/alertes.tsx` | Alertes en cours triées par distance, **filtres par niveau**, **lecture vocale**, rechargement toutes les minutes, lecture automatique des nouvelles alertes DANGER |
| Signaler | `src/app/(onglets)/signaler.tsx` | « L'eau monte » ou « Un point noir », puis **3 étapes** : photo, lieu, gravité ou type. Sans réseau, l'envoi est différé (`src/lib/fileAttente.tsx`) |
| Points noirs | `src/app/points-noirs.tsx` | Bilan (traités, plastique collecté) et suivi de mes signalements |
| Dossier | `src/app/cause/[id].tsx` | Avant / après, avancement, actions selon le rôle |
| Gestion | `src/app/gestion-causes.tsx` | Autorité : vérifier, affecter, suivre, clôturer |
| Mode conduite | `src/app/conduite.tsx` | Eau devant moi (distance, voix), signalement d'un geste annulable 5 s, nouveau trajet si la route est inondée |
| Tableau de bord | `src/app/tableau-de-bord.tsx` | Mairie : chiffres, évolution, quartiers, exports **PDF et Excel** |
| Espace partenaire | `src/app/partenaire.tsx` | Interventions reçues, preuve de traitement |
| Conseils | `src/app/conseils.tsx` | Conseils avant / pendant / après (écoute vocale), conseils personnalisés par l'IA |
| Profil | `src/app/(onglets)/profil.tsx` | Points, **prochain objectif** (barre de progression), **badges**, classement **Meilleur citoyen du mois**, mes signalements |
| SOS | `src/app/sos.tsx` | Alerte secours (**maintenir 1,5 s**) avec position, suivi de la prise en charge, numéros d'urgence (180, 185, 110) |
| Signalement | `src/app/signalement/[id].tsx` | Détail, « je vois aussi l'eau », vérification par les autorités, analyse IA |
| Personnage | `src/app/personnage.tsx` | Choisir son visage, voir les tenues à gagner |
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

## Version web

```bash
npm run web          # ouvre http://localhost:8081
```

Même application que sur téléphone. La carte y utilise Leaflet et OpenStreetMap (`apercu-web/carte.js`), car `react-native-maps` n'existe que sur téléphone. En local, mettre `EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1` dans `.env`.

Mise en ligne gratuite : `docs/deploiement.md` (branche `integration`).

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

## Application Android (APK)

Téléchargement direct : https://github.com/rtuo1978-a11y/Floodge/releases/latest/download/FlowManage.apk

Publier une nouvelle version : augmenter `version` dans `app.json`, puis sur GitHub : **Releases → Draft a new release**, étiquette `v0.2.0`, cible `integration`, **Publish release**. L'APK s'y ajoute tout seul en 15 minutes environ, si l'essai réussit.

GitHub la fabrique tout seul à chaque changement de `mobile/` sur `integration` (`.github/workflows/android.yml`), sans compte Expo.

1. GitHub → onglet **Actions** → dernière exécution d'**Application Android** (être connecté à GitHub).
2. **Artifacts** → `FlowManage-android` : un fichier zip qui contient `FlowManage.apk`.
3. Envoyer `FlowManage.apk` sur le téléphone, l'ouvrir et accepter l'installation depuis cette source.

L'APK est signé avec la clé de test d'Android : bon pour une démonstration, pas pour le Play Store. Les notifications téléphone verrouillé demandent en plus Firebase (voir plus haut).

## iPhone

Un APK ne s'installe pas sur iPhone. Ouvrir le site dans **Safari** → **Partager** → **Sur l'écran d'accueil** : l'icône FlowManage ouvre l'application en plein écran. Une version App Store ou TestFlight demande un compte Apple Developer payant.

## Carte

Sur Android, la carte est celle d'OpenStreetMap (`carte-telephone/`), sans clé ni carte bancaire. Pour revenir à Google Maps, mettre une clé **Maps SDK for Android** dans `GOOGLE_MAPS_API_KEY` du `.env`. Sur iPhone, la carte est celle d'Apple.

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
