Formda.app.setKind('part'); await sleep(600);
set('bizName','○○카페'); set('bizRegNo',''); set('bizCeo','이수연'); set('bizTel','02-000-0000'); set('bizAddr','서울시 마포구 ○○로 10');
set('wName','정하늘'); set('wBirth','2004-05-03'); set('wAddr','서울시 마포구 ○○로 25'); set('wTel','010-0000-0000');
set('startDate','2027-01-04'); set('endDate',''); set('workplace','○○카페 매장'); set('jobDesc','음료 제조 및 매장 관리');
const days=['월','화','수','목','금'];
for (let i=1;i<=6;i++){ const d=days[i-1]||''; const sel=document.getElementById('f-pDay'+i); sel.value=d; sel.dispatchEvent(new Event('change',{bubbles:true})); sel.dispatchEvent(new Event('input',{bubbles:true})); set('pS'+i, d?'09:00':''); set('pE'+i, d?'13:00':''); set('pBs'+i,''); set('pBe'+i,''); }
if (Formda.app.state.pRestWaive!=='on') Formda.app.pickVal('pRestWaive','on');
set('pHol','일');
set('payType','시급'); set('payAmount','11,000'); set('bonus',''); set('allowance',''); set('wageDate','매월 10일');
set('date','2026-12-22'); set('note','');
await sleep(500);
const t=document.querySelector('#doc').innerText; t.slice(t.indexOf('4.'), t.indexOf('5.'))
