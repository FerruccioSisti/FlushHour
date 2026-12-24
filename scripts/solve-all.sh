#!/bin/bash
# Solves levels in parallel, one process each. Usage: bash scripts/solve-all.sh [level ids...]
mkdir -p shots; N=$(( $(nproc) > 2 ? $(nproc) - 2 : 1 )); [ $# -eq 0 ] && set -- $(sed -n "s/.*ORDER = \[\(.*\)\] as const.*/\1/p" src/levels/order.ts | tr -d "',")
printf '%s\n' "$@" | xargs -P $N -I{} sh -c 'timeout ${LIMIT:-60} npx vite-node scripts/solve.ts {} > shots/solve-{}.log 2>&1'
for i in "$@"; do tail -${TAIL:-4} shots/solve-$i.log; done
