#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
d=$(mktemp -d /tmp/fms-desktop.XXXXXX)
echo "$d"
cp components/estimating/{Document.tsx,EstimateDemo.tsx,estimate.ts} "$d/"
ln -s "$PWD/node_modules" "$d/node_modules"
cd "$d"
echo 'import {createRoot} from "react-dom/client"; import Demo from "./EstimateDemo"; createRoot(document.querySelector("main")).render(<Demo standalone/>);' > start.tsx
npx --yes esbuild start.tsx --define:process.env.NEXT_PUBLIC_FMS_LIVE=undefined --bundle --jsx=automatic --minify --outfile=demo.js
node <<'JS'
const fs=require('fs');
require('postcss')([require('@tailwindcss/postcss')()]).process('@import "tailwindcss" source(none); @source "./EstimateDemo.tsx";',{from:process.cwd()+'/styles.css'}).then(({css})=>{
const js=fs.readFileSync("demo.js","utf8").replaceAll("</script","<\\/script");
fs.writeFileSync("preview.html",`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Foundation FMS · Practice job</title><style>${css}body{background:#edf2f5}main{max-width:1380px;margin:auto;padding:16px}@media print{body{background:white}main{padding:0}}</style><main></main><script>${js}</script>`);
});
JS
