#!/usr/bin/env bash
set -euo pipefail
: "${RUNNER_TEMP:?}" "${GITHUB_SHA:?}"
test "$(uname -sm)" = 'Darwin arm64'
export NEXT_PUBLIC_API_MODE=http NEXT_PUBLIC_API_BASE_URL=https://sjyc.efface.dev/api/v1
export SITE_URL=https://sjyc.efface.dev NEXT_PUBLIC_DEMO_DATA=false
export NEXT_TELEMETRY_DISABLED=1 SJYC_RELEASE_BUILD=1 COPYFILE_DISABLE=1
pnpm install --frozen-lockfile
pnpm build
root=.next/standalone
cp -R public "$root/public"
cp -R .next/static "$root/.next/static"
mkdir -p "$root/public/.well-known"
printf '%s\n' "$GITHUB_SHA" > "$root/public/.well-known/sjyc-release"
test -s "$root/server.js"
tar -czf "$RUNNER_TEMP/production.tgz" -C "$root" .
