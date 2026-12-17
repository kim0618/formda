// t029 캡처: 증명사진 규격 맞추기는 사진 업로드가 필요해 cap.mjs 대신 이 스크립트로 찍는다.
// 사람 얼굴 사진은 쓰지 않는다. 흰 바탕에 회색 실루엣을 그린 시험용 그림(1400×1800, 정수리 y=170·턱 y=1500)을 넣고 "여권 3.5×4.5"를 고른다.
// 사용: LD_LIBRARY_PATH=$HOME/.local/emulib node caps/setup/t029.mjs <silhouette.jpg> caps/t029-cap.jpg
// 시험용 그림 만들기(python3, PIL):
//   im=Image.new('RGB',(1400,1800),'white'); d=ImageDraw.Draw(im); g=(138,143,153)
//   d.ellipse([150,1380,1250,2300],fill=g); d.rectangle([600,1300,800,1500],fill=g); d.ellipse([355,170,1045,1500],fill=(120,125,136))
import fs from 'fs';
const { chromium } = await import('/home/tjd618/.claude/tools/calc-runner/node_modules/playwright/index.mjs');
const [img, out] = process.argv.slice(2);
const pwDir = process.env.HOME + '/.cache/ms-playwright';
const cd = fs.readdirSync(pwDir).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split('-')[1] - +a.split('-')[1])[0];
const b = await chromium.launch({ executablePath: `${pwDir}/${cd}/chrome-linux64/chrome` });
const p = await b.newPage({ viewport: { width: 1100, height: 1000 }, deviceScaleFactor: 1 });
await p.goto('https://formda.kr/tools/id-photo', { waitUntil: 'networkidle' });
await p.setInputFiles('#idpFile', img);
await p.waitForTimeout(1000);
await p.click('label.tt-chip:has(input[name=idpsize][value="1"])');   // 여권 3.5×4.5
await p.waitForTimeout(800);
await p.evaluate(() => { for (const e of document.querySelectorAll('.fd-pricing, .fd-aff')) e.style.display = 'none'; for (const e of document.querySelectorAll('body *')) { const s = getComputedStyle(e).position; if (s === 'fixed' || s === 'sticky') e.style.display = 'none'; } });
const el = await p.$('.tt-wrap');
await el.screenshot({ path: out, type: 'jpeg', quality: 88 });
console.log(await p.evaluate(() => ({ checked: document.querySelector('input[name=idpsize]:checked').parentElement.innerText.trim(), stage: document.querySelector('#idpStage').style.display, low: document.querySelector('#idpLow').style.display, note: document.querySelector('#idpNote').innerText.slice(0, 60), sheet: document.querySelector('#idpSheet').innerText })));
await b.close();
