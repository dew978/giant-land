#!/usr/bin/env bash
# trellis_batch.sh — "이름: 입력1 [입력2 ...]" 목록을 차례로 Trellis 에 보내 assets-src/raw/이름.glb 를 만든다. (개발용)
TP=/c/Users/ndh10/Downloads/Trellis/code/venv/Scripts/python.exe
I=assets-src/inputs
while read -r name rest; do
  [ -z "$name" ] && continue
  out="assets-src/raw/$name.glb"
  [ -s "$out" ] && { echo "SKIP $name"; continue; }
  args=()
  for f in $rest; do args+=(--image "$I/$f.png"); done
  "$TP" -I tools/trellis_gen.py "${args[@]}" --out "$out" --seed "${SEED:-1}" 2>&1 | tail -n 1
done < "$1"
echo DONE
