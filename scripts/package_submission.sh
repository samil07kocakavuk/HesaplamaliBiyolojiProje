#!/bin/sh
set -eu

mkdir -p submission

git log --pretty=format:"%h | %ad | %an | %s" --date=short --stat \
  > submission/git_history.txt

npm exec --yes --package=repomix@1.19.0 -- repomix \
  --output submission/repo_bundle.txt \
  --ignore ".env,.venv,node_modules,.next,submission/**"

cp SUBMISSION.json submission/SUBMISSION.json

echo "submission/ hazır:"
echo "  submission/SUBMISSION.json"
echo "  submission/repo_bundle.txt"
echo "  submission/git_history.txt"
echo "Not: Anahtarlar .env içinde; paketleme dışında bırakıldı."
