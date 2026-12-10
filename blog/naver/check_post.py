#!/usr/bin/env python3
"""폼다 네이버 원고 예약 전 자동 검사. 하나라도 걸리면 종료 코드 1.

사용: python3 check_post.py <글 폴더>
검사:
  1. 그림(capN.svg) 속 시각·날짜·숫자가 본문에 모두 있는가
  2. 그림이 본문 인용구 예시를 옮긴 것이면(시각 2개 이상 겹침) 예시의 시각이 그림에 빠짐없이 있는가
  3. 본문 캡처 표시와 capN.png 파일이 1:1로 맞는가, PNG 크기 1360x880
  4. em dash, 가격·유료 표현, 인용구 표시 짝
  5. 메타: 제목 길이, 태그 수, 날짜 형식, 카테고리
"""
import html, json, re, sys, pathlib

d = pathlib.Path(sys.argv[1])
body = (d / 'body.txt').read_text()
meta = json.loads((d / 'meta.json').read_text())
errs = []


def times(s):
    """'15:12', '15시 12분', '15시' 를 'HH:MM' 으로 모은다."""
    out = set()
    for h, m in re.findall(r'(?<!\d)(\d{1,2}):(\d{2})(?!\d)', s):
        out.add(f'{int(h):02d}:{m}')
    for h, m in re.findall(r'(\d{1,2})시\s*(\d{1,2})분', s):
        out.add(f'{int(h):02d}:{int(m):02d}')
    for h in re.findall(r'(\d{1,2})시(?!\s*\d)', s):
        out.add(f'{int(h):02d}:00')
    return out


def dates(s):
    out = set()
    for mo, dd in re.findall(r'(?<![\d.])(\d{1,2})\.(\d{1,2})(?![\d.])', s):
        out.add(f'{int(mo)}/{int(dd)}')
    for mo, dd in re.findall(r'(\d{1,2})월\s*(\d{1,2})일', s):
        out.add(f'{int(mo)}/{int(dd)}')
    return out


def svg_lines(p):
    s = p.read_text()
    res = []
    for t in re.findall(r'<text[^>]*>(.*?)</text>', s, re.S):
        t = html.unescape(re.sub(r'<[^>]+>', '', t)).strip()
        if t:
            res.append(t)
    return res


body_times, body_dates = times(body), dates(body)
quotes = re.findall(r'^\[인용\]\n(.*?)\n\[/인용\]$', body, re.S | re.M)

# 1·2. 그림과 본문 대조
for svg in sorted(d.glob('cap*.svg')):
    lines = svg_lines(svg)
    txt = '\n'.join(lines)
    for t in times(txt) - body_times:
        errs.append(f'{svg.name}: 그림 시각 {t} 가 본문에 없음')
    for t in dates(txt) - body_dates:
        errs.append(f'{svg.name}: 그림 날짜 {t} 가 본문에 없음')
    # 시각·날짜 말고 다른 숫자(조문 번호, 인원 등)
    rest = re.sub(r'\d{1,2}:\d{2}|\d{1,2}\.\d{1,2}', '', txt)
    for num in set(re.findall(r'\d+', rest)):
        if len(num) >= 2 and num not in body:
            errs.append(f'{svg.name}: 그림 숫자 {num} 가 본문에 없음')
    for q in quotes:
        qt = times(q)
        if len(qt & times(txt)) >= 2:
            # 발생 일시 줄(범위 표기)은 빼고, 경위·조치 줄의 시각만 본다
            line_times = times('\n'.join(l for l in q.split('\n') if not l.startswith('발생 일시:')))
            miss = sorted(line_times - times(txt))
            if miss:
                errs.append(f'{svg.name}: 본문 인용구 예시를 옮긴 그림인데 시각 {", ".join(miss)} 이(가) 빠짐 (예시: {q.splitlines()[0][:30]})')

# 3. 캡처 표시와 파일
marks = [int(x) for x in re.findall(r'^-{3,}\s*\[캡처\s*(\d+)\s*삽입\]', body, re.M)]
if marks != list(range(1, len(marks) + 1)):
    errs.append(f'캡처 번호 순서 이상 {marks}')
for n in marks:
    png = d / f'cap{n}.png'
    if not png.exists():
        errs.append(f'cap{n}.png 없음')
        continue
    svg = d / f'cap{n}.svg'
    if svg.exists():
        from PIL import Image
        sz = Image.open(png).size
        if sz != (1360, 880):
            errs.append(f'cap{n}.png 크기 {sz} (1360x880 이어야 함)')
        if svg.stat().st_mtime > png.stat().st_mtime + 1:
            errs.append(f'cap{n}.svg 가 PNG보다 새것: PNG 다시 렌더링 필요')
extra = {int(p.stem[3:]) for p in d.glob('cap*.png')} - set(marks)
if extra:
    errs.append(f'본문에 표시 없는 그림 {sorted(extra)}')

# 4. 문자 규칙
for name, s in [('본문', body), ('제목', meta['title'])] + [(p.name, '\n'.join(svg_lines(p))) for p in d.glob('cap*.svg')]:
    if re.search('[—–]', s):
        errs.append(f'{name}: em/en dash 있음')
    for w in ['유료', '프리미엄', '구독료', '요금제', '무료 체험']:
        if w in s:
            errs.append(f'{name}: 금지 표현 "{w}"')
if body.count('[인용]') != body.count('[/인용]'):
    errs.append('인용구 표시 짝이 안 맞음')
for q in quotes:
    if '[캡처' in q:
        errs.append('인용구 안에 캡처 표시가 있음')

# 5. 메타
CATS = {'사업·거래', '금전·채권', '직장·근로', '생활·가족', '커리어', '문서상식·법률'}
if meta.get('category') not in CATS:
    errs.append(f'카테고리 {meta.get("category")}')
if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', meta.get('date', '')):
    errs.append('날짜 형식')
if not 15 <= len(meta['title']) <= 40:
    errs.append(f'제목 길이 {len(meta["title"])}')
if not 5 <= len(meta.get('tags', [])) <= 10:
    errs.append(f'태그 수 {len(meta.get("tags", []))}')
if meta.get('fno') and f'utm_campaign={meta["fno"]}' not in body:
    errs.append(f'UTM campaign={meta["fno"]} 없음')

print('검사', 'OK' if not errs else '실패')
for e in errs:
    print(' -', e)
sys.exit(1 if errs else 0)
