#!/bin/bash
# Disposable development copy. Never copy .env, proxy, deployment config or production credentials.
set -eu
unset NEXT_PUBLIC_FMS_LIVE
cd "$(dirname "$0")/../.."
d=$(mktemp -d /tmp/foundation-practice.XXXXXX)
echo "$d"
ln -s "$PWD/node_modules" "$d/node_modules"
cp -R components lib public app postcss.config.mjs package.json tsconfig.json "$d/"
cp scripts/fms-preview/fixtures.mjs "$d/"
cd "$d"
node fixtures.mjs
export NEXT_PUBLIC_FMS_DEMO=1 NEXT_TELEMETRY_DISABLED=1
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:1 NEXT_PUBLIC_SUPABASE_ANON_KEY=practice SUPABASE_SECRET_KEY=practice SUPABASE_SERVICE_ROLE_KEY=practice
exec node_modules/.bin/next dev --webpack --hostname 127.0.0.1 --port 39418
