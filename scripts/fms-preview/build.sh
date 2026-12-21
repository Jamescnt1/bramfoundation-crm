#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
dir=$(mktemp -d /tmp/foundation-fms.XXXXXX)
echo "Preview build directory $dir"
mkdir "$dir/app"
ln -s "$PWD/node_modules" "$dir/node_modules"
cp components/estimating/Document.tsx components/estimating/EstimateDemo.tsx components/estimating/estimate.ts "$dir/app/"
cp postcss.config.mjs package.json "$dir/"
cd "$dir"
echo 'export default {output:"export",devIndicators:false}' > next.config.mjs
echo '@import "tailwindcss";' > app/demo.css
cat > app/layout.jsx <<'LAYOUT'
import "./demo.css";
export const metadata = { title: "Foundation FMS | Estimating preview", robots: { index:false, follow:false } };
export default function Layout({children}) {
  return <html lang="en"><body className="bg-slate-100 text-slate-900">{children}</body></html>
}
LAYOUT
cat > app/page.jsx <<'PAGE'
import Demo from "./EstimateDemo";
export default function Page() {
  return <main className="mx-auto max-w-7xl p-4 sm:p-8">
    <Demo standalone />
  </main>
}
PAGE
NEXT_TELEMETRY_DISABLED=1 node_modules/.bin/next build --webpack
echo "Static preview only: $dir/out"
