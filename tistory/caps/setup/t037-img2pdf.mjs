// t037 캡처: 이미지 PDF 변환은 파일 업로드가 필요해 cap.mjs 대신 이 스크립트로 찍는다.
// 사용: LD_LIBRARY_PATH=$HOME/.local/emulib node caps/setup/t037-img2pdf.mjs <이미지 폴더> caps/t037-cap.jpg
// 시험 이미지(12/22 다시 만듦): 서류 모양 합성 이미지 재직증명서·주민등록등본 3024×4032, 통장사본·신분증_앞뒤 4032×3024 (PIL로 생성, 실제 서류 아님)
import fs from 'fs';
const { chromium } = await import('/home/tjd618/.claude/tools/calc-runner/node_modules/playwright/index.mjs');
const [D, out] = process.argv.slice(2);
const pwDir = process.env.HOME + '/.cache/ms-playwright';
const cd = fs.readdirSync(pwDir).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split('-')[1] - +a.split('-')[1])[0];
const b = await chromium.launch({ executablePath: `${pwDir}/${cd}/chrome-linux64/chrome` });
const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1 });
await p.goto('https://formda.kr/tools/image-to-pdf', { waitUntil: 'networkidle' });
await p.setInputFiles('#i2pFile', ['재직증명서.jpg', '통장사본.jpg', '주민등록등본.jpg', '신분증_앞뒤.jpg'].map(f => D + '/' + f));
await p.waitForTimeout(2500);
await p.evaluate(() => { for (const e of document.querySelectorAll('.fd-pricing, .fd-aff')) e.style.display = 'none'; for (const e of document.querySelectorAll('body *')) { const s = getComputedStyle(e).position; if (s === 'fixed' || s === 'sticky') e.style.display = 'none'; } });
const el = await p.$('.tt-wrap');
await el.screenshot({ path: out, type: 'jpeg', quality: 88 });
console.log(await p.$eval('#i2pCnt', e => e.innerText), await p.$$eval('#i2pGrid > *', els => els.map(e => e.innerText.replace(/\n/g, ' '))));
await b.close();
