# src/domain

TypeScript pur : ni React, ni API du navigateur, ni `Date.now()` caché. Le
moteur des chronos (lot 1) vit ici, écrit en TDD avec gel (skill `tdd`).

API publique : `index.ts` (documentée, boucle type de l'écran de course en
tête). Les lots 2 et 3 n'importent que depuis `src/domain`, jamais un fichier
interne. Tests-spec gelés le 28/11/2026 dans `__tests__/` (8 fichiers).

| Fichier | Rôle |
|---|---|
| `types.ts` | définitions, phases, état de course, signaux, résumé |
| `compile.ts` | `compile`, `totalDurationMs` |
| `stateAt.ts` | lecture du déroulé à une position |
| `run.ts` | état de course, commandes, `snapshot` |
| `cues.ts` | `cuesBetween` (bips) |
| `summary.ts` | `summarize` (résumé de fin) |
| `schema.ts` | schémas zod, fichier versionné |
| `builtins.ts` | 7 modèles fournis, `createDefinition` |
| `format.ts` | `formatClock` |
| `library.ts` | bibliothèque (lot 2) : `readLibrary` tolérant, `upsertTimer`, `removeTimer`, `duplicateTimer`, `mergeTimers`, `restoreBuiltIns` |
