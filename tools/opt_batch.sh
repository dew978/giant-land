#!/usr/bin/env bash
# opt_batch.sh — "이름 삼각형수 텍스처크기 [yaw]" 목록대로 assets-src/raw/*.glb 를 줄여 assets/models/ 에 둔다. (개발용)
BL="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
ROOT="$(pwd -W)"
while read -r name tris tex yaw; do
  [ -z "$name" ] && continue
  [ -s "assets-src/raw/$name.glb" ] || { echo "MISSING $name"; continue; }
  "$BL" --background --factory-startup --python tools/blender_opt.py -- "assets-src/raw/$name.glb" "assets/models/$name.glb" --tris "$tris" --tex "$tex" --yaw "${yaw:-0}" --preview "$ROOT/assets-src/preview/$name.png" 2>&1 | grep -E "^OPT|Error|Traceback" 
done < "$1"
