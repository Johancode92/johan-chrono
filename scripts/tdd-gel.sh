#!/bin/bash
# Gel des tests-spec (skill tdd).
#
# Un fichier de test gelé ne bouge que sur décision explicite de Johan. Claude
# lance add dès que Johan a validé les tests, et remove seulement sur son mot
# (décision du 03/11/2026). Ce script tient `.claude/tdd-gel.txt` : une ligne
# par fichier, empreinte SHA-256 puis chemin relatif à la racine du repo. Les
# hooks block-frozen-tests.sh, block-frozen-shell.sh et check-frozen-hashes.sh
# le lisent. Le gel est permanent : rien ne dégèle en fin de lot.
#
#   bash scripts/tdd-gel.sh add <fichier> [...]      gèle (ou regèle) des fichiers
#   bash scripts/tdd-gel.sh remove <fichier> [...]   dégèle
#   bash scripts/tdd-gel.sh remove --all             dégèle tout
#   bash scripts/tdd-gel.sh verify                   compare les empreintes (code 1 si écart)
#   bash scripts/tdd-gel.sh list
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GEL="$ROOT/.claude/tdd-gel.txt"
ACTION="${1:-}"
shift || true

empreinte() { shasum -a 256 "$ROOT/$1" | cut -d' ' -f1; }

relatif() {
  local p="$1"
  case "$p" in
    "$ROOT"/*) p="${p#"$ROOT"/}" ;;
    ./*) p="${p#./}" ;;
  esac
  echo "$p"
}

# Retire la ligne d'un chemin (comparaison exacte, sans regex)
retirer() {
  awk -v p="$1" 'substr($0, index($0, "  ") + 2) != p' "$GEL" > "$GEL.tmp"
  mv "$GEL.tmp" "$GEL"
}

case "$ACTION" in
  add)
    [ $# -gt 0 ] || { echo "usage : tdd-gel.sh add <fichier> [...]" >&2; exit 1; }
    touch "$GEL"
    for f in "$@"; do
      r=$(relatif "$f")
      case "$r" in
        *.test.ts|*.test.tsx) ;;
        *) echo "refus : $r n'est pas un fichier de test (*.test.ts, *.test.tsx)" >&2; exit 1 ;;
      esac
      [ -f "$ROOT/$r" ] || { echo "introuvable : $r" >&2; exit 1; }
      retirer "$r"
      echo "$(empreinte "$r")  $r" >> "$GEL"
      echo "gelé : $r"
    done
    ;;
  remove)
    [ -f "$GEL" ] || { echo "aucun test gelé"; exit 0; }
    if [ "${1:-}" = "--all" ]; then
      rm -f "$GEL"
      echo "tous les tests dégelés"
      exit 0
    fi
    [ $# -gt 0 ] || { echo "usage : tdd-gel.sh remove <fichier> [...] | --all" >&2; exit 1; }
    for f in "$@"; do
      r=$(relatif "$f")
      retirer "$r"
      echo "dégelé : $r"
    done
    [ -s "$GEL" ] || rm -f "$GEL"
    ;;
  verify)
    [ -f "$GEL" ] || exit 0
    code=0
    while IFS= read -r ligne; do
      [ -n "$ligne" ] || continue
      attendu="${ligne%%  *}"
      chemin="${ligne#*  }"
      if [ ! -f "$ROOT/$chemin" ]; then
        echo "SUPPRIMÉ : $chemin"; code=1; continue
      fi
      if [ "$(empreinte "$chemin")" != "$attendu" ]; then
        echo "MODIFIÉ : $chemin"; code=1
      fi
    done < "$GEL"
    exit $code
    ;;
  list)
    if [ -s "$GEL" ]; then cut -d' ' -f3- "$GEL"; else echo "aucun test gelé"; fi
    ;;
  *)
    sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
