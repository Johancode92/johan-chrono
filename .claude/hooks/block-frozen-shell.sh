#!/bin/bash
# Hook PreToolUse (Bash, terminal intégré) : tests gelés, écritures en shell
#
# Pendant de block-frozen-tests.sh pour le shell. Il refuse :
#   - toute écriture en shell sur .claude/tdd-gel.txt ;
#   - toute écriture en shell sur un fichier gelé (sed -i, >, tee, rm, mv, cp...).
# Le gel et le dégel passent par `bash scripts/tdd-gel.sh add|remove`, que
# Claude lance lui-même : le gel dès que Johan a validé, le dégel seulement sur
# son mot (décision de Johan du 03/11/2026 ; avant, Johan seul les lançait).
# `git checkout -- <fichier>` et `git restore` restent permis : c'est la
# restauration que demande check-frozen-hashes.sh. Ce qui passerait ailleurs
# (python, node -e...) est rattrapé par ce même hook Stop.
#
# Pourquoi un refus et pas `permissionDecision: "ask"` : en mode auto, « ask »
# ne déclenche aucune demande (doc hooks, vérifiée le 27/09/2026).
set -u

ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
GEL="$ROOT/.claude/tdd-gel.txt"

INPUT=$(cat)
CMD=$(printf '%s' "$INPUT" | jq -r '.tool_input.command // ""')
[ -n "$CMD" ] || exit 0

bloquer() {
  printf 'BLOQUÉ : %s\n' "$1" >&2
  shift
  for ligne in "$@"; do printf '%s\n' "$ligne" >&2; done
  exit 2
}

# Écriture en shell sur la liste ou sur un fichier gelé
CIBLES=".claude/tdd-gel.txt"
if [ -s "$GEL" ]; then
  CIBLES="$CIBLES
$(awk 'index($0, "  ") { print substr($0, index($0, "  ") + 2) }' "$GEL")"
fi

# Un segment par commande simple : l'écriture et le chemin doivent y figurer ensemble
SEGMENTS=$(printf '%s\n' "$CMD" | awk '{ gsub(/&&|\|\||;|\|/, "\n"); print }')

# Commandes qui écrivent le fichier cité, où qu'il soit dans la ligne
ECRIT_PARTOUT='(^|[[:space:]])((sed|perl)[[:space:]][^;]*-i|tee|rm|mv|truncate|touch|dd|ed|ex|git[[:space:]]+(rm|mv|apply))([[:space:]]|$)'
# Commandes qui écrivent leur dernier argument (destination)
ECRIT_DESTINATION='(^|[[:space:]])(cp|ln|install|rsync)[[:space:]]'

while IFS= read -r seg; do
  [ -n "$seg" ] || continue
  while IFS= read -r cible; do
    [ -n "$cible" ] || continue
    case "$seg" in *"$cible"*) ;; *) continue ;; esac

    # Redirection vers la cible : « > cible », « >> cible »
    avant="${seg%%"$cible"*}"
    avant=$(printf '%s' "$avant" | sed -E "s/[[:space:]\"'./]*\$//")
    case "$avant" in
      *">") bloquer "$cible est protégé par le gel : pas de redirection vers ce fichier." ;;
    esac

    if printf '%s' "$seg" | grep -qE "$ECRIT_PARTOUT"; then
      bloquer "$cible est protégé par le gel : pas d'écriture en shell." \
        "Test suspect ? Arrête-toi et expose-le à Johan (skill tdd)."
    fi

    if printf '%s' "$seg" | grep -qE "$ECRIT_DESTINATION"; then
      derniere=$(printf '%s' "$seg" | awk '{ print $NF }' | tr -d "\"'")
      case "$derniere" in
        *"$cible") bloquer "$cible est protégé par le gel : pas de copie par-dessus." ;;
      esac
    fi
  done <<< "$CIBLES"
done <<< "$SEGMENTS"

exit 0
