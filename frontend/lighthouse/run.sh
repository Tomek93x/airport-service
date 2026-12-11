#!/usr/bin/env bash
# Lighthouse (mobile preset: Moto G Power, slow 4G, 4x CPU slowdown) against the production
# image: nginx from frontend/Dockerfile with its real headers and compression, and /api
# proxied to Django on a fresh demo database.
#
#   lighthouse/run.sh            measure and print the median of each page
#   lighthouse/run.sh --assert   also fail when a page is under the budget (lighthouserc.json)
#
# Env: PYTHON (default python), RUNS (default 3), DJANGO_BIND (default 127.0.0.1; CI uses
# 0.0.0.0 so the container can reach it), SKIP_BUILD=1 to reuse the image.
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON=${PYTHON:-python}
# a relative interpreter path must survive the cd into the repository root below
case "$PYTHON" in */*) PYTHON="$(cd "$(dirname "$PYTHON")" && pwd)/$(basename "$PYTHON")" ;; esac
RUNS=${RUNS:-3}
DJANGO_PORT=8001
PORT=8080
IMAGE=airport-frontend:lighthouse
NAME=airport-lighthouse
OUT=.lighthouseci
export MSYS_NO_PATHCONV=1

winpath() { if pwd -W >/dev/null 2>&1; then (cd "$1" && pwd -W); else (cd "$1" && pwd); fi; }

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  [ -n "${DJANGO_PID:-}" ] && kill "$DJANGO_PID" 2>/dev/null || true
}
trap cleanup EXIT

rm -rf "$OUT" && mkdir -p "$OUT"

# Django on a fresh SQLite database with the demo timetable.
(
  cd ..
  export DEBUG=1 DATABASE_URL=sqlite:///lighthouse.sqlite3 THROTTLE_ANON=10000/day \
    THROTTLE_USER=10000/day THROTTLE_GUEST=10000/hour
  rm -f lighthouse.sqlite3
  "$PYTHON" manage.py migrate -v0
  "$PYTHON" manage.py seed_demo --days 7 >/dev/null
  exec "$PYTHON" manage.py runserver "${DJANGO_BIND:-127.0.0.1}:$DJANGO_PORT" --noreload
) >"$OUT/django.log" 2>&1 &
DJANGO_PID=$!

if [ "${SKIP_BUILD:-0}" != 1 ]; then
  docker build -q -t "$IMAGE" . >/dev/null
fi

# The image's own server block plus the API routes the Ingress sends to Django.
awk -v api="http://host.docker.internal:$DJANGO_PORT" '
  /# Single-page app/ {
    print "    location ~ ^/(api|static|media)/ {"
    print "        proxy_pass " api ";"
    print "        proxy_set_header Host $host;"
    print "    }"
  }
  { print }
' nginx/default.conf >"$OUT/default.conf"

docker run -d --name "$NAME" -p "$PORT:8080" --read-only --tmpfs /tmp \
  --add-host=host.docker.internal:host-gateway \
  -v "$(winpath "$OUT")/default.conf:/etc/nginx/conf.d/default.conf:ro" "$IMAGE" >/dev/null

for _ in $(seq 120); do
  curl -sf "http://localhost:$PORT/api/airport/stats/" >/dev/null && break
  sleep 1
done
BASE=http://localhost:$PORT
# the flight list needs a session: a guest account, as the app creates one
TOKEN=$(curl -sf -X POST "$BASE/api/auth/guest/" |
  "$PYTHON" -c "import json, sys; print(json.load(sys.stdin)['access'])")
FLIGHT=$(curl -sf -H "Authorization: Bearer $TOKEN" \
  "$BASE/api/airport/flights/?source=Warsaw&destination=London&upcoming=true" |
  "$PYTHON" -c "import json, sys; print(json.load(sys.stdin)['results'][0]['id'])")

npx lhci collect --numberOfRuns="$RUNS" \
  --url="$BASE/" --url="$BASE/flights?from=WAW&to=LHR" --url="$BASE/flights/$FLIGHT"
node lighthouse/summary.mjs "$OUT"
if [ "${1:-}" = --assert ]; then
  npx lhci assert
fi
