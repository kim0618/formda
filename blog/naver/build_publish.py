#!/usr/bin/env python3
"""폼다 네이버 블로그 예약발행 스크립트 생성기.

사용: python3 build_publish.py <글 폴더> [--dry]
  글 폴더: meta.json, body.txt, cap1.png ~ capN.png
  --dry: 마지막 예약 확인 버튼을 누르지 않는다.
출력: <글 폴더>/publish.js  (aside.exe repl --file - < publish.js 로 실행)
"""
import base64, json, re, subprocess, sys, pathlib

d = pathlib.Path(sys.argv[1])
dry = '--dry' in sys.argv
chk = subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name('check_post.py')), str(d)], capture_output=True, text=True)
print(chk.stdout.strip())
if chk.returncode:
    sys.exit('원고 검사 실패: publish.js 만들지 않음')
meta = json.loads((d / 'meta.json').read_text())
lines = (d / 'body.txt').read_text().rstrip('\n').split('\n')

CAT_ID = {'사업·거래': 6, '금전·채권': 10, '직장·근로': 11, '생활·가족': 12, '커리어': 13, '문서상식·법률': 14}
y, m, dd = meta['date'].split('-')
hh, mi = meta.get('time', '09:00').split(':')

steps = []
imgs = {}
buf = []
def flush():
    while buf and not buf[0].strip(): buf.pop(0)
    while buf and not buf[-1].strip(): buf.pop()
    if buf: steps.append(['txt', '\n'.join(buf)])
    buf.clear()
inq = False
for ln in lines:
    if ln.strip() == '[인용]':
        flush(); inq = True; continue
    if ln.strip() == '[/인용]':
        while buf and not buf[0].strip(): buf.pop(0)
        while buf and not buf[-1].strip(): buf.pop()
        steps.append(['quote', '\n'.join(buf)]); buf.clear(); inq = False; continue
    mo = re.match(r'^-{3,}\s*\[캡처\s*(\d+)\s*삽입\]', ln.strip())
    if mo:
        flush()
        n = f"cap{mo.group(1)}.png"
        imgs[n] = base64.b64encode((d / n).read_bytes()).decode()
        steps.append(['img', n])
    else:
        buf.append(ln)
flush()
want_lines = [l.strip() for l in lines if l.strip() and l.strip() not in ('[인용]', '[/인용]') and not re.match(r'^-{3,}\s*\[캡처', l.strip())]

js = f"""
const META = {json.dumps(meta, ensure_ascii=False)};
const STEPS = {json.dumps(steps, ensure_ascii=False)};
const WANT_LINES = {json.dumps(want_lines, ensure_ascii=False)};
const IMGS = {json.dumps(imgs)};
const DRY = {'true' if dry else 'false'};
const WANT = {{date: '{y}. {int(m)}. {int(dd)}', hour: '{hh}', minute: '{mi}', catId: {CAT_ID[meta['category']]}}};
for (const [n, b] of Object.entries(IMGS)) await fs.writeFile(n, Buffer.from(b, 'base64'));

const p = await openTab('https://blog.naver.com/jaybuilds?Redirect=Write&');
await p.waitForTimeout(9000);
const fl = p.frameLocator('#mainFrame');
const cancel = fl.locator('.se-popup-button-cancel');
if (await cancel.count()) {{ await cancel.first().click(); console.log('복구 팝업 취소'); }}

await fl.locator('.se-documentTitle .se-text-paragraph').first().click();
await p.keyboard.insertText(META.title);
await fl.locator('.se-component.se-text .se-text-paragraph').first().click();

const upload = async (n) => {{
  for (let i = 1; i <= 3; i++) {{
    const before = await fl.locator('.se-component.se-image').count();
    try {{
      const w = p.waitForEvent('filechooser', {{timeout: 10000}});
      await fl.locator('button.se-image-toolbar-button').first().click();
      const fc = await w;
      await fc.setFiles(n);
      for (let k = 0; k < 20; k++) {{
        await p.waitForTimeout(500);
        if (await fl.locator('.se-component.se-image').count() > before) return true;
      }}
    }} catch (e) {{ console.log('업로드 재시도', n, i, String(e).slice(0, 120)); }}
  }}
  throw new Error('이미지 업로드 실패 ' + n);
}};

// 시스템 클립보드를 쓰지 않는 붙여넣기(창이 뒤에 있어도 되고 사용자 클립보드를 덮어쓰지 않음)
const synthPaste = (t) => fl.locator('body').evaluate((b, x) => {{
  let tgt = document.activeElement;
  if (tgt && tgt.tagName === 'IFRAME') tgt = tgt.contentDocument.activeElement;
  const dt = new DataTransfer(); dt.setData('text/plain', x);
  tgt.dispatchEvent(new ClipboardEvent('paste', {{clipboardData: dt, bubbles: true, cancelable: true}}));
}}, t);
const lastPara = () => fl.locator('.se-component').last().evaluate(e => {{ const ps = e.querySelectorAll('.se-text-paragraph'); return ps.length ? ps[ps.length - 1].innerText : ''; }});
const pasteBlock = async (t) => {{
  await synthPaste(t);
  const tail = t.trim().split('\\n').pop().trim().slice(-6);
  for (let k = 0; k < 100; k++) {{
    await p.waitForTimeout(100);
    if ((await lastPara()).includes(tail)) return;
  }}
  throw new Error('붙여넣기 확인 실패: ' + tail);
}};
const quote = async (t) => {{
  await p.keyboard.press('Enter');
  const before = await fl.locator('.se-component.se-quotation').count();
  // 세로선 인용구(인용구2)
  let ok = await fl.locator('.se-insert-menu-sub-panel-button-quotation-quotation_line').first().evaluate(e => {{ e.click(); return true; }}).catch(() => false);
  await p.waitForTimeout(800);
  if (await fl.locator('.se-component.se-quotation').count() === before) {{
    await fl.locator('button.se-insert-menu-button-quotation').first().click().catch(() => {{}});
    await p.waitForTimeout(500);
    await fl.locator('.se-insert-menu-sub-panel-button-quotation-quotation_line').first().click();
    await p.waitForTimeout(800);
  }}
  if (await fl.locator('.se-component.se-quotation').count() === before) throw new Error('인용구 추가 실패');
  await synthPaste(t);
  const tail = t.trim().split('\\n').pop().trim().slice(-6);
  const qLast = fl.locator('.se-component.se-quotation').last();
  for (let k = 0; k < 100 && !(await qLast.innerText()).includes(tail); k++) await p.waitForTimeout(100);
  if (!(await qLast.innerText()).includes(tail)) throw new Error('인용구 붙여넣기 실패: ' + tail);
  // 인용구 밖으로: 아래 문단이 생길 때까지 아래 화살표
  for (let k = 0; k < 6; k++) {{
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(150);
    const last = await fl.locator('.se-component').last().getAttribute('class');
    if (/se-text/.test(last)) break;
  }}
  await p.keyboard.press('End');
}};
for (const [kind, v] of STEPS) {{
  if (kind === 'img') await upload(v); else if (kind === 'quote') await quote(v); else await pasteBlock(v);
}}
await p.waitForTimeout(1500);

// 링크 미리보기 카드 삭제
for (let k = 0; k < 6; k++) {{
  const og = fl.locator('.se-component.se-oglink');
  if (!(await og.count())) break;
  await og.first().click();
  await p.keyboard.press('Delete');
  await p.waitForTimeout(600);
  if (await og.count()) {{ await og.first().click(); await p.keyboard.press('Backspace'); await p.waitForTimeout(600); }}
}}

const comps = await fl.locator('.se-component').evaluateAll(es => es.map(e => e.className.split(' ')[1]));
const cnt = t => comps.filter(c => c === t).length;
const bodyText = (await fl.locator('.se-component').evaluateAll(es => es.map(e => e.innerText))).join('\\n');
const links = await fl.locator('.se-component.se-text .se-link').evaluateAll(es => es.map(a => a.getAttribute('data-href')));
console.log('구성', JSON.stringify(comps));
console.log('링크', JSON.stringify(links));

// 발행 창
await fl.locator('button[class*=publish_btn]').first().click();
await p.waitForTimeout(1500);
await fl.locator('button[class*=selectbox_button]').first().click();
await fl.locator(`label[for^="${{WANT.catId}}_"]`).first().click().catch(async () => {{
  await fl.locator(`[data-testid="categoryBtn_${{WANT.catId}}"]`).first().click({{force: true}});
}});
await p.waitForTimeout(500);
const tagIn = fl.locator('#tag-input');
for (const t of META.tags) {{ await tagIn.click(); await p.keyboard.insertText(t); await p.keyboard.press('Enter'); await p.waitForTimeout(200); }}
await fl.locator('label[for=radio_time2]').click();
await p.waitForTimeout(800);
// 날짜: 달력에서 고른다
await fl.locator('input[class*=input_date]').click();
await p.waitForTimeout(800);
const cal = await fl.locator('body').evaluate(b => {{
  const c = [...b.querySelectorAll('[class*=datepicker], [class*=calendar]')].filter(e => e.offsetParent);
  return c.length ? c[0].className + ' | ' + c[0].innerText.replace(/\\s+/g, ' ').slice(0, 300) : 'NO-CAL';
}});
console.log('달력', cal);
// 12/17 f145: 다음 달 날짜(1/1)를 12월 달력에서 찾다 실패 → 목표 연·월이 보일 때까지 "다음 달"을 누른다
const wantYM = '{y}년 {int(m)}월';
for (let i = 0; i < 12; i++) {{
  const head = await fl.locator('[class*=datepicker]').first().evaluate(e => e.innerText.replace(/\\s+/g, ' '));
  if (head.includes(wantYM)) break;
  await fl.locator('[class*=datepicker] [class*=next]').first().click();
  await p.waitForTimeout(400);
}}
console.log('달력 월', (await fl.locator('[class*=datepicker]').first().innerText()).replace(/\\s+/g, ' ').slice(0, 40));
const day = String({int(dd)});
const dayBtn = fl.locator('[class*=datepicker] td:not([class*=other]) a, [class*=datepicker] td:not([class*=other]) button').filter({{hasText: new RegExp('^' + day + '$')}});
console.log('날짜 후보', await dayBtn.count());
if (await dayBtn.count()) await dayBtn.first().click();
await p.waitForTimeout(500);
await fl.locator('select[class*=hour_option]').selectOption(WANT.hour);
await fl.locator('select[class*=minute_option]').selectOption(WANT.minute);
await p.waitForTimeout(500);

const st = {{
  cat: (await fl.locator('button[class*=selectbox_button]').first().innerText()).trim(),
  tags: await fl.locator('[class*=tag_item], [class*=tag_list] li, [class*=tag_area] span[class*=tag]').evaluateAll(es => es.map(e => e.innerText.trim()).filter(Boolean)),
  date: await fl.locator('input[class*=input_date]').inputValue(),
  hour: await fl.locator('select[class*=hour_option]').inputValue(),
  minute: await fl.locator('select[class*=minute_option]').inputValue(),
  pre: await fl.locator('#radio_time2').isChecked(),
}};
console.log('발행설정', JSON.stringify(st));

const errs = [];
if (cnt('se-image') !== Object.keys(IMGS).length) errs.push('이미지 수 ' + cnt('se-image'));
const wantQ = STEPS.filter(s => s[0] === 'quote').length;
const qCls = await fl.locator('.se-component.se-quotation').evaluateAll(es => es.map(e => e.className));
if (qCls.length !== wantQ) errs.push('인용구 수 ' + qCls.length + '/' + wantQ);
if (qCls.some(c => !c.includes('quotation_line'))) errs.push('인용구 모양 ' + JSON.stringify(qCls));
if (cnt('se-oglink')) errs.push('링크카드 남음 ' + cnt('se-oglink'));
if (!st.cat.includes(META.category)) errs.push('카테고리 ' + st.cat);
if (!st.pre) errs.push('예약 미선택');
const ymd = x => (x.match(/\\d+/g) || []).map(Number).join('-');
if (ymd(st.date) !== ymd(WANT.date)) errs.push('날짜 ' + st.date);
if (st.hour !== WANT.hour || st.minute !== WANT.minute) errs.push('시각 ' + st.hour + ':' + st.minute);
for (const t of META.tags) if (!st.tags.join(' ').includes(t)) errs.push('태그 없음 ' + t);
for (const probe of [META.title, '■ 자주 묻는 것들', '■ 참고한 곳']) if (!bodyText.includes(probe)) errs.push('본문 확인 실패 ' + probe);
const wantLinks = (WANT_LINES.join('\\n').match(/https?:\\/\\/\\S+/g) || []);
for (const u of wantLinks) if (!links.includes(u)) errs.push('링크 없음 ' + u.slice(0, 60));
const gotLines = (await fl.locator('.se-component.se-text .se-text-paragraph, .se-component.se-quotation .se-quote .se-text-paragraph').evaluateAll(es => es.map(e => e.innerText.replace(/\\u200b/g, '').trim()))).filter(Boolean);
const norm = x => x.replace(/\\s+/g, ' ').trim();
let diffAt = -1;
for (let i = 0; i < Math.max(gotLines.length, WANT_LINES.length); i++) if (norm(gotLines[i] || '') !== norm(WANT_LINES[i] || '')) {{ diffAt = i; break; }}
console.log('줄 수 원고/편집기', WANT_LINES.length, gotLines.length);
if (diffAt >= 0) errs.push('본문 불일치 ' + diffAt + ': [' + (WANT_LINES[diffAt] || '') + '] vs [' + (gotLines[diffAt] || '') + ']');
console.log('검사', errs.length ? errs.join(' / ') : 'OK');

if (errs.length || DRY) {{
  console.log(DRY ? '드라이런: 예약 안 함' : '검사 실패: 예약 안 함');
  await keepTab(p);
}} else {{
  await fl.locator('button[class*=confirm_btn]').click();
  // 12/15 f143: 6초 고정 대기로는 "발행 중" 처리가 안 끝나 예약이 남지 않은 적이 있다. 글쓰기 주소를 벗어날 때까지 최대 30초 기다린다.
  for (let i = 0; i < 30 && p.url().includes('Redirect=Write'); i++) await p.waitForTimeout(1000);
  console.log('예약 후 URL', p.url());
  console.log(p.url().includes('Redirect=Write') ? '예약 실패 의심: 아직 글쓰기 화면' : '예약 완료(글쓰기 화면 벗어남)');
  const after = await p.evaluate(() => document.title);
  console.log('예약 후 제목', after);
}}
"""
(d / 'publish.js').write_text(js)
print('ok', d / 'publish.js', len(js), 'bytes', 'steps', len(steps), 'imgs', list(imgs))
syn = subprocess.run(['node', '-e', "new (Object.getPrototypeOf(async function(){}).constructor)(require('fs').readFileSync(process.argv[1],'utf8'))", str(d / 'publish.js')], capture_output=True, text=True)
if syn.returncode:
    (d / 'publish.js').unlink()
    sys.exit('publish.js 문법 오류: ' + syn.stderr.strip().splitlines()[-1])
print('문법 OK')
