#!/usr/bin/env python3
"""예약된 글을 편집기에서 꺼내 실제 화면처럼 그려 본다(Aside 스크린샷이 안 되므로).

사용: python3 preview_reserved.py <글 폴더>
출력: <글 폴더>/preview/pv0.png ~ (900px 폭, 1400px씩 잘라서)  → Read로 직접 본다.
"""
import json, pathlib, re, subprocess, sys, urllib.request

d = pathlib.Path(sys.argv[1]).resolve()
meta = json.loads((d / 'meta.json').read_text())
y, m, dd = meta['date'].split('-')
when = f"{y}.{m}.{dd} {meta.get('time', '09:00')}"
ASIDE = sorted(pathlib.Path('/mnt/c/Users/jinsung/AppData/Local/Aside/CLI/versions/win-x64').glob('*/aside.exe'))[-1]
js = """
const p = await openTab('https://blog.naver.com/jaybuilds?Redirect=Write&');
await p.waitForTimeout(8000);
const fl = p.frameLocator('#mainFrame');
const cancel = fl.locator('.se-popup-button-cancel');
if (await cancel.count()) await cancel.first().click();
await fl.locator('button[class*=reserve_btn]').first().click();
await p.waitForTimeout(1500);
const it = fl.locator('li[class*=item__]').filter({ hasText: WHEN });
console.log('N<<' + await it.count() + '>>N');
await it.first().locator('button[class*=article_button]').evaluate(b => b.click());
await p.waitForTimeout(6000);
const imgs = fl.locator('.se-component.se-image img');
for (let i = 0; i < await imgs.count(); i++) { await imgs.nth(i).scrollIntoViewIfNeeded().catch(()=>{}); await p.waitForTimeout(1200); }
const r = await fl.locator('body').evaluate(() => {
  const root = document.querySelector('.se-content') || document.querySelector('.se-container');
  return { css: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href),
           styles: [...document.querySelectorAll('style')].map(s => s.textContent).join('\\n'),
           title: (document.querySelector('.se-documentTitle') || {}).innerText || '',
           img: [...document.querySelectorAll('.se-component.se-image img')].map(i => i.getAttribute('data-lazy-src') || i.currentSrc || i.src),
           html: root.outerHTML };
});
console.log('DUMP<<' + JSON.stringify(r) + '>>DUMP');
""".replace('WHEN', json.dumps(when))
win = pathlib.Path('/mnt/c/Users/jinsung/aside_tmp'); win.mkdir(exist_ok=True)
(win / 'preview_dump.js').write_text(js)
out = subprocess.run([str(ASIDE), 'repl', '--agent', 'claude-code', '--title', '예약 글 미리보기', '--file', r'C:\Users\jinsung\aside_tmp\preview_dump.js'],
                     cwd='/mnt/c/Users/jinsung', capture_output=True, text=True, timeout=240).stdout
n = re.search(r'N<<(\d+)>>N', out)
if not n or n.group(1) != '1':
    sys.exit(f'예약 목록에서 {when} 글을 하나로 찾지 못함: {n and n.group(1)}')
r = json.loads(re.search(r'DUMP<<(.*)>>DUMP', out, re.S).group(1))
pv = d / 'preview'; pv.mkdir(exist_ok=True)
for f in pv.glob('*'): f.unlink()
html = r['html']
for i, u in enumerate(r['img']):
    data = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://blog.naver.com/'}), timeout=30).read()
    (pv / f'img{i}.png').write_bytes(data)
    html = html.replace(u.replace('&', '&amp;'), f'img{i}.png').replace(u, f'img{i}.png')
html = re.sub(r'(<img[^>]*?)\sdata-lazy-src="[^"]*"', r'\1', html)
# 편집기는 글자 크기를 se-fs15, 발행 뷰어 CSS는 se-fs-fs15로 쓴다(12/10 발견: 그전 미리보기는 본문이 11px로 그려졌음)
html = re.sub(r'\bse-fs(\d+)\b', r'se-fs-fs\1', html)
# 독자 화면과 같게: 최근 발행 글(PostView)의 뷰어 CSS로 그린다
rss = urllib.request.urlopen('https://rss.blog.naver.com/jaybuilds.xml', timeout=30).read().decode()
log_no = re.search(r'jaybuilds/(\d{9,})', rss).group(1)
pvh = urllib.request.urlopen(urllib.request.Request(f'https://blog.naver.com/PostView.naver?blogId=jaybuilds&logNo={log_no}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read().decode()
css = [c for c in re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"', pvh) + re.findall(r'<link[^>]+href="([^"]+)"[^>]+rel="stylesheet"', pvh) if 'se.viewer' in c or 'PostView' in c]
if not any('se.viewer' in c for c in css):
    sys.exit('뷰어 CSS를 찾지 못함')
hide = '''.se-component-edge-button,.se-drop-indicator>[class*=toolbar],.__se-toolbar-slot,[class*=placeholder],
 .se-image-represent, .se-module-image-ai, .se-section-oglink button, button, .se-set-ai-mark-button-wrapper, .se-module-text:has(> .se-text-paragraph > span > .se-placeholder) {display:none!important}
 .se-placeholder,.se-component.se-documentTitle{display:none!important} .se-text-paragraph{min-height:1.8em}
 body{background:#fff;margin:0;padding:24px 0} .se-main-container{width:693px;margin:0 auto}'''
page = ('<!doctype html><html><head><meta charset="utf-8">' + ''.join(f'<link rel="stylesheet" href="{c}">' for c in dict.fromkeys(css))
        + f'<style>{hide}</style></head><body><div class="se-viewer se-theme-default" lang="ko-KR"><div class="se-main-container">'
        + f'<h2 style="font:700 26px sans-serif;margin:0 0 24px">{r["title"]}</h2>' + html + '</div></div></body></html>')
(pv / 'preview.html').write_text(page)
node = f"""
const {{ chromium }} = await import('/home/tjd618/.claude/tools/calc-runner/node_modules/playwright/index.mjs');
const b = await chromium.launch({{ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] }});
const p = await b.newPage({{ viewport: {{ width: 900, height: 1400 }} }});
await p.goto('file://{pv}/preview.html', {{ waitUntil: 'networkidle' }});
await p.waitForTimeout(1500);
const H = await p.evaluate(() => document.body.scrollHeight);
for (let y = 0, i = 0; y < H; y += 1400, i++) await p.screenshot({{ path: '{pv}/pv' + i + '.png', fullPage: true, clip: {{ x: 0, y, width: 900, height: Math.min(1400, H - y) }} }});
console.log(H);
await b.close();
"""
(pv / 'render.mjs').write_text(node)
h = subprocess.run(['node', str(pv / 'render.mjs')], capture_output=True, text=True, timeout=120,
                   env={**__import__('os').environ, 'LD_LIBRARY_PATH': str(pathlib.Path.home() / '.local/emulib')})
if h.returncode: sys.exit(h.stderr[-500:])
print('제목', r['title'], '| 이미지', len(r['img']), '| 높이', h.stdout.strip(), '|', ' '.join(sorted(p.name for p in pv.glob('pv*.png'))))
