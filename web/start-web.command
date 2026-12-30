#!/bin/bash
# macOS twin of start-web.cmd: double-click to build and start the career-ops
# web app, then open it in the browser. Press Ctrl+C in this window to stop it.
cd "$(dirname "$0")" || exit 1
export PORT=3000
URL="http://127.0.0.1:3000"

port_open() { (exec 3<>/dev/tcp/127.0.0.1/3000) 2>/dev/null; }
failed() {
  echo
  echo "Something went wrong. The error is above."
  read -r -p "Press Return to close. "
  exit 1
}

# Port 3000 in use: stop what holds it, since building over a live server would break it.
held() { lsof -nP -ti tcp:3000 -sTCP:LISTEN; }
if [ -n "$(held)" ]; then
  echo "Port 3000 is in use. Closing it first."
  held | xargs kill 2>/dev/null
  for _ in {1..10}; do [ -z "$(held)" ] && break; sleep 0.5; done
  held | xargs kill -9 2>/dev/null
  sleep 0.5
  if [ -n "$(held)" ]; then
    echo "Port 3000 could not be closed. Close the program that uses it, then run this again."
    failed
  fi
fi

npm run build || failed

# Runs beside the server: opens the browser once the port answers, gives up after 60 seconds.
(for _ in {1..60}; do port_open && { open "$URL"; break; }; sleep 1; done) &

trap 'exit 0' INT # Ctrl+C is a normal stop, not a failure
npm start || failed
