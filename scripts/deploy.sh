#!/usr/bin/env bash
set -euo pipefail
cd /home/ec2-user/zest
git fetch origin main
git checkout -B main origin/main
git reset --hard origin/main
docker compose -f docker-compose.prod.yml --profile tools build
docker compose -f docker-compose.prod.yml run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d --remove-orphans
docker compose -f docker-compose.prod.yml up -d --no-deps --force-recreate caddy
docker image prune -f