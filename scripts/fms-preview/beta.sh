#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
d=$(mktemp -d /tmp/fms-beta.XXXXXX)
echo "$d"
ln -s "$PWD/node_modules" "$d/node_modules"
echo 'export default function Link(props){return <a {...props}/>;}' > "$d/link.jsx"
npx --yes esbuild scripts/fms-preview/beta.jsx --define:process.env.NEXT_PUBLIC_FMS_LIVE=undefined --bundle --jsx=automatic --minify --alias:next/link="$d/link.jsx" --outfile="$d/app.js"
node - "$d" <<'JS'
const fs=require('fs');
const d=process.argv[2];
const css='@import "tailwindcss" source(none); @source "./scripts/fms-preview/beta.jsx"; @source "./components/jobs/JobTabs.tsx"; @source "./components/jobs/JobSales.tsx"; @source "./components/customers/CustomerJobCard.tsx"; @source "./components/estimating";';
require('postcss')([require('@tailwindcss/postcss')()]).process(css,{from:process.cwd()+'/beta.css'}).then(({css})=>{
const js=fs.readFileSync(d+"/app.js","utf8").replaceAll("</script","<\\/script");
fs.writeFileSync(d+"/beta.html",`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><title>Foundation CRM · FMS Beta</title><style>${css}body{background:#edf2f5}main{max-width:1440px;margin:auto;padding:12px}</style><main></main><script>${js}</script>`);
});
JS
