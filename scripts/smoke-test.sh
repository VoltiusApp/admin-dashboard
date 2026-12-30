#!/usr/bin/env bash
# Starts a built image and checks that it serves the login page and keeps everything else shut.
# Usage: scripts/smoke-test.sh <image>
set -euo pipefail

image=${1:?usage: $0 <image>}
port=${PORT:-3901}
name="admin-dashboard-smoke-$$"
base="http://127.0.0.1:${port}"

trap 'docker rm -f "$name" >/dev/null 2>&1' EXIT

# No Voltius server runs here, so ADMIN_API_URL points at a closed port.
docker run -d --name "$name" -p "127.0.0.1:${port}:3000" \
  -e ADMIN_API_URL=http://127.0.0.1:9 \
  -e ADMIN_SECRET=smoke-secret \
  -e ADMIN_EMAILS=smoke@example.com \
  -e ADMIN_PASSWORD=smoke-password \
  "$image" >/dev/null

fail() {
  echo "FAIL: $1"
  docker logs "$name"
  exit 1
}

# expect <description> <status> <redirect target or ""> <curl args...>
expect() {
  local what=$1 want="$2 $3" got
  shift 3
  got=$(curl -s -o /dev/null -m 10 -w '%{http_code} %header{location}' "$@") || true
  got=${got/"$base"/} # the redirect may be absolute or relative
  [ "$got" = "$want" ] || fail "$what: expected '$want', got '$got'"
  echo "ok: $what"
}

for _ in $(seq 30); do
  curl -sf -o /dev/null -m 2 "$base/admin/login" && break
  sleep 1
done

forged="ADMIN_SESSION=c21va2VAZXhhbXBsZS5jb20.9999999999999.AAAA"
expect "login page loads" 200 "" "$base/admin/login"
expect "dashboard sends visitors to the login" 307 /admin/login "$base/admin"
expect "user list sends visitors to the login" 307 /admin/login "$base/admin/users"
expect "a forged session is refused" 307 /admin/login -H "Cookie: $forged" "$base/admin"
expect "API refuses visitors" 401 "" "$base/api/admin/users"
expect "API refuses a forged session" 401 "" -H "Cookie: $forged" "$base/api/admin/users"
