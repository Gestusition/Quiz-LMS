#!/bin/sh
# Writes .env for a school. With an address, Quiz LMS is reachable there over https:
#   ./setup.sh quiz.my-school.example
# Without one it runs at http://localhost:3000, to look around.
set -eu
cd "$(dirname "$0")"

if [ -e .env ]; then
  echo "There is a file .env already. Nothing was changed. Remove it first if you want to start over."
  exit 1
fi
address="${1:-}"
case "$address" in
  *://*|*/*|*" "*) echo "Give only the name, such as quiz.my-school.example"; exit 1 ;;
esac
random() { head -c 400 /dev/urandom | LC_ALL=C tr -dc 'A-Za-z0-9' | head -c "$1"; }

umask 077
{
  echo "# Made by setup.sh. Keep a copy of this file in a safe place: the keys below are nowhere else."
  echo "POSTGRES_PASSWORD=$(random 40)"
  echo "AI_CREDENTIALS_ENCRYPTION_KEY=$(random 48)"
  if [ -n "$address" ]; then
    echo "COMPOSE_PROFILES=app,https"
    echo "SITE_ADDRESS=$address"
    echo "TRUST_PROXY=1"
  else
    echo "COMPOSE_PROFILES=app"
  fi
  echo
  echo "# Where backups go. A folder on another disk is better than the volume on the same one."
  echo "# BACKUP_FOLDER=/mnt/other-disk/quiz"
  echo "# A webhook of Slack, Teams or Discord that hears about trouble."
  echo "# ALERT_URL="
} > .env

echo "Wrote .env. Now run:"
echo "  docker compose up -d --build"
echo "  docker compose logs app        # shows the setup key for the first admin"
if [ -n "$address" ]; then echo "Then open https://$address"; else echo "Then open http://localhost:3000"; fi
# A database that was started before keeps its old password.
if command -v docker >/dev/null 2>&1 && docker volume inspect "$(basename "$PWD" | tr 'A-Z' 'a-z')_database" >/dev/null 2>&1; then
  echo
  echo "Careful: there is a database already, and it keeps the password that it was made with."
  echo "If it is only from trying things out, remove it with: docker compose down -v"
fi
