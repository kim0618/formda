set('crName','박정훈'); set('crId','800101-1******'); set('crAddr','서울특별시 ○○구 ○○로 10'); set('crTel','010-0000-0000');
set('dbName','오지민'); set('dbId','900101-2******'); set('dbAddr','경기도 ○○시 ○○로 20'); set('dbTel','010-0000-0000');
set('amount','10,000,000'); set('rate','15'); set('dueDate','2027-11-25'); set('repayMethod','만기 일시 상환 (계좌 이체)'); set('delayRate','');
set('special','이자율 연 15%에 해당하는 이자 1,500,000원은 대여 시 미리 공제하고 채권자는 채무자에게 8,500,000원을 계좌로 지급하였다. 채무자는 변제기일에 원금 10,000,000원만 갚는다. 제2조의 이자는 대여 시 공제한 1,500,000원으로 모두 지급한 것으로 한다.'); set('date','2026-11-25');
const ip=document.getElementById('f-intPay'); ip.value='maturity'; ip.dispatchEvent(new Event('change',{bubbles:true})); await sleep(400);
document.querySelector('#doc').innerText.slice(0,700)
