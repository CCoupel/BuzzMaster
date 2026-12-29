#!/usr/bin/env bash
# CI_CMD — script unique de la CI (infra.md §3bis C11, C12) : compilation et livraison, AUCUN test, lint ni audit
# (rejoués par qa : QA par lot + NR complète).
# Appelé par ci-branch.yml, release.yml (job testing) et deploy (reproduction d'un échec). Aucune étape n'existe
# uniquement en CI ou uniquement en local.
#
# SKIP_FIRMWARE=1 : saute l'étape firmware. Réservé aux jobs `testing` des workflows, où le job
# parallèle `compiling-firmware` exécute le même scripts/build-firmware.sh (pas de double
# compilation en CI). En local, l'étape tourne toujours.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== [1/6] Firmware BuzzClick (scripts/build-firmware.sh, #294) =="
if [ "${SKIP_FIRMWARE:-0}" = "1" ]; then
  echo "SKIP_FIRMWARE=1 : compilé par le job compiling-firmware"
else
  # Sortie sous .pio/ (gitignoré) : vérification seulement, les assets ne sont pas touchés.
  bash scripts/build-firmware.sh .pio/build/buzzclick/buzzclick-merged.bin
fi

echo "== [2/6] Frontend: npm ci + build =="
( cd server-go/web && npm ci && npm run build )

echo "== [3/6] Embed dist (go:embed all:dist, #153) =="
rm -rf server-go/cmd/server/dist
cp -r server-go/web/dist server-go/cmd/server/dist

cd server-go
echo "== [4/6] Build (commands.build) =="
go build ./cmd/server
rm -f server server.exe

echo "== [5/6] Contrôle du compilateur (go vet) =="
go vet ./...

echo "CI OK"
