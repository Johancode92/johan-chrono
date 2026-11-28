---
name: finish
description: "Clôture d'une tâche ou d'un lot : tenir CHANTIER.md (et le supprimer proprement en fin de lot), mettre à jour la doc du projet si le comportement documenté change, et fournir le message de commit. Charger après une implémentation terminée, ou quand Johan dit 'on clôture', 'fin du lot', 'mets à jour la doc'."
argument-hint: "[description courte du changement]"
---

# Finish : docs, chantier, message de commit

## Changements détectés

- Fichiers : !`git status --short 2>/dev/null || true`
- Stats : !`git diff --stat 2>/dev/null || true`

---

## Actions

Les actions se cumulent. Relire la conversation pour savoir ce qui a été fait,
puis :

| Action | Quand |
|---|---|
| **0. Tenir `.claude/CHANTIER.md`** | Pendant un lot de plusieurs sessions : étapes cochées, décisions, tests gelés, pièges, reste à faire. **En fin de lot** : voir plus bas |
| **1. Ajouter à la doc** | Nouvelle règle, nouveau skill ou hook, nouvelle commande utile → `.claude/CLAUDE.md`, section concernée, une ligne |
| **2. Modifier la doc** | Un comportement documenté change → remplacer la ligne, sans empiler. `.claude/PLAN.md` est validé par Johan : n'y toucher qu'avec son accord |
| **3. Ne rien faire** | Refactor, types, tests seuls |

Garder CLAUDE.md court : une information qui n'aide pas une prochaine session à
mieux travailler n'y a pas sa place.

### Fin de lot : CHANTIER.md, dans cet ordre, jamais dans l'autre

1. Relire chaque entrée.
2. Reporter ce qui doit durer :
   - une règle ou une convention du projet → `.claude/CLAUDE.md` ;
   - une décision de Johan avec son pourquoi, un piège durable (fichier:ligne,
     contournement) → mémoire persistante, une entrée par fait, avec sa ligne
     dans `MEMORY.md`.
3. Seulement ensuite, supprimer `CHANTIER.md`.

Format de CHANTIER.md : court (moins de 150 lignes), factuel, jamais narratif.

```markdown
# CHANTIER — lot N (<nom>)

## Étapes
- [x] ...
- [ ] ...

## Décisions
- <décision, date, pourquoi en une ligne>

## Tests gelés (skill tdd)
- <fichier>, gelé le JJ/MM

## Pièges
- <piège, fichier:ligne, contournement>

## Commits du lot
- <hash> <message>
```

## Message de commit (obligatoire)

Toujours fournir à la fin un message prêt à l'emploi. Le commit et le push
attendent chacun l'accord de Johan ; un push sur `main` déploie sur GitHub
Pages.

```
type(scope): description courte

- détail 1
- détail 2
- Dégel : <fichier> (mot de Johan du JJ/MM)   ← une ligne par test dégelé, sinon rien

<trailer d'attribution fourni par la session courante, recopié tel quel>
```

Types : `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`.

Une ligne de `.claude/tdd-gel.txt` qui disparaît ou change d'empreinte dans le
diff est un dégel : elle a sa ligne « Dégel » dans le message (`git diff
.claude/tdd-gel.txt` pour vérifier). C'est la seule trace qu'en voit Johan.

## Format de réponse

```
**Docs**
- CHANTIER.md : <mis à jour | supprimé après report | inchangé>
- CLAUDE.md : <ligne ajoutée ou modifiée | inchangé>
- Mémoire : <entrées ajoutées | aucune>

**Commit proposé**
<message>
```
