const B=t=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===t);
B('가족 간 차용증').click(); await sleep(500);
set('f-crName','한○○'); set('f-crId','600000-1******'); set('f-crAddr','경기도 ○○시 ○○로 21'); set('f-crTel','010-0000-0000');
set('f-dbName','한지수'); set('f-dbId','930000-2******'); set('f-dbAddr','서울특별시 ○○구 ○○로 45'); set('f-dbTel','010-0000-0001');
set('f-amount','300,000,000'); set('f-loanDate','2027-01-29');
B('매달 나눠 갚기').click(); await sleep(400);
set('f-firstMonth','2027-02'); set('f-payCount','60'); set('f-rate','1.4'); set('f-date','2027-01-29');
set('f-special','채권자는 채무자의 아버지이며, 이 돈은 증여가 아닌 대여금으로서 매달 채권자 명의 계좌로 갚는다.');
await sleep(500);
[(document.getElementById('formPanel').innerText.match(/1년 적정 이자[^\n]*/)||[''])[0], document.querySelector('#doc').innerText.slice(0,600)]
