# CLAUDE.md — johan-chrono (JG Chrono)

## Le projet

Chrono de coaching personnel de Johan, coach sportif (box et cross-training), en remplacement de Timer Plus. Un seul utilisateur, PWA sur iPhone, pas de store, pas de Firebase.

- **`.claude/PLAN.md`** : cadrage validé le 28/11/2026. Source de vérité des décisions, du modèle, des écrans et des lots. Lire les sections utiles avant toute tâche ; n'y toucher qu'avec l'accord de Johan.
- **`.claude/CHANTIER.md`** (s'il existe ; `CHANTIER-<sujet>.md` par session en parallèle) : mémoire du lot en cours, court et factuel. Supprimé en fin de lot après report (skill `finish`).
- Lot 0 (socle) : 28/11/2026.

## Stack

- React 19 + TypeScript 7 strict + Vite 8 + Tailwind 4, PWA (vite-plugin-pwa, workbox-window).
- react-router en `createHashRouter` : GitHub Pages ne renvoie pas `index.html` sur une adresse inconnue. Les adresses de l'app sont après le `#`.
- zod (lecture du stockage et de l'import), lucide-react (icônes).
- Tests : Vitest + Testing Library (jsdom), Playwright (format iPhone, Chromium). Outils : oxlint, Prettier.
- Versions figées (`.npmrc` : `save-exact`), Node 22 ≥ 22.22.2.
- **Aucune autre librairie sans l'accord explicite de Johan.** Sons par Web Audio, aucun fichier audio.

## Architecture

- `src/domain/` : TypeScript pur, sans React ni API du navigateur, sans `Date.now()` caché (l'heure entre en paramètre). Le moteur des chronos y vit (lot 1) ; API publique dans `src/domain/index.ts`, seul point d'import pour le reste de l'app. Les tests commencent là.
- Le temps d'une course vient d'horodatages, jamais d'un compteur incrémenté : pas de dérive, juste au retour de l'arrière-plan.
- Les chronos de Johan vivent sur l'appareil (stockage local, lu par zod) ; export/import en fichier JSON. Aucune donnée personnelle dans le dépôt, qui est **public**.
- Hébergement : GitHub Pages, https://johancode92.github.io/johan-chrono/ ; base Vite `/johan-chrono/`, scope, `start_url` et `id` du manifeste alignés (`vite.config.ts`). Méta `noindex`.
- Déploiement : `.github/workflows/deploy.yml`, à chaque push sur `main` : typecheck, lint, tests, build, puis Pages. Aucun secret ; `contents: read` par défaut, `pages: write` et `id-token: write` pour le seul job de déploiement ; jamais de `pull_request_target`.
- La PWA cherche une nouvelle version à l'ouverture, à chaque retour au premier plan et toutes les heures (`src/components/UpdateBanner.tsx`) ; la mise à jour n'est jamais imposée (bandeau « Mettre à jour »).
- Identifiants de code en anglais ; textes de l'interface en français.

## Commandes

- `npm run dev` : app sur http://localhost:5173/johan-chrono/ (`.claude/launch.json`, nom `dev`).
- `npm test`, `npm run test:watch`, `npm run test:e2e` (construit l'app et la sert sous `/johan-chrono/` par `vite preview`, port 4173).
- `npm run typecheck`, `npm run lint`, `npm run format`, `npm run format:check`, `npm run build`.
- `npm run icons` : régénère les icônes PWA dans `public/` (macOS, `sips`).
- `bash scripts/tdd-gel.sh add|remove|verify|list`.

## Façon de travailler

- **Posture de mentor impitoyable** : pas de flatterie, signaler les angles morts, résister quand Johan a tort, dire quand on n'est pas sûr.
- **Au moindre doute, demander à Johan** : questions à choix multiples, avec une recommandation.
- **TDD avec gel des tests** (skill `tdd`), obligatoire pour le moteur (`src/domain/`), léger ailleurs :
  - tests-spec rouges, puis validation de Johan, puis gel par Claude aussitôt (`bash scripts/tdd-gel.sh add`) ;
  - ensuite le code jusqu'au vert, puis le refactor ;
  - un test gelé ne bouge que sur le mot de Johan : Claude ne dégèle (`remove`) que sur sa décision, fichier par fichier, et le dit au rapport et dans le message de commit ;
  - gel permanent, jamais levé en fin de lot ;
  - pour un bug : test de régression rouge d'abord.
- **Règle des 2 échecs** : si une approche échoue deux fois, s'arrêter, re-planifier et le dire.
- **Exiger l'élégance** : chercher la cause racine, jamais de correctif temporaire.
- **Sourcing** : toute affirmation sur le code existant cite `fichier:ligne`, sinon elle est taguée `[non vérifié]`.

## Actions qui demandent l'accord de Johan

- Chaque push (un push sur `main` déploie en production) : demandé une fois la session finie. Les commits se font sans demander (Johan, 28/11/2026) ; une branche de worktree n’est jamais poussée, la session mère la fusionne.
- Toute nouvelle librairie.
- Toute modification de `.claude/PLAN.md`, du workflow de déploiement ou des réglages du dépôt GitHub.
- Tout dégel d'un test.

## Communication

- Français pour les réponses et l'interface. Tutoiement dans toute l'interface. Identifiants de code en anglais.
- Résumé final simple, comme pour un non-développeur.
- Textes de l'interface : apostrophe typographique (’), espace insécable avant « : » et à l'intérieur des guillemets « » ; passer le skill `humanizer` sur les textes rédigés.

## Design

- Mobile d'abord (iPhone, posé ou en main). Thème clair, style papier (`src/index.css`), repris de johan-coaching.
- Cibles tactiles d'au moins 44 px (`min-h-touch`), zones de sécurité iOS (`pt-safe`, `pb-safe`...).
- Écran de course (lot 3) : chiffres géants, une couleur par phase doublée de son libellé (TRAVAIL / REPOS / PRÉPA).

## Outillage Claude Code

- Skills (`.claude/skills/`) : `tdd` (tests-spec gelés), `test` (conventions), `qa` (avant commit), `finish` (docs, CHANTIER.md, message de commit).
- Hooks (`.claude/hooks/`, branchés dans `.claude/settings.json`), tous bloquants (exit 2) :
  - `block-frozen-tests.sh` (Write/Edit) et `block-frozen-shell.sh` (shell) : écriture sur un test gelé ou sur `.claude/tdd-gel.txt` ;
  - `check-frozen-hashes.sh` (fin de réponse et de sous-agent) : empreintes des tests gelés ;
  - `check-no-secrets.sh` (Write/Edit) : clé ou jeton dans un fichier suivi par git.
- En mode auto, `permissionDecision: "ask"` ne déclenche aucune demande : un garde-fou qui compte est un refus (exit 2).
- Git : email local du dépôt `215280366+Johancode92@users.noreply.github.com` (dépôt public, l'email pro de Johan n'apparaît jamais dans l'historique). Vérifier `git config user.email` dans un nouveau worktree.
