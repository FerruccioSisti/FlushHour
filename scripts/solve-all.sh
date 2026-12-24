#!/bin/bash
# Solves levels in parallel, one process each. Usage: bash scripts/solve-all.sh [levels...]
mkdir -p shots; N=$(( $(nproc) > 2 ? $(nproc) - 2 : 1 )); [ $# -eq 0 ] && set -- 1 2 3 4 5 6 7 8 9 10
printf '%s\n' "$@" | xargs -P $N -I{} sh -c 'timeout ${LIMIT:-60} npx vite-node scripts/solve.ts {} > shots/solve{}.log 2>&1'
for i in "$@"; do tail -${TAIL:-4} shots/solve$i.log; done
