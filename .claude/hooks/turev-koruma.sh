#!/usr/bin/env bash
# turev-koruma.sh — Projeye özel tehlikeli komut koruması (PreToolUse kancası).
# gstack careful kancasının yanında çalışır; bu deponun kendi kurallarını uygular.
# Desenler: aynı klasördeki turev-koruma-desenleri.txt
#   biçim:  karar<TAB>genişletilmiş-regex<TAB>açıklama   (karar: deny | ask)
# Komut içeriği hiçbir yere yazılmaz ve ağ kullanılmaz.
set -uo pipefail

INPUT=$(cat)
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PATTERNS="$DIR/turev-koruma-desenleri.txt"

json_out() { # $1 karar, $2 açıklama
  python3 -c 'import json,sys; print(json.dumps({"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":sys.argv[1],"permissionDecisionReason":sys.argv[2]}}, ensure_ascii=False))' "$1" "$2"
}

if ! command -v python3 >/dev/null 2>&1; then
  printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"[turev-koruma] python3 yok; komut denetlenemedi."}}\n'
  exit 0
fi

CMD=$(printf '%s' "$INPUT" | python3 -c 'import json,sys
try:
    j=json.load(sys.stdin)
except Exception:
    sys.exit(3)
c=(j.get("tool_input") or {}).get("command") or ""
sys.stdout.write(c if isinstance(c,str) else "")') || { json_out ask "[turev-koruma] Kanca girdisi okunamadı; komutu onaylamadan önce kontrol edin."; exit 0; }

[ -z "$CMD" ] && { echo '{}'; exit 0; }
[ -f "$PATTERNS" ] || { echo '{}'; exit 0; }

ASK_MSG=""
while IFS=$'\t' read -r karar desen aciklama; do
  case "$karar" in ''|'#'*) continue ;; esac
  if printf '%s' "$CMD" | grep -qiE -- "$desen"; then
    if [ "$karar" = "deny" ]; then
      json_out deny "[turev-koruma] $aciklama"
      exit 0
    fi
    [ -z "$ASK_MSG" ] && ASK_MSG="$aciklama"
  fi
done < "$PATTERNS"

if [ -n "$ASK_MSG" ]; then
  json_out ask "[turev-koruma] $ASK_MSG"
else
  echo '{}'
fi
