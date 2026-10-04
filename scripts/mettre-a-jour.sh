#!/usr/bin/env bash
# Met le jeu à jour depuis le dépôt, puis relance le service.
# À lancer depuis le dossier du jeu (sur le serveur) : ./scripts/mettre-a-jour.sh
set -e
cd "$(dirname "$0")/.."

echo "→ version avant : $(git log --oneline -1)"
git pull --ff-only
npm ci
npm run build
systemctl restart jeu-ville
sleep 2
echo "→ version après : $(git log --oneline -1)"
echo "→ service : $(systemctl is-active jeu-ville)"
echo "→ santé   : $(curl -s -m 5 http://127.0.0.1:2567/api/sante)"
