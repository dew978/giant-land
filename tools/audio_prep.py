#!/usr/bin/env python3
"""audio_prep.py — 생성한 WAV 원본을 게임용 소리 파일로 다듬는다.

  sfx  : 소리가 시작하는 곳부터 잦아드는 곳까지만 잘라 내고, 앞뒤를 부드럽게 지우고, 크기를 맞춘다.
         python audio_prep.py sfx  in.wav out.wav [--max 1.2] [--peak -1.5] [--tail -42] [--pre 0.004] [--start 0.0]
  loop : 음악에서 처음과 끝이 가장 닮은 구간을 골라, 끝을 처음에 겹쳐 녹여 이음매 없는 반복 구간을 만든다.
         python audio_prep.py loop in.wav out.wav [--min 24] [--max 40] [--xfade 1.5] [--lufs -18]
         out.wav 는 [앞 덧댐 PAD초][반복 구간][뒤 덧댐 PAD초] 모양이다. 앞뒤 덧댐은 반복 구간을 그대로 이어 붙인 것이라
         MP3 로 바꿀 때 생기는 앞뒤 빈틈과 상관없이 loopStart=PAD, loopEnd=PAD+길이 로 돌리면 이음매가 없다.
  info : 길이·최댓값·평균 크기·무음 비율을 찍는다.

표준 출력으로 한 줄짜리 JSON 을 낸다. (numpy, scipy 필요)
"""
import argparse
import json
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import stft

PAD = 0.25  # 반복 음악 파일 앞뒤 덧댐(초)


def read(path):
    sr, x = wavfile.read(path)
    if x.dtype == np.int16:
        x = x.astype(np.float32) / 32768.0
    elif x.dtype == np.int32:
        x = x.astype(np.float32) / 2147483648.0
    else:
        x = x.astype(np.float32)
    if x.ndim == 1:
        x = x[:, None]
    return sr, x


def write(path, sr, x):
    x = np.clip(x, -1.0, 1.0)
    wavfile.write(path, sr, (x * 32767.0).astype(np.int16))


def db(v):
    return 20.0 * np.log10(max(float(v), 1e-9))


def rms_env(x, sr, win=0.010):
    n = max(1, int(sr * win))
    m = np.abs(x).max(axis=1) ** 2
    k = np.ones(n, dtype=np.float32) / n
    return np.sqrt(np.convolve(m, k, mode='same'))


def stats(sr, x):
    mono = x.mean(axis=1)
    return {
        'seconds': round(len(x) / sr, 3), 'sr': sr, 'ch': x.shape[1],
        'peak_db': round(db(np.abs(x).max()), 1), 'rms_db': round(db(np.sqrt((mono ** 2).mean())), 1),
        'silent_frac': round(float((np.abs(mono) < 1e-4).mean()), 3),
        'finite': bool(np.isfinite(x).all()),
        'head_db': round(db(np.abs(x[: int(sr * 0.005)]).max()), 1), 'tail_db': round(db(np.abs(x[-int(sr * 0.010):]).max()), 1),
    }


def cmd_sfx(a):
    sr, x = read(a.inp)
    x = x[int(a.start * sr):]
    if a.mono:
        x = x.mean(axis=1, keepdims=True)
    env = rms_env(x, sr)
    pk = env.max()
    if pk < 1e-4:
        sys.exit('무음 파일: ' + a.inp)
    # 시작: 최댓값보다 30 dB 아래를 처음 넘는 곳 (조금 앞에서부터)
    on = int(np.argmax(env > pk * 10 ** (-30 / 20)))
    s = max(0, on - int(a.pre * sr))
    # 끝: 마지막으로 tail dB 를 넘는 곳, 길이 제한 안에서
    above = np.nonzero(env > pk * 10 ** (a.tail / 20))[0]
    e = int(above[-1]) + int(0.03 * sr)
    e = min(e, s + int(a.max * sr), len(x))
    y = x[s:e].copy()
    fi = max(1, int(0.003 * sr))
    fo = max(1, min(len(y) // 2, int(a.fade * sr)))
    y[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)[:, None]
    y[-fo:] *= (np.cos(np.linspace(0, np.pi / 2, fo, dtype=np.float32)) ** 2)[:, None]
    y -= y.mean(axis=0, keepdims=True)
    y *= 10 ** (a.peak / 20) / max(np.abs(y).max(), 1e-6)
    write(a.out, sr, y)
    st = stats(sr, y)
    st.update(src_onset=round((int(a.start * sr) + on) / sr, 3), src_len=round(len(x) / sr, 2))
    print(json.dumps(st, ensure_ascii=False))


def features(mono, sr):
    """소리의 빛깔(로그 멜 비슷한 대역 에너지)과 박자(에너지 변화)를 20 ms 마다."""
    hop = int(sr * 0.02)
    _, _, Z = stft(mono, fs=sr, nperseg=hop * 4, noverlap=hop * 3, boundary=None, padded=False)
    P = np.abs(Z) ** 2
    f = np.linspace(0, sr / 2, P.shape[0])
    edges = np.geomspace(60, 12000, 33)
    B = np.stack([P[(f >= lo) & (f < hi)].sum(axis=0) for lo, hi in zip(edges[:-1], edges[1:])])
    L = np.log10(B + 1e-9)
    flux = np.maximum(0, np.diff(L, axis=1, prepend=L[:, :1])).sum(axis=0)
    return L.T, flux, hop


def cmd_loop(a):
    sr, x = read(a.inp)
    mono = x.mean(axis=1)
    L, flux, hop = features(mono, sr)
    n = len(flux)
    xf = int(a.xfade * sr / hop)                     # 겹쳐 녹이는 길이(프레임)
    head = int(a.skip * sr / hop)                    # 맨 앞(음악이 자리 잡기 전)은 건너뛴다
    lo, hi = int(a.min * sr / hop), int(a.max * sr / hop)
    Ln = (L - L.mean(axis=0)) / (L.std(axis=0) + 1e-6)
    fl = (flux - flux.mean()) / (flux.std() + 1e-6)
    best = None
    for s in range(head, max(head + 1, n - lo - xf), 5):
        for ln in range(lo, min(hi, n - s - xf) + 1):
            A = slice(s, s + xf)
            Bq = slice(s + ln, s + ln + xf)
            if Bq.stop > n:
                break
            # 빛깔이 닮았고(거리 작음) 박자가 겹치는(상관 큼) 곳
            d = float(np.mean((Ln[A] - Ln[Bq]) ** 2))
            c = float(np.mean(fl[A] * fl[Bq]))
            score = d - 0.6 * c
            if best is None or score < best[0]:
                best = (score, s, ln, d, c)
    if best is None:
        sys.exit('반복 구간을 찾지 못함 (파일이 너무 짧음)')
    _, s, ln, d, c = best
    s0, n_loop, nx = s * hop, ln * hop, int(a.xfade * sr)
    # 20 ms 눈금으로 고른 길이를, 2 ms 눈금의 소리 크기 곡선이 가장 잘 겹치는 곳으로 다듬는다 (박자가 어긋나 겹치지 않게)
    q = int(sr * 0.002)
    e = np.abs(mono)
    e = e[: len(e) // q * q].reshape(-1, q).mean(axis=1)
    e = np.diff(e, prepend=e[:1]).clip(min=0)
    w, a0, fine = nx // q, s0 // q, None
    for lag in range(n_loop // q - 25, n_loop // q + 26):
        if a0 + lag + w > len(e):
            break
        v = float(np.dot(e[a0: a0 + w], e[a0 + lag: a0 + lag + w]))
        if fine is None or v > fine[0]:
            fine = (v, lag)
    if fine:
        n_loop = fine[1] * q
    # 반복 구간 = x[s0 : s0+n_loop]. 그 앞머리 nx 를 "구간 바로 뒤에 이어지던 소리"와 겹쳐 녹인다.
    #   t=0 에서는 뒤따르던 소리(=끝과 자연스럽게 이어짐), t=nx 에서는 원래 앞머리.
    body = x[s0: s0 + n_loop].copy()
    after = x[s0 + n_loop: s0 + n_loop + nx]
    nx = min(nx, len(after))
    t = np.linspace(0, np.pi / 2, nx, dtype=np.float32)[:, None]
    body[:nx] = after[:nx] * np.cos(t) + body[:nx] * np.sin(t)
    # 크기 맞추기 (평균 크기 기준, 최댓값은 -1 dB 아래로)
    r = np.sqrt((body.mean(axis=1) ** 2).mean())
    g = 10 ** (a.rms / 20) / max(r, 1e-6)
    g = min(g, 10 ** (-1.0 / 20) / max(np.abs(body).max(), 1e-6))
    body *= g
    pad = int(PAD * sr)
    out = np.concatenate([body[-pad:], body, body[:pad]])
    write(a.out, sr, out)
    st = stats(sr, out)
    seam = float(np.abs(body[0] - body[-1]).max())
    st.update(loop_start=PAD, loop_len=round(n_loop / sr, 4), src_start=round(s0 / sr, 2), feat_dist=round(d, 3), beat_corr=round(c, 3),
              seam_step_db=round(db(seam), 1), gain_db=round(db(g), 1))
    print(json.dumps(st, ensure_ascii=False))
    if a.twice:
        write(a.twice, sr, np.concatenate([body[-int(6 * sr):], body[: int(6 * sr)]]))


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('sfx'); s.add_argument('inp'); s.add_argument('out')
    s.add_argument('--max', type=float, default=1.2); s.add_argument('--peak', type=float, default=-1.5)
    s.add_argument('--tail', type=float, default=-42); s.add_argument('--pre', type=float, default=0.004)
    s.add_argument('--fade', type=float, default=0.06); s.add_argument('--start', type=float, default=0.0)
    s.add_argument('--mono', action='store_true')
    l = sub.add_parser('loop'); l.add_argument('inp'); l.add_argument('out')
    l.add_argument('--min', type=float, default=24); l.add_argument('--max', type=float, default=40)
    l.add_argument('--xfade', type=float, default=1.5); l.add_argument('--skip', type=float, default=1.0)
    l.add_argument('--rms', type=float, default=-20); l.add_argument('--twice', default=None)
    i = sub.add_parser('info'); i.add_argument('inp')
    a = p.parse_args()
    if a.cmd == 'sfx':
        cmd_sfx(a)
    elif a.cmd == 'loop':
        cmd_loop(a)
    else:
        print(json.dumps(stats(*read(a.inp)), ensure_ascii=False))


if __name__ == '__main__':
    main()
