#!/usr/bin/env bash
# gen_batch.sh — 프롬프트 파일 여러 개를 GPT 이미지(구독, codex)로 한꺼번에 생성한다. (개발용)
#   tools/gen_batch.sh JOBS.txt [동시 실행 수=4]
# JOBS.txt 한 줄: <프롬프트.txt>|<출력.png>|<참고 이미지 ...(공백 구분)>
SG="$HOME/.claude/skills/sprite-gen/.venv/Scripts/sprite-gen.exe"
JOBS="$1"; PAR="${2:-4}"
export PYTHONIOENCODING=utf-8
run() {
  local prompt="$1" out="$2" refs="$3" args=()
  [ -s "$out" ] && { echo "SKIP $out"; return; }
  for r in $refs; do args+=(--ref "$r"); done
  mkdir -p "$(dirname "$out")"
  if "$SG" gen --provider codex --prompt-file "$prompt" "${args[@]}" --out "$out" --report "${out%.png}.report.json" > "${out%.png}.log" 2>&1; then
    echo "OK $out"
  else
    echo "FAIL $out :: $(tail -n 3 "${out%.png}.log" | tr '\n' ' ' | cut -c1-300)"
  fi
  rm -f "$out.raw.png"
}
n=0
while IFS='|' read -r prompt out refs; do
  [ -z "$prompt" ] && continue
  run "$prompt" "$out" "$refs" &
  n=$((n+1))
  if [ "$n" -ge "$PAR" ]; then wait -n; n=$((n-1)); fi
done < "$JOBS"
wait
echo DONE
