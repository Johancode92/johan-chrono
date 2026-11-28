#!/bin/bash
# Hook PreToolUse (Write|Edit) : pas de secret dans un fichier suivi par git
#
# Refuse d'écrire une clé secrète dans un fichier qui partirait dans git. Un
# fichier ignoré par git (.env.local, .prive/) est hors périmètre : c'est là que
# vivent les secrets locaux. Le dépôt est PUBLIC : l'app n'a besoin d'aucun secret.
set -u

ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
INPUT=$(cat)
FILE=$(printf '%s' "$INPUT" | jq -r '.tool_input.file_path // ""')
CONTENT=$(printf '%s' "$INPUT" | jq -r '.tool_input.content // .tool_input.new_string // ""')
[ -n "$CONTENT" ] || exit 0

# Les scanners portent forcément les motifs qu'ils cherchent
case "$FILE" in
  */.claude/hooks/*|*/node_modules/*) exit 0 ;;
esac

if [ -n "$FILE" ] && git -C "$ROOT" check-ignore -q -- "$FILE" 2>/dev/null; then
  exit 0
fi

VIOLATIONS=""
signaler() { VIOLATIONS="$VIOLATIONS- $1
"; }

printf '%s' "$CONTENT" | grep -qE 'sk-ant-[A-Za-z0-9_-]{20,}' && signaler "clé API Anthropic (sk-ant-...)"
printf '%s' "$CONTENT" | grep -qE -- '-----BEGIN ([A-Z]+ )?PRIVATE KEY-----' && signaler "clé privée en clair"
printf '%s' "$CONTENT" | grep -qE '"private_key_id"' && signaler "clé de compte de service Google (private_key_id)"
printf '%s' "$CONTENT" | grep -qE 'GOCSPX-[A-Za-z0-9_-]{20,}' && signaler "secret client OAuth Google (GOCSPX-...)"
printf '%s' "$CONTENT" | grep -qE '(ghp|gho|ghs|ghu)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}' && signaler "jeton GitHub"
printf '%s' "$CONTENT" | grep -qE '(sk|rk)_(live|test)_[A-Za-z0-9]{8,}|whsec_[A-Za-z0-9]{8,}' && signaler "clé Stripe"
printf '%s' "$CONTENT" | grep -qE 'AKIA[0-9A-Z]{16}' && signaler "clé d'accès AWS"

if [ -n "$VIOLATIONS" ]; then
  {
    echo "BLOQUÉ : secret détecté dans ${FILE:-le contenu écrit}"
    printf '%s' "$VIOLATIONS"
    echo ""
    echo "Un secret ne va jamais dans un fichier suivi par git : le dépôt est public."
    echo "JG Chrono n'a besoin d'aucun secret ; s'il en fallait un, en parler à Johan."
  } >&2
  exit 2
fi

exit 0
