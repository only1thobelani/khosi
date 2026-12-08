#!/bin/zsh
# Publish the site: commit every change and push it to GitHub.
# Vercel watches the GitHub repo and redeploys the live site on each push.
#   ./push.sh "what changed"
set -e
cd "$(dirname "$0")"
git add -A
if git diff --cached --quiet; then
  echo "Nothing new to publish."
else
  git commit -q -m "${1:-Site update}"
fi
git push -q origin main
echo "Pushed. Vercel will have the new version live in about a minute."
