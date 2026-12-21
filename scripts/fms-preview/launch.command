#!/bin/bash
set -eu
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$HOME/foundation-crm"
url=http://127.0.0.1:39418/materials
ready(){
  curl -fsS --max-time 8 "$url" 2>/dev/null | grep -q 'Bram · Local practice'
}
if ready; then
  open -a "Google Chrome" "$url"
  exit
fi
echo "Starting Foundation CRM practice. Leave this window open while testing."
(
  for i in {1..60}; do
    if ready; then open -a "Google Chrome" "$url"; exit; fi
    sleep 1
  done
) &
exec bash scripts/fms-preview/crm.sh
