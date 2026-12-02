set('f-name','강다은'); set('f-contact','010-0000-0000 / daeun@example.com');
set('f-summary','식품 제조사에서 생산관리 3년 4개월 뒤 구매팀으로 옮겨 원재료 구매와 협력사 관리를 맡고 있습니다.');
set('f-skills','원재료 구매·단가 협상\n협력사 평가·관리\n생산계획 수립·공정 관리\nERP 발주·재고 관리');
const ins=[...document.querySelectorAll('#formPanel input')].filter(i=>!i.id); const tas=[...document.querySelectorAll('#formPanel textarea')].filter(t=>!t.id);
const rows=[['○○식품','2022.07 ~ 재직 중','구매팀 선임','- 원재료 구매 계획과 발주 관리\n- 협력사 선정·평가와 단가 협상'],['○○식품','2019.03 ~ 2022.06','생산관리팀 주임','- 주간 생산계획 수립\n- 공정별 작업 지시와 생산 실적 관리'],['○○푸드','2017.01 ~ 2019.02','품질관리팀 사원','- 원료 입고 검사\n- 위생 점검 기록 관리']];
const put=(e,v)=>{e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));};
rows.forEach((r,i)=>{ put(ins[i*3],r[0]); put(ins[i*3+1],r[1]); put(ins[i*3+2],r[2]); put(tas[i],r[3]); });
await sleep(500);
[document.querySelectorAll('#doc .doc-page').length, document.querySelector('#doc').innerText]
