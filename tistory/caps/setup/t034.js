Formda.app.setKind('confirm'); await sleep(600);
[...document.querySelectorAll('#formPanel button')].find(b=>b.innerText.trim()==='퇴사확인서').click(); await sleep(300);
set('f-name','우태경'); set('f-birth','1996-11-02'); set('f-addr','경기도 ○○시 ○○로 45'); set('f-dept','입출고팀'); set('f-position','계약직 사원');
set('f-period','2026년 1월 5일 ~ 2026년 11월 30일 (퇴직)'); set('f-rtReason','계약기간 만료');
set('f-body','위 사람은 당사에 위 기간 동안 재직하다가 2026년 11월 30일자로 퇴직하였음을 확인합니다.');
set('f-purpose','입사 서류 제출용'); set('f-date','2026-12-07'); set('f-docNo','');
set('f-orgName','○○물류센터'); set('f-orgCeo','남○○'); set('f-orgReg','000-00-00000'); set('f-orgTel','031-000-0000'); set('f-orgAddr','경기도 ○○시 물류로 8');
await sleep(500);
document.querySelector('#doc').innerText
