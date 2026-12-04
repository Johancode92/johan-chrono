# PLAN — johan-chrono (JG Chrono)

Chrono de coaching personnel de Johan, en remplacement de Timer Plus (devenu payant).
Un seul utilisateur, PWA sur iPhone, pas de store. Cadrage du 28/11/2026.

## 1. Décisions de cadrage (réponses de Johan, 28/11/2026)

| Sujet | Décision |
|---|---|
| Types de chronos | Intervalles, Boxe, WOD CrossFit (EMOM, AMRAP, For Time, Tabata) |
| Chronos enregistrés | Lancer un chrono enregistré (réglages ajustables juste avant, ou tout de suite par le menu) ; créer, modifier, dupliquer, supprimer |
| Modèles au départ | Quelques classiques fournis à la première ouverture (§ 4) |
| Écran | iPhone posé ou en main |
| Sons | Bips seulement (pas de voix) |
| Pendant le chrono | Pause / reprise / arrêt, passer ou revenir d'une phase, compter les tours d'un tap, alerte de fin de round |
| Hébergement | GitHub Pages, données sur l'appareil (stockage local), export/import en fichier |
| Rigueur | Moteur en TDD avec gel (skill `tdd` de johan-coaching adapté), reste léger |
| Nom | Dossier et dépôt `johan-chrono`, icône « JG Chrono » |
| Hors périmètre | Voix, Apple Watch (impossible en PWA), synchro entre appareils, Firebase, séquence libre (lot ultérieur possible) |

## 2. Stack

Même socle que johan-coaching, sans Firebase, versions figées (`save-exact`), Node 22 ≥ 22.22.2 :

- React 19 + TypeScript 7 strict + Vite 8 + Tailwind 4, PWA (vite-plugin-pwa, workbox-window).
- react-router en routage par hash (`createHashRouter`) : GitHub Pages ne sait pas renvoyer `index.html` sur une adresse inconnue.
- zod (lecture du stockage et de l'import), lucide-react (icônes).
- Tests : Vitest, Testing Library, Playwright (un parcours de bout en bout). Outils : oxlint, Prettier.
- Aucune autre librairie sans l'accord de Johan. Sons générés par Web Audio (aucun fichier audio).

## 3. Modèle

Tout le calcul vit dans `src/domain/`, en TypeScript pur, sans React ni API du navigateur. Les tests commencent là.

- **Définition d'un chrono** (`TimerDefinition`) : nom, type, réglages du type, temps de préparation (10 s par défaut), alerte de fin (secondes, 0 = sans).
  - `interval` : travail, repos, tours, séries, repos entre séries, retour au calme (optionnel).
  - `boxing` : durée du round, repos, nombre de rounds, alerte avant la fin (10 s par défaut).
  - `emom` : durée de l'intervalle (1 min par défaut), nombre d'intervalles.
  - `amrap` : durée totale.
  - `forTime` : chrono qui monte, plafond (time cap) optionnel.
  - `tabata` : un `interval` 20/10 × 8 fourni en modèle, pas un type à part.
- **Déroulé** (`compile(definition) → Phase[]`) : suite de phases (préparation, travail, repos, repos entre séries, retour au calme), chacune avec sa durée, son tour, sa série et son libellé. Le repos qui suivrait le dernier tour n'existe pas.
- **Lecture du temps** (`stateAt(phases, elapsedMs)`) : phase en cours, temps restant (ou écoulé en For Time), tour et série, progression totale. Le temps vient d'horodatages, jamais d'un compteur incrémenté : pas de dérive, et le chrono reste juste après un passage en arrière-plan.
- **Commandes** : pause, reprise et arrêt ; passer et revenir d'une phase (décalage vers la frontière de phase). Le tout est une fonction pure de l'état de course.
- **Signaux** (`cuesBetween(prev, now)`) : bips de compte à rebours sur 3, 2, 1, bip de changement de phase, bip d'alerte de fin, bip final. Chaque signal sort une seule fois, même si l'écran a sauté des images.
- **Tours au tap** (AMRAP, For Time) : chaque tap ajoute un tour horodaté. Le résumé de fin donne le temps total, les tours et les temps intermédiaires.

## 4. Modèles fournis

Tabata 20/10 × 8 · Boxe 3' / 1' × 6 · Boxe 2' / 1' × 8 · EMOM 10' · AMRAP 12' · For Time plafond 15' · Intervalles 40/20 × 10.
Ils sont modifiables et supprimables comme les autres. Un bouton « Remettre les modèles » les recrée.

## 5. Écrans

1. **Mes chronos** (accueil) : liste des chronos, tap = réglages du chrono, avec « Démarrer » en bas (enregistre et lance). Menu par chrono : démarrer tout de suite, dupliquer, supprimer (confirmation). Bouton « Nouveau chrono ». *(Changé le 04/12/2026 à la demande de Johan : avant, tap = lancement.)*
2. **Éditeur** : choix du type, puis réglages en gros sélecteurs de durée (min:s) et compteurs ±. Durée totale calculée en direct. Le nom suit les réglages qu'il contient (« × 6 », « 3’ / 1’ », « 20/10 », « 12’ »). Boutons « Enregistrer » et « Démarrer ».
3. **Course** : plein écran, chiffres géants, une couleur par phase doublée du libellé (TRAVAIL / REPOS / PRÉPA), tour x/y et série x/y. Gros boutons pause, phase précédente et suivante, arrêt (confirmation). Zone de tap pour les tours en AMRAP et For Time. Écran gardé allumé (Wake Lock). Bandeau « Son coupé » si iOS coupe l'audio en pleine course : un tap le réactive.
4. **Résumé** de fin : durée, tours, temps intermédiaires. « Recommencer », avec un autre nombre de tours si besoin (enregistré).
5. **Réglages** : volume des bips, export et import des chronos (fichier JSON), remettre les modèles.

## 6. Contraintes iPhone (à vérifier en vrai, lot 3)

- Son : l'audio se débloque au premier tap (« Démarrer »). `navigator.audioSession.type = 'playback'` le fait sonner même en mode silencieux (Safari 17+). Les bips sont programmés sur l'horloge Web Audio pour rester précis.
- Écran verrouillé ou app en arrière-plan : plus de son, mais le temps reste juste au retour. D'où l'écran gardé allumé pendant une course.
- Wake Lock dans une PWA installée : à valider sur l'iPhone de Johan (iOS 18.4 ou plus).
- Pas de vibration (non prise en charge par Safari iOS).

## 7. Hébergement

- Dépôt GitHub `Johancode92/johan-chrono`. GitHub Pages par une GitHub Action à chaque push sur `main`, après les tests et le build.
- Adresse : `https://johancode92.github.io/johan-chrono/` (base Vite `/johan-chrono/`, scope et `start_url` de la PWA alignés). `noindex`.
- Aucune donnée personnelle dans le dépôt : les chronos de Johan vivent sur son iPhone.

## 8. Lots

| Lot | Contenu | Session | Dépend de |
|---|---|---|---|
| 0 — Socle | Squelette Vite/React/TS/Tailwind/PWA, outils, CLAUDE.md, skills `tdd`, `test`, `qa` et `finish` adaptés, gel des tests (script + hooks), icônes, déploiement Pages. Fin : page d'accueil vide installée sur l'iPhone. | Opus, effort moyen | — |
| 1 — Moteur | `src/domain/` : définitions, `compile`, `stateAt`, commandes, signaux, tours au tap, résumé, schémas zod. TDD avec gel, tests validés par Johan. | Opus, effort élevé | 0 |
| 2 — Bibliothèque | Stockage local versionné, modèles fournis, écrans Mes chronos et Éditeur, Réglages, export/import. | Opus, effort moyen | 1 |
| 3 — Course | Écran de course, sons Web Audio, Wake Lock, commandes, tap, résumé. Recette sur iPhone. | Opus, effort élevé | 1 (en parallèle du 2) |
| 4 — Recette en salle | Johan l'utilise en vraie séance (box et cross-training), retours, ajustements. | session mère | 2, 3 |

Les lots 2 et 3 touchent des fichiers différents : chacun a sa session, son worktree et sa branche, puis on fusionne.

## 9. Règles de travail (reprises de johan-coaching)

- Posture de mentor impitoyable ; au moindre doute, demander (choix multiples avec une recommandation).
- TDD : tests-spec rouges, validation de Johan, gel aussitôt, code jusqu'au vert. Un test gelé ne bouge que sur le mot de Johan.
- Commit, push, création de dépôt et nouvelle librairie : seulement avec l'accord de Johan.
- Français pour l'interface et les réponses, tutoiement, identifiants de code en anglais. Typographie : ’, espace insécable avant « : » et dans « ».
- Mobile d'abord, cibles tactiles d'au moins 44 px, zones de sécurité iOS respectées.
