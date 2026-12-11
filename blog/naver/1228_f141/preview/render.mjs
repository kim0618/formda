
const { chromium } = await import('/home/tjd618/.claude/tools/calc-runner/node_modules/playwright/index.mjs');
const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 900, height: 1400 } });
await p.goto('file:///home/tjd618/formda/blog/naver/1228_f141/preview/preview.html', { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const H = await p.evaluate(() => document.body.scrollHeight);
for (let y = 0, i = 0; y < H; y += 1400, i++) await p.screenshot({ path: '/home/tjd618/formda/blog/naver/1228_f141/preview/pv' + i + '.png', fullPage: true, clip: { x: 0, y, width: 900, height: Math.min(1400, H - y) } });
console.log(H);
await b.close();
