# Design system FlowManage

**Style : « accessible et rassurant ».** FlowManage s'adresse à tout le monde, y compris sous la pluie, au soleil, avec un petit téléphone ou dans l'urgence. La lisibilité et le contraste passent avant les effets.

Code : jetons dans `src/theme.ts`, composants dans `src/components/ui.tsx`, animations dans `src/components/anim.tsx`, logo dans `src/components/Logo.tsx` (`Logo`, `NomMarque`, `LogoComplet`), retours haptiques dans `src/lib/haptique.ts`.

Logo et règles de placement : `docs/marque/README.md` (branche `main`).

## Principes

1. **Le bleu rassure, le rouge alerte.** Le bleu de l'eau est la couleur de la marque. Le rouge est **réservé** au danger et au SOS : on ne l'utilise jamais pour décorer.
2. **Jamais la couleur seule.** Un niveau (inondation, risque, alerte, statut) est toujours affiché avec **une icône et un texte** (`PastilleNiveau`), pour les daltoniens et les écrans abîmés.
3. **Une action principale par écran**, en bouton plein. Les actions secondaires sont en contour ou fantôme.
4. **Zones tactiles ≥ 48 px**, espacées d'au moins 8 px.
5. **Aucune valeur en dur** dans les écrans : couleurs, tailles, espacements et rayons passent par `theme.ts`.
6. **Aucun emoji comme icône** : icônes vectorielles [Lucide](https://lucide.dev), trait de 2 px.

## Jetons

### Couleurs sémantiques

Valeurs issues du dossier « Personas, affordance et couleurs ».

| Jeton | Valeur | Usage |
|---|---|---|
| `primaire` | `#0B5FA5` bleu eau | Boutons, liens, onglet actif, bouton Signaler |
| `primaireFonce` · `titre` | `#0F2A43` bleu nuit | Titres, blocs de bilan, points noirs sur la carte |
| `secondaire` / `secondairePlein` | `#14655F` / `#1B7F79` turquoise | Prévention, recyclage (texte assombri pour atteindre 4,5:1) |
| `fond` / `surface` | `#F5F8FA` / `#FFFFFF` | Écrans / cartes |
| `texte` / `texteSecondaire` | `#1A1A1A` / `#4A5A6A` | Texte / méta-informations |
| `sos` · `danger` · `erreur` | `#C62828` | Danger réel, SOS, erreurs |
| `intervention` | `#6A1B9A` violet | Espace secours seulement |

### Niveaux

| Cran | Texte · aplat | Inondation | Zone | Alerte |
|---|---|---|---|---|
| Vert | `#2E7D32` | — | Risque faible | — |
| Jaune | `#7A5C00` · `#F2C200` avec texte noir | Pieds mouillés | Risque modéré | Vigilance |
| Orange | `#C2410C` | Jusqu'aux genoux | Risque élevé | Risque élevé |
| Rouge | `#C62828` | Danger | Risque très élevé | Danger |

Le jaune ne se lit pas en texte : `StyleNiveau` sépare `couleur` (texte) et `plein` (aplat). Pour un marqueur ou un bandeau, utiliser `aplat(niveau)`.

Sur la carte, l'eau est un **rond** de couleur, un point noir est un **carré bleu nuit** : la forme suffit à les distinguer.

### Contrastes vérifiés (WCAG 2.2 AA, texte normal ≥ 4,5:1)

| Paire | Ratio |
|---|---|
| blanc sur `primaire` / `secondairePlein` / vert / orange / rouge | 6,6 / 4,8 / 5,1 / 5,2 / 5,6 |
| noir sur jaune | 10,4 |
| vert / jaune texte / orange / rouge sur leur fond doux | 4,7 / 5,8 / 4,7 / 4,9 |
| `texteSecondaire` sur `fond` | 6,7 |

### Typographie

| Jeton | Police | Taille / interligne | Usage |
|---|---|---|---|
| `affiche` | Lexend Bold | 32 / 40 | Nom de l'app, bouton SOS |
| `titre1` | Lexend Bold | 26 / 34 | Titre d'écran, statistiques |
| `titre2` | Lexend SemiBold | 20 / 28 | Titre de carte importante |
| `titre3` | Lexend SemiBold | 17 / 24 | Titre de section, de carte |
| `corps` / `corpsGras` | Atkinson Hyperlegible | 16 / 24 | Texte courant (jamais moins de 16) |
| `petit` / `petitGras` | Atkinson Hyperlegible | 14 / 20 | Méta-informations, aides |
| `legende` | Atkinson Hyperlegible Bold | 12 / 16, +0,4 | Pastilles (en majuscules) |
| `bouton` / `boutonPetit` | Lexend SemiBold | 18 / 24 · 16 / 22 | Libellés de boutons |

**Pourquoi ces polices ?** *Atkinson Hyperlegible* a été conçue pour les personnes malvoyantes : chaque lettre et chaque chiffre est distinct (le zéro barré évite la confusion avec la lettre O dans les numéros et les distances). *Lexend* a été conçue pour réduire l'effort de lecture. Les deux sont gratuites (Google Fonts) et embarquées dans l'app (`@expo-google-fonts`).

### Espacements, rayons, tailles, ombres, mouvement

| Famille | Jetons |
|---|---|
| `espace` | xxs 2 · xs 4 · s 8 · sm 12 · m 16 · l 24 · xl 32 · xxl 48 |
| `rayon` | s 8 · m 12 · l 16 · xl 24 · rond 999 |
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
| `Avatar` | `nom`, `taille` | — | Masqué (le nom est déjà affiché à côté) |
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

- Suit le réglage du téléphone, ou se choisit dans Profil, *Apparence* (`src/lib/apparence.tsx`). Fond `#0B1B2B` de la charte, contraste minimal mesuré : 5,2:1.
- Une constante qui utilise `couleurs` en dehors d'un composant doit passer par `selonMode(() => ...)`, sinon elle garde les couleurs du jour.
- `surFonce` : texte sur un bloc bleu, une photo ou le SOS (toujours blanc). `surAplat` : texte sur un aplat de niveau ou de statut (devient sombre la nuit).

## Mode conduite

Une information et un geste : l'écran entier prend la couleur du niveau, le bouton « Eau ici » fait 200 px de haut, tout est annoncé à voix haute. Couleurs fixes, sombres de jour comme de nuit. Sans données à jour, l'écran ne dit jamais que la route est libre.

## Suite

- **Taille de texte du système** : vérifier les écrans avec la plus grande taille de police Android/iOS.
- **Figma** : reporter ces jetons dans une bibliothèque Figma (styles de couleur et de texte du même nom) pour que maquettes et code restent alignés.
