# Contrat d'API FlowManage — v1

Base : `http://<serveur>:3000/api/v1` · Documentation interactive : `http://<serveur>:3000/docs`

Authentification : en-tête `Authorization: Bearer <accessToken>` (obtenu à la connexion).
🔓 = public · 🔑 = connecté · 👮 = rôle requis · 🔧 = interne (`x-api-key`)

Les erreurs ont toujours la forme `{ "statusCode": 400, "message": "..." | ["..."], "error": "Bad Request" }`.

## Auth et profil

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| POST | `/auth/inscription` | 🔓 | `{ nom, email, motDePasse (≥8), telephone?, commune? }` | `{ accessToken, user }` |
| POST | `/auth/connexion` | 🔓 | `{ email, motDePasse }` | `{ accessToken, user }` |
| GET | `/utilisateurs/moi` | 🔑 | — | profil + `points` + `badges[]` |
| PATCH | `/utilisateurs/moi` | 🔑 | `{ nom?, telephone?, commune?, pushToken?, latitude?, longitude? }` | profil |
| GET | `/utilisateurs` | 👮 ADMIN | — | liste |
| PATCH | `/utilisateurs/:id/role` | 👮 ADMIN | `{ role: CITOYEN \| SECOURISTE \| AUTORITE \| ADMIN \| PARTENAIRE, organisationId? }` (obligatoire pour PARTENAIRE) | profil |

## Signalements

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| POST | `/signalements/photo` | 🔑 | multipart, champ `photo` (JPEG/PNG/WebP ≤ 8 Mo) | `{ url }` |
| POST | `/signalements` | 🔑 | `{ latitude, longitude, niveau: FAIBLE\|MODERE\|ELEVE, description?, photoUrl?, commune? }` | signalement |
| GET | `/signalements` | 🔓 | `?heures=48&statut=&commune=&lat=&lng=&rayonKm=` | liste (avec `auteur.nom`, `_count.confirmations`) |
| GET | `/signalements/miens` | 🔑 | — | liste |
| GET | `/signalements/:id` | 🔓 | — | signalement + zone |
| POST | `/signalements/:id/confirmer` | 🔑 | — | signalement (« je vois aussi l'eau ») |
| PATCH | `/signalements/:id/statut` | 👮 AUTORITE, ADMIN, SECOURISTE | `{ statut: CONFIRME\|REJETE\|RESOLU }` | signalement |

Exemple de signalement renvoyé :

```json
{
  "id": "c127…",
  "latitude": 5.3705, "longitude": -3.9625,
  "commune": "Cocody", "zoneId": "6f8d…",
  "niveau": "ELEVE", "statut": "EN_ATTENTE",
  "description": "La route est recouverte d'eau",
  "photoUrl": "https://…/photos/signalements/2026-11-20/….jpg",
  "analyseIa": { "graviteEstimee": "ELEVE", "credibilite": 0.8, "resume": "…", "besoinSecours": false },
  "auteur": { "id": "…", "nom": "Awa Koné" },
  "_count": { "confirmations": 2 },
  "createdAt": "2026-11-20T15:00:00.000Z"
}
```

## Alertes

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| GET | `/alertes` | 🔓 | `?lat=&lng=` (tri par distance, ajoute `distanceKm`) `&commune=` | alertes publiées en cours |
| GET | `/alertes/:id` | 🔓 | — | alerte publiée ; brouillon ou archive : 404 sauf 👮 AUTORITE, ADMIN |
| GET | `/alertes/brouillons` | 👮 AUTORITE, ADMIN | — | alertes à valider (dont celles du moteur de règles, `origine: AUTOMATIQUE`) |
| POST | `/alertes` | 👮 AUTORITE, ADMIN | `{ titre, message, niveau: INFO\|VIGILANCE\|RISQUE\|DANGER, type?, texteVocal?, zoneId?, commune?, latitude?, longitude?, rayonKm?, expireLe?, publier? }` | alerte |
| PATCH | `/alertes/:id/publier` | 👮 AUTORITE, ADMIN | — | alerte + `destinataires` ; **409** si déjà publiée ou si une alerte identique est en cours |
| PATCH | `/alertes/:id/archiver` | 👮 AUTORITE, ADMIN | — | alerte |

**Notification push reçue par le mobile** (`data`) :
`{ "type": "alerte", "alerteId": "…", "niveau": "DANGER", "texteVocal": "Alerte FlowManage. …" }` → l'application lit `texteVocal` à voix haute.
Autres types : `alerte_a_verifier` et `cause_a_verifier` (autorités), `secours` (secouristes), `intervention` (partenaires), `cause` (auteur du point noir).

## Points noirs (causes d'inondation)

Statuts : `A_VERIFIER → VALIDE → TRANSMIS → EN_COURS → TRAITE`, ou `REJETE`. Une action dans le mauvais ordre renvoie **409**.
Types : `CANIVEAU_BOUCHE`, `ORDURES_CANAL`, `CONSTRUCTION_BAS_FOND`, `PONT_ABIME`, `AUTRE` · Priorités : `BASSE`, `MOYENNE`, `HAUTE`, `URGENTE`.

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| POST | `/causes/photo` | 🔑 | multipart, champ `photo` | `{ url }` |
| POST | `/causes` | 🔑 | `{ type, latitude, longitude, photoUrl, description?, commune?, quartier? }` | point noir (`A_VERIFIER`, priorité calculée) |
| GET | `/causes` | 🔓 | `?type=&statut=&priorite=&commune=&lat=&lng=&rayonKm=` | dossiers vérifiés, **sans l'auteur** |
| GET | `/causes/miennes` | 🔑 | — | mes points noirs |
| GET | `/causes/bilan` | 🔓 | `?commune=` | `{ signales, aTraiter, enCours, traites, plastiqueKg, recetteFcfa, parType }` |
| GET | `/causes/:id` | 🔓 | — | dossier + `interventions[]` + `evenements[]` (contenu selon le rôle) |
| GET | `/causes/gestion` | 👮 AUTORITE, ADMIN | mêmes filtres | tous les statuts, avec auteur et `analyseIa` |
| PATCH | `/causes/:id/moderation` | 👮 AUTORITE, ADMIN | `{ decision: VALIDE\|REJETE, priorite?, motif? }` (motif obligatoire si rejet) | dossier |
| POST | `/causes/:id/transmettre` | 👮 AUTORITE, ADMIN | `{ organisationId, consigne? }` | dossier |
| PATCH | `/causes/:id/cloturer` | 👮 AUTORITE, ADMIN | — (une preuve doit exister) | dossier |

## Partenaires et interventions

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| GET | `/organisations` | 👮 AUTORITE, ADMIN | — | liste |
| POST / PATCH | `/organisations`, `/organisations/:id` | 👮 ADMIN | `{ nom, type: MAIRIE\|ENTREPRISE_RECYCLAGE\|SERVICE_TECHNIQUE, commune?, telephone?, email?, actif? }` | organisation |
| GET | `/interventions` | agent de l'organisation | `?statut=` | interventions de **mon** organisation |
| PATCH | `/interventions/:id/commencer` | agent de l'organisation | — | intervention |
| PATCH | `/interventions/:id/refuser` | agent de l'organisation | `{ motif }` | intervention (dossier à réaffecter) |
| POST | `/interventions/:id/preuve` | agent de l'organisation | `{ photoUrl?, commentaire?, plastiqueKg?, recetteFcfa? }` (photo ou commentaire) | intervention |
| PATCH | `/interventions/:id/renvoyer` | 👮 AUTORITE, ADMIN | `{ motif }` | intervention (complément demandé) |

## Rapports (mairie)

Paramètres communs : `?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ&commune=` (défaut : 90 derniers jours, 3 ans maximum). Accès 👮 AUTORITE, ADMIN.

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/rapports` | `{ periode, communes[], totaux, evolution[], quartiers[] }` |
| GET | `/rapports/export.pdf` | rapport de réunion : chiffres, évolution, carte de risque, points noirs à traiter |
| GET | `/rapports/export.xlsx` | 6 feuilles : synthèse, évolution, quartiers, zones, inondations, points noirs |

## Secours (SOS)

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| POST | `/secours` | 🔑 | `{ latitude, longitude, nbPersonnes?, description?, telephone? }` | demande |
| GET | `/secours/miennes` | 🔑 | — | mes demandes |
| GET | `/secours` | 👮 SECOURISTE, AUTORITE, ADMIN | `?statut=` | demandes en cours |
| PATCH | `/secours/:id` | 🔑 | `{ statut: PRISE_EN_CHARGE\|TERMINEE\|EN_ATTENTE\|ANNULEE }` | demande (le demandeur peut seulement annuler) |

## Carte, zones et météo

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| GET | `/zones` | 🔓 | `?commune=` | GeoJSON `FeatureCollection` (propriétés : `code, nom, commune, niveau, score, source, estDemo`) |
| GET | `/carte/localiser` | 🔓 | `?latitude=&longitude=` | `{ zone, commune }` |
| POST | `/carte/itineraire-sur` | 🔓 | `{ origine: {latitude, longitude}, destination: {…}, mode?: driving\|walking }` | itinéraires avec `sur: true/false` et points inondés évités |
| GET | `/lieux` | 🔓 | `?q=palmeraie` (`&rapide=1` pendant la frappe : quartiers seulement) | `[{ nom, detail, latitude, longitude }]` |
| GET | `/lieux/situation` | 🔓 | `?latitude=&longitude=` | `{ niveau: CALME\|VIGILANCE\|RISQUE\|DANGER, titre, raison, lieu, zone, signalements[], alertes[], pointsNoirs, sodexam: { aJour, majLe, vigilances[] }, station }` |
| GET | `/meteo` | 🔓 | `?latitude=&longitude=` | `{ maintenant, heures[24], jours[5], pluie, source }` (Open-Meteo) ; **503** si indisponible |
| GET | `/meteo/observations` | 🔓 | `?heures=24` | observations SODEXAM |

## Conseils et IA

| Méthode | Route | Accès | Corps / paramètres | Réponse |
|---|---|---|---|---|
| GET | `/conseils` | 🔓 | `?moment=AVANT\|PENDANT\|APRES` | conseils de référence |
| POST | `/conseils/personnalises` | 🔑 | `{ situation, commune?, niveauRisque? }` | `{ conseils: string[], source }` |
| POST | `/ia/chat` | 🔑 | `{ messages: [{ role: user\|assistant, content }] }` | `{ reponse, source }` |

## Badges et classement

| Méthode | Route | Accès | Paramètres | Réponse |
|---|---|---|---|---|
| GET | `/badges/miens` | 🔑 | — | tous les badges : `{ code, nom, description, obtenuLe, fois, valeur, cible }` |
| GET | `/badges` | 🔓 | — | liste des badges |
| GET | `/classement` | 🔓 | `?periode=2026-11` | `{ periode, classement: [{ rang, nom, commune, score, signalementsConfirmes }] }` |

## Routes internes (services ia / cartographie)

| Méthode | Route | Corps |
|---|---|---|
| POST | `/interne/zones/import` | `{ zones: [{ code, nom, commune, geometrie, niveau, score?, source, estDemo }] }` |
| PATCH | `/interne/zones/:code/risque` | `{ niveau, score, source? }` |
| POST | `/interne/meteo/observations` | `{ observations: [{ stationCode, stationNom?, latitude, longitude, pluieMm?, periodeH?, niveauEauCm?, observeLe, source? }] }` |
| GET | `/interne/signalements/recents` | `?heures=12` |
| GET | `/interne/causes/actives` | — |

`POST /interne/meteo/observations` renvoie aussi `alertesProposees` : alertes brouillons créées par les seuils de pluie.

## Service IA (appelé par le back-end uniquement)

`POST /analyse-signalement`, `POST /analyse-photo`, `POST /analyse-cause`, `POST /texte-vocal`, `POST /conseils`, `POST /chat` — détails dans `ia/README.md` (branche `ia`).

## Service cartographie (appelé par le back-end uniquement)

`GET /zones`, `GET /zones/localiser`, `POST /itineraires/sur`, `POST /sodexam/import`, `POST /risque/recalculer` — détails dans `cartographie/README.md` (branche `cartographie-donnees`).
