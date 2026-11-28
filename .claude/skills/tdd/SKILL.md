---
name: tdd
description: "Tests d'abord, code ensuite. Charger automatiquement dès qu'un nouveau comportement est demandé (moteur des chronos en priorité) : 'ajoute', 'il faudrait que', 'crée', 'implémente', 'quand je fais X il se passe Y', 'change le comportement de'. Déroule questions, tests-spec rouges, restitution validée par Johan, gel (lancé par Claude dès le « validé »), code jusqu'au vert, refactor, compléments, recette réduite. Gel permanent ; dégel seulement sur le mot de Johan. Un bug passe par la variante fix (test de régression rouge d'abord, sans gel)."
argument-hint: "[comportement à mettre en place]"
---

# TDD johan-chrono : les tests sont la spec

**Demande :** $ARGUMENTS

## Pourquoi

L'interprétation de la demande est écrite sous forme de tests AVANT le code.
Johan la relit en cinq minutes ; une fois validée, elle est gelée et le code se
plie aux tests, jamais l'inverse. Le gel coupe le pire réflexe face à un test
rouge : plier le test (assertion élargie, `skip`, mock qui renvoie la réponse
attendue).

Ce skill s'insère entre le cadrage (`.claude/PLAN.md`, questions à Johan) et le
code. Les conventions d'écriture (emplacement, en-tête, mocks) sont dans le
skill `test`.

---

## Règle d'or

**Un test gelé ne bouge que sur décision explicite de Johan.** S'il me paraît
faux, je m'arrête sur ce test, je l'expose (format plus bas) et j'attends.
Le gel est mécanique : je lance moi-même `tdd-gel.sh add` dès que Johan a dit
« validé », et `tdd-gel.sh remove` **seulement sur son mot, fichier par
fichier** (décision de Johan du 03/11/2026). Les hooks refusent toute écriture
sur un fichier gelé. Aucun hook ne voit un dégel : c'est une question de
parole donnée. Je ne dégèle jamais pour faire passer du code, et chaque dégel
figure dans mon rapport et dans le message de commit.

Le gel est **permanent** : il ne se lève pas en fin de lot. Les tests des lots
précédents restent le filet des suivants.

---

## Phase 0 : questions

Interroger jusqu'à pouvoir écrire une **liste numérotée de comportements** en
phrases simples. Proportionné : trois questions pour un petit changement, une
vraie séance pour le moteur. Questions à choix multiples, avec une
recommandation.

Checklist déroulée à chaque fois (sauter ce qui ne s'applique pas, le dire) :

- **Temps** : le temps vient d'horodatages, jamais d'un compteur incrémenté.
  L'heure courante entre en paramètre. Cas : 0 ms, pile sur une frontière de
  phase, 1 ms avant et après, au-delà de la fin, saut de plusieurs secondes
  (app revenue du fond, images sautées).
- **Signaux** : chaque bip sort une seule fois, même si l'écran saute des
  images ou revient en arrière (phase précédente).
- **Commandes** : pause et reprise (le temps en pause ne compte pas), phase
  suivante ou précédente au début, au milieu, à la fin du déroulé.
- **Types** : intervalles, boxe, EMOM, AMRAP, For Time (avec et sans plafond) ;
  Tabata est un intervalle 20/10 × 8.
- **iPhone** : app en arrière-plan, écran verrouillé, son au premier tap. Ce
  qui ne se teste qu'en vrai va dans la recette (phase 7).
- **Cas limites** : réglage à zéro, un seul tour, pas de repos, double tap,
  stockage vide ou illisible, import d'un fichier invalide.
- **Ce qui ne doit PAS changer** : les comportements existants à protéger.
- **Hors périmètre** explicite.

Sortie :

```
## Comportements attendus
1. Quand <situation>, alors <résultat observable>.
2. ...
## Ne change pas
- ...
## Hors périmètre
- ...
```

Johan corrige la liste avant la phase 1.

**Un comportement déjà couvert par un test gelé change ?** Chercher ces tests
(`bash scripts/tdd-gel.sh list`, puis grep sur le module), et les lister sous
la liste de comportements :

```
## Tests gelés à modifier
- <fichier> : « <it> », parce que le comportement n devient ...
```

La validation de cette liste vaut dégel de ces fichiers, et d'eux seuls.

---

## Phase 1 : tests-spec, rouges pour la bonne raison

Un fichier de test par module visé, un `it` par comportement, `describe` et
`it` en français, en-tête obligatoire (skill `test`).

**Ce qu'un test écrit avant le code a le droit d'asserter :**

| Autorisé | Interdit avant le code |
|---|---|
| Le résultat d'une fonction pure de `src/domain/`, sans mock | La forme d'un appel interne (`setDoc` appelé avec tel objet, `mocks.x` appelé N fois) |
| Un comportement d'écran observable, trouvé par rôle et libellé accessibles : redirection, message d'erreur, bouton désactivé | La mise en page, les classes CSS, la structure du DOM (le visuel se choisit avec Johan) |
| La lecture d'un stockage ou d'un fichier d'import par son schéma zod | Un nom de fonction interne que le code n'a pas encore choisi |
| | Un parcours Playwright (trop lent pour la boucle rouge/vert) |

Conséquence voulue : la logique métier sort dans `src/domain/`, en fonctions
pures testées sans mock.

**Lancer, et vérifier la raison du rouge** :

```bash
npx vitest run <fichier>
```

Un test est une spec s'il échoue parce que le module n'existe pas ou que
l'assertion est fausse. Il n'en est pas une s'il échoue par une faute dans le
test (import erroné, `await` oublié, fixture cassée). **Pas de phase 2 sans ce
run.**

Avant la restitution, passer les tests au formateur et au linter
(`npx prettier --write <fichiers>`, `npx oxlint --fix <fichiers>`) : après le
gel, aucun outil ne doit plus avoir de raison de les toucher.

---

## Phase 2 : restitution et validation

Format fixe :

```
## Ce que j'ai compris
<les comportements en prose simple, deux à six phrases>
Décisions prises seul sur les zones grises :
- <décision> (à confirmer)

## Comportement -> test
| # | Comportement | Fichier | it |
|---|---|---|---|

## Cas limites
- Couverts : ...
- Exclus volontairement : ...

## Run
N tests, N rouges. Raison : <module absent | assertion>.
```

Johan corrige, je modifie les tests, on reboucle. Tant qu'il n'a pas dit
« validé », les tests se modifient librement.

---

## Phase 3 : gel

Sur le « validé » de Johan, je gèle aussitôt, sans rien lui demander de plus :

```bash
bash scripts/tdd-gel.sh add <fichier de test> [...]
```

Le script écrit dans `.claude/tdd-gel.txt` (versionné) le chemin et
l'empreinte SHA-256 de chaque fichier. Protections ensuite :

1. `block-frozen-tests.sh` (PreToolUse Write|Edit) : refuse toute écriture sur
   un fichier gelé et sur la liste.
2. `block-frozen-shell.sh` (PreToolUse Bash) : refuse les écritures en shell
   (sed -i, >, tee, rm, cp) sur un fichier gelé et sur la liste.
3. `check-frozen-hashes.sh` (Stop et SubagentStop) : recalcule les empreintes
   en fin de réponse, et en fin de sous-agent ; un écart bloque et s'affiche.
4. Git : le diff d'un fichier gelé, ou d'une ligne de `.claude/tdd-gel.txt`,
   se voit au commit.

Noter dans `.claude/CHANTIER.md` (s'il existe), section « Tests gelés », la
liste et la date.

---

## Phase 4 : code jusqu'au vert

Boucle sur `npx vitest run <fichiers gelés>`. Le contrat ne bouge pas.

**Interdit** : `it.skip`, `it.todo`, assertion élargie, mock qui renvoie la
réponse attendue, `try/catch` qui avale l'échec, fixture modifiée.

**Si un test gelé me paraît faux**, arrêt immédiat sur ce test :

```
## Test suspect
- Fichier / it : ...
- Ce qu'il attend : ...
- Ce que je crois juste : ...
- Pourquoi : <lecture de la demande, règle métier, contrainte technique>
- Ce que je propose : corriger le test | corriger ma compréhension
```

Puis j'attends. Si Johan tranche pour changer le test : je le dégèle
(`bash scripts/tdd-gel.sh remove <fichier>`), je le corrige, je lui montre le
diff du test, et je le regèle sur son « validé ». Un « continue » ou un « vas-y »
qui ne parle pas de ce test ne vaut pas dégel.

---

## Phase 5 : refactor

Contrat gelé, tests verts entre chaque étape. On nettoie sans crainte :
l'élégance est exigée par CLAUDE.md.

---

## Phase 6 : compléments

Les tests-spec restent gelés. Les compléments vont dans d'autres fichiers, ou
dans d'autres `describe` d'un fichier non gelé : ce que le test-first ne
pouvait pas écrire.

- les composants, après le choix visuel avec Johan ;
- un parcours Playwright si un écran change ;
- puis `qa`.

---

## Phase 7 : recette réduite

Le vert prouve la logique. Il ne prouve pas ce qui n'existe qu'en vrai : le
son des bips sur l'iPhone (mode silencieux compris), l'écran gardé allumé, le
retour de l'arrière-plan, la PWA installée, la lisibilité à deux mètres en
salle, le visuel.

Donc une recette manuelle **courte**, guidée pas à pas pour Johan :

- un parcours nominal sur l'iPhone, app installée ;
- chaque point de la liste ci-dessus que la fonctionnalité touche ;
- rien de ce que les tests gelés couvrent déjà.

Le dire dans le rapport : « couvert par les tests : ... ; à vérifier à la
main : ... ».

---

## Variante fix (bug)

1. Écrire le test de régression qui reproduit le bug. Le lancer : rouge.
2. Corriger la cause racine.
3. Relancer : vert. Le test reste : il prouve que le bug ne revient pas.

Pas de gel, pas de restitution, sauf si la demande est ambiguë.

---

## Rapport de fin

```
### TDD
- Comportements : N, tous verts
- Tests-spec : <fichiers> (gelés le JJ/MM)
- Dégels : <fichier> (mot de Johan du JJ/MM : « ... ») | aucun
- Compléments : <fichiers>
- Couvert par les tests : ...
- À vérifier à la main : ...
```
