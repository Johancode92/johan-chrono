#!/bin/bash
# Hook Stop et SubagentStop : empreintes des tests-spec gelés (skill tdd)
#
# Les hooks d'écriture ne voient pas tout (un script python, node -e...). En
# fin de réponse, on recalcule donc les empreintes des fichiers gelés. Une
# divergence empêche de finir, avec la consigne de restaurer le fichier.
# Si le hook a déjà bloqué une fois (stop_hook_active), on n'insiste pas : le
# message a été lu, on évite la boucle (doc hooks).
set -u

ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
GEL="$ROOT/.claude/tdd-gel.txt"
[ -s "$GEL" ] || exit 0

INPUT=$(cat)
ACTIF=$(printf '%s' "$INPUT" | jq -r '.stop_hook_active // false')

DIVERGENCES=$(bash "$ROOT/scripts/tdd-gel.sh" verify 2>&1) && exit 0
[ "$ACTIF" = "true" ] && exit 0

RAISON="Tests-spec gelés modifiés hors procédure : $(printf '%s' "$DIVERGENCES" | tr '\n' ' ')
Restaure chaque fichier (git checkout -- <fichier> s'il est commité, sinon réécris-le à l'identique du contenu validé). Si Johan a demandé ce changement : bash scripts/tdd-gel.sh remove <fichier>, corrige, puis add une fois le test revalidé par Johan. Ne continue pas avec un contrat altéré."

jq -nc --arg r "$RAISON" '{decision: "block", reason: $r}'
exit 0
