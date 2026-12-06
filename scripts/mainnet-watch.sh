#!/bin/bash
# Polls the mainnet mirror node for the Margin alias; when it exists, runs the mainnet path, then commits and pushes the README.
# Usage: bash scripts/mainnet-watch.sh   (stop with Ctrl-C)
cd "$(dirname "$0")/.." || exit 1
ALIAS=$(grep '^HEDERA_EVM_ADDRESS=' .env | cut -d= -f2)
until curl -sf "https://mainnet.mirrornode.hedera.com/api/v1/accounts/$ALIAS" >/dev/null; do sleep 30; done
echo "alias funded: $ALIAS"
# wait for the USDC leg too
for i in $(seq 1 40); do
  B=$(curl -s "https://mainnet.mirrornode.hedera.com/api/v1/accounts/$ALIAS" | grep -o '"token_id":"0.0.456858","balance":[0-9]*' | grep -o '[0-9]*$')
  [ -n "$B" ] && [ "$B" -gt 0 ] && break
  sleep 30
done
HEDERA_NETWORK=mainnet npx tsx scripts/go-mainnet.ts && {
  TOKEN=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.env.HOME+'/.config/github/account.json')).kaveri.token)")
  git add README.md && git -c user.name=kaverimeshram -c user.email=meshramkaveri57@gmail.com commit -q -m "Mainnet run evidence" && \
  git -c credential.helper= -c "http.extraheader=Authorization: Basic $(printf 'x-access-token:%s' "$TOKEN" | base64)" push origin main
}
