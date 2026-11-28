---
name: test
description: "Conventions et workflow de tests de johan-chrono. Charger automatiquement dès qu'un fichier est créé ou modifié dans src/ ou tests/ (domaine, composant, écran, service), avant d'écrire le code puis après. Couvre où placer le test, l'en-tête, les mocks, le temps simulé et les commandes exactes. Se déclenche aussi sur : écrire un test, couvrir, vitest, test:e2e, régression."
argument-hint: "[fichier ou fonctionnalité à couvrir]"
---

# Tests johan-chrono

## Règle d'or

**Tout test importe le VRAI code.** Jamais de réimplémentation locale de la
logique testée : un test qui recopie la fonction teste sa propre copie.

Corollaires :

- **ne jamais supprimer** un test sans raison explicite (code refactoré,
  fonctionnalité retirée) ;
- un test gelé (`bash scripts/tdd-gel.sh list`) ne bouge que sur le mot de
  Johan (skill `tdd`).

---

## Workflow en 4 temps

1. **Avant d'éditer un fichier, chercher ses tests** :
   `ls <dossier>/__tests__/<Nom>.test.ts* 2>/dev/null`
2. **Coder**. Nouveau comportement : l'ordre s'inverse (skill `tdd`), les
   tests-spec viennent avant, validés et gelés.
3. **Adapter et compléter** : assertion à jour si le comportement change, un
   cas par nouvelle branche (`if`, `switch`, retour anticipé, `catch`), un
   test pour chaque fichier neuf.
4. **Lancer** le fichier visé pendant le travail, le périmètre complet en fin
   de tâche.

---

## Commandes exactes

```bash
npx vitest run <chemin du test>   # un fichier
npm test                          # domaine + interface (Vitest)
npm run test:e2e                  # parcours Playwright sur l'app construite (base /johan-chrono/)
```

---

## Où placer le test

| Code testé | Test |
|---|---|
| `src/domain/compile.ts` | `src/domain/__tests__/compile.test.ts` |
| `src/<dossier>/Composant.tsx` | `src/<dossier>/__tests__/Composant.test.tsx` |
| `src/<dossier>/service.ts` | `src/<dossier>/__tests__/service.test.ts` |
| parcours complet | `tests/e2e/<parcours>.spec.ts` |

Règle générale : `<dossier du fichier>/__tests__/<MêmeNom>.test.ts(x)`.

---

## En-tête obligatoire

Chaque fichier de test s'ouvre par un commentaire en français : ce qu'est le
module et ce que les tests protègent. C'est ce qui permet de décider, six mois
plus tard, si un test qui casse révèle une régression ou un changement voulu.

```typescript
/**
 * Le déroulé d'un chrono de boxe : rounds et repos, sans repos après le
 * dernier round.
 *
 * Ce que ces tests protègent :
 *  - l'ordre et la durée des phases, préparation comprise ;
 *  - aucun repos après le dernier round ;
 *  - un seul round : préparation puis round, rien d'autre.
 *
 * Import du vrai module, jamais de réimplémentation.
 */
```

Les `describe` et les `it` sont en français. Attentes d'écran (`getByText`,
`toHaveTextContent`) écrites avec une espace normale, jamais une insécable :
ces outils normalisent la page, pas l'attendu (l'insécable se vérifie dans le
domaine).

---

## Domaine (`src/domain/`)

TypeScript pur : ni React, ni API du navigateur, ni `Date.now()` caché.
L'heure courante (en millisecondes) entre en paramètre : tests déterministes,
sans faux minuteur. Aucun mock : on appelle la fonction, on compare le
résultat.

Toute fonction qui lit le temps est testée :

- à 0, pile sur une frontière de phase, 1 ms avant et après ;
- au-delà de la fin du déroulé ;
- après un saut de plusieurs secondes (app revenue du fond) : l'état reste
  juste, et chaque signal ne sort qu'une fois.

## Interface (Testing Library)

- Trouver les éléments par rôle et libellé (`getByRole('button', { name: 'Démarrer' })`),
  comme un utilisateur, jamais par classe CSS.
- Mocker au plus près : nos propres services (`src/services/…`), et le
  navigateur à sa frontière (Web Audio, Wake Lock, stockage) quand jsdom ne
  l'a pas.
- `vi.hoisted` est obligatoire pour tout état partagé avec une factory
  `vi.mock` (les factories sont hissées au-dessus des `const`). Nommer l'objet
  `mocks`.

```typescript
const mocks = vi.hoisted(() => ({ beep: vi.fn() }));
vi.mock('../../services/sound', () => ({
  beep: (...a: unknown[]) => mocks.beep(...a),
}));
// import APRÈS les vi.mock
import { RunScreen } from '../RunScreen';
```

- Minuteurs : `vi.useFakeTimers()` pour l'écran de course, remis à
  `vi.useRealTimers()` après chaque test.
- Stockage local : vidé avant chaque test (`src/test/setup.ts`).
- États à couvrir : vide, erreur (stockage illisible), succès.

## Parcours (Playwright)

`npm run test:e2e` construit l'app et la sert par `vite preview` sous
`/johan-chrono/`, comme sur GitHub Pages. Format iPhone (Chromium). Les URL des
tests sont relatives (`page.goto('./')`, `'./#/...'`) pour garder la base.

---

## Rapport de fin de tâche

```
### Tests
- Fichiers créés/modifiés : <chemins>
- Commande : npx vitest run <cible>
- Résultat : N passés / N
```

Hors de ce skill : l'ordre test-first (`tdd`), le contrôle avant commit (`qa`).
