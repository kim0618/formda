const chip=t=>[...document.querySelectorAll('#formPanel button')].find(b=>b.innerText.trim()===t);
set('f-name','윤채원'); set('f-birth','1991-05-20'); set('f-addr','경기도 ○○시 ○○로 12'); set('f-duty','중등 영어 강의'); set('f-position','영어 강사');
set('f-hireDate','2024-03-04'); set('f-endDate','2026-12-11'); set('f-lastPay','2026-12-15'); set('f-income','사업소득(3.3% 원천징수)');
chip('계약 기간 만료').click(); await sleep(200);
const c=chip('"이후 지급할 보수 없음" 넣기'); if (c.classList.contains('on')) { c.click(); await sleep(200); }
set('f-purpose','건강보험료 조정 신청용'); set('f-date','2026-12-16'); set('f-docNo','');
set('f-orgName','○○어학원'); set('f-orgCeo','한○○'); set('f-orgReg','000-00-00000'); set('f-orgTel','031-000-0000'); set('f-orgAddr','경기도 ○○시 ○○로 30');
await sleep(400);
document.querySelector('#doc').innerText
