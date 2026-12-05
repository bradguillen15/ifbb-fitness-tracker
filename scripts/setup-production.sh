#!/usr/bin/env bash
# Sets the production keys in GitHub and Vercel, then turns the deploy on.
# Needs the gh, vercel and turso CLIs signed in, and the folder linked to Vercel.
# Keys go straight from one service to the other: nothing is printed or written to disk.
set -euo pipefail
cd "$(dirname "$0")/.."

DB=ifbb-fitness-tracker
APP_URL=https://ifbb-fitness-tracker.vercel.app

project_id() { node -p "require('./.vercel/project.json').$1"; }
vercel_env() { vercel env add "$1" production --force --yes "${2:---sensitive}" >/dev/null; }

echo "1/4 Create a token at https://vercel.com/account/settings/tokens and paste it here."
gh secret set VERCEL_TOKEN

echo "2/4 Setting GitHub secrets..."
url=$(turso db show "$DB" --url)
token=$(turso db tokens create "$DB")
[[ $url == libsql://* && $token == eyJ* && $token != *[[:space:]]* ]] || { echo "Unexpected answer from turso." >&2; exit 1; }
printf %s "$(project_id orgId)" | gh secret set VERCEL_ORG_ID
printf %s "$(project_id projectId)" | gh secret set VERCEL_PROJECT_ID
printf %s "$url" | gh secret set TURSO_DATABASE_URL
printf %s "$token" | gh secret set TURSO_AUTH_TOKEN

echo "3/4 Setting Vercel variables..."
printf %s "$url" | vercel_env TURSO_DATABASE_URL
printf %s "$token" | vercel_env TURSO_AUTH_TOKEN
printf %s "$APP_URL" | vercel_env AUTH_URL --no-sensitive
# Replacing this one signs every user out, so an existing value is kept.
if ! vercel env ls production 2>/dev/null | grep -qw AUTH_SECRET; then
  openssl rand -base64 32 | tr -d '\n' | vercel_env AUTH_SECRET
fi

echo "4/4 Turning the deploy on..."
gh variable set DEPLOY_ENABLED --body true

echo "Done. The next push to main goes live at $APP_URL"
