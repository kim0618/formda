#!/usr/bin/env python3
"""폼다 네이버 큐 남은 칸 세기.

사용: python3 queue_left.py
- queue.md에서 마지막 큐 표("| 날짜 | 주제" 머리줄 뒤)의 날짜 행을 읽는다.
- ~/formda/blog/naver/<MMDD>_<fNNN>/ 폴더 중 가장 늦은 날짜 = 마지막으로 쓴 글.
- 그 뒤 날짜의 행 = 남은 칸. 3개 이하면 "알림 필요"를 찍는다(종료 코드 2).
"""
import pathlib, re, sys
Q = pathlib.Path.home() / 'formda/blog/queue.md'
N = pathlib.Path.home() / 'formda/blog/naver'
lines = Q.read_text().split('\n')
heads = [i for i, l in enumerate(lines) if l.startswith('| 날짜 | 주제')]
# 마지막 표만 읽으면 그 앞 표의 남은 칸(예: 12/29~31)을 놓친다 → 마지막 두 표를 이어 읽는다
rows = []
for head in heads[-2:]:
    part = []
    for l in lines[head + 2:]:
        m = re.match(r'^\| (\d{1,2})/(\d{1,2})\([^)]*\)(?: f\d+)? \| ([^|]+)\|', l)
        if not m:
            if part and not l.startswith('|'): break
            continue
        part.append((int(m.group(1)), int(m.group(2)), m.group(3).strip()))
    rows += part
done = [d.name[:4] for d in N.iterdir() if d.is_dir() and re.match(r'^\d{4}_f\d+$', d.name)]
last = max(done) if done else '0000'
key = lambda mo, dd: f'{mo:02d}{dd:02d}'
# 연말에서 연초로 넘어가는 큐(12월 → 1월)도 순서대로 세도록 표 순서를 그대로 쓴다
idx = next((i for i, (mo, dd, _) in enumerate(rows) if key(mo, dd) == last), None)
left = rows[idx + 1:] if idx is not None else [r for r in rows if key(r[0], r[1]) > last]
print(f'마지막으로 쓴 글: {last[:2]}/{last[2:]} · 큐 남은 칸 {len(left)}개')
for mo, dd, t in left:
    print(f'  {mo}/{dd} {t}')
if len(left) <= 3:
    print('알림 필요: 큐가 3개 이하로 남음, 작성 전에 사용자에게 먼저 알린다')
    sys.exit(2)
