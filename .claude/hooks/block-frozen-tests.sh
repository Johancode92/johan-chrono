#!/bin/bash
# Hook PreToolUse (Write|Edit) : tests-spec gelés (skill tdd)
#
# Un test listé dans .claude/tdd-gel.txt a été validé par Johan : il ne bouge
# que sur sa décision, jamais pour faire passer le code. Ce hook refuse :
#   - toute écriture sur un fichier gelé ;
#   - toute écriture sur la liste elle-même.
# Gel et dégel passent par `bash scripts/tdd-gel.sh add|remove`, lancé par
# Claude : le gel dès que Johan a validé, le dégel seulement sur son mot
# (règle reprise de johan-coaching, décision de Johan du 03/11/2026).
set -u

ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
GEL="$ROOT/.claude/tdd-gel.txt"

INPUT=$(cat)
FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // ""')
[ -n "$FILE" ] || exit 0

case "$FILE" in
  "$ROOT"/*) REL="${FILE#"$ROOT"/}" ;;
  *) REL="$FILE" ;;
esac

if [ "$REL" = ".claude/tdd-gel.txt" ]; then
  echo "BLOQUÉ : la liste des tests gelés ne s'édite pas à la main." >&2
  echo "Gel et dégel uniquement par bash scripts/tdd-gel.sh add|remove (dégel : sur le mot de Johan)." >&2
  exit 2
fi

[ -s "$GEL" ] || exit 0

# Comparaison exacte du chemin (pas de regex : les points des chemins en seraient)
if awk -v p="$REL" 'index($0, "  ") { if (substr($0, index($0, "  ") + 2) == p) trouve = 1 } END { exit !trouve }' "$GEL"; then
  cat >&2 <<EOF
BLOQUÉ : $REL est un test-spec gelé (validé par Johan).

Le code se plie aux tests, pas l'inverse. Si ce test te paraît faux :
  1. arrête-toi et expose-le (format « Test suspect » du skill tdd) ;
  2. attends la décision de Johan ;
  3. sur son mot seulement : bash scripts/tdd-gel.sh remove $REL
EOF
  exit 2
fi

exit 0
