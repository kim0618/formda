// 사용: node capture_tool.mjs <도구 slug> <글 폴더>  → <글 폴더>/cap4.png (입력+미리보기 전체)
const [slug, dir] = process.argv.slice(2);
if (!slug || !dir) { console.error('사용: node capture_tool.mjs <slug> <글 폴더>'); process.exit(2); }
const { chromium } = await import('/home/tjd618/.claude/tools/calc-runner/node_modules/playwright/index.mjs');
const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const res = await p.goto('https://formda.kr/tools/' + slug, { waitUntil: 'networkidle' });
if (!res || res.status() !== 200) { console.error('페이지 응답', res && res.status()); process.exit(1); }
const ex = p.locator('text=예시로');
if (!(await ex.count())) { console.error('"예시로" 버튼 없음'); process.exit(1); }
await ex.first().click(); await p.waitForTimeout(1500);
await p.evaluate(() => {
  for (const bt of document.querySelectorAll('button')) for (const n of bt.childNodes) if (n.nodeType === 3) n.textContent = n.textContent.replace('✨', '').trimStart();
  for (const e of document.querySelectorAll('body *')) if (getComputedStyle(e).position === 'fixed') e.style.display = 'none';
  // 제휴 카드·광고는 블로그 그림에 넣지 않는다
  for (const e of document.querySelectorAll('.fd-aff, .fd-aff-card, .fd-aff-disc, .fd-pricing, .adsbygoogle, ins.kakao_ad_area, [class*=adfit], [id*=adfit]')) e.style.display = 'none';
});
// 입력 칸 값과 미리보기 문서 본문은 도구 예시 글이라 빼고 본다(12/15 자소서 예시 "메타 광고 운영"이 걸림)
const adText = await p.locator('div.editor').first().evaluate(e => {
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n, hit = '';
  while ((n = w.nextNode()) && !hit) {
    const el = n.parentElement;
    if (el.closest('textarea, .doc-pages, .form-sec') || !el.getClientRects().length) continue;   // 예시 글·숨긴 요소·입력 칸 묶음(12/23 개인정보 동의서 "홍보·광고 연락" 칩) 제외
    hit = (n.textContent.match(/광고|수수료|쿠폰/) || [''])[0];
  }
  return hit;
});
if (adText) { console.error('캡처 영역에 광고 문구가 남음: ' + adText); process.exit(1); }
const ed = p.locator('div.editor');
if (!(await ed.count())) { console.error('div.editor 없음'); process.exit(1); }
await ed.first().screenshot({ path: dir + '/cap4.png' });
console.log('ok', dir + '/cap4.png');
await b.close();
