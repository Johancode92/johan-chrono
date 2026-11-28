---
name: qa
description: "Contrôle rapide avant commit pour johan-chrono. Charger automatiquement APRÈS une implémentation ou une correction, avant de committer, et quand Johan dit 'c'est bon', 'j'ai fini', 'on peut committer', 'vérifie que tout est ok'. Lance build, typecheck, lint, format, tests et parcours, vérifie le gel, et sort une checklist ciblée. Rapide, sans agents lourds."
argument-hint: "[optionnel : ce qui a été implémenté]"
---

# QA : contrôle avant commit

Entre « j'ai fini » et « je committe », une passe automatique. Chaque push sur
`main` déploie en production (GitHub Pages) : ce qui passe ici part sur
l'iPhone de Johan.

---

## Étape 1 : fichiers modifiés

```bash
{ git diff --name-only HEAD 2>/dev/null || git diff --name-only; git ls-files --others --exclude-standard; } | sort -u
```

Classer : `src/domain/**`, reste de `src/**`, `tests/**`, config et docs
(`.claude/**`, `.github/**`, `package.json`...).

## Étape 2 : build, types, lint, format

```bash
npm run build          # typecheck compris ; s'arrêter là s'il échoue
npm run lint           # oxlint
npm run format:check   # Prettier
```

Toute erreur bloque. Pas d'erreur « préexistante » tolérée.

## Étape 3 : tests

Seulement si du code (`src/`, `tests/`) ou la config a changé :

```bash
npm test               # Vitest
bash scripts/tdd-gel.sh verify   # aucun test gelé modifié
npm run test:e2e       # si un écran, la config Vite ou la PWA a changé
```

Un test rouge est une régression : la suite est entièrement verte. Une ligne
de `.claude/tdd-gel.txt` modifiée ou retirée est un dégel : il faut le mot de
Johan, et une ligne « Dégel » dans le message de commit.

## Étape 4 : sécurité (dépôt public)

- Aucun secret, aucune donnée personnelle dans le diff : le dépôt est public.
- `.github/workflows/` modifié : permissions minimales (`contents: read` par
  défaut), aucun `pull_request_target`, actions officielles seulement, aucun
  secret nécessaire.
- Nouvelle dépendance dans `package.json` : refusée sans l'accord de Johan.

## Étape 5 : checklist ciblée

Ne lister que ce qui s'applique au diff :

- **Temps** : calculé depuis des horodatages, jamais un compteur incrémenté ;
  pas de `Date.now()` dans `src/domain/`.
- **Signaux** : un bip ne sort qu'une fois, même après un saut d'images.
- **Interface** : français, tutoiement, ’ et espaces insécables (« : », « »),
  cibles de 44 px au moins, zones de sécurité iOS, lisible de loin.
- **PWA** : base `/johan-chrono/`, adresses relatives au hash
  (`createHashRouter`), bandeau de mise à jour intact.
- **Stockage** : lu par un schéma zod, versionné ; un stockage illisible ne
  fait pas planter l'app.

## Étape 6 : rapport

```
## Rapport QA

### Build et qualité
- Build (typecheck compris) : ✅ / ❌
- Lint / format : ✅ / ❌

### Tests
- Vitest : ✅ N passés / ❌ N en échec / ⏭️ non concerné
- Gel : ✅ intact / ❗ dégel (mot de Johan requis)
- Parcours Playwright : ✅ N passés / ❌ / ⏭️ aucun écran touché

### Sécurité
- Secrets, données perso, workflow, dépendances : ✅ / ❌ <détail>

### Checklist
- [ ] <seulement les points pertinents>

### Verdict
**✅ PRÊT À COMMITTER** / **❌ CORRECTIONS REQUISES** / **⚠️ À VÉRIFIER**
```

Le commit et le push demandent chacun l'accord de Johan (CLAUDE.md).
