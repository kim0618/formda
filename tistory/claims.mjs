// 글이 설명하는 폼다 도구 동작을 배포된 formda.kr에서 다시 잰다(도구가 바뀌면 글이 틀려지는 걸 막는 검사).
// 사용: LD_LIBRARY_PATH=$HOME/.local/emulib node claims.mjs            # 전체
//       LD_LIBRARY_PATH=$HOME/.local/emulib node claims.mjs t009 t010  # 해당 글만
// 실패가 하나라도 있으면 종료 코드 1. publish.sh가 예약 전에 돌린다.
// 새 글이 도구 동작(칸 이름, 자동 처리, 파일명, 비웠을 때 표시 등)을 본문에 쓰면 여기에 그 주장을 추가한다.
import fs from 'fs';
import crypto from 'crypto';
const { chromium } = await import('/home/tjd618/.claude/tools/calc-runner/node_modules/playwright/index.mjs');
const FX = new URL('./claims/fixtures/', import.meta.url).pathname;
const SIG = new URL('./claims/engine-signature.txt', import.meta.url).pathname;

const helper = `function set(id, v){ const e=document.getElementById(id.startsWith('f-')?id:'f-'+id); if(!e) throw new Error('입력칸 없음: '+id);
  e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); }
  const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); const doc=()=>document.querySelector('#doc').innerText;`;

// post: 글 번호, claim: 글이 주장하는 것(한글), slug, js: 페이지 안에서 실행해 true/false 반환
const CHECKS = [
  { post: 't001', claim: '수신 칸에 받는 사람만 넣으면 끝에 "귀하"가 한 번 붙는다', slug: 'resignation',
    js: `set('recipient','○○주식회사 대표이사'); await sleep(300); const t=doc(); return t.includes('○○주식회사 대표이사 귀하') && !t.includes('귀하 귀하');` },
  { post: 't021', claim: '정규직·기간제 종류는 1일·1주 소정근로시간 칸 예시 값이 8·40이고 4번 항목에 "(1일 8시간, 1주 40시간)"으로 찍힌다', slug: 'employment-contract',
    js: `const a=document.getElementById('f-dDayH').value, b=document.getElementById('f-dWeekH').value; set('workTime','09:00 ~ 13:00'); await sleep(300); return a==='8' && b==='40' && doc().includes('(1일 8시간, 1주 40시간)');` },
  { post: 't021', claim: '알바·단시간 종류: 요일별 업무 시작·종료·휴게 칸, 문서 4번은 근로일 및 근로일별 근로시간 표, "4시간 근무일 휴게 30분 안 쓰기"를 켜면 휴게 미사용 요청·철회 문장이 들어가고 휴게 칸을 비운 요일은 "-", 이 항목은 처음부터 켜져 있고 누르면 꺼져 문장이 빠진다', slug: 'employment-contract',
    js: `Formda.app.setKind('part'); await sleep(600); for (let i=1;i<=6;i++){ const d=['월','화','수','목','금'][i-1]||''; const sel=document.getElementById('f-pDay'+i); sel.value=d; sel.dispatchEvent(new Event('change',{bubbles:true})); set('pS'+i,d?'09:00':''); set('pE'+i,d?'13:00':''); set('pBs'+i,''); set('pBe'+i,''); } const w0=Formda.app.state.pRestWaive; await sleep(400); const t=doc(); const btn=[...document.querySelectorAll('#formPanel [onclick]')].some(e=>e.innerText.includes('4시간 근무일 휴게 30분 안 쓰기')); return btn && t.includes('4. 근로일 및 근로일별 근로시간') && /휴게 시간\\t-\\t-\\t-\\t-\\t-/.test(t) && t.includes('근로자 본인은 1일 근로시간이 4시간인 경우 휴게시간 30분을 이용하지 않을 것을 요청합니다. 근로자는 필요시 본 요청을 철회할 수 있습니다.') && w0==='on' && (Formda.app.pickVal('pRestWaive','on'), await sleep(300), !doc().includes('이용하지 않을 것을 요청'));` },
  { post: 't007', claim: '담당 업무가 길면 줄이 바뀌며 잘리지 않는다', slug: 'resume',
    js: `const e=[...document.querySelectorAll('input[oninput]')].find(x=>x.getAttribute('oninput').startsWith("Formda.app.onCareer(0, 'task'")); e.value='브랜드 SNS 운영, 팔로워 1.2만→3.4만, 월 광고비 300만원 집행'; e.dispatchEvent(new Event('input',{bubbles:true})); await sleep(400);
      const c=[...document.querySelectorAll('#doc td')].find(x=>x.innerText.includes('집행')); return !!c && c.scrollWidth<=c.clientWidth+1 && c.offsetHeight>40;` },
  { post: 't007', claim: '경력은 6개까지 늘릴 수 있다', slug: 'resume',
    js: `for(let k=0;k<8;k++){ const b=[...document.querySelectorAll('button')].find(x=>/addCareer/.test(x.getAttribute('onclick')||'')); if(b&&!b.disabled) b.click(); await sleep(80);} return document.querySelectorAll('input[oninput^="Formda.app.onCareer"][oninput*="\\'task\\'"]').length===6;` },
  { post: 't009', claim: '전잔액·입금액을 비우면 빈칸으로 남고, 처음 열면 예시 500,000/1,000,000이 들어 있다', slug: 'statement',
    js: `const a=document.getElementById('f-prevBalance').value, b=document.getElementById('f-paidAmount').value; set('prevBalance',''); set('paidAmount',''); await sleep(300); const t=doc(); return a==='500,000' && b==='1,000,000' && /전잔액\\t\\s*\\t당월/.test(t);` },
  { post: 't010', claim: '번호 칸에 "제2026-1호"를 넣어도 "제 2026-1 호"로 정리된다', slug: 'award',
    js: `set('docNo','제2026-1호'); await sleep(300); return doc().includes('제 2026-1 호');` },
  { post: 't010', claim: '파일 이름은 "제목_이름"(제목 비우면 상장_이름, 이름 띄어쓰기 빠짐)', slug: 'award',
    js: `set('docTitle',''); set('name','박 서 준'); await sleep(200); const a=Formda.app.dlName(); set('docTitle','우수사원상'); set('name','김 하 늘'); await sleep(200); return a==='상장_박서준' && Formda.app.dlName()==='우수사원상_김하늘';` },
  { post: 't011', claim: '인수인계일이 맨 아래 서명 날짜로 찍히고, 확인자를 비우면 확인 서명 자리가 빠진다', slug: 'handover',
    js: `set('hoDate','2026-12-29'); set('hoConfirm',''); await sleep(300); const t=doc(); return t.includes('2026년 12월 29일') && !/확인\\s/.test(t.slice(t.indexOf('2026년 12월 29일')));` },
  { post: 't011', claim: '업무 항목은 12개까지, 문서 표는 기본 12행', slug: 'handover',
    js: `return document.querySelectorAll('#doc tbody tr').length>=12;` },
  { post: 't012', claim: '답변 칸 아래 "공백 포함 N자 · 제외 M자", 줄바꿈은 공백 포함에 1자', slug: 'cover-letter',
    js: `const q=document.querySelector('textarea.q-body'); q.value='가 나\\n다'; q.dispatchEvent(new Event('input',{bubbles:true})); await sleep(200); return document.querySelector('#qc-0').innerText.trim()==='공백 포함 5자 · 제외 3자';` },
  { post: 't013', claim: '입력칸 "위임할 사항"이 문서에 "위임 내용"으로, 끝에 "일체의 권한" 문장이 고정', slug: 'mandate',
    js: `return [...document.querySelectorAll('#formPanel label')].some(l=>l.innerText.includes('위임할 사항')) && doc().includes('위임 내용') && doc().includes('위 위임 내용에 관한 일체의 권한을 위임합니다');` },
  { post: 't014', claim: '합계와 "一金 …원整" 한글 금액이 자동으로 붙는다', slug: 'expense-report',
    js: `await sleep(200); return /합\\s*계\\s*[\\d,]+ 원/.test(doc()) && /一金 .+원整/.test(doc());` },
  { post: 't002', claim: '알바 이력서에 보건증·자격 칸이 있고, 문서 희망 근무 조건 표에 그 줄이 찍힌다', slug: 'alba-resume',
    js: `set('etc','보건증 있음 (2026년 10월 검진, 유효기간 1년)'); await sleep(300); return [...document.querySelectorAll('#formPanel label, #formPanel h2, #formPanel h3')].some(l=>l.innerText.includes('보건증·자격')) && /보건증·자격\\s+보건증 있음 \\(2026년 10월 검진/.test(doc());` },
  { post: 't003', claim: '차용증 문서 제1조에 "채권자로부터 위 금액을 … 빌렸으며, 이를 틀림없이 받았다" 문장이 들어간다', slug: 'loan',
    js: `const t=document.querySelector('#doc').innerText; return /제1조\\(차용금\\) 채무자는 채권자로부터 위 금액을 .*에 빌렸으며, 이를 틀림없이 받았다/.test(t);` },
  { post: 't004', claim: '견적서 유효기간 칸 기본값이 "발행일로부터 30일"', slug: 'estimate',
    js: `return document.getElementById('f-validity').value==='발행일로부터 30일';` },
  { post: 't005', claim: '이서윤을 넣으면 Lee·Yi·Rhee, Seoyun·Seo-yun·Seo Yun이 나온다', slug: 'name-roman',
    js: `const s=document.getElementById('ttSur'), g=document.getElementById('ttGiv'); s.value='이'; g.value='서윤'; s.dispatchEvent(new Event('input',{bubbles:true})); g.dispatchEvent(new Event('input',{bubbles:true})); await sleep(400); const t=document.getElementById('ttOut').innerText; return ['Lee','Yi','Rhee','Seoyun','Seo-yun','Seo Yun'].every(x=>t.includes(x));` },
  { post: 't006', claim: '재직증명서 용도 칸 문구가 증명 문구 바로 아래 줄에 찍힌다', slug: 'employment',
    js: `set('purpose','○○은행 전세자금대출 제출용'); await sleep(300); const L=doc().split('\\n').map(x=>x.trim()).filter(Boolean); const i=L.findIndex(x=>x.includes('재직하고 있음을')); return i>=0 && L[i+1] && L[i+1].includes('○○은행 전세자금대출 제출용');` },
  { post: 't008', claim: '합의 내용은 적은 그대로 줄이 나뉘어 들어가고 번호를 자동으로 매기지 않는다', slug: 'agreement',
    js: `set('content','가나다 첫 줄\\n라마바 둘째 줄'); await sleep(300); const t=doc(); return t.includes('가나다 첫 줄\\n라마바 둘째 줄') && !/\\d\\.\\s*가나다 첫 줄/.test(t);` },
  { post: 't022', claim: 'QR 저장 PNG 둘레에 흰 여백(quiet zone)이 들어간다', slug: 'qr',
    js: `const e=document.getElementById('ttIn'); e.value='WIFI:S:cafe_guest;T:WPA;P:coffee2026;;'; e.dispatchEvent(new Event('input',{bubbles:true})); await sleep(600);
      let href=''; const orig=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ if(this.download==='qrcode.png') href=this.href; else orig.call(this); };
      [...document.querySelectorAll('button')].find(b=>/저장|PNG|다운/.test(b.innerText)).click(); HTMLAnchorElement.prototype.click=orig; if(!href) return false;
      const im=new Image(); await new Promise(r=>{im.onload=r; im.src=href;}); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const g=c.getContext('2d'); g.drawImage(im,0,0);
      const d=g.getImageData(0,0,c.width,Math.max(1,Math.floor(c.height*0.05))).data; for(let k=0;k<d.length;k+=4){ if(d[k]<240||d[k+1]<240||d[k+2]<240) return false; } return true;` },
  { post: 't016', claim: '경력증명서 발급번호를 비우면 맨 위 "제 … 호" 줄이 빠진다', slug: 'career-certificate',
    js: `set('docNo',''); await sleep(300); return !/^제 .* 호/m.test(doc()) && doc().trim().startsWith('경 력 증 명 서');` },
  { post: 't016', claim: '경력증명서 재직기간은 적은 글자를 그대로 찍고 끝날을 채우지 않는다', slug: 'career-certificate',
    js: `set('period','2021년 4월 ~ 2026년 2월'); await sleep(300); return /재직기간\\t2021년 4월 ~ 2026년 2월\\n/.test(doc());` },
  { post: 't017', claim: '알바 이력서에서 경력을 비우면 문서 아르바이트 경력 표가 빈 줄 네 개로 남는다', slug: 'alba-resume',
    js: `const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim()==='전체 비우기'); b.click(); await sleep(400); const t=doc(); const s=t.slice(t.indexOf('아르바이트 경력'), t.indexOf('자기소개')); return (s.match(/\\n\\t\\t\\t/g)||[]).length===4;` },
  { post: 't017', claim: '경력 칸 아래 안내: 경력이 없으면 첫 알바 (경력 없음)을 고르라고 한다. 첫 알바 종류는 경력 표가 빠지고 희망 근무 조건 표에 "알바 경력: 없음 (첫 아르바이트)" 한 줄, 경험·활동 표, 부모님 동의 항목, 자기소개 지원 동기·나의 장점·근무 약속 세 칸', slug: 'alba-resume',
    js: `const h=document.body.innerText.includes('경력이 없으면 위 첫 알바 (경력 없음)을 고르세요'); Formda.app.setKind('first'); await sleep(600); const t=doc(); return h && /알바 경력\\s*없음 \\(첫 아르바이트\\)/.test(t) && t.includes('경험·활동') && t.includes('지원 동기') && t.includes('나의 장점') && t.includes('근무 약속') && !t.includes('아르바이트 경력') && (Formda.app.pickVal('fiParent','on'), await sleep(300), doc().includes('부모님 동의서 · 가족관계증명서 준비됨'));` },
  { post: 't017', claim: '첫 알바 종류에서 지원 동기·나의 장점·근무 약속 칸 내용이 문서 자기소개에 칸별로 들어간다', slug: 'alba-resume',
    js: `Formda.app.setKind('first'); await sleep(600); set('fiMotive','동기문장'); set('fiStrength','장점문장'); set('fiPromise','약속문장'); await sleep(300); const t=doc(); const i=t.indexOf('자기소개'); return i>=0 && t.indexOf('동기문장')>i && t.indexOf('장점문장')>t.indexOf('동기문장') && t.indexOf('약속문장')>t.indexOf('장점문장');` },
  { post: 't018', claim: '내용증명 청구 금액 5,000,000이 "일금 오백만원정"과 "₩ 5,000,000" 두 줄로, 이행기한이 "2026년 12월 31일 까지"로 찍힌다', slug: 'content-proof',
    js: `set('amount','5,000,000'); set('deadline','2026-12-31'); await sleep(300); const t=doc(); return t.includes('일금 오백만원정') && t.includes('₩ 5,000,000') && /이 행 기 한\\t2026년 12월 31일 까지/.test(t);` },
  { post: 't019', claim: '발주서에 검수 칸은 없고, 결제조건·비고는 적은 그대로 찍히며 합계·한글 금액이 자동 계산된다', slug: 'order',
    js: `set('paymentTerms','납품 후 7일 이내 검수, 검수 완료일로부터 30일 이내 계좌이체'); set('note','검수 기간 안에 이메일로 통지'); await sleep(300); const t=doc(); const labels=[...document.querySelectorAll('#formPanel label,#formPanel h2')].map(l=>l.innerText); return !labels.some(l=>/검수/.test(l)) && /결제조건\\t납품 후 7일 이내 검수, 검수 완료일로부터 30일 이내 계좌이체/.test(t) && t.includes('검수 기간 안에 이메일로 통지') && /一金 .+원整/.test(t);` },
  { post: 't020', claim: '영문주소: 101동 1203호 → 101-dong 1203-ho 맨 앞 + 다른 표기 #101-1203, 3층 302호 → 3F 302-ho, 괄호 건물 종류는 번역·이름은 음역((잠실동, 리오그린)→(Jamsil-dong, Riogeurin), 빌라→Villa, 오피스텔→Officetel), 지하 B01호→B01-ho, 지하1층 B01호→B1F B01-ho, 쉼표 없이 써도 동·호를 떼어 냄', slug: 'address-roman',
    js: `const e=document.getElementById('ttIn'); const o=()=>document.getElementById('ttOut').innerText; const go=async(v)=>{e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); await sleep(250); return o();};
      const a=await go('서울특별시 송파구 새봄로 12, 101동 1203호'); const b=await go('경기도 성남시 분당구 햇살로 95, 3층 302호'); const c=await go('서울특별시 송파구 새봄로 12, 101동 1203호 (잠실동, 리오그린)'); const c2=await go('서울특별시 강서구 별빛로 30, 201호 (화곡동, 행복빌라)'); const c3=await go('경기도 성남시 분당구 햇살로 95, 3층 302호 (정자동, 행복오피스텔)'); const f=await go('서울특별시 강서구 별빛로 30, B01호'); const g=await go('서울특별시 강서구 별빛로 30, 지하1층 B01호'); const d=await go('서울특별시 송파구 새봄로 12 101동 1203호');
      return a.includes('101-dong 1203-ho, 12 Saebom-ro, Songpa-gu, Seoul') && a.includes('#101-1203') && b.includes('3F 302-ho, 95 Haetsal-ro') && c.includes('(Jamsil-dong, Riogeurin)') && c2.includes('Villa)') && c3.includes('Officetel)') && f.includes('B01-ho, 30 Byeolbit-ro') && g.includes('B1F B01-ho, 30 Byeolbit-ro') && d.includes('101-dong 1203-ho, 12 Saebom-ro');` },
  { post: 't016', claim: '경력증명서 문서 표에는 담당 업무 칸이 없고 담당 업무는 표 아래 증명 문구로 들어간다', slug: 'career-certificate',
    js: `set('body','위 사람은 담당 업무는 화물 배차 계획 수립이었음을 증명합니다.'); await sleep(300); const d=document.querySelector('#doc'); const th=[...d.querySelectorAll('th,td')].map(x=>x.innerText.trim()); return !th.some(x=>x==='담당 업무'||x==='담당업무') && d.innerText.includes('화물 배차 계획 수립');` },
  { post: 't020', claim: '영문주소 복사 버튼은 기본 표기에만 붙고 다른 표기(#101-1203)에는 없다', slug: 'address-roman',
    js: `const e=document.getElementById('ttIn'); e.value='서울특별시 송파구 새봄로 12, 101동 1203호'; e.dispatchEvent(new Event('input',{bubbles:true})); await sleep(300); const b=[...document.getElementById('ttOut').querySelectorAll('button')]; return b.length===1 && !b[0].parentElement.innerText.includes('#101-1203') && document.getElementById('ttOut').innerText.includes('#101-1203');` },
  { post: 't020', claim: '괄호 건물명에 빌라가 붙으면 영어 낱말로(리오그린빌라→Rio Green Villa), 지하 B01호→B01-ho', slug: 'address-roman',
    js: `const e=document.getElementById('ttIn'); const go=async(v)=>{e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); await sleep(300); return document.getElementById('ttOut').innerText;}; const a=await go('서울특별시 송파구 새봄로 12, 101동 1203호 (잠실동, 리오그린빌라)'); return a.includes('(Jamsil-dong, Rio Green Villa)');` },
  { post: 't019', claim: '발주서 합계 1,243,000원이 한글 금액 一金 일백이십사만삼천원整으로 찍힌다', slug: 'order',
    js: `set('date','2026-12-17'); set('no','2026-1217'); set('from','○○베이커리 주식회사'); set('fromReg','000-00-00000'); set('fromCeo','문○○'); set('fromBiz','제조 / 제과'); set('fromTel','02-000-0000'); set('fromAddr','서울특별시 ○○구 ○○로 30');
set('to','○○패키지'); set('toReg','000-00-00000'); set('toCeo','오○○'); set('toTel','031-000-0000'); set('toAddr','경기도 ○○시 산단로 9');
const q=(h,i)=>[...document.querySelectorAll('input[oninput]')].find(x=>x.getAttribute('oninput').startsWith(\`Formda.app.\${h}(\${i},\`));
for (let k=0;k<2;k++){ const del=[...document.querySelectorAll('button')].filter(b=>/delRow|delItem/.test(b.getAttribute('onclick')||'')); if(document.querySelectorAll('input[oninput^="Formda.app.onName"]').length>3 && del.length){ del[del.length-1].click(); await sleep(200);} }
const rows=[['쇼핑백 (소)','로고 1도 인쇄','2000','180'],['쇼핑백 (대)','로고 1도 인쇄','3000','240'],['인쇄 동판','1식','1','50000']];
rows.forEach((r,i)=>[['onName',r[0]],['onSpec',r[1]],['onQty',r[2]],['onPrice',r[3]]].forEach(([h,v])=>{const e=q(h,i); if(e){e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));}}));
set('deliveryDate','2026-12-28'); set('deliveryPlace','발주자 본사 1층 창고');
set('paymentTerms','납품 후 7일 이내 검수, 검수 완료일로부터 30일 이내 계좌이체');
set('note','수량 부족과 인쇄 불량은 검수 기간 안에 이메일로 통지합니다. 검수 기간이 지난 뒤 발견한 인쇄 불량은 발견 즉시 통지합니다.');
await sleep(400);
return document.querySelector('#doc').innerText.includes('一金 일백이십사만삼천원整');` },
  { post: 't007', claim: '이력서 자격·기타 칸은 짧은 줄 다섯 줄까지 들어가고 여섯째 줄부터 입력이 되돌려진다', slug: 'resume',
    js: `const e=document.getElementById('f-etc'); const put=async(n)=>{e.value=Array.from({length:n},(_,k)=>'a'+k).join('\\n'); e.dispatchEvent(new Event('input',{bubbles:true})); await sleep(250); return e.value.split('\\n').length;}; const a=await put(5); const b=await put(6); return a===5 && b===5;` },
  { post: 't021', claim: '근로계약서 입력 칸 이름이 "소정근로시간"이다', slug: 'employment-contract',
    js: `return [...document.querySelectorAll('#formPanel label')].some(l=>l.innerText.trim().startsWith('소정근로시간'));` },
  { post: 't002', claim: '보건증·자격 칸에 줄을 바꿔 넣으면 문서에는 가운뎃점으로 이어 찍힌다', slug: 'alba-resume',
    js: `set('etc','보건증 있음\\n바리스타 2급'); await sleep(300); return document.querySelector('#doc').innerText.includes('보건증 있음 · 바리스타 2급');` },
  { post: 't023', claim: '해촉증명서: 보수 없음 버튼을 넣으면 문장이 들어가고 마지막 지급일이 해촉일 뒤여도 막지 않음, 칸 아래 안내는 넣지 말라고 함', slug: 'termination-certificate',
    js: `const B=t=>[...document.querySelectorAll('#formPanel button')].find(b=>b.innerText.trim()===t); set('f-endDate','2026-12-11'); set('f-lastPay','2026-12-15'); await sleep(300); const c=B('"이후 지급할 보수 없음" 넣기'); if(!c.classList.contains('on')){c.click(); await sleep(300);} return document.querySelector('#doc').innerText.includes('해촉일 이후 당사가 위 사람에게 지급할 보수는 없습니다') && document.getElementById('formPanel').innerText.includes('넣지 마세요');` },
  { post: 't023', claim: '해촉증명서: 위촉 기간 2024-03-04~2026-12-11을 (2년 9개월)로 자동 표기', slug: 'termination-certificate',
    js: `set('f-hireDate','2024-03-04'); set('f-endDate','2026-12-11'); await sleep(300); return document.querySelector('#doc').innerText.includes('2024년 3월 4일 ~ 2026년 12월 11일 (2년 9개월)');` },
  { post: 't024', claim: '경력기술서: 예시 세 칸은 한 장, 경력 추가로 칸이 늘고 길어지면 다음 장으로, 담당 업무 칸 아래 공백 포함·제외 글자 수', slug: 'career',
    js: `set('f-name','강다은'); set('f-contact','010-0000-0000 / daeun@example.com');
set('f-summary','식품 제조사에서 생산관리 3년 4개월 뒤 구매팀으로 옮겨 원재료 구매와 협력사 관리를 맡고 있습니다.');
set('f-skills','원재료 구매·단가 협상\\n협력사 평가·관리\\n생산계획 수립·공정 관리\\nERP 발주·재고 관리');
const ins=[...document.querySelectorAll('#formPanel input')].filter(i=>!i.id); const tas=[...document.querySelectorAll('#formPanel textarea')].filter(t=>!t.id);
const rows=[['○○식품','2022.07 ~ 재직 중','구매팀 선임','- 원재료 구매 계획과 발주 관리\\n- 협력사 선정·평가와 단가 협상'],['○○식품','2019.03 ~ 2022.06','생산관리팀 주임','- 주간 생산계획 수립\\n- 공정별 작업 지시와 생산 실적 관리'],['○○푸드','2017.01 ~ 2019.02','품질관리팀 사원','- 원료 입고 검사\\n- 위생 점검 기록 관리']];
const put=(e,v)=>{e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));};
rows.forEach((r,i)=>{ put(ins[i*3],r[0]); put(ins[i*3+1],r[1]); put(ins[i*3+2],r[2]); put(tas[i],r[3]); });
await sleep(500);
const one=document.querySelectorAll('#doc .doc-page').length; const cnt=document.getElementById('formPanel').innerText.includes('공백 포함 37자');
const add=()=>[...document.querySelectorAll('#formPanel button')].find(b=>b.innerText.includes('경력 추가')); const before=document.querySelectorAll('#formPanel textarea').length;
for(let i=0;i<7;i++){add().click(); await sleep(120);} const tas2=[...document.querySelectorAll('#formPanel textarea')].filter(t=>!t.id).slice(3); for(const t of tas2){t.value='- 협력사 단가 재협상\\n- 발주 리드타임 관리\\n- 재고 회전일 관리'; t.dispatchEvent(new Event('input',{bubbles:true}));} await sleep(600);
return one===1 && cnt && document.querySelectorAll('#formPanel textarea').length>before && document.querySelectorAll('#doc .doc-page').length>=2;` },
  { post: 't025', claim: '가족 간 차용증: 3억 연1.3% 일시상환 차액 990만, 60회 나눠 갚기 1.3% 차액 1,025만 7,504원·1.4% 998만 5,004원, 무이자 217,391,304원 기준 미만·305원 이상, 일정표 첫 1년 합으로 계산', slug: 'loan',
    js: `const B=t=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===t); B('가족 간 차용증').click(); await sleep(500);
const L=()=>document.getElementById('formPanel').innerText;
set('f-amount','300,000,000'); set('f-loanDate','2027-01-29'); B('한 번에 갚기').click(); await sleep(300); set('f-dueDate','2031-12-31'); set('f-rate','1.3'); await sleep(400); const a=L().includes('차액 990만원');
B('매달 나눠 갚기').click(); await sleep(300); set('f-firstMonth','2027-02'); set('f-payCount','60'); set('f-rate','1.3'); await sleep(400); const b=L().includes('일정표 첫 1년 합') && L().includes('차액 1,025만 7,504원');
set('f-rate','1.4'); await sleep(400); const c=L().includes('차액 998만 5,004원') && document.querySelector('#doc').innerText.includes('2032년 1월 31일');
B('한 번에 갚기').click(); await sleep(300); set('f-rate','0'); set('f-amount','217,391,304'); await sleep(400); const d=L().includes('1,000만원보다 적어'); set('f-amount','217,391,305'); await sleep(400); const e=L().includes('1,000만원 이상이라');
return a&&b&&c&&d&&e;` },
  { post: 't026', claim: '영수증: 수량×단가로 줄 금액·합계·한글 금액 자동, 받는 분을 비우면 귀하 앞 빈칸, 등록번호 비우면 빈칸, 내 회사 정보 저장은 이 브라우저에 공급자 정보와 도장 저장', slug: 'receipt',
    js: `const put=(e,v)=>{e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));}; const r=[...document.querySelectorAll('#formPanel input')].filter(i=>!i.id);
[['원데이 클래스 수강료','도자기 컵','4','45,000'],['재료·소성비','1인분','4','10,000'],['','','','']].forEach((it,i)=>{put(r[i*4],it[0]);put(r[i*4+1],it[1]);put(r[i*4+2],it[2]);put(r[i*4+3],it[3]);});
await sleep(400); const d=()=>document.querySelector('#doc').innerText; const a=d().includes('180,000')&&d().includes('40,000')&&d().includes('일금 이십이만원정')&&d().includes('₩ 220,000');
set('f-to',''); set('f-fromReg',''); await sleep(400); const L=d().split('\\n'); const b=L.some(l=>l.trim()==='귀하') && L.some(l=>l.indexOf('등록번호')>=0 && (l.split('\\t')[2]||'').trim()==='');
const c=document.getElementById('formPanel').innerText.includes('공급자 정보와 도장을 이 브라우저에 저장');
return a&&b&&c;` },
  { post: 't037', kind: 'img2pdf', claim: '이미지 PDF 변환: 기본값 A4·자동·좁게, 자동은 가로 사진을 A4 가로 쪽에 253.3×190mm, 세로 고정은 190×142.5mm, 3024×4032는 1800×2400으로 축소, 파일명 formda-images.pdf' },
  { post: 't003', claim: '차용증: 이자율 15%를 넣으면 제2조에 "연 15%로 하며, 채무자는 매월 말일에 그달 이자를 채권자에게 지급한다", 특약은 제5조', slug: 'loan',
    js: `set('f-rate','15'); await sleep(300); const t=document.querySelector('#doc').innerText; return t.includes('이자는 연 15%로 하며, 채무자는 매월 말일에 그달 이자를 채권자에게 지급한다') && /제\\d조\\(특약\\)/.test(t);` },
  { post: 't027', claim: '감사장 여러 명 한 번에: 3줄이면 3장, 번호를 넣으면 모든 장이 같은 번호·비우면 번호 줄 없음, 협력사 문구에 지난 3년 동안, 소속 빠진 줄은 위 소속 칸 값(강수아 장에 새봄포장 대표)', slug: 'award',
    js: `const B=t=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===t); B('감사장').click(); await sleep(400); B('협력사').click(); await sleep(300);
const chip=document.getElementById('f-body').value.includes('지난 3년 동안');
set('f-recipientSub','새봄포장 대표'); set('f-batch','오 세 진 / 새봄포장 대표\\n민 하 준 / 별빛물류 대표\\n강 수 아'); set('f-docNo','2026-001'); await sleep(600);
const t=document.querySelector('#doc').innerText; const pages=document.querySelectorAll('#doc .aw-page').length; const same=(t.match(/제 2026-001 호/g)||[]).length===3;
const L=t.split('\\n'); const inherit=L.some((l,i)=>l.trim()==='새봄포장 대표' && (L[i+1]||'').includes('강 수 아'));
set('f-docNo',''); await sleep(500); const none=!document.querySelector('#doc').innerText.includes('제 ');
return chip && pages===3 && same && inherit && none;` },
  { post: 't027', claim: '감사장 번호 칸은 처음 열 때부터 예시 번호 2026-001이 들어 있음(registry award sample 고정값)', slug: 'award',
    js: `const B=t=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()===t); B('감사장').click(); await sleep(400); return document.getElementById('f-docNo').value==='2026-001';` },
  { post: 't024', claim: '경력기술서 경력 항목의 직위 칸 이름은 직위·담당', slug: 'career',
    js: `return [...document.querySelectorAll('#formPanel input')].some(e=>(e.placeholder||'').startsWith('직위·담당'));` },
  { post: 't023', claim: '해촉증명서 지급할 보수 없음 버튼은 처음 열면 켜져 있고 문서에 문장이 들어가 있음', slug: 'termination-certificate',
    js: `const c=[...document.querySelectorAll('#formPanel button')].find(b=>b.innerText.includes('이후 지급할 보수 없음')); return !!c && c.classList.contains('on') && document.querySelector('#doc').innerText.includes('지급할 보수는 없습니다');` },
  { post: 't003', claim: '차용증: 이자 내는 날을 원금 갚을 때 한꺼번에로 바꾸면 제2조가 원금 갚을 때 지급으로 바뀌고 기한의 이익 상실 조항의 이자 2회 연체 항목이 빠진다(지연손해금 칸과 무관)', slug: 'loan',
    js: `const r={}; for (const d of ['12','']) { set('f-delayRate',d); set('f-rate','15'); const ip=document.getElementById('f-intPay'); ip.value='end'; ip.dispatchEvent(new Event('change',{bubbles:true})); await sleep(300); const t0=document.querySelector('#doc').innerText; ip.value='maturity'; ip.dispatchEvent(new Event('change',{bubbles:true})); await sleep(400); const t=document.querySelector('#doc').innerText; r[d]= t0.includes('이자를 2회 이상 연속하여 지급하지 않은 때') && t.includes('이자는 연 15%로 하며, 원금을 갚을 때 함께 지급한다') && !t.includes('이자를 2회 이상 연속하여 지급하지 않은 때') && t.includes('기한의 이익 상실'); } return r['12'] && r[''];` },
  { post: 't015', kind: 'pdfmerge', claim: '열기 암호 PDF는 빠지고, 인쇄·편집만 막힌 PDF와 같은 파일 두 번은 들어가며, 파일명은 formda-merged.pdf' },
  { post: 't029', claim: '증명사진 규격은 9개(반명함·증명 3×4, 여권·주민등록증·운전면허·아기 여권·수능 원서 3.5×4.5, 미국비자 2×2in, 일본비자 3.5×4.5, 중국비자 온라인)이고 처음 열면 반명함·증명 3×4가 골라져 있다', slug: 'id-photo',
    js: `const r=[...document.querySelectorAll('input[name=idpsize]')]; const L=r.map(e=>e.parentElement.innerText.trim()); return r.length===9 && r[0].checked && JSON.stringify(L)===JSON.stringify(['반명함·증명 3×4','여권 3.5×4.5','주민등록증 3.5×4.5','운전면허 3.5×4.5','아기 여권 3.5×4.5','수능 원서 3.5×4.5','미국비자 2×2in','일본비자 3.5×4.5','중국비자 온라인']);` },
  { post: 't029', claim: '사진 저장: 3×4=354×472 증명사진_30x40.jpg·인화 9장, 여권 413×531 증명사진_35x45.jpg·8장, 주민등록증 413×531 주민등록증사진.jpg·8장, 수능 원서 413×531 수능원서사진.jpg·8장, 3×4 인화용은 4×6 한 장(1200×1800)', slug: 'id-photo',
    js: `const cv=document.createElement('canvas'); cv.width=1400; cv.height=1800; const c=cv.getContext('2d'); c.fillStyle='#fff'; c.fillRect(0,0,1400,1800); c.fillStyle='#8a8f99'; c.beginPath(); c.ellipse(700,835,345,665,0,0,7); c.fill();
      const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',0.92)); const inp=document.querySelector('#idpFile'); const dt=new DataTransfer(); dt.items.add(new File([blob],'t.jpg',{type:'image/jpeg'})); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true})); await sleep(800);
      let got=null; HTMLAnchorElement.prototype.click=function(){ if(this.download) got={href:this.href,name:this.download}; };
      const dim=async(u)=>{ const im=new Image(); im.src=u; await im.decode(); return im.naturalWidth+'x'+im.naturalHeight; };
      const out=[]; for (const v of ['0','1','2','5']) { const r=document.querySelector('input[name=idpsize][value="'+v+'"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true})); await sleep(200);
        got=null; document.querySelector('#idpSave').click(); await sleep(300); const a=got; const sheetLabel=document.querySelector('#idpSheet').innerText.trim(); let sh='';
        if (v==='0') { got=null; document.querySelector('#idpSheet').click(); await sleep(400); sh=await dim(got.href); }
        out.push([a.name, await dim(a.href), sheetLabel, sh].join('|')); await sleep(1300); }
      return JSON.stringify(out)===JSON.stringify(['증명사진_30x40.jpg|354x472|인화용 저장 (4×6, 9장)|1200x1800','증명사진_35x45.jpg|413x531|인화용 저장 (4×6, 8장)|','주민등록증사진.jpg|413x531|인화용 저장 (4×6, 8장)|','수능원서사진.jpg|413x531|인화용 저장 (4×6, 8장)|']);` },
  { post: 't029', claim: '도구 안내: 배경은 원본 그대로, 여권 규격은 정수리~턱 3.2~3.6cm 초록 안내선', slug: 'id-photo',
    js: `const h=[...document.querySelectorAll('.tt-hint')].map(e=>e.innerText).join(' '); const r=document.querySelector('input[name=idpsize][value="1"]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true})); await sleep(200); const n=document.querySelector('#idpNote').innerText; return h.includes('배경은 원본 그대로') && /3\\.2~3\\.6cm/.test(n) && n.includes('초록 안내선');` },
  { post: 't030', claim: '지불각서: 지연손해금 칸을 비우면 지연손해금 줄이 빠지고, 확약 문구를 비우면 표준 문구에 "지연손해금을 가산"과 "강제집행에 대하여 이의를 제기하지 아니할 것" 문장이 들어간다', slug: 'payment-pledge',
    js: `set('delayRate',''); set('body',''); await sleep(300); const t=doc(); return !/지연손해금\\t/.test(t) && t.includes('지연손해금을 가산하여 지불하며') && t.includes('채권자의 강제집행에 대하여 이의를 제기하지 아니할 것을 확약합니다');` },
  { post: 't030', claim: '지불각서: 지불 기일 칸은 글을 그대로 받고("2027년 1월부터 6월까지 매월 25일, 6회"), 날짜 2027-03-31은 "2027년 3월 31일"로 찍힌다', slug: 'payment-pledge',
    js: `set('dueDate','2027년 1월부터 6월까지 매월 25일, 6회'); await sleep(300); const a=doc().includes('지 불 기 일\\t2027년 1월부터 6월까지 매월 25일, 6회'); set('dueDate','2027-03-31'); await sleep(300); return a && doc().includes('지 불 기 일\\t2027년 3월 31일');` },
  { post: 't030', claim: '지불각서: 금액 5,000,000은 "일금 오백만원정", 1,800,000은 "일금 일백팔십만원정", 850,000은 "일금 팔십오만원정"', slug: 'payment-pledge',
    js: `const r=[]; for (const [v,k] of [['5,000,000','일금 오백만원정'],['1,800,000','일금 일백팔십만원정'],['850,000','일금 팔십오만원정']]) { set('amount',v); await sleep(250); r.push(doc().includes(k)); } return r.every(Boolean);` },
  { post: 't030', claim: '지불각서: 채무 발생 원인 칸을 비우면 원인 줄이 빠지고 확약 문구가 "위 채무자는 위 금액을"로 바로 시작한다', slug: 'payment-pledge',
    js: `set('debtReason',''); set('body',''); await sleep(300); const t=doc(); return !t.includes('채무 발생 원인') && t.includes('위 채무자는 위 금액을 채권자에게');` },
  { post: 't030', claim: '지불각서: 주민등록번호를 비우면 그 줄은 빈칸으로 남고, 특약 칸을 비우면 특약사항 제목이 문서에서 빠진다', slug: 'payment-pledge',
    js: `set('crId',''); set('dbId',''); set('special',''); await sleep(300); const t=doc(); return (t.match(/주민등록번호\\t\\s*\\n/g)||[]).length===2 && !t.includes('특약사항');` },
  { post: 't031', claim: '알바(시급제)를 처음 열면 국민연금·건강·장기요양·고용보험 체크가 모두 켜져 있고, 시급 10,500원·근로시간 64·주휴시간 12.8로 "시급으로 지급 항목 채우기"를 누르면 기본급 672,000·주휴수당 134,400·지급 합계 806,400, 공제 38,280/28,990/3,800/7,250·공제 합계 78,320, 계산 방법에 두 계산식이 채워진다', slug: 'payslip',
    js: `Formda.app.setKind('alba'); await sleep(700); const ck=['psInsNp','psInsHi','psInsEi'].every(k=>document.getElementById('f-'+k).checked); set('payMonth','2026년 12월'); set('payDate','2026-12-31'); set('psWage','10,500'); set('workHoursTotal','64'); set('psWeekH','12.8'); set('hoursOT',''); set('hoursNight',''); set('hoursHoliday',''); await sleep(200); Formda.app.psFillEarn(); await sleep(600); const t=doc(); return ck && /기본급\\s*672,000/.test(t) && /주휴수당\\s*134,400/.test(t) && /지급 합계\\s*806,400/.test(t) && /국민연금\\s*38,280/.test(t) && /건강보험\\s*28,990/.test(t) && /장기요양보험\\s*3,800/.test(t) && /고용보험\\s*7,250/.test(t) && /공제 합계\\s*78,320/.test(t) && !/소득세/.test(t) && t.includes('64시간×10,500원 = 672,000원') && t.includes('12.8시간×10,500원 = 134,400원');` },
  { post: 't031', claim: '월급제 기본급 2,300,000원, 귀속 2026년 12월로 4대보험 자동 계산하면 109,250/82,680/10,860/20,700, 귀속을 2027년 1월로 바꾸면 국민연금 115,000이고 장기요양은 그대로 13.14%(10,860)', slug: 'payslip',
    js: `const A=Formda.app; set('payMonth','2026년 12월'); set('payDate','2026-12-31'); A.state.earnings=[{name:'기본급',amount:2300000}]; A.drawEarn(); A.state.deductions=[{name:'소득세',amount:29160},{name:'지방소득세',amount:2910}]; A.drawDeduct(); A.renderDoc(); A.autoInsurance(); await sleep(400); const t=doc(); const ok=/국민연금\\s*109,250/.test(t) && /건강보험\\s*82,680/.test(t) && /장기요양보험\\s*10,860/.test(t) && /고용보험\\s*20,700/.test(t) && /공제 합계\\s*255,560/.test(t) && t.includes('2,044,440'); set('payMonth','2027년 1월'); set('payDate','2027-01-29'); A.autoInsurance(); await sleep(400); return ok && /국민연금\\s*115,000/.test(doc()) && /장기요양보험\\s*10,860/.test(doc());` },
  { post: 't031', claim: '계산 방법·비고 칸을 비우면 명세서에서 "계산 방법" 칸이 통째로 빠진다', slug: 'payslip',
    js: `const a=doc().includes('계산 방법'); set('note',''); await sleep(300); return a && !doc().includes('계산 방법');` },
  { post: 't032', claim: '해외여행동의서: 친권자 칸은 한 사람 몫(서명 줄 하나), 성명 칸에 "배재석·김소연"을 넣으면 서명 줄에 두 이름이 같이 찍히고 (인)은 하나, 동의 문구 칸에 쓴 문장이 기본 문장("위 본인은…")을 대신한다', slug: 'travel-consent',
    js: `set('parentName','배재석·김소연'); set('relation','부·모'); set('content','위 두 사람은 미성년자인 자녀의 친권자로서 동의합니다.'); await sleep(300); const t=doc();
return document.querySelectorAll('#doc .lg-signline').length===1 && t.includes('친권자　배재석·김소연') && (t.match(/\\(인\\)/g)||[]).length===1 && t.includes('위 두 사람은 미성년자인 자녀의 친권자로서 동의합니다.') && !t.includes('위 본인은');` },
  { post: 't032', claim: '해외여행동의서: 여권 사본 등 첨부 파일 칸이 없고(파일 칸은 도장·서명 이미지뿐) 특이사항 칸에 쓴 글이 문서 특이사항에 찍히며, 여권번호 칸을 비우면 문서의 그 줄이 빈칸으로 남는다', slug: 'travel-consent',
    js: `const files=[...document.querySelectorAll('#formPanel input[type=file]')]; set('special','첨부: 친권자(모) 서명이 있는 여권 사본 1부.'); set('parentPassport',''); set('childPassport',''); set('compPassport',''); await sleep(300); const t=doc();
return files.length===1 && files[0].id==='f-seal' && t.includes('특이사항\\n첨부: 친권자(모) 서명이 있는 여권 사본 1부.') && (t.match(/여권번호\\(선택\\)\\t\\s*\\n/g)||[]).length===3;` },
  { post: 't032', claim: '해외여행동의서: 제목과 칸 이름이 한국어로만 나온다(영문 병기 없음)', slug: 'travel-consent',
    js: `set('parentName','임유나'); set('childName','서지호'); set('compName','서민혁'); set('destination','캐나다 밴쿠버'); set('purpose',''); set('lodging',''); set('special',''); set('parentPassport',''); set('childPassport',''); set('compPassport',''); set('parentAddr','서울'); set('parentTel','010'); set('compTel','010'); await sleep(300);
return doc().startsWith('미성년자 해외여행동의서') && !/[A-Za-z]/.test(doc());` },
  { post: 't033', claim: '경위서 발생 일시 칸에 범위를 적으면 문서에 그대로 찍히고, 맺음 문구를 넣으면 "위와 같이 사실 경위를 보고합니다" 대신 그 문장이 찍힌다(비우면 표준 문구)', slug: 'incident-report',
    js: `set('incDate','2026-12-12 22:40 ~ 12-13 07:50 사이'); set('lead',''); await sleep(300); const a=doc(); set('lead','점검 결과가 나오면 추가로 보고하겠습니다.'); await sleep(300); const b=doc(); return a.includes('2026-12-12 22:40 ~ 12-13 07:50 사이') && a.includes('위와 같이 사실 경위를 보고합니다') && b.includes('점검 결과가 나오면 추가로 보고하겠습니다.') && !b.includes('위와 같이 사실 경위를 보고합니다');` },
  { post: 't033', claim: '사고경위서를 고르면 관련자(최대 3명, 피해 정도)·피해 내용·재발 방지 대책 칸과 "확인자 서명란 넣기"가 처음부터 켜져 있고, 작업·안전사고를 고르면 차량번호 칸은 안 보이며, 산업재해조사표는 대신할 수 없다는 안내가 있다. 경위서 종류엔 이 칸들이 없다', slug: 'incident-report',
    js: `const vis=()=>[...document.querySelectorAll('#formPanel label')].filter(l=>l.offsetParent!==null).map(l=>l.innerText.trim()); const r=vis(); Formda.app.setKind('accident'); await sleep(500); [...document.querySelectorAll('#formPanel button')].find(x=>x.innerText.trim()==='작업·안전사고').click(); await sleep(500); const v=vis(); const pt=document.getElementById('formPanel').innerText;
      return v.includes('관련자 (선택, 최대 3명)') && v.includes('피해 정도') && v.includes('피해 내용') && v.includes('재발 방지 대책 (선택)') && [...document.querySelectorAll('#formPanel button')].some(b=>b.innerText.trim()==='확인자 서명란 넣기' && b.classList.contains('on')) && !v.some(x=>x.includes('차량번호')) && pt.includes('산업재해조사표') && pt.includes('대신할 수 없습니다') && !r.includes('피해 내용') && !r.includes('확인자 서명란') && !r.some(x=>x.includes('관련자'));` },
  { post: 't033', claim: '시말서에는 조치 및 결과 칸 대신 재발 방지 다짐 칸이 있다', slug: 'apology-letter',
    js: `const L=[...document.querySelectorAll('#formPanel label')].map(l=>l.innerText.trim()); return L.includes('재발 방지 다짐') && !L.includes('조치 및 결과') && L.includes('경위') && L.includes('원인');` },
  { post: 't028', claim: '시말서 경위 칸 안내에 "변명이나 남 탓은 빼는 것이 좋습니다"와 "날짜·시각·수량은 다른 보고서와 같아야 합니다"가 함께 있고, 칸은 경위·원인·재발 방지 다짐·첨부로 나뉜다', slug: 'apology-letter',
    js: `const L=[...document.querySelectorAll('#formPanel label')].map(l=>l.innerText.trim()); const pt=document.getElementById('formPanel').innerText; return L.includes('경위') && L.includes('원인') && L.includes('재발 방지 다짐') && L.some(x=>x.startsWith('첨부')) && pt.includes('변명이나 남 탓은 빼는 것이 좋습니다') && pt.includes('날짜·시각·수량은 다른 보고서와 같아야 합니다');` },
  { post: 't028', claim: '시말서 원인 칸을 비우면 문서에 "2. 원인" 제목이 빈 채로 남는다', slug: 'apology-letter',
    js: `set('cause',''); await sleep(300); const d=doc(); const m=d.match(/2\\. 원인\\s*([\\s\\S]*?)3\\. 재발 방지 다짐/); return !!m && m[1].trim()==='';` },
  { post: 't028', claim: '경위·원인·재발 방지 다짐은 문서에 1·2·3 번호 항목으로 나오고, 첨부 칸 내용은 다짐 아래 번호 없는 "첨부" 항목으로 들어간다', slug: 'apology-letter',
    js: `set('attach','쿠폰 적용 주문 목록 1부(38건)'); await sleep(300); const d=doc(); const i1=d.indexOf('1. 경위'), i2=d.indexOf('2. 원인'), i3=d.indexOf('3. 재발 방지 다짐'), ia=d.indexOf('\\n첨부\\n'); return i1>=0 && i1<i2 && i2<i3 && ia>i3 && !/\\d\\. 첨부/.test(d) && d.indexOf('쿠폰 적용 주문 목록 1부(38건)')>ia;` },
  { post: 't034', claim: '퇴직증명서(기본 종류)는 퇴직 사유 칸·줄이 없고, 재직기간은 글자 칸이라 쓴 그대로 찍힌다. 증명 문구 예시에 "2026년 6월 30일자로 퇴직"이 들어 있고, 문구 칸을 비우면 날짜 없는 "위 사람은 당사에 위와 같이 재직하다가 퇴직하였음을 증명합니다."가 들어간다', slug: 'resignation-certificate',
    js: `const ids=[...document.querySelectorAll('#formPanel input,#formPanel textarea')].map(e=>e.id); const b0=document.getElementById('f-body').value; const pt=document.getElementById('f-period').type; set('period','2025년 3월 3일 ~ 2026년 12월 31일 (퇴직)'); set('body',''); await sleep(300); const t=doc(); return !ids.includes('f-rtReason') && !t.includes('퇴직사유') && pt==='text' && b0.includes('2026년 6월 30일자로 퇴직') && /재직기간\\t2025년 3월 3일 ~ 2026년 12월 31일 \\(퇴직\\)\\n/.test(t) && t.includes('위 사람은 당사에 위와 같이 재직하다가 퇴직하였음을 증명합니다.') && !t.includes('6월 30일');` },
  { post: 't034', claim: '종류를 퇴직확인서·퇴사확인서로 바꾸면 퇴직 사유(선택) 칸이 생기고, 먼저 적은 이름·재직기간은 남지만 이 칸은 빈칸(안내 글씨 "예: 개인 사정에 의한 자진 퇴사")이고 문서에 퇴직사유 줄이 없다. 사유를 넣으면 줄이 생긴다', slug: 'resignation-certificate',
    js: `set('name','문채린'); set('period','2025년 3월 3일 ~ 2026년 12월 31일 (퇴직)'); await sleep(200); Formda.app.setKind('confirm'); await sleep(600); const L=[...document.querySelectorAll('#formPanel label')].map(l=>l.innerText.trim()); const r=document.getElementById('f-rtReason').value; const ok1=document.getElementById('f-name').value==='문채린' && document.getElementById('f-period').value==='2025년 3월 3일 ~ 2026년 12월 31일 (퇴직)' && r==='' && document.getElementById('f-rtReason').placeholder==='예: 개인 사정에 의한 자진 퇴사' && L.includes('퇴직 사유 (선택)') && !doc().includes('퇴직사유'); set('rtReason','계약기간 만료'); await sleep(300); return ok1 && doc().includes('퇴직사유');` },
  { post: 't034', claim: '퇴직확인서 종류에서 퇴사확인서를 고르면 제목이 "퇴 사 확 인 서", 칸 이름은 확인 문구, 문장 끝은 "확인합니다"가 되고 퇴사증명서를 고르면 "증명합니다"로 돌아간다. 퇴직사유 줄은 재직기간 바로 아래', slug: 'resignation-certificate',
    js: `Formda.app.setKind('confirm'); await sleep(600); const pick=t=>[...document.querySelectorAll('#formPanel button')].find(x=>x.innerText.trim()===t).click(); pick('퇴사확인서'); await sleep(300); set('rtReason','계약기간 만료'); await sleep(300); const L=[...document.querySelectorAll('#formPanel label')].map(l=>l.innerText.trim()); const t=doc(); const a=t.includes('퇴 사 확 인 서') && L.includes('확인 문구') && /확인합니다\\.$/.test(document.getElementById('f-body').value) && /재직기간\\t[^\\n]*\\n퇴직사유\\t계약기간 만료/.test(t); pick('퇴사증명서'); await sleep(300); return a && /증명합니다\\.$/.test(document.getElementById('f-body').value) && doc().includes('퇴 사 증 명 서');` },
  { post: 't035', claim: '진술서에서 직접 확인하지 못한 부분 칸을 채우면 "2. 직접 확인하지 못한 부분" 항목이 생기고 끝 문장이 "…직접 확인하지 못한 부분은 따로 구분하여 적었습니다."가 되며, 비우면 그 항목이 통째로 빠지고 "위 진술 내용은 사실과 틀림없음을 확인합니다."가 된다(맺음 문구 비움)', slug: 'written-statement',
    js: `set('lead',''); set('cause','저는 지폐를 직접 세지 않았습니다.'); await sleep(300); const a=doc(); set('cause',''); await sleep(300); const b=doc(); return a.includes('2. 직접 확인하지 못한 부분') && a.includes('위 내용은 사실대로 진술하였으며, 직접 확인하지 못한 부분은 따로 구분하여 적었습니다.') && !b.includes('직접 확인하지 못한 부분') && b.includes('위 진술 내용은 사실과 틀림없음을 확인합니다.');` },
  { post: 't035', claim: '진술서 입력 칸에 사건 관계·제출 대상·진술 내용·직접 확인하지 못한 부분이 있고, 안내문에 경찰 조사 중 진술서는 수사관이 안내하는 용지에, 법원이 내라고 한 증인진술서는 법원 안내에 따른다고 적혀 있다', slug: 'written-statement',
    js: `const L=[...document.querySelectorAll('#formPanel label')].map(l=>l.innerText.trim()); const pt=document.getElementById('formPanel').innerText; return L.includes('사건 관계') && L.includes('제출 대상') && L.includes('진술 내용') && L.some(x=>x.startsWith('직접 확인하지 못한 부분')) && pt.includes('경찰 조사 중에 쓰는 진술서는 수사관이 안내하는 용지에') && pt.includes('법원이 내라고 한 증인진술서는 법원 안내에 따릅니다');` },
  { post: 't036', claim: 'PDF는 1쪽, 쪽 크기 90×50mm, 안에 1860×1032픽셀 그림 한 장(글자 없음), PNG도 1860×1032, 파일 이름은 "명함_이름"(남궁하린 → 명함_남궁하린, Harin Namgung → 명함_HarinNamgung)', slug: 'business-card',
    js: `set('name','남궁하린'); await sleep(200); const fn=Formda.app.dlName(); const caps=[]; const oc=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ caps.push({n:this.download,h:this.href}); }; await Formda.exporter.downloadPNG(fn,null); HTMLAnchorElement.prototype.click=oc; const png=caps.find(c=>c.n==='명함_남궁하린.png'); const im=new Image(); await new Promise(r=>{im.onload=r; im.src=png.h;}); let pdf=null; const sv=window.jspdf.jsPDF.API.save; window.jspdf.jsPDF.API.save=function(n){ pdf={n, out:this.output(), pages:this.internal.getNumberOfPages()}; return this; }; await Formda.exporter.downloadPDF(fn,null,Formda.app.cfg.pageSize); window.jspdf.jsPDF.API.save=sv; const mb=(pdf.out.match(/\\/MediaBox \\[0 0 ([\\d.]+) ([\\d.]+)\\]/)||[]).slice(1).map(v=>Math.round(+v*25.4/72)); const imgs=(pdf.out.match(/\\/I\\d+ Do/g)||[]).length; set('name','Harin Namgung'); await sleep(200); const fn2=Formda.app.dlName(); return fn==='명함_남궁하린' && fn2==='명함_HarinNamgung' && im.naturalWidth===1860 && im.naturalHeight===1032 && pdf.n==='명함_남궁하린.pdf' && pdf.pages===1 && mb.join('x')==='90x50' && imgs===1 && /\\/Width 1860/.test(pdf.out) && /\\/Height 1032/.test(pdf.out) && !/ Tj/.test(pdf.out);` },
  { post: 't036', claim: '저장 파일에는 테두리 선과 둥근 모서리가 없다', slug: 'business-card',
    js: `document.getElementById('doc').classList.add('exporting'); const e=document.querySelector('#doc .doc-page.card'); const s=getComputedStyle(e); return parseFloat(s.borderTopWidth)===0 && parseFloat(s.borderTopLeftRadius)===0 && e.offsetWidth===620;` },
  { post: 't036', claim: '웹사이트 칸을 비우면 그 줄이 없고 채운 연락처만 T·E·A 표시로 찍힌다, 카드 색상은 7가지이고 고른 색은 회사명·짧은 선·연락처 표시에만', slug: 'business-card',
    js: `set('company','오늘꽃방'); set('slogan','꽃다발·화환 당일 배달'); set('name','남궁하린'); set('position','대표'); set('dept',''); set('tel','010-2468-1357'); set('email','haerin@example.com'); set('website',''); set('addr','경기도 수원시 팔달구 행궁로 12, 1층'); Formda.app.setCardColor('#e11d48'); await sleep(300); const marks=[...document.querySelectorAll('#doc .cd-line b')].map(b=>b.innerText).join(''); const red='rgb(225, 29, 72)'; const col=q=>getComputedStyle(document.querySelector('#doc '+q)).color; const bg=q=>getComputedStyle(document.querySelector('#doc '+q)).backgroundColor; return marks==='TEA' && document.querySelectorAll('.cd-sw').length===7 && col('.cd-company')===red && bg('.cd-divider')===red && bg('.cd-line b')===red && col('.cd-name')!==red && col('.cd-slogan')!==red && col('.cd-role')!==red;` },
  { post: 't036', claim: '회사명을 비우면 윗줄이 빈 채로 남고, 슬로건과 함께 긴 상호(기술문서 번역 스튜디오)를 넣으면 끝이 잘리며, "길서윤 번역"+슬로건은 둘 다 안 잘린다', slug: 'business-card',
    js: `const c=()=>document.querySelector('#doc .cd-company'); const sl=()=>document.querySelector('#doc .cd-slogan'); set('company',''); set('slogan',''); await sleep(200); const empty=c().innerHTML==='&nbsp;' && !!c(); set('company','한국어·영어·일본어 기술문서 번역 스튜디오'); set('slogan','매뉴얼·특허 번역'); await sleep(200); const cut=c().scrollWidth>c().clientWidth+1; set('company','길서윤 번역'); await sleep(200); const ok=c().scrollWidth<=c().clientWidth+1 && sl().scrollWidth<=sl().clientWidth+1; return empty && cut && ok;` },
  { post: 't036', claim: '처음 열면 직함 칸 "마케팅팀 팀장"·부서 칸 빈칸, 직함 과장+부서 품질관리팀은 "과장 · 품질관리팀" 순서, 직함 칸에 "품질관리팀 과장"만 넣으면 그대로', slug: 'business-card',
    js: `const p0=document.getElementById('f-position').value, d0=document.getElementById('f-dept').value; set('position','과장'); set('dept','품질관리팀'); await sleep(200); const r1=document.querySelector('#doc .cd-role').innerText.replace(/\\s+/g,' ').trim(); set('position','품질관리팀 과장'); set('dept',''); await sleep(200); const r2=document.querySelector('#doc .cd-role').innerText.trim(); return p0==='마케팅팀 팀장' && d0==='' && r1==='과장 · 품질관리팀' && r2==='품질관리팀 과장';` },
  { post: 't037', claim: '이미지 PDF 변환: 올린 순서대로 쪽이 되고(세로·가로 사진 → A4 세로·가로 쪽), 가로 고정이면 세로 사진이 142.5×190mm, 여백 없음은 가로 사진 280×210mm·넓게는 226.7×170mm, 이미지 원본을 고르면 방향·여백이 꺼지고 세로 사진 쪽 210×280mm·가로 사진 쪽 280×210mm에 여백 없이 꽉 참(사진 1800×2400 그대로)', slug: 'image-to-pdf',
    js: `await new Promise((r,j)=>{ if(window.jspdf) return r(); const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload=r; s.onerror=j; document.head.appendChild(s); });
window.jspdf.jsPDF.API.save=function(n){ window.__pdf={name:n,out:this.output()}; };
const mk=async(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); x.fillStyle='#eee'; x.fillRect(0,0,w,h); return new File([await new Promise(r=>c.toBlob(r,'image/jpeg',0.9))],w+'.jpg',{type:'image/jpeg'}); };
const inp=document.getElementById('i2pFile'); const dt=new DataTransfer(); dt.items.add(await mk(3024,4032)); dt.items.add(await mk(4032,3024)); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true})); await sleep(1500);
const pick=(n,v)=>{ const i=document.querySelector('input[name='+n+'][value="'+v+'"]'); i.checked=true; i.dispatchEvent(new Event('change',{bubbles:true})); };
const run=async()=>{ window.__pdf=null; document.getElementById('i2pMake').click(); for(let k=0;k<60&&!window.__pdf;k++) await sleep(200); const o=window.__pdf.out; const mm=v=>+(v*25.4/72).toFixed(1);
  return { name:window.__pdf.name, boxes:[...o.matchAll(/\\/MediaBox \\[[^\\]]*?([\\d.]+) ([\\d.]+)\\]/g)].map(m=>mm(+m[1])+'x'+mm(+m[2])).join(','), cms:[...o.matchAll(/([\\d.]+) 0 0 ([\\d.]+) [\\d.]+ [\\d.]+ cm/g)].map(m=>mm(+m[1])+'x'+mm(+m[2])).join(','), imgs:[...o.matchAll(/\\/Width (\\d+)[\\s\\S]{0,80}?\\/Height (\\d+)/g)].map(m=>m[1]+'x'+m[2]).join(',') }; };
const auto=await run(); pick('i2pori','l'); const land=await run(); pick('i2pori','auto'); pick('i2pmar','0'); const m0=await run(); pick('i2pmar','20'); const m20=await run(); pick('i2psize','fit'); const dis=[...document.querySelectorAll('input[name=i2pori],input[name=i2pmar]')].every(e=>e.disabled); const fit=await run();
return auto.name==='formda-images.pdf' && auto.boxes==='210x297,297x210' && auto.cms==='190x253.3,253.3x190' && land.boxes==='297x210,297x210' && land.cms==='142.5x190,253.3x190' && m0.cms==='210x280,280x210' && m20.cms==='170x226.7,226.7x170' && dis && fit.boxes==='210x280,280x210' && fit.cms==='210x280,280x210' && fit.imgs==='1800x2400,2400x1800';` },
  { post: 't037', claim: '이미지 PDF 변환: 가로 픽셀(4032×3024)에 EXIF 방향 6을 붙인 사진은 A4 세로 쪽에 1800×2400 세로로 바로 서서 들어간다(헤드리스 크롬)', slug: 'image-to-pdf',
    js: `await new Promise((r,j)=>{ if(window.jspdf) return r(); const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload=r; s.onerror=j; document.head.appendChild(s); });
window.jspdf.jsPDF.API.save=function(n){ window.__pdf={name:n,out:this.output()}; };
const c=document.createElement('canvas'); c.width=4032; c.height=3024; const x=c.getContext('2d'); x.fillStyle='#eee'; x.fillRect(0,0,4032,3024); x.fillStyle='#000'; x.fillRect(0,0,400,3024);
const jb=new Uint8Array(await (await new Promise(r=>c.toBlob(r,'image/jpeg',0.9))).arrayBuffer());
const tiff=[0x4D,0x4D,0,0x2A,0,0,0,8, 0,1, 0x01,0x12, 0,3, 0,0,0,1, 0,6,0,0, 0,0,0,0]; const body=[0x45,0x78,0x69,0x66,0,0,...tiff]; const len=body.length+2;
const app1=[0xFF,0xE1,len>>8,len&255,...body]; const out=new Uint8Array(jb.length+app1.length); out.set(jb.slice(0,2),0); out.set(app1,2); out.set(jb.slice(2),2+app1.length);
const inp=document.getElementById('i2pFile'); const dt=new DataTransfer(); dt.items.add(new File([out],'e6.jpg',{type:'image/jpeg'})); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true})); await sleep(1500);
window.__pdf=null; document.getElementById('i2pMake').click(); for(let k=0;k<60&&!window.__pdf;k++) await sleep(200); const o=window.__pdf.out;
const box=[...o.matchAll(/\\/MediaBox \\[[^\\]]*?([\\d.]+) ([\\d.]+)\\]/g)].map(m=>Math.round(+m[1]*25.4/72)+'x'+Math.round(+m[2]*25.4/72)).join(',');
const s=o.indexOf('\\xFF\\xD8'), e=o.indexOf('\\xFF\\xD9',s); const bytes=new Uint8Array(e+2-s); for(let i=0;i<bytes.length;i++) bytes[i]=o.charCodeAt(s+i)&255;
const im=new Image(); im.src=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'})); await im.decode(); const k=document.createElement('canvas'); k.width=im.naturalWidth; k.height=im.naturalHeight; const kx=k.getContext('2d'); kx.drawImage(im,0,0);
const top=kx.getImageData(900,50,1,1).data[0], left=kx.getImageData(50,1200,1,1).data[0];
return box==='210x297' && im.naturalWidth===1800 && im.naturalHeight===2400 && top<60 && left>180;` },
];

const want = process.argv.slice(2);
const list = want.length ? CHECKS.filter(c => want.includes(c.post)) : CHECKS;
// 11/24: t016부터는 글마다 도구 주장 검사가 최소 1건 있어야 한다(도구 주장이 정말 없으면 meta에 "CLAIMS: 없음")
let missing = 0;
for (const w of want) {
  const n = +w.slice(1); if (n < 16 || n >= 21 && n <= 22) continue;
  const meta = fs.existsSync(new URL(`./meta/${w}.txt`, import.meta.url).pathname) ? fs.readFileSync(new URL(`./meta/${w}.txt`, import.meta.url).pathname, 'utf8') : '';
  if (!CHECKS.some(c => c.post === w) && !/^CLAIMS:\s*없음/m.test(meta)) { console.log(`FAIL ${w} 도구 동작 검사 없음: 본문의 도구 주장을 CHECKS에 추가하거나 meta에 "CLAIMS: 없음"`); missing++; }
}
const pwDir = process.env.HOME + '/.cache/ms-playwright';
const cd = fs.readdirSync(pwDir).filter(d => /^chromium-\d+$/.test(d)).sort((a, b) => +b.split('-')[1] - +a.split('-')[1])[0];
const b = await chromium.launch({ executablePath: `${pwDir}/${cd}/chrome-linux64/chrome` });
let fail = 0;
for (const c of list) {
  let ok = false, note = '';
  try {
    const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
    if (c.kind === 'pdfmerge') {
      const msgs = []; p.on('dialog', async d => { msgs.push(d.message()); await d.accept(); });
      await p.goto('https://formda.kr/tools/pdf-merge', { waitUntil: 'networkidle' });
      await p.setInputFiles('#pmFile', ['a4.pdf', 'owner_locked.pdf', 'open_locked.pdf', 'a4.pdf'].map(f => FX + f)); await p.waitForTimeout(1500);
      const n = await p.$$eval('.pdf-item', e => e.length);
      await p.setInputFiles('#pmFile', [FX + 'photo.jpg']); await p.waitForTimeout(800);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#pmMake')]);
      ok = n === 3 && msgs.some(m => m.includes('열기 암호')) && msgs.some(m => m.includes('PDF 파일만')) && dl.suggestedFilename() === 'formda-merged.pdf';
      note = `목록 ${n}개, 안내 ${msgs.length}건, 파일명 ${dl.suggestedFilename()}`;
    } else if (c.kind === 'img2pdf') {
      const one = async (ori) => {
        const pg = await ctx.newPage(); await pg.goto('https://formda.kr/tools/image-to-pdf', { waitUntil: 'networkidle' });
        await pg.setInputFiles('#i2pFile', ['phone_portrait.jpg', 'phone_landscape.jpg'].map(f => FX + f)); await pg.waitForTimeout(1500);
        const def = await pg.evaluate(() => ['i2psize', 'i2pori', 'i2pmar'].map(n => document.querySelector(`input[name=${n}]:checked`).value).join(','));
        if (ori) await pg.evaluate(o => { const i = document.querySelector(`input[name=i2pori][value=${o}]`); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); }, ori);
        const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#i2pMake')]);
        const buf = fs.readFileSync(await dl.path()).toString('latin1');
        const boxes = [...buf.matchAll(/\/MediaBox \[[^\]]*?([\d.]+) ([\d.]+)\]/g)].map(m => [Math.round(+m[1] * 25.4 / 72), Math.round(+m[2] * 25.4 / 72)]);
        const cms = [...buf.matchAll(/([\d.]+) 0 0 ([\d.]+) [\d.]+ [\d.]+ cm/g)].map(m => [+(+m[1] * 25.4 / 72).toFixed(1), +(+m[2] * 25.4 / 72).toFixed(1)]);
        const imgs = [...buf.matchAll(/\/Width (\d+)[\s\S]{0,80}?\/Height (\d+)/g)].map(m => m[1] + 'x' + m[2]);
        return { def, name: dl.suggestedFilename(), boxes, cms, imgs };
      };
      const a = await one(null), q = await one('p');
      ok = a.def === 'a4,auto,10' && a.name === 'formda-images.pdf' && JSON.stringify(a.boxes) === '[[210,297],[297,210]]' && JSON.stringify(a.cms[1]) === '[253.3,190]' && JSON.stringify(q.cms[1]) === '[190,142.5]' && a.imgs.includes('1800x2400');
      note = JSON.stringify({ a, q }).slice(0, 300);
    } else {
      await p.goto(`https://formda.kr/tools/${c.slug}`, { waitUntil: 'networkidle' });
      ok = await p.evaluate(`(async () => { ${helper} ${c.js} })()`);
    }
    await ctx.close();
  } catch (e) { note = String(e.message || e).slice(0, 120); }
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.post} ${c.claim}${note && !ok ? ' / ' + note : ''}`);
}
// 배포된 엔진 파일 지문: 바뀌면 전체 검사를 돌리라고 알린다
if (!want.length) {
  const page = await b.newPage(); await page.goto('https://formda.kr/tools/resume', { waitUntil: 'networkidle' });
  const srcs = await page.$$eval('script[src]', s => s.map(x => x.src).filter(u => u.includes('/engine/')));
  const h = crypto.createHash('sha256');
  for (const u of srcs.sort()) h.update(await (await fetch(u)).text());
  const sig = h.digest('hex').slice(0, 16);
  const old = fs.existsSync(SIG) ? fs.readFileSync(SIG, 'utf8').trim() : '';
  if (!fail) fs.writeFileSync(SIG, sig + '\n');
  console.log(`엔진 지문 ${sig}${old && old !== sig ? ` (직전 ${old}에서 바뀜)` : ''}`);
}
await b.close();
console.log(fail || missing ? `실패 ${fail + missing}건: 원고를 지금 도구 동작에 맞게 고치거나(예약 글이면 --update) 검사를 추가` : `전부 통과 ${list.length}건`);
process.exit(fail || missing ? 1 : 0);
