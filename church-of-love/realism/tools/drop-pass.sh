#!/bin/sh
# Remove one realism pass from the app, whatever was committed after it:  sh realism/tools/drop-pass.sh 1
# Takes out its script tag and its file. Captures and tools stay. Undo with git checkout.
set -e
N=$1; cd "$(dirname "$0")/../.."
F=$(ls dist/assets/realism/p"$N"-*.js); [ "$(echo "$F" | wc -l)" = 1 ]
B=$(basename "$F"); [ "$(grep -c "realism/$B\"" dist/index.html)" = 1 ]
sed -i "\#<script src=\"./assets/realism/$B\"></script>#d" dist/index.html
rm "$F"; echo "removed pass $N ($B)"
