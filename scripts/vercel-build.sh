#!/usr/bin/env bash
set -euo pipefail
# Marketing-only releases must leave the independently staged account
# migration and production data functions in place during cutover.
if [[ "${REPORTS_SITE_ONLY:-}" == 1 || "${NEXT_PUBLIC_REPORTS_BACKEND:-}" == private ]]; then
  exec npm run build
fi
# Frontend previews use the configured preview URL. A UI-only branch does
# not need to allocate a new Convex preview deployment. Set this opt-in for
# branches that change the schema or server functions.
if [[ "${VERCEL_ENV:-}" == preview && "${DEPLOY_CONVEX_PREVIEW:-}" != 1 ]]; then
  if [[ -z "${NEXT_PUBLIC_CONVEX_URL:-}" ]]; then
    echo "Configure a preview Convex URL or set DEPLOY_CONVEX_PREVIEW=1" >&2
    exit 1
  fi
  exec npm run build
fi
# Preserve the existing production deployment path.
exec npx convex deploy --cmd 'npm run build'
