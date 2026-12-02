const B=t=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===t);
B('감사장').click(); await sleep(400); B('협력사').click(); await sleep(300);
set('f-recipientSub','새봄포장 대표'); set('f-name','오 세 진');
set('f-batch','오 세 진 / 새봄포장 대표\n민 하 준 / 별빛물류 대표\n강 수 아 / 한결인쇄 대표');
set('f-docNo',''); set('f-date','2026-12-28'); set('f-orgName','○○패키지 주식회사'); set('f-orgTitle','대표이사'); set('f-orgCeo','윤○○');
await sleep(600);
document.querySelector('#doc').innerText.slice(0,300)
