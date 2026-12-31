#!/usr/bin/env bash
# Launches Earthemeus and opens her page in the browser. Stop her with Ctrl+C.
set -euo pipefail
cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")"

# Use the Node.js version named in .nvmrc, whatever the terminal's default is.
wanted="$(tr -d '[:space:]' < .nvmrc)"
version() { node --version 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/' || true; }
if [ "$(version)" != "$wanted" ] && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  set +eu
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh" --no-use
  nvm use --silent "$wanted"
  set -eu
fi
if [ "$(version)" != "$wanted" ]; then
  echo "Earthemeus needs Node.js $wanted. Install it with: nvm install $wanted" >&2
  exit 1
fi

# The same precedence as the server: the terminal's own setting, then .env, then 4180.
port="${PORT:-}"
if [ -z "$port" ] && [ -f .env ]; then
  port="$(sed -nE 's/^PORT=["'\'']?([0-9]+).*/\1/p' .env | tail -n 1)"
fi
port="${port:-4180}"
url="http://127.0.0.1:$port"

listening() { (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; }
open_page() {
  if [ -n "${NO_BROWSER:-}" ]; then return; fi
  if command -v xdg-open >/dev/null; then xdg-open "$url" >/dev/null 2>&1 || true
  elif command -v open >/dev/null; then open "$url" || true
  fi
}

if listening; then
  if curl -fs --max-time 5 "$url/api/v1/status" 2>/dev/null | grep -q '"provenance"'; then
    echo "Earthemeus is already running at $url. Opening her page."
    echo "To load new settings or code, stop that copy with Ctrl+C in its own terminal, then run this again."
    open_page
    exit 0
  fi
  echo "Another program is using port $port. Set a different PORT in .env." >&2
  exit 1
fi

# Install packages the first time, and again whenever the lockfile changes.
if [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  npm ci
fi

if [ ! -f .env ]; then
  echo "There is no .env file, so the mock model will answer. See docs/running.md."
fi

# Open the page once the server answers. Gives up after 30 seconds.
(
  for _ in $(seq 60); do
    if listening; then open_page; exit 0; fi
    sleep 0.5
  done
) &

exec npm start
