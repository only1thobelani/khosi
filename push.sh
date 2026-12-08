#!/bin/zsh
# Publish the website to Netlify.
# Copies only the site files into a clean "dist" folder, then deploys it live.
set -e
cd "$(dirname "$0")"

rm -rf dist
mkdir dist
cp index.html styles.css script.js data.js comp-card.html favicon.svg dist/
[ -d images ] && cp -R images dist/

netlify deploy --prod --dir dist --message "${1:-Site update}"
