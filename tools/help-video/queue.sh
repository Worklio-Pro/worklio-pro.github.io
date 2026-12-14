#!/bin/bash
# Records several videos one after another:  ./queue.sh first-steps quote-to-job …   (logs in out/log-<id>.txt)
cd "$(dirname "$0")"
for id in "$@"; do
  node record.mjs "$id" > "out/log-$id.txt" 2>&1
  echo "$id: $(tr '\r' '\n' < "out/log-$id.txt" | grep -v '^scene [0-9]*/' | tail -1)"
done
