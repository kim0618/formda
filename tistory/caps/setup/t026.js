const put=(e,v)=>{e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));};
set('f-date','2026-12-18'); set('f-no','2026-031'); set('f-from','미소 도자기 공방'); set('f-fromReg','000-00-00000'); set('f-fromCeo','정미소'); set('f-fromBiz','교육서비스 / 공예 강습'); set('f-fromTel','010-0000-0000'); set('f-fromAddr','서울특별시 ○○구 ○○로 7');
set('f-to','○○물산 주식회사');
const r=[...document.querySelectorAll('#formPanel input')].filter(i=>!i.id);
const items=[['원데이 클래스 수강료','도자기 컵','4','45,000'],['재료·소성비','1인분','4','10,000'],['','','','']];
items.forEach((it,i)=>{ put(r[i*4],it[0]); put(r[i*4+1],it[1]); put(r[i*4+2],it[2]); put(r[i*4+3],it[3]); });
set('f-note','12월 18일 계좌이체로 받음');
await sleep(500);
document.querySelector('#doc').innerText.slice(0,500)
