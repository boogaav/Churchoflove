#!/bin/sh
# save.sh CAPTURE_DIR NAME: store review-size JPEGs and metrics under captures/NAME
D="$(dirname "$0")/../captures/$2"; mkdir -p "$D"
for d in desktop mobile; do for v in seat altar altarclose pews pewclose choir window windowclose garden gardenclose; do echo "$d-$v"; done; done | xargs -P4 -I{} convert "$1/{}.png" -resize 860x -quality 84 "$D/{}.jpg"
cp "$1/metrics.json" "$D/"
