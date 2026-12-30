# Design system FlowManage

**Style : « rassurant et joueur ».** FlowManage s'adresse à tout le monde, y compris sous la pluie, au soleil, avec un petit téléphone ou dans l'urgence. La lisibilité et le contraste passent avant les effets.

Code : jetons dans `src/theme.ts`, composants dans `src/components/ui.tsx`, animations dans `src/components/anim.tsx`, logo dans `src/components/Logo.tsx` (`Logo`, `NomMarque`, `LogoComplet`), retours haptiques dans `src/lib/haptique.ts`.

Logo et règles de placement : `docs/marque/README.md` (branche `main`).

## Principes

1. **Le bleu rassure, le rouge alerte.** Le bleu ciel et le blanc dominent. Le rouge est **réservé** au danger et au SOS : on ne l'utilise jamais pour décorer.
2. **Jamais la couleur seule.** Un niveau (inondation, risque, alerte, statut) est toujours affiché avec **une icône et un texte** (`PastilleNiveau`), pour les daltoniens et les écrans abîmés.
3. **Une action principale par écran**, en bouton plein. Les actions secondaires sont en contour ou fantôme.
4. **Zones tactiles ≥ 48 px**, espacées d'au moins 8 px.
5. **Aucune valeur en dur** dans les écrans : couleurs, tailles, espacements et rayons passent par `theme.ts`.
6. **Aucun emoji comme icône** : icônes vectorielles [Lucide](https://lucide.dev), trait de 2 px.

## Jetons

### Couleurs sémantiques

**Blanc et bleu ciel dominent.** Bleu marine, vert, orange et rouge servent aux fonctions, jamais à décorer.

| Couleur | Valeur | Usage | Jetons |
|---|---|---|---|
| Blanc | `#FFFFFF` | Cartes, champs, barre d'onglets | `surface` |
| Bleu ciel | `#7CCBF7` · `#DDF1FD` · `#E9F6FE` | Grands blocs · fonds d'icônes · fond des écrans | `heros` (texte `surHeros`), `primaireDoux`, `fond` |
| Bleu marine | `#123A66` | Titres, boutons, liens, points noirs sur la carte | `primaire`, `titre`, `marine`, `pointNoir` |
| Vert | `#2E7D32` | Sûr, traité, prévention et recyclage | `sure`, `succes`, `secondaire` |
| Orange clair / orange | `#FFB454` / `#C2410C` | Vigilance / risque élevé, intervention en cours | `vigilance`, `risque` |
| Rouge | `#C62828` | Danger réel, SOS, erreurs | `danger`, `sos`, `erreur` |

### Niveaux

| Cran | Texte · aplat | Inondation | Zone | Alerte |
|---|---|---|---|---|
| Vert | `#2E7D32` | — | Risque faible | — |
| Orange clair | `#8A4B00` · `#FFB454` avec texte foncé | Pieds mouillés | Risque modéré | Vigilance |
| Orange | `#C2410C` | Jusqu'aux genoux | Risque élevé | Risque élevé |
| Rouge | `#C62828` | Danger | Risque très élevé | Danger |

`StyleNiveau` sépare `couleur` (texte) et `plein` (aplat). Pour un marqueur ou un bandeau, utiliser `aplat(niveau)`.

Sur la carte, l'eau est un **rond** de couleur, un point noir est un **carré bleu marine** : la forme suffit à les distinguer.

Contraste minimal mesuré sur toutes les paires texte / fond, de jour comme de nuit : 4,56:1 (WCAG AA demande 4,5:1).

### Typographie

| Jeton | Police | Taille / interligne | Usage |
|---|---|---|---|
| `affiche` | Plus Jakarta Sans ExtraBold | 34 / 42 | Nom de l'app, bouton SOS |
| `titre1` | Plus Jakarta Sans ExtraBold | 27 / 34 | Titre d'écran, statistiques |
| `titre2` | Plus Jakarta Sans Bold | 21 / 27 | Titre de carte importante |
| `titre3` | Plus Jakarta Sans Bold | 17 / 23 | Titre de section, de carte |
| `corps` / `corpsGras` | Plus Jakarta Sans Medium / Bold | 16 / 24 | Texte courant (jamais moins de 16) |
| `petit` / `petitGras` | Plus Jakarta Sans Medium / Bold | 14 / 20 | Méta-informations, aides |
| `legende` | Plus Jakarta Sans Bold | 12 / 16 | Pastilles, repères |
| `bouton` / `boutonPetit` | Plus Jakarta Sans Bold | 17 / 23 · 15 / 20 | Libellés de boutons |

**Pourquoi cette police ?** *Plus Jakarta Sans* est nette et ouverte : elle reste lisible en petit, dehors, en plein soleil.


### Personnages et images

- `Personnage` : visage choisi (peau, coiffure, accessoire, haut), tenue selon les points. Grades dans `src/lib/personnage.ts` : 0, 10, 50, 120 et 250 points. Dessins originaux, à ne pas remplacer par ceux d'une autre marque.
- `IllustrationConseil` : une image par conseil, choisie d'après son titre. Pour un nouveau conseil, ajouter une scène et un mot-clé dans `CHOIX`.
- `CerclesSignaler` : trois cercles, le halo remplit l'écran et l'étape suivante garde la couleur.
- `GlisserUrgence` : il faut glisser à 70 % pour ouvrir le SOS. Un lecteur d'écran ou la touche Entrée l'ouvre directement.
- `BoutonTheme` : soleil ou lune, en haut de chaque écran principal.

### Espacements, rayons, tailles, ombres, mouvement

| Famille | Jetons |
|---|---|
| `espace` | xxs 2 · xs 4 · s 8 · sm 12 · m 16 · l 24 · xl 32 · xxl 48 |
| `rayon` | s 10 · m 16 · l 22 · xl 30 · rond 999 |
| `taille` | cible 48 · bouton 56 · boutonPetit 48 · icônes 16 / 20 / 24 / 32 · sos 168 |
| `ombre` | faible (cartes flottantes) · moyenne (en-têtes, panneaux) · forte (SOS, panneau de carte) |
| `duree` | rapide 120 ms (appui) · normale 200 ms · lente 320 ms |

## Composants

| Composant | Variantes / props | États | Accessibilité |
|---|---|---|---|
| `Texte` | `variante` (jeton typo), `couleur` | — | Hérite de `Text` ; `accessibilityRole="header"` pour les titres |
| `Ecran` | `titre`, `sousTitre`, `action`, `onRafraichir`, `enTeteSysteme` | Tirer pour rafraîchir | Titre annoncé comme en-tête ; zones sûres respectées |
| `Bouton` | `primaire`, `secondaire`, `contour`, `danger`, `fantome` · `petit` · `icone` | Défaut, appuyé (couleur + échelle 0,98), désactivé (gris), chargement (indicateur) | `role=button`, `disabled`, `busy` ; libellé lu par le lecteur d'écran |
| `BoutonIcone` | `surface`, `primaire`, `transparent` | Appuyé (opacité 0,75) | 48×48, **libellé obligatoire** |
| `Champ` | `libelle`, `aide`, `erreur`, `icone`, `multiline` | Défaut, focus (bordure bleue 2 px), erreur (bordure + message rouge) | Libellé visible au-dessus (jamais seulement un placeholder), erreur annoncée |
| `Carte` | `accent` (liseré de niveau), `onPress` | Appuyée (fond bleu très clair) | `role=button` si cliquable |
| `Pastille` / `PastilleNiveau` | `couleur`, `fond`, `icone` | — | Icône + texte : jamais la couleur seule |
| `Bandeau` | `info`, `succes`, `erreur`, `vigilance` · `titre`, `icone` | — | Région « live » : annoncée quand elle apparaît |
| `Segments` | `options`, `valeur` | Actif (fond blanc + ombre) | `role=tablist` / `tab`, état `selected` |
| `EtatVide` | `icone`, `titre`, `texte`, `action` | — | — |
| `Squelette` | `hauteur` | Pulsation (désactivée si « réduire les animations ») | Libellé « Chargement » |
| `LigneListe` | `icone`, `titre`, `sousTitre`, `droite` | Appuyée | `role=button`, libellé = titre |
| `Logo` | `taille`, `inverse` | — | Libellé « Logo FlowManage » |

### À faire / à ne pas faire

| ✅ À faire | ❌ À éviter |
|---|---|
| `couleurs.danger` pour un niveau ÉLEVÉ, avec `PastilleNiveau` | `'#ff0000'` dans un écran |
| Un seul bouton `primaire` par écran (ou `danger` pour le SOS) | Deux boutons pleins côte à côte de même poids |
| Icône Lucide + libellé | Emoji comme icône |
| `Champ` avec `libelle` visible | Placeholder comme seul libellé |
| `BoutonIcone` avec `libelle` | Icône cliquable sans nom accessible |

## Interactions

| Interaction | Où | Détail |
|---|---|---|
| Apparition en cascade | listes (alertes, conseils, badges, autorités, secours) | `Apparition` : fondu + glissement de 12 px, 320 ms, décalage de 60 ms par élément (8 max) |
| Rebond | icône de succès, illustrations de bienvenue | `Rebond` : ressort (friction 4, tension 120) |
| Progression | objectif de badge (profil) | `BarreProgression` : 700 ms, rôle `progressbar` |
| Maintien | bouton SOS | 1,5 s d'appui, remplissage rouge foncé ; double toucher avec lecteur d'écran |
| Filtres | carte (signalements + 4 niveaux de risque), alertes (Toutes / Danger / Vigilance / Info) | puces `checkbox`, segments `tab` |
| Eau qui monte | étape 3 du signalement | `SceneEau` : l'eau monte sur le personnage selon le niveau choisi |
| Avant / après | dossier d'un point noir | `AvantApres` : poignée à glisser, `role=adjustable` au lecteur d'écran |
| Compteur, vagues | bilan des points noirs, profil | `useCompteur`, `Vagues` |
| Pages glissées | bienvenue (3 pages) | points de pagination animés, « Passer » toujours visible |
| Haptique | sélection d'un niveau, d'un filtre, envoi réussi, erreur, SOS | `haptique.selection / appui / succes / erreur / fort` (sans effet dans le navigateur) |

Toutes les animations passent par `useMouvementReduit()` : avec « Réduire les animations », l'état final s'affiche directement.

## Mode sombre

- Suit le réglage du téléphone, ou se choisit dans Profil, *Apparence* (`src/lib/apparence.tsx`). Fond `#0B1B2B`.
- Une constante qui utilise `couleurs` en dehors d'un composant doit passer par `selonMode(() => ...)`, sinon elle garde les couleurs du jour.
- `surFonce` : texte sur un bloc bleu, une photo ou le SOS (toujours blanc). `surAplat` : texte sur un aplat de niveau ou de statut (devient sombre la nuit).

## Mode conduite

Une information et un geste : l'écran entier prend la couleur du niveau, le bouton « Eau ici » fait 200 px de haut, tout est annoncé à voix haute. Couleurs fixes, sombres de jour comme de nuit. Sans données à jour, l'écran ne dit jamais que la route est libre.

## Suite

- **Taille de texte du système** : vérifier les écrans avec la plus grande taille de police Android/iOS.
- **Figma** : reporter ces jetons dans une bibliothèque Figma (styles de couleur et de texte du même nom) pour que maquettes et code restent alignés.

## Décembre 2026 : une interface plus légère

- **Couleurs** : bleu profond (`eauHaut` → `eauBas`) en haut des écrans avec des vagues, blanc pour le contenu. Vert, orange et rouge ne servent qu'aux niveaux. Les valeurs à jour sont dans `src/theme.ts`.
- **Accueil** : le temps qu'il fait et ce qui se passe ici, rien d'autre. Les réglages et listes sont dans le profil.
- **Carte** : une recherche, une fiche. On touche un endroit, la fiche répond. Les filtres sont derrière un seul bouton.
- **Barre d'onglets** flottante (`barre`, `placeBarre`) : quatre onglets nommés, « Signaler » au centre.
- **Badges** (`components/Badge.tsx`) : une médaille colorée par bonne action. Le personnage porte les trois plus rares.
- **Honnêteté** : l'application dit « personne n'a signalé d'eau », jamais « vous êtes en sécurité ». Chaque donnée a sa source en bas de l'écran.
