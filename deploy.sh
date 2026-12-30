#!/usr/bin/env bash
# One-step redeploy of https://modrek.pages.dev (Cloudflare Pages direct upload).
# Needs CLOUDFLARE_API_TOKEN (Pages edit permission) and CLOUDFLARE_ACCOUNT_ID in the environment.
set -euo pipefail
d=$(mktemp -d)
cp app.html admin.html eval.html docs.html privacy.html terms.html robots.txt sitemap.xml googleab0f49d5eb715839.html offline.html 404.html admin-boot.html sandbox.html manifest.webmanifest sw.js pwa.js favicon.ico apple-touch-icon.png _headers _redirects "$d"/
cp -r icons wk js tg "$d"/
mkdir -p "$d/docs"
cp -r docs/. "$d/docs"/
cp docs.html "$d/docs/index.html"
cp README.md CHANGELOG.md "$d"/
cp README.md CHANGELOG.md "$d"/docs/
npx wrangler@4 pages deploy "$d" --project-name modrek --branch main --commit-dirty=true
