// 폼다 텍스트 유틸 엔진 - A4 문서가 아닌 순수 클라이언트 유틸 (글자수·로마자·정렬)
// 페이지의 window.FORMDA_TEXT_TOOL = { slug, kind, sample } 를 읽어 #textTool 에 UI를 구성.
(function (root) {
  'use strict';

  // ---------- 한글 로마자 변환 코어 (국립국어원 표기법, 음절 단위) ----------
  // 인명·고유명사는 음절 사이 음운변화를 표기에 반영하지 않으므로 음절별 변환이 표준에 맞다.
  var CHO = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  var JUNG = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  var JONG = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

  function romanizeChar(ch) {
    var c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return null;
    return CHO[(c / 588) | 0] + JUNG[((c % 588) / 28) | 0] + JONG[c % 28];
  }
  function romanizeWord(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) { var r = romanizeChar(s[i]); out += (r === null ? s[i] : r); }
    return out;
  }
  // 음절별 로마자 배열 (붙임표 표기용)
  function syllables(s) {
    return Array.prototype.map.call(s, function (ch) { var r = romanizeChar(ch); return r === null ? ch : r; });
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  // 성씨 관용 표기 (여권 통용) + 대표 변형
  var SURNAME = {
    '김': 'Kim', '이': 'Lee', '박': 'Park', '최': 'Choi', '정': 'Jung', '강': 'Kang', '조': 'Cho', '윤': 'Yoon',
    '장': 'Jang', '임': 'Lim', '오': 'Oh', '한': 'Han', '신': 'Shin', '서': 'Seo', '권': 'Kwon', '황': 'Hwang',
    '안': 'Ahn', '송': 'Song', '전': 'Jeon', '홍': 'Hong', '유': 'Yoo', '고': 'Ko', '문': 'Moon', '양': 'Yang',
    '손': 'Son', '배': 'Bae', '백': 'Baek', '허': 'Heo', '남': 'Nam', '심': 'Sim', '노': 'Noh', '하': 'Ha',
    '곽': 'Kwak', '성': 'Sung', '차': 'Cha', '주': 'Joo', '우': 'Woo', '구': 'Koo', '민': 'Min', '류': 'Ryu',
    '나': 'Na', '진': 'Jin', '지': 'Ji', '엄': 'Eom', '채': 'Chae', '원': 'Won', '천': 'Cheon', '방': 'Bang',
    '현': 'Hyun', '함': 'Ham', '변': 'Byun', '염': 'Yeom', '여': 'Yeo', '추': 'Chu', '도': 'Do', '소': 'So',
    '석': 'Seok', '선': 'Sun', '설': 'Seol', '마': 'Ma', '길': 'Gil', '연': 'Yeon', '표': 'Pyo', '명': 'Myung',
    '기': 'Ki', '반': 'Ban', '왕': 'Wang', '금': 'Keum', '옥': 'Ok', '육': 'Yook', '인': 'In', '제': 'Je',
    '모': 'Mo', '탁': 'Tak', '국': 'Kook', '어': 'Eo', '은': 'Eun', '편': 'Pyeon', '용': 'Yong', '봉': 'Bong',
  };
  var SURNAME_ALT = {
    '김': ['Kim', 'Gim'], '이': ['Lee', 'Yi', 'Rhee'], '박': ['Park', 'Bak'], '최': ['Choi', 'Choe'],
    '정': ['Jung', 'Jeong', 'Chung'], '조': ['Cho', 'Jo'], '강': ['Kang', 'Gang'], '윤': ['Yoon', 'Yun'],
    '임': ['Lim', 'Im'], '유': ['Yoo', 'Yu'], '장': ['Jang', 'Chang'], '오': ['Oh', 'O'], '신': ['Shin', 'Sin'],
    '권': ['Kwon', 'Gwon'], '안': ['Ahn', 'An'], '전': ['Jeon', 'Chun'], '고': ['Ko', 'Go', 'Koh'],
    '문': ['Moon', 'Mun'], '손': ['Son', 'Sohn'], '백': ['Baek', 'Paik'], '노': ['Noh', 'No', 'Roh'],
    '주': ['Joo', 'Ju'], '우': ['Woo', 'Wu'], '구': ['Koo', 'Gu'], '류': ['Ryu', 'Yoo'],
  };
  function surname(s) {
    if (!s) return { main: '', alts: [] };
    var main = SURNAME[s] || cap(romanizeWord(s));
    var alts = (SURNAME_ALT[s] || [main]).filter(function (x) { return x !== main; });
    return { main: main, alts: alts };
  }

  // ---------- 주소 전용: 인접 음절 간 자음동화·유음화 반영 ----------
  // 인명과 달리 지명·도로명은 실제 발음대로 적어야 한다(예: 종로→Jongno, 왕십리→Wangsimni, 신라→Silla).
  // CHO 인덱스: 2=ㄴ, 5=ㄹ, 6=ㅁ. JONG 문자값 'k'/'t'/'p'=파열음 받침, 'n'/'m'/'ng'=비음 받침, 'l'=유음 받침.
  function jamoIndices(ch) {
    var c = ch.charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) return null;
    return { cho: (c / 588) | 0, jung: ((c % 588) / 28) | 0, jong: c % 28 };
  }
  function romanizeAddrWord(s) {
    var syl = [];
    for (var i = 0; i < s.length; i++) {
      var idx = jamoIndices(s[i]);
      syl.push(idx ? { cho: idx.cho, jung: idx.jung, jongStr: JONG[idx.jong] } : { literal: s[i] });
    }
    for (var k = 0; k < syl.length - 1; k++) {
      var cur = syl[k], nxt = syl[k + 1];
      if (cur.literal || nxt.literal) continue;
      var cj = cur.jongOverride || cur.jongStr;
      if ((cj === 'k' || cj === 't' || cj === 'p') && (nxt.cho === 2 || nxt.cho === 5 || nxt.cho === 6)) {
        // 비음화: ㄱㄷㅂ받침 + ㄴㄹㅁ초성 -> ㅇㄴㅁ받침 (백마->baengma, 왕십리의 '십'->sim)
        cur.jongOverride = cj === 'k' ? 'ng' : (cj === 't' ? 'n' : 'm');
        if (nxt.cho === 5) nxt.choOverride = 'n'; // 뒤따르는 ㄹ도 비음화(왕십리의 '리'->ni)
      } else if ((cj === 'ng' || cj === 'm') && nxt.cho === 5) {
        // ㄹ의 비음화: ㅇㅁ받침 + ㄹ초성 -> ㄹ이 ㄴ으로 (종로->jongno)
        nxt.choOverride = 'n';
      } else if (cj === 'n' && nxt.cho === 5) {
        // 유음화: ㄴ+ㄹ -> ㄹㄹ (신라->silla)
        cur.jongOverride = 'l';
        nxt.choOverride = 'l';
      } else if (cj === 'l' && nxt.cho === 5) {
        // ㄹㄹ은 ll (올림->ollim, 달래->dallae)
        nxt.choOverride = 'l';
      } else if (cj === 'l' && nxt.cho === 2) {
        // 유음화(역방향): ㄹ+ㄴ -> ㄹㄹ (별내->byeollae)
        nxt.choOverride = 'l';
      }
    }
    var out = '';
    for (var m = 0; m < syl.length; m++) {
      var c2 = syl[m];
      out += c2.literal || ((c2.choOverride || CHO[c2.cho]) + JUNG[c2.jung] + (c2.jongOverride || c2.jongStr));
    }
    return out;
  }

  // ---------- 주소 로마자 변환 (참고용 근사: 국립국어원 표기법 + 도로명 접미사) ----------
  var ADDR_CITY = { '서울': 'Seoul', '부산': 'Busan', '대구': 'Daegu', '인천': 'Incheon', '광주': 'Gwangju', '대전': 'Daejeon', '울산': 'Ulsan', '세종': 'Sejong' };
  var ADDR_PROV = { '경기': 'Gyeonggi-do', '충북': 'Chungcheongbuk-do', '충남': 'Chungcheongnam-do', '전남': 'Jeollanam-do', '경북': 'Gyeongsangbuk-do', '경남': 'Gyeongsangnam-do' };
  // 긴 접미사 먼저. [한글접미사, 영문, 도시형(접미사 없이 도시명만)]
  var ADDR_SUF = [
    ['특별자치도', '-do'], ['특별자치시', '-si'], ['광역시', '-si', true], ['특별시', '-si', true],
    ['대로', '-daero'], ['로', '-ro'], ['길', '-gil'],
    ['도', '-do'], ['시', '-si'], ['군', '-gun'], ['구', '-gu'],
    ['읍', '-eup'], ['면', '-myeon'], ['동', '-dong'], ['리', '-ri'], ['가', '-ga'],
  ];
  // 외래어 도로명: 소리대로 옮기지 않고 원어 표기를 쓰는 대표 사례 (도로명 앞부분 일치)
  var ADDR_LOAN = [['월드컵', 'World Cup '], ['올림픽', 'Olympic '], ['디지털', 'Digital '], ['테헤란', 'Teheran '], ['센텀', 'Centum '], ['테크노', 'Techno ']];
  // 도로명 앞부분(로·길 앞) 변환. 접미사와의 경계에서는 음운변화를 넘기지 않는다(종로 -> Jong-ro).
  function roadBase(base) {
    for (var i = 0; i < ADDR_LOAN.length; i++) {
      var k = ADDR_LOAN[i][0];
      if (base.indexOf(k) === 0) {
        var rest = base.slice(k.length);
        return (ADDR_LOAN[i][1] + (rest ? romanizeAddrWord(rest) : '')).trim();
      }
    }
    return cap(romanizeAddrWord(base));
  }
  // 도로명 토큰: 테헤란로, 세종대로, 테헤란로10길, 중앙로1275번길, 강남대로94길
  var ROAD_RE = /^(.+?)(대로|로|길)(?:(\d+)(번길|길))?$/;
  function roadToken(tok) {
    var m = tok.match(ROAD_RE);
    if (!m || /\d/.test(m[1])) return null;
    var main = roadBase(m[1]) + (m[2] === '대로' ? '-daero' : (m[2] === '로' ? '-ro' : '-gil'));
    if (m[3]) main += ' ' + m[3] + (m[4] === '번길' ? 'beon-gil' : '-gil');
    return main;
  }
  // 지번주소 'N가'는 숫자 뒤에 한자어 읽기를 붙인다 (을지로2가 -> Euljiro 2(i)-ga, 효자동3가 -> Hyoja-dong 3(sam)-ga)
  var SINO = ['', 'il', 'i', 'sam', 'sa', 'o', 'yuk', 'chil', 'pal', 'gu'];
  function sinoNum(n) {
    n = +n; if (!(n > 0 && n < 100)) return '';
    var t = (n / 10) | 0, o = n % 10;
    return (t ? (t > 1 ? SINO[t] : '') + 'sip' : '') + SINO[o];
  }
  function addrToken(tok) {
    if (/^[0-9][0-9\-]*$/.test(tok)) return { num: true, text: tok };
    var ug = tok.match(/^지하(\d[\d\-]*)$/);                // 지하 건물번호: 지하53 -> B53
    if (ug) return { num: true, text: 'B' + ug[1] };
    var ga = tok.match(/^(.+?)(\d+)가$/);
    if (ga && sinoNum(ga[2])) {
      var gb = /동$/.test(ga[1]) && ga[1].length > 1 ? cap(romanizeAddrWord(ga[1].slice(0, -1))) + '-dong' : cap(romanizeAddrWord(ga[1]));
      return { text: gb + ' ' + ga[2] + '(' + sinoNum(ga[2]) + ')-ga' };
    }
    var sub = tok.match(/^(\d+)(번길|길)$/);              // 띄어 쓴 '10길', '1275번길'
    if (sub) return { sub: true, text: sub[1] + (sub[2] === '번길' ? 'beon-gil' : '-gil') };
    for (var i = 0; i < ADDR_SUF.length; i++) {
      var suf = ADDR_SUF[i][0];
      if (tok.length > suf.length && tok.slice(-suf.length) === suf) {
        var base = tok.slice(0, tok.length - suf.length);
        if (ADDR_SUF[i][2] && ADDR_CITY[base]) return { text: ADDR_CITY[base] };   // 서울특별시 → Seoul
        if (suf === '대로' || suf === '로' || suf === '길') { var rt = roadToken(tok); if (rt) return { road: true, text: rt }; }
        var baseR = ADDR_CITY[base] || cap(romanizeAddrWord(base));
        return { text: baseR + ADDR_SUF[i][1] };
      }
    }
    var rt2 = roadToken(tok);
    if (rt2) return { road: true, text: rt2 };
    if (ADDR_CITY[tok]) return { text: ADDR_CITY[tok] };
    if (ADDR_PROV[tok]) return { text: ADDR_PROV[tok] };
    return { text: cap(romanizeAddrWord(tok)) };
  }
  var BLDG_SUF = [['아파트', 'Apt.'], ['오피스텔', 'Officetel'], ['빌라', 'Villa'], ['맨션', 'Mansion'], ['타워', 'Tower'], ['빌딩', 'Bldg.'], ['하우스', 'House'], ['레지던스', 'Residence'], ['오피스', 'Office'], ['센터', 'Center'], ['파크', 'Park'], ['캐슬', 'Castle'], ['힐스', 'Hills'], ['팰리스', 'Palace'], ['시티', 'City'], ['프라자', 'Plaza'], ['플라자', 'Plaza']];
  // 건물명 속 외래어(두 글자 이상만: 한 글자는 한국어 이름과 겹친다). 건물 종류 단어도 이름 안에서는 같은 사전으로 읽는다.
  var BLDG_LOAN = BLDG_SUF.concat([['센트럴', 'Central'], ['센텀', 'Centum'], ['그린', 'Green'], ['디지털', 'Digital'], ['미디어', 'Media'], ['하이츠', 'Heights'], ['월드컵', 'World Cup'], ['올림픽', 'Olympic'], ['테크노', 'Techno'], ['스카이', 'Sky'], ['트윈', 'Twin'], ['리버', 'River'], ['스퀘어', 'Square'], ['밸리', 'Valley']]);
  // 한글 덩어리 하나를 끝에서부터, 남은 앞부분은 앞에서부터 외래어 사전으로 떼어 낸다.
  // 행복빌라 -> Haengbok Villa, 동탄역센트럴파크 -> Dongtanyeok Central Park, 디지털미디어시티 -> Digital Media City
  function bldgHangul(h) {
    var tail = [], head = [], k, w, hit;
    do {
      hit = false;
      for (k = 0; k < BLDG_LOAN.length; k++) { w = BLDG_LOAN[k][0]; if (h.length >= w.length && h.slice(-w.length) === w) { tail.unshift(BLDG_LOAN[k][1]); h = h.slice(0, -w.length); hit = true; break; } }
    } while (hit && h);
    do {
      hit = false;
      for (k = 0; k < BLDG_LOAN.length; k++) { w = BLDG_LOAN[k][0]; if (h.length >= w.length && h.indexOf(w) === 0) { head.push(BLDG_LOAN[k][1]); h = h.slice(w.length); hit = true; break; } }
    } while (hit && h);
    // 띄어 쓰는 곳은 영어 단어 앞뒤뿐. 나머지(숫자·○○·영문과 붙은 소리 표기)는 예전처럼 붙여 둔다 (e편한세상2차아파트 -> Epyeonhansesang2cha Apt.)
    return (head.length ? ' ' + head.join(' ') + ' ' + cap(romanizeAddrWord(h)) : romanizeAddrWord(h)) + (tail.length ? ' ' + tail.join(' ') : '');
  }
  function bldgName(x) {
    return cap(x.replace(/[가-힣]+/g, bldgHangul).replace(/\s+/g, ' ').trim());
  }
  // 상세주소(동·층·호 등) 한 덩어리 변환. 공식 영문 규칙이 없어 한글 구조를 그대로 옮긴다.
  function detailToken(tok) {
    var m;
    if ((m = tok.match(/^(?:지하|B)(\d+)층?$/i))) return 'B' + m[1] + 'F';
    if ((m = tok.match(/^(\d+)층$/))) return m[1] + 'F';
    if ((m = tok.match(/^(?:지하|B)(\d+)호$/i))) return 'B' + m[1] + '-ho';   // 지하 호수: B01호·지하1호 -> B01-ho, B1-ho
    if ((m = tok.match(/^([0-9A-Za-z]+)호$/))) return m[1].toUpperCase() + '-ho';
    if ((m = tok.match(/^([0-9A-Za-z]+)동$/))) return m[1] + '-dong';
    if ((m = tok.match(/^(\d+)(?:번지)?$/))) return m[1];
    // 건물 종류로 끝나는 이름은 외래어를 영어 단어로 쓴다 (행복빌라 -> Haengbok Villa, ○○오피스텔 -> ○○ Officetel)
    for (var b = 0; b < BLDG_SUF.length; b++) {
      var bs = BLDG_SUF[b][0];
      if (tok.length >= bs.length && tok.slice(-bs.length) === bs) return bldgName(tok);
    }
    if ((m = tok.match(/^(.+)(동|가|리)$/))) return cap(romanizeAddrWord(m[1])) + '-' + { '동': 'dong', '가': 'ga', '리': 'ri' }[m[2]];
    return cap(romanizeAddrWord(tok));
  }
  function detailPart(s) {
    // '지하 1층', '101 동' 같이 띄어 쓴 경우를 붙여서 읽는다
    var toks = s.replace(/지하\s+(\d)/g, '지하$1').replace(/(\d)\s+(동|층|호)(?![가-힣])/g, '$1$2').split(/\s+/).filter(Boolean);
    // 동·층·호(숫자 단위)를 앞에, 건물명 등 나머지는 쉼표 뒤에 둔다 (21F, Gangnam ...)
    var units = [], names = [];
    toks.forEach(function (t) {
      var r = detailToken(t);
      (/^(B?\d+F|[0-9A-Za-z]+-(dong|ho)|\d+)$/.test(r) ? units : names).push(r);
    });
    return units.join(' ') + (names.length ? (units.length ? ', ' : '') + names.join(' ') : '');
  }
  // 반환: { main, alt } (alt = 동·호를 #101-1001 형태로 줄인 표기, 없으면 '')
  function romanizeAddressFull(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (!s) return { main: '', alt: '' };
    // ① 괄호 안 참고항목(법정동·건물명) 분리
    var refs = [];
    s = s.replace(/[(（]([^)）]*)[)）]/g, function (_, x) { refs.push(x.trim()); return ' '; }).replace(/[()（）]/g, ' ');
    // ② 건물번호 바로 뒤 쉼표 기준: 앞=도로명+건물번호, 뒤=상세주소.
    //    '서울특별시, 강남구, 테헤란로 152'처럼 단위 사이 쉼표는 구분자로 보지 않는다.
    s = s.replace(/지하\s+(\d)/g, '지하$1');
    var bm = s.match(/^(.*?\s(?:지하)?[0-9][0-9\-]*)\s*[,，](.*)$/);
    var head = (bm ? bm[1] : s).replace(/[,，]/g, ' ').replace(/\s+/g, ' ').trim();
    var detail = (bm ? bm[2].replace(/[,，]/g, ' ') : '').trim();
    // 쉼표 없이 '152 2층'처럼 이어 쓴 상세주소도 떼어 낸다
    var dm = head.match(/^(.*?\s(?:지하)?[0-9][0-9\-]*)\s+((?:지하\s*)?\d+\s*(?:동|층|호)(?:\s.*)?|.*\d+\s*호.*)$/);
    if (dm) { head = dm[1]; detail = (dm[2] + ' ' + detail).trim(); }
    var parts = [];
    head.split(' ').filter(Boolean).forEach(function (tok) {
      var r = addrToken(tok);
      var last = parts[parts.length - 1];
      if (r.sub && last && last.road) last.text += ' ' + r.text;                 // 중앙로 1275번길 -> Jungang-ro 1275beon-gil
      else if (r.num && last) last.text = r.text + ' ' + last.text;              // 번호는 도로명 앞으로
      else parts.push(r);
    });
    var core = parts.map(function (p) { return p.text; }).reverse().join(', ');
    var d = detail ? detailPart(detail) : '';
    var refTxt = refs.filter(Boolean).map(function (x) { return x.split(/[,，\s]+/).filter(Boolean).map(detailToken).join(', '); }).join(', ');
    function build(det) { return (det ? det + ', ' : '') + core + (refTxt ? ' (' + refTxt + ')' : ''); }
    var alt = '';
    var dh = d.match(/^(\S+)-dong (\d+)-ho$/);
    if (dh) alt = build('#' + dh[1] + '-' + dh[2]);
    else if (/^[0-9A-Za-z]+-ho$/.test(d)) alt = build('#' + d.replace('-ho', ''));
    return { main: build(d), alt: alt };
  }
  function romanizeAddress(s) { return romanizeAddressFull(s).main; }

  // ---------- 공통 유틸 ----------
  // PDF 도구 4종(합치기·나누기·워터마크·회전) 공통 라이브러리.
  // pdf-lib 원판(1.17.1)은 암호화된 PDF를 해독하지 못해, 열기 암호 없이 인쇄·편집만 막은 PDF도 결과가 깨졌다.
  // @cantoo/pdf-lib는 같은 API에 해독이 들어 있어 이런 파일을 password: '' 로 정상 처리한다(열기 암호 파일은 여전히 거부).
  var PDFLIB_URL = 'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js';
  function isPdfFile(f) { return !!f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)); }
  // PDF를 열지 못했을 때 사용자에게 보여 줄 이유
  function pdfOpenErr(e) {
    var m = String((e && e.message) || e || '');
    if (/PASSWORD/.test(m)) return '열기 암호가 걸린 PDF는 열 수 없습니다. 암호를 아는 경우 PDF 뷰어에서 암호를 푼 사본으로 저장한 뒤 다시 올려 주세요.';
    // 해독 안 된 채 열린 경우(안전장치). 열기 암호 문제가 아니므로 다른 안내
    if (/UNDECRYPTED/.test(m)) return '암호화된 PDF를 풀지 못했습니다. PDF 뷰어에서 다른 이름으로 저장한 사본을 올려 주세요.';
    return 'PDF를 열 수 없습니다. 파일이 손상되었거나 PDF가 아닐 수 있습니다.';
  }
  var NOT_PDF_MSG = 'PDF 파일만 올릴 수 있습니다. 사진(JPG·PNG)은 "이미지 PDF 변환"(formda.kr/tools/image-to-pdf)에서 PDF로 만든 뒤 사용하세요.';
  function comma(n) { return Number(n).toLocaleString('ko-KR'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // ---------- GA4 유틸 전환 측정 ----------
  // 문서 도구(app.js)는 download_pdf·create를 쏘지만 유틸 엔진은 지금까지 이벤트가 없어
  // 유입의 21%(증명사진·PDF 유틸 등)가 측정 밖이었다. 파일이 실제로 나가는 지점에서만 발사한다.
  // track.js 미로드·gtag 미설정이면 조용히 무시된다(스캐폴딩 안전).
  // 11/30: PDF·사진 도구는 저장해도 아무 표시가 없어(특히 휴대폰) 받아졌는지 알기 어려웠다 → 성공 시 버튼에 잠깐 완료 표시
  // 쪽 번호 입력('1-3, 5') → 0부터 시작하는 쪽 번호 배열. PDF 나누기·회전이 같이 쓴다
  function parsePageRanges(str, max) {
    var out = [], seen = {};
    String(str).split(',').forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      if (m) {
        var a = +m[1], b = +m[2]; if (a > b) { var t = a; a = b; b = t; }
        // b가 비정상적으로 큰 값(오타 등)이어도 실제 페이지 수(max)를 넘어서는 순회하지 않도록 상한을 건다.
        for (var p = Math.max(a, 1); p <= b && p <= max; p++) { if (!seen[p]) { seen[p] = 1; out.push(p - 1); } }
      } else if (/^\d+$/.test(part)) {
        var n = +part; if (n >= 1 && n <= max && !seen[n]) { seen[n] = 1; out.push(n - 1); }
      }
    });
    return out;
  }

  // 원래 버튼 이름은 처음 한 번 data-label에 저장해 둔다. 완료 표시 중에 다시 누르면 그때 글자('✓ 저장했어요')가
  // label로 넘어와 버튼이 그 글자로 굳던 문제(11/30 재검증)를 막는다.
  function doneBtn(btn, label, ok) {
    if (!btn.getAttribute('data-label')) btn.setAttribute('data-label', label);
    var orig = btn.getAttribute('data-label');
    clearTimeout(btn._doneT); btn.classList.remove('is-done');
    if (!ok) { btn.textContent = orig; return; }
    btn.textContent = '✓ 저장했어요'; btn.classList.add('is-done');
    btn._doneT = setTimeout(function () { btn.textContent = orig; btn.classList.remove('is-done'); }, 2500);
  }
  function trackUtil(event, params) {
    try {
      var t = root.FORMDA_TEXT_TOOL || {};
      var F = root.Formda;
      if (F && F.track) F.track(event, Object.assign({ tool: t.slug || '', kind: t.kind || '' }, params || {}));
    } catch (e) {}
  }

  function copy(str, btn) {
    trackUtil('copy_util', { len: String(str || '').length });
    function done() { if (!btn) return; var t = btn.textContent; btn.textContent = '복사됨'; btn.classList.add('done'); setTimeout(function () { btn.textContent = t; btn.classList.remove('done'); }, 1200); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(str).then(done, function () {});
    else { var ta = document.createElement('textarea'); ta.value = str; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done(); }
  }
  function bindCopy(scope) {
    Array.prototype.forEach.call(scope.querySelectorAll('[data-copy]'), function (b) {
      b.addEventListener('click', function () { copy(b.getAttribute('data-copy'), b); });
    });
  }
  function resultRow(label, value, alts) {
    var altHtml = (alts && alts.length) ? '<div class="tt-alts">다른 표기: ' + alts.map(esc).join(', ') + '</div>' : '';
    return '<div class="tt-row"><div class="tt-row-label">' + esc(label) + '</div>' +
      '<div class="tt-row-main"><span class="tt-val">' + esc(value) + '</span>' +
      '<button class="tt-copy" data-copy="' + esc(value) + '">복사</button></div>' + altHtml + '</div>';
  }
  function resultRowBig(label, value) {
    return '<div class="tt-row big"><div class="tt-row-label">' + esc(label) + '</div>' +
      '<div class="tt-row-main"><span class="tt-val">' + esc(value) + '</span>' +
      '<button class="tt-copy" data-copy="' + esc(value) + '">복사</button></div></div>';
  }

  // ---------- 도구별 렌더 ----------
  var TOOLS = {
    // 글자수 세기
    count: function (host, sample) {
      host.innerHTML =
        '<div class="tt-wrap split">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">텍스트 입력</span>' +
              '<div class="tt-actions"><button class="mini-btn" data-act="sample">샘플</button><button class="mini-btn danger" data-act="clear">비우기</button></div></div>' +
            '<textarea id="ttIn" class="tt-input" placeholder="여기에 글을 입력하거나 붙여넣으면 글자수가 실시간으로 계산됩니다."></textarea>' +
          '</div>' +
          '<div class="tt-side"><div class="tt-stats" id="ttStats"></div></div>' +
        '</div>';
      var ta = host.querySelector('#ttIn');
      // 결합 이모지(가족·국기·피부톤 등 ZWJ/서로게이트 결합)를 화면에 보이는 글자 1개로 세기 위해
      // 가능하면 Intl.Segmenter(자소 단위)를 쓰고, 미지원 브라우저는 코드포인트 단위로 대체한다.
      var segmenter = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
      function graphemeLen(str) {
        if (!str) return 0;
        if (segmenter) { var n = 0; for (var it = segmenter.segment(str)[Symbol.iterator](); ;) { var r = it.next(); if (r.done) break; n++; } return n; }
        return Array.from(str).length;
      }
      function render() {
        var s = ta.value;
        var withSp = graphemeLen(s);
        var noSp = graphemeLen(s.replace(/\s/g, ''));
        var lines = s.length ? s.split(/\r\n|\r|\n/).length : 0;
        var words = s.trim() ? s.trim().split(/\s+/).length : 0;
        var bytes = (typeof Blob !== 'undefined') ? new Blob([s]).size : unescape(encodeURIComponent(s)).length;
        var won = Math.ceil(withSp / 200);
        var stats = [
          ['글자수 (공백 포함)', comma(withSp), true],
          ['글자수 (공백 제외)', comma(noSp)],
          ['공백 수', comma(withSp - noSp)],
          ['단어 수', comma(words)],
          ['줄 수', comma(lines)],
          ['바이트 (UTF-8)', comma(bytes)],
          ['원고지 (200자)', comma(won) + '매'],
        ];
        host.querySelector('#ttStats').innerHTML = stats.map(function (x) {
          return '<div class="tt-stat' + (x[2] ? ' main' : '') + '"><span class="num">' + x[1] + '</span><span class="lbl">' + x[0] + '</span></div>';
        }).join('');
      }
      ta.addEventListener('input', render);
      host.querySelector('[data-act=sample]').addEventListener('click', function () { ta.value = sample.text || ''; render(); ta.focus(); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { ta.value = ''; render(); ta.focus(); });
      render();
    },

    // 영문이름 변환
    'roman-name': function (host, sample) {
      host.innerHTML =
        '<div class="tt-wrap stack">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">한글 이름</span>' +
              '<div class="tt-actions"><button class="mini-btn" data-act="sample">샘플</button><button class="mini-btn danger" data-act="clear">비우기</button></div></div>' +
            '<div class="tt-name-grid">' +
              '<div class="tt-field"><label>성</label><input id="ttSur" placeholder="홍" maxlength="2" autocomplete="off"></div>' +
              '<div class="tt-field"><label>이름</label><input id="ttGiv" placeholder="길동" maxlength="6" autocomplete="off"></div>' +
            '</div>' +
            '<p class="tt-hint">국립국어원 로마자 표기법 기준이며, 성씨는 여권에서 널리 쓰이는 관용 표기를 우선 보여줍니다. 여권은 여권법 시행규칙 제2조의2에 따라 한글 성명을 음절 단위로 옮겨 적고, 관용 표기를 쓸 수 있는지는 발급 기관에서 확인해야 합니다.</p>' +
          '</div>' +
          '<div class="tt-side"><div class="tt-out" id="ttOut"></div></div>' +
        '</div>';
      var out = host.querySelector('#ttOut');
      var sur = host.querySelector('#ttSur'), giv = host.querySelector('#ttGiv');
      function render() {
        var sv = sur.value.trim(), gv = giv.value.trim();
        if (!sv && !gv) { out.innerHTML = '<div class="tt-empty">성과 이름을 입력하면 여권용 로마자 표기가 나옵니다.</div>'; return; }
        var sm = surname(sv);
        var syl = syllables(gv);
        var joined = cap(syl.join(''));
        var hyphen = syl.map(function (x, i) { return i === 0 ? cap(x) : x; }).join('-');
        var spaced = syl.map(cap).join(' ');
        var rows = [];
        if (sv) rows.push(resultRow('성', sm.main, sm.alts));
        if (gv) rows.push(resultRow('이름', joined, [hyphen, spaced].filter(function (x) { return x && x !== joined; })));
        var full1 = (sm.main + ' ' + joined).trim();
        var full2 = (joined + ' ' + sm.main).trim();
        if (sv && gv) { rows.push(resultRowBig('여권·공식 (성 이름)', full1)); rows.push(resultRowBig('영어식 (이름 성)', full2)); }
        out.innerHTML = rows.join('');
        bindCopy(out);
      }
      sur.addEventListener('input', render); giv.addEventListener('input', render);
      host.querySelector('[data-act=sample]').addEventListener('click', function () { sur.value = sample.surname || '홍'; giv.value = sample.given || '길동'; render(); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { sur.value = ''; giv.value = ''; render(); sur.focus(); });
      render();
    },

    // 주소 영문 변환
    'roman-addr': function (host, sample) {
      host.innerHTML =
        '<div class="tt-wrap stack">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">한글 주소 (도로명)</span>' +
              '<div class="tt-actions"><button class="mini-btn" data-act="sample">샘플</button><button class="mini-btn danger" data-act="clear">비우기</button></div></div>' +
            '<textarea id="ttIn" class="tt-input short" placeholder="예: 서울특별시 강남구 테헤란로 152"></textarea>' +
            '<p class="tt-hint">국립국어원 표기법과 도로명주소 접미사(-ro, -gil, -gu 등)를 적용한 참고용 변환입니다. 쉼표 뒤 동·층·호는 101-dong 1001-ho, 2F처럼 옮기고 괄호 속 동 이름은 끝에 붙입니다. 건물명과 외래어 도로명은 주소정보누리집(juso.go.kr) 영문 검색으로 최종 확인하세요.</p>' +
          '</div>' +
          '<div class="tt-side"><div class="tt-out" id="ttOut"></div></div>' +
        '</div>';
      var ta = host.querySelector('#ttIn'), out = host.querySelector('#ttOut');
      function render() {
        var v = ta.value.trim();
        if (!v) { out.innerHTML = '<div class="tt-empty">한글 주소를 입력하면 영문 표기가 나옵니다.</div>'; return; }
        var r = romanizeAddressFull(v.replace(/\n/g, ' '));
        out.innerHTML = resultRow('영문 주소', r.main, r.alt ? [r.alt] : []);
        bindCopy(out);
      }
      ta.addEventListener('input', render);
      host.querySelector('[data-act=sample]').addEventListener('click', function () { ta.value = sample.text || '서울특별시 강남구 테헤란로 152'; render(); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { ta.value = ''; render(); ta.focus(); });
      render();
    },

    // QR코드 생성 (qrcodejs 라이브러리 사용, QR 페이지에서만 로드)
    qr: function (host, sample) {
      host.innerHTML =
        '<div class="tt-wrap stack">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">URL 또는 텍스트</span>' +
              '<div class="tt-actions"><button class="mini-btn" data-act="sample">샘플</button><button class="mini-btn danger" data-act="clear">비우기</button></div></div>' +
            '<textarea id="ttIn" class="tt-input short" placeholder="https://... 또는 담을 텍스트를 입력하세요."></textarea>' +
            '<div class="tt-opt-row" style="margin-top:12px">' +
              '<label class="tt-chip"><input type="radio" name="qrsize" value="200">작게</label>' +
              '<label class="tt-chip"><input type="radio" name="qrsize" value="280" checked>보통</label>' +
              '<label class="tt-chip"><input type="radio" name="qrsize" value="400">크게</label>' +
            '</div>' +
            '<p class="tt-hint">생성된 QR은 정적 코드라 만료되지 않습니다. PNG로 저장해 인쇄물·화면 어디에나 쓸 수 있습니다.</p>' +
          '</div>' +
          '<div class="tt-side">' +
            '<div class="qr-out" id="qrOut"></div>' +
            '<button class="mini-btn qr-dl" id="qrDl" data-act="download" style="display:none">PNG 저장</button>' +
          '</div>' +
        '</div>';
      var ta = host.querySelector('#ttIn'), out = host.querySelector('#qrOut'), dl = host.querySelector('#qrDl');
      var qrInst = null;
      function render() {
        out.innerHTML = '';
        qrInst = null;
        var v = ta.value.trim();
        if (!v) { dl.style.display = 'none'; out.innerHTML = '<div class="tt-empty">URL이나 텍스트를 입력하면 QR코드가 생성됩니다.</div>'; return; }
        if (typeof QRCode === 'undefined') { out.innerHTML = '<div class="tt-empty">QR 생성기를 불러오는 중입니다. 잠시 후 다시 시도하세요.</div>'; return; }
        var size = +(((host.querySelector('input[name=qrsize]:checked')) || {}).value) || 280;
        // UTF-8 바이트 길이 (한글 3바이트). 보정레벨 M 기준 약 2,300바이트가 한계 → 넘으면 라이브러리가 에러
        var bytes = (typeof Blob !== 'undefined') ? new Blob([v]).size : v.length;
        // qrcodejs 1.0.0은 서로게이트 쌍(대부분의 이모지 등 BMP 밖 문자)을 UTF-8로 잘못 인코딩해
        // 스캔 시 글자가 깨질 수 있다. 라이브러리를 직접 고칠 수 없으니 사전에 감지해 경고만 표시한다.
        var hasAstral = /[\uD800-\uDBFF][\uDC00-\uDFFF]/.test(v);
        try {
          qrInst = new QRCode(out, { text: v, width: size, height: size, colorDark: '#111111', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
          dl.style.display = '';
          if (hasAstral) {
            var warn = document.createElement('div');
            warn.className = 'tt-hint';
            warn.style.color = '#b45309';
            warn.textContent = '⚠ 이모지 등 일부 문자는 QR코드에서 깨져 보일 수 있습니다. 스캔이 안 되면 이모지를 빼고 다시 생성해 보세요.';
            out.parentNode.insertBefore(warn, out.nextSibling);
          }
        } catch (e) {
          out.innerHTML = '<div class="tt-empty">내용이 너무 깁니다 (' + bytes.toLocaleString('ko-KR') + '바이트). QR코드 용량을 넘었으니 글자 수를 줄여 주세요. 긴 내용은 링크로 만들어 그 주소를 넣는 것이 좋습니다.</div>';
          dl.style.display = 'none';
        }
      }
      ta.addEventListener('input', render);
      Array.prototype.forEach.call(host.querySelectorAll('input[name=qrsize]'), function (el) { el.addEventListener('change', render); });
      host.querySelector('[data-act=sample]').addEventListener('click', function () { ta.value = sample.text || 'https://formda.kr'; render(); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { ta.value = ''; render(); ta.focus(); });
      dl.addEventListener('click', function () {
        // 라이브러리 캔버스는 여백 없이 코드만 그려져 판독기가 못 읽는 경우가 있다.
        // 표준 권장 여백(quiet zone) 4모듈을 흰색으로 둘러 새 캔버스에 옮겨 저장한다.
        var c = out.querySelector('canvas');
        var url = '';
        if (c && c.width) {
          var mods = (qrInst && qrInst._oQRCode && qrInst._oQRCode.getModuleCount) ? qrInst._oQRCode.getModuleCount() : 25;
          var pad = Math.ceil(c.width / mods * 4);
          var o = document.createElement('canvas');
          o.width = c.width + pad * 2; o.height = c.height + pad * 2;
          var g = o.getContext('2d');
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, o.width, o.height);
          g.imageSmoothingEnabled = false;
          g.drawImage(c, pad, pad);
          url = o.toDataURL('image/png');
        } else {
          url = (out.querySelector('img') || {}).src;
        }
        if (!url) return;
        var a = document.createElement('a'); a.href = url; a.download = 'qrcode.png';
        trackUtil('download_util', { format: 'png' });
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        doneBtn(dl, dl.textContent, true);   // 저장 완료 표시(다른 PDF·사진 도구와 같게)
      });
      // 라이브러리가 늦게 로드될 수 있어 한 번 더 시도
      if (typeof QRCode === 'undefined') window.addEventListener('load', render);
      render();
    },

    // 텍스트 정렬·정리
    align: function (host, sample) {
      host.innerHTML =
        '<div class="tt-wrap tt-align">' +
          '<div class="tt-bar"><span class="tt-bar-label">텍스트 정렬·정리</span>' +
            '<div class="tt-actions"><button class="mini-btn" data-act="sample">샘플</button><button class="mini-btn danger" data-act="clear">비우기</button></div></div>' +
          '<div class="tt-opts-bar">' +
            '<div class="tt-opt-row">' +
              '<label class="tt-chip"><input type="radio" name="ttsort" value="none" checked>정렬 안 함</label>' +
              '<label class="tt-chip"><input type="radio" name="ttsort" value="asc">오름차순</label>' +
              '<label class="tt-chip"><input type="radio" name="ttsort" value="desc">내림차순</label>' +
            '</div>' +
            '<div class="tt-opt-checks">' +
              '<label class="tt-chk"><input type="checkbox" data-op="trim">앞뒤 공백 제거</label>' +
              '<label class="tt-chk"><input type="checkbox" data-op="blank">빈 줄 제거</label>' +
              '<label class="tt-chk"><input type="checkbox" data-op="dedup">중복 줄 제거</label>' +
              '<label class="tt-chk"><input type="checkbox" data-op="number">줄 번호 매기기</label>' +
            '</div>' +
          '</div>' +
          '<div class="tt-align-cols">' +
            '<div class="tt-col">' +
              '<div class="tt-bar sub"><span class="tt-bar-label">입력 (줄 단위)</span></div>' +
              '<textarea id="ttIn" class="tt-input" placeholder="한 줄에 하나씩 입력하세요."></textarea>' +
            '</div>' +
            '<div class="tt-col">' +
              '<div class="tt-bar sub"><span class="tt-bar-label">결과 <span id="ttCnt" class="tt-cnt"></span></span><button class="mini-btn" data-act="copy">복사</button></div>' +
              '<textarea id="ttOut" class="tt-input tt-output" readonly placeholder="결과가 여기에 표시됩니다."></textarea>' +
            '</div>' +
          '</div>' +
        '</div>';
      var ta = host.querySelector('#ttIn'), out = host.querySelector('#ttOut');
      function op(name) { var el = host.querySelector('[data-op=' + name + ']'); return el && el.checked; }
      function render() {
        // 빈 입력은 0줄, 끝의 줄바꿈 하나는 줄로 치지 않는다(붙여넣기 끝 줄바꿈 때문에 1줄 더 세고 빈 줄에 번호가 붙던 문제, 11/30)
        var lines = ta.value === '' ? [] : ta.value.split(/\r\n|\r|\n/);
        if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
        if (op('trim')) lines = lines.map(function (l) { return l.trim(); });
        if (op('blank')) lines = lines.filter(function (l) { return l.trim() !== ''; });
        if (op('dedup')) { var seen = Object.create(null); lines = lines.filter(function (l) { if (seen[l]) return false; seen[l] = 1; return true; }); }
        var sort = (host.querySelector('input[name=ttsort]:checked') || {}).value;
        if (sort === 'asc') lines.sort(function (a, b) { return a.localeCompare(b, 'ko'); });
        else if (sort === 'desc') lines.sort(function (a, b) { return b.localeCompare(a, 'ko'); });
        if (op('number')) { var w = String(lines.length).length; lines = lines.map(function (l, i) { return (i + 1 + '.').padEnd(w + 1) + ' ' + l; }); }
        out.value = lines.join('\n');
        host.querySelector('#ttCnt').textContent = lines.length ? '(' + lines.length + '줄)' : '';
      }
      ta.addEventListener('input', render);
      Array.prototype.forEach.call(host.querySelectorAll('.tt-opts-bar input'), function (el) { el.addEventListener('change', render); });
      host.querySelector('[data-act=sample]').addEventListener('click', function () { ta.value = sample.text || ''; render(); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { ta.value = ''; render(); ta.focus(); });
      host.querySelector('[data-act=copy]').addEventListener('click', function (e) { copy(out.value, e.currentTarget); });
      render();
    },

    // 이미지 → PDF (여러 장을 한 PDF로. 전부 브라우저에서 처리, 서버 전송 없음)
    'img2pdf': function (host) {
      host.innerHTML =
        '<div class="tt-wrap stack i2p">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">이미지 추가 <span id="i2pCnt" class="tt-cnt"></span></span>' +
              '<div class="tt-actions"><button class="mini-btn danger" data-act="clear">모두 지우기</button></div></div>' +
            '<div class="i2p-drop" id="i2pDrop" tabindex="0" role="button" aria-label="이미지 선택">' +
              '<input type="file" id="i2pFile" accept="image/*" multiple hidden>' +
              '<svg class="i2p-drop-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>' +
              '<p class="i2p-drop-t">이미지를 끌어다 놓거나 <b>클릭해서 선택</b></p>' +
              '<p class="i2p-drop-s">JPG · PNG · WEBP · GIF · 여러 장 한 번에 · 순서 변경 가능</p>' +
            '</div>' +
            '<div class="i2p-grid" id="i2pGrid"></div>' +
          '</div>' +
          '<div class="tt-side">' +
            '<div class="i2p-opts">' +
              '<div class="i2p-opt"><div class="i2p-opt-h">페이지 크기</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="i2psize" value="a4" checked>A4</label>' +
                '<label class="tt-chip"><input type="radio" name="i2psize" value="letter">Letter</label>' +
                '<label class="tt-chip"><input type="radio" name="i2psize" value="fit">이미지 원본</label>' +
              '</div></div>' +
              '<div class="i2p-opt" id="i2pOriWrap"><div class="i2p-opt-h">방향</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="i2pori" value="auto" checked>자동</label>' +
                '<label class="tt-chip"><input type="radio" name="i2pori" value="p">세로</label>' +
                '<label class="tt-chip"><input type="radio" name="i2pori" value="l">가로</label>' +
              '</div></div>' +
              '<div class="i2p-opt" id="i2pMarWrap"><div class="i2p-opt-h">여백</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="i2pmar" value="0">없음</label>' +
                '<label class="tt-chip"><input type="radio" name="i2pmar" value="10" checked>좁게</label>' +
                '<label class="tt-chip"><input type="radio" name="i2pmar" value="20">넓게</label>' +
              '</div></div>' +
            '</div>' +
            '<button class="mini-btn i2p-make" id="i2pMake" disabled>PDF 만들기</button>' +
            '<p class="tt-hint">여러 장을 추가한 순서대로 한 개의 PDF로 합쳐집니다. 변환은 모두 사용자 브라우저에서 이루어지며, 이미지를 서버로 전송하거나 저장하지 않습니다.</p>' +
          '</div>' +
        '</div>';

      var entries = [];   // { file, name, url, w, h }
      var grid = host.querySelector('#i2pGrid');
      var drop = host.querySelector('#i2pDrop');
      var fileInput = host.querySelector('#i2pFile');
      var makeBtn = host.querySelector('#i2pMake');
      var cntEl = host.querySelector('#i2pCnt');
      var oriWrap = host.querySelector('#i2pOriWrap');
      var marWrap = host.querySelector('#i2pMarWrap');
      var busy = false;

      function opt(name) { return (host.querySelector('input[name=' + name + ']:checked') || {}).value; }

      function fileToEntry(file) {
        return new Promise(function (resolve) {
          var url = URL.createObjectURL(file);
          var img = new Image();
          img.onload = function () { resolve({ file: file, name: file.name, url: url, w: img.naturalWidth, h: img.naturalHeight }); };
          img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
          img.src = url;
        });
      }

      function addFiles(list) {
        var arr = Array.prototype.slice.call(list).filter(function (f) {
          return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
        });
        if (!arr.length) return;
        Promise.all(arr.map(fileToEntry)).then(function (res) {
          var skipped = 0;
          res.forEach(function (e) { if (e) entries.push(e); else skipped++; });
          render();
          if (skipped) alert(skipped + '개의 파일은 이미지로 읽을 수 없어 제외했습니다. (지원 형식: JPG, PNG, WEBP, GIF)');
        });
      }

      function render() {
        if (!entries.length) {
          grid.innerHTML = '';
          cntEl.textContent = '';
          makeBtn.disabled = true;
          return;
        }
        var last = entries.length - 1;
        grid.innerHTML = entries.map(function (e, i) {
          return '<div class="i2p-item" data-i="' + i + '">' +
            '<div class="i2p-thumb"><img src="' + e.url + '" alt="" loading="lazy"></div>' +
            '<div class="i2p-item-bar">' +
              '<button class="i2p-mv" data-mv="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="앞으로">◀</button>' +
              '<span class="i2p-idx">' + (i + 1) + '</span>' +
              '<button class="i2p-mv" data-mv="1"' + (i === last ? ' disabled' : '') + ' aria-label="뒤로">▶</button>' +
              '<button class="i2p-del" data-del aria-label="삭제">✕</button>' +
            '</div>' +
          '</div>';
        }).join('');
        cntEl.textContent = '(' + entries.length + '장 · PDF 1개로 합쳐집니다)';
        makeBtn.disabled = false;
      }

      grid.addEventListener('click', function (e) {
        var item = e.target.closest('.i2p-item'); if (!item) return;
        var i = +item.getAttribute('data-i');
        if (e.target.closest('[data-del]')) {
          URL.revokeObjectURL(entries[i].url); entries.splice(i, 1); render();
        } else {
          var mv = e.target.closest('[data-mv]'); if (!mv) return;
          var j = i + (+mv.getAttribute('data-mv'));
          if (j < 0 || j >= entries.length) return;
          var t = entries[i]; entries[i] = entries[j]; entries[j] = t; render();
        }
      });

      // 페이지 크기 = '이미지 원본'이면 방향·여백은 의미가 없으므로 비활성
      function syncOpts() {
        var fit = opt('i2psize') === 'fit';
        [oriWrap, marWrap].forEach(function (w) { w.classList.toggle('off', fit); w.querySelectorAll('input').forEach(function (el) { el.disabled = fit; }); });
      }
      host.querySelectorAll('input[name=i2psize]').forEach(function (el) { el.addEventListener('change', syncOpts); });
      syncOpts();

      // 드래그 앤 드롭 + 클릭 선택
      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      fileInput.addEventListener('change', function () { addFiles(fileInput.files); fileInput.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'dragend'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

      host.querySelector('[data-act=clear]').addEventListener('click', function () {
        entries.forEach(function (e) { URL.revokeObjectURL(e.url); }); entries = []; render();
      });

      // jsPDF는 무겁다(~350KB). 페이지 로드가 아니라 첫 변환 클릭 때 한 번만 지연 로드.
      var jspdfPromise = null;
      function ensureJsPDF() {
        if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
        if (!jspdfPromise) {
          jspdfPromise = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            s.async = true;
            s.onload = resolve;
            s.onerror = function () { jspdfPromise = null; reject(new Error('PDF 라이브러리를 불러오지 못했습니다.')); };
            document.head.appendChild(s);
          });
        }
        return jspdfPromise;
      }

      // 각 이미지를 캔버스로 JPEG 변환(투명 배경은 흰색으로). 형식 호환·용량을 안정화.
      var MAX_SIDE = 2400;
      function toJpeg(entry) {
        return new Promise(function (resolve, reject) {
          var img = new Image();
          img.onload = function () {
            var scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
            var cw = Math.max(1, Math.round(img.naturalWidth * scale));
            var ch = Math.max(1, Math.round(img.naturalHeight * scale));
            var c = document.createElement('canvas'); c.width = cw; c.height = ch;
            var ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
            resolve({ data: c.toDataURL('image/jpeg', 0.92), w: cw, h: ch, nw: img.naturalWidth, nh: img.naturalHeight });
          };
          img.onerror = function () { reject(new Error(entry.name + ' 변환 실패')); };
          img.src = entry.url;
        });
      }

      async function build() {
        if (busy || !entries.length) return;
        busy = true;
        var failed = false, label = makeBtn.textContent;
        makeBtn.textContent = 'PDF 만드는 중...'; makeBtn.disabled = true;
        try {
          await ensureJsPDF();
          var jsPDF = window.jspdf.jsPDF;
          var size = opt('i2psize');
          var ori = opt('i2pori') || 'auto';
          var margin = +(opt('i2pmar') || 0);
          var pdf = null;
          for (var i = 0; i < entries.length; i++) {
            var jp = await toJpeg(entries[i]);
            if (size === 'fit') {
              // 12/22 쪽 = 이미지 비율 그대로. 크기는 원본 픽셀을 96dpi로 본 mm, A4(같은 방향 210×297) 안에 들어가게만 줄인다
              // (예전엔 unit px로 줄인 픽셀 수를 그대로 써서 휴대폰 사진 쪽이 84.7×112.9cm가 됐다). 아주 가는 이미지도 쪽 변은 1mm 이상
              var o = jp.w >= jp.h ? 'l' : 'p';
              var fw = jp.nw * 25.4 / 96, fh = jp.nh * 25.4 / 96, fs = Math.min(1, 297 / Math.max(fw, fh), 210 / Math.min(fw, fh));
              fw = Math.max(1, Math.round(fw * fs * 10) / 10); fh = Math.max(1, Math.round(fh * fs * 10) / 10);
              var fmt = [fw, fh];
              if (!pdf) pdf = new jsPDF({ orientation: o, unit: 'mm', format: fmt });
              else pdf.addPage(fmt, o);
              pdf.addImage(jp.data, 'JPEG', 0, 0, fw, fh, undefined, 'FAST');
            } else {
              var fmtName = size === 'letter' ? 'letter' : 'a4';
              var dim = size === 'letter' ? [215.9, 279.4] : [210, 297]; // mm, 세로 기준
              var po = ori === 'auto' ? (jp.w >= jp.h ? 'l' : 'p') : ori;
              var pw = po === 'l' ? dim[1] : dim[0];
              var ph = po === 'l' ? dim[0] : dim[1];
              if (!pdf) pdf = new jsPDF({ orientation: po, unit: 'mm', format: fmtName });
              else pdf.addPage(fmtName, po);
              var cw2 = Math.max(1, pw - margin * 2), ch2 = Math.max(1, ph - margin * 2);
              var r = Math.min(cw2 / jp.w, ch2 / jp.h); // mm per px (여백 안에 비율 유지 맞춤)
              var iw = jp.w * r, ih = jp.h * r;
              pdf.addImage(jp.data, 'JPEG', (pw - iw) / 2, (ph - ih) / 2, iw, ih, undefined, 'FAST');
            }
          }
          pdf.save('formda-images.pdf');
          trackUtil('download_util', { format: 'pdf' });
        } catch (e) { failed = true;
          alert('PDF 생성 중 오류가 발생했습니다: ' + (e && e.message ? e.message : e));
        } finally {
          doneBtn(makeBtn, label, !failed); makeBtn.disabled = false; busy = false;
        }
      }
      makeBtn.addEventListener('click', build);
      render();
    },

    // PDF 합치기 (여러 PDF를 순서대로 하나로. pdf-lib, 전부 브라우저 처리)
    'pdfmerge': function (host) {
      host.innerHTML =
        '<div class="tt-wrap stack i2p">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">PDF 추가 <span id="pmCnt" class="tt-cnt"></span></span>' +
              '<div class="tt-actions"><button class="mini-btn danger" data-act="clear">모두 지우기</button></div></div>' +
            '<div class="i2p-drop" id="pmDrop" tabindex="0" role="button" aria-label="PDF 선택">' +
              '<input type="file" id="pmFile" accept="application/pdf,.pdf" multiple hidden>' +
              '<svg class="i2p-drop-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>' +
              '<p class="i2p-drop-t">PDF를 끌어다 놓거나 <b>클릭해서 선택</b></p>' +
              '<p class="i2p-drop-s">여러 개 한 번에 · 순서 변경 가능 · 추가한 순서대로 합쳐집니다</p>' +
            '</div>' +
            '<div class="pdf-list" id="pmList"></div>' +
          '</div>' +
          '<div class="tt-side">' +
            '<button class="mini-btn i2p-make" id="pmMake" disabled>PDF 합치기</button>' +
            '<p class="tt-hint">추가한 순서대로 하나의 PDF로 합쳐집니다. 처리는 모두 사용자 브라우저에서 이루어지며, 파일이 서버로 전송되지 않습니다.</p>' +
          '</div>' +
        '</div>';

      var entries = [];   // { file, name, size, pages }
      var list = host.querySelector('#pmList');
      var drop = host.querySelector('#pmDrop');
      var fileInput = host.querySelector('#pmFile');
      var makeBtn = host.querySelector('#pmMake');
      var cntEl = host.querySelector('#pmCnt');
      var busy = false;

      var pdflibPromise = null;
      function ensurePdfLib() {
        if (window.PDFLib) return Promise.resolve();
        if (!pdflibPromise) {
          pdflibPromise = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = PDFLIB_URL;
            s.async = true;
            s.onload = resolve;
            s.onerror = function () { pdflibPromise = null; reject(new Error('PDF 라이브러리를 불러오지 못했습니다.')); };
            document.head.appendChild(s);
          });
        }
        return pdflibPromise;
      }
      function sizeStr(b) { return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1) + ' MB'; }

      async function addFiles(fileList) {
        var all = Array.prototype.slice.call(fileList);
        var arr = all.filter(isPdfFile);
        var notPdf = all.length - arr.length;
        // 사진 등 PDF가 아닌 파일만 골랐을 때 아무 반응이 없던 문제: 이유를 알려 준다
        if (!arr.length) { if (notPdf) alert(NOT_PDF_MSG); return; }
        try { await ensurePdfLib(); } catch (e) { alert(e.message); return; }
        var skipped = 0, locked = 0, undec = 0;
        for (var i = 0; i < arr.length; i++) {
          try {
            var bytes = await arr[i].arrayBuffer();
            var doc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, password: '' });
            // 인쇄·편집만 막은 PDF는 password: '' 로 해독돼 isEncrypted=false로 열린다.
            // 열기 암호 PDF는 load가 NEEDS PASSWORD로 실패한다. 아래는 혹시 해독 안 된 채 열린 경우의 안전장치.
            if (doc.isEncrypted) throw new Error('UNDECRYPTED');
            entries.push({ file: arr[i], name: arr[i].name, size: arr[i].size, pages: doc.getPageCount() });
          } catch (e) {
            var em = String(e && e.message);
            if (/PASSWORD/.test(em)) locked++; else if (/UNDECRYPTED/.test(em)) undec++; else skipped++;
          }
        }
        render();
        var msg = [];
        if (locked) msg.push(locked + '개는 열기 암호가 걸린 PDF라 제외했습니다. 암호를 푼 사본으로 저장한 뒤 다시 올려 주세요.');
        if (skipped) msg.push(skipped + '개는 손상되었거나 PDF가 아니어서 제외했습니다.');
        if (undec) msg.push(undec + '개는 암호화를 풀지 못해 제외했습니다. PDF 뷰어에서 다른 이름으로 저장한 사본을 올려 주세요.');
        if (notPdf) msg.push(notPdf + '개는 PDF가 아니어서 제외했습니다. 사진은 "이미지 PDF 변환"에서 PDF로 만든 뒤 합치세요.');
        if (msg.length) alert(msg.join('\n'));
      }

      function render() {
        if (!entries.length) { list.innerHTML = ''; cntEl.textContent = ''; makeBtn.disabled = true; return; }
        var last = entries.length - 1, totalPages = 0;
        list.innerHTML = entries.map(function (e, i) {
          totalPages += e.pages;
          return '<div class="pdf-item" data-i="' + i + '">' +
            '<span class="pdf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4"/></svg></span>' +
            '<span class="pdf-meta"><span class="pdf-name">' + esc(e.name) + '</span><span class="pdf-sub">' + e.pages + '쪽 · ' + sizeStr(e.size) + '</span></span>' +
            '<span class="pdf-ord"><button class="i2p-mv" data-mv="-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="위로">▲</button>' +
              '<button class="i2p-mv" data-mv="1"' + (i === last ? ' disabled' : '') + ' aria-label="아래로">▼</button>' +
              '<button class="i2p-del" data-del aria-label="삭제">✕</button></span>' +
          '</div>';
        }).join('');
        cntEl.textContent = '(' + entries.length + '개 · 총 ' + totalPages + '쪽)';
        makeBtn.disabled = false;
      }

      list.addEventListener('click', function (e) {
        var item = e.target.closest('.pdf-item'); if (!item) return;
        var i = +item.getAttribute('data-i');
        if (e.target.closest('[data-del]')) { entries.splice(i, 1); render(); return; }
        var mv = e.target.closest('[data-mv]'); if (!mv) return;
        var j = i + (+mv.getAttribute('data-mv'));
        if (j < 0 || j >= entries.length) return;
        var t = entries[i]; entries[i] = entries[j]; entries[j] = t; render();
      });

      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      fileInput.addEventListener('change', function () { addFiles(fileInput.files); fileInput.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'dragend'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { entries = []; render(); });

      async function merge() {
        if (busy || entries.length < 1) return;
        busy = true;
        var failed = false, label = makeBtn.textContent; makeBtn.textContent = '합치는 중...'; makeBtn.disabled = true;
        try {
          await ensurePdfLib();
          var PDFLib = window.PDFLib;
          var out = await PDFLib.PDFDocument.create();
          for (var i = 0; i < entries.length; i++) {
            var bytes = await entries[i].file.arrayBuffer();
            var src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, password: '' });
            if (src.isEncrypted) throw new Error('암호가 걸린 PDF(' + entries[i].name + ')는 처리할 수 없습니다. 암호를 해제한 뒤 다시 시도해 주세요.');
            var copied = await out.copyPages(src, src.getPageIndices());
            copied.forEach(function (p) { out.addPage(p); });
          }
          var merged = await out.save();
          var blob = new Blob([merged], { type: 'application/pdf' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a'); a.href = url; a.download = 'formda-merged.pdf';
          trackUtil('download_util', { format: 'pdf' });
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (e) { failed = true;
          alert('PDF 합치기 중 오류가 발생했습니다: ' + (e && e.message ? e.message : e));
        } finally { doneBtn(makeBtn, label, !failed); makeBtn.disabled = false; busy = false; }
      }
      makeBtn.addEventListener('click', merge);
      render();
    },

    // PDF 분할 (한 PDF에서 페이지 범위 추출 또는 낱장 분리. pdf-lib + 낱장은 JSZip)
    'pdfsplit': function (host) {
      host.innerHTML =
        '<div class="tt-wrap stack i2p">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">PDF 선택 <span id="psCnt" class="tt-cnt"></span></span>' +
              '<div class="tt-actions"><button class="mini-btn danger" data-act="clear">지우기</button></div></div>' +
            '<div class="i2p-drop" id="psDrop" tabindex="0" role="button" aria-label="PDF 선택">' +
              '<input type="file" id="psFile" accept="application/pdf,.pdf" hidden>' +
              '<svg class="i2p-drop-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>' +
              '<p class="i2p-drop-t">PDF를 끌어다 놓거나 <b>클릭해서 선택</b></p>' +
              '<p class="i2p-drop-s">한 개의 PDF · 원하는 페이지만 추출하거나 낱장으로 분리</p>' +
            '</div>' +
            '<div class="pdf-list" id="psList"></div>' +
          '</div>' +
          '<div class="tt-side">' +
            '<div class="i2p-opts" id="psOpts" style="display:none">' +
              '<div class="i2p-opt"><div class="i2p-opt-h">분할 방식</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="psmode" value="range" checked>페이지 추출</label>' +
                '<label class="tt-chip"><input type="radio" name="psmode" value="each">낱장 분리</label>' +
              '</div></div>' +
              '<div class="i2p-opt" id="psRangeWrap"><div class="i2p-opt-h">추출할 페이지</div>' +
                '<input id="psRange" class="ps-range" placeholder="예: 1-3, 5, 8-10">' +
                '<p class="tt-hint" style="margin-top:6px">쉼표로 여러 범위를 지정합니다. 위 페이지만 골라 한 개의 PDF로 만듭니다.</p></div>' +
              '<p class="tt-hint" id="psEachHint" style="display:none">모든 페이지를 1쪽씩 개별 PDF로 나눠 ZIP으로 내려받습니다.</p>' +
            '</div>' +
            '<button class="mini-btn i2p-make" id="psMake" disabled>분할하기</button>' +
            '<p class="tt-hint">처리는 모두 사용자 브라우저에서 이루어지며, 파일이 서버로 전송되지 않습니다.</p>' +
          '</div>' +
        '</div>';

      var cur = null;   // { name, size, pages, bytes }
      var listEl = host.querySelector('#psList');
      var drop = host.querySelector('#psDrop');
      var fileInput = host.querySelector('#psFile');
      var makeBtn = host.querySelector('#psMake');
      var cntEl = host.querySelector('#psCnt');
      var opts = host.querySelector('#psOpts');
      var rangeWrap = host.querySelector('#psRangeWrap');
      var eachHint = host.querySelector('#psEachHint');
      var rangeInput = host.querySelector('#psRange');
      var busy = false;

      function loadLib(src, glob) {
        if (window[glob]) return Promise.resolve();
        return new Promise(function (resolve, reject) {
          var s = document.createElement('script');
          s.src = src; s.async = true;
          s.onload = resolve;
          s.onerror = function () { reject(new Error('라이브러리를 불러오지 못했습니다.')); };
          document.head.appendChild(s);
        });
      }
      function ensurePdfLib() { return loadLib(PDFLIB_URL, 'PDFLib'); }
      function ensureJsZip() { return loadLib('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'JSZip'); }
      function sizeStr(b) { return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1) + ' MB'; }

      function opt(name) { return (host.querySelector('input[name=' + name + ']:checked') || {}).value; }
      function mode() { return opt('psmode') || 'range'; }
      function syncMode() {
        var m = mode();
        rangeWrap.style.display = m === 'range' ? '' : 'none';
        eachHint.style.display = m === 'each' ? '' : 'none';
      }

      async function setFile(file) {
        if (!file) return;
        if (!isPdfFile(file)) { alert(NOT_PDF_MSG); return; }
        try { await ensurePdfLib(); } catch (e) { alert(e.message); return; }
        try {
          var bytes = await file.arrayBuffer();
          var doc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, password: '' });
          if (doc.isEncrypted) throw new Error('UNDECRYPTED');
          cur = { name: file.name, size: file.size, pages: doc.getPageCount(), bytes: bytes };
        } catch (e) { alert(pdfOpenErr(e)); return; }
        render();
      }
      function render() {
        if (!cur) { listEl.innerHTML = ''; cntEl.textContent = ''; opts.style.display = 'none'; makeBtn.disabled = true; return; }
        listEl.innerHTML = '<div class="pdf-item">' +
          '<span class="pdf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4"/></svg></span>' +
          '<span class="pdf-meta"><span class="pdf-name">' + esc(cur.name) + '</span><span class="pdf-sub">' + cur.pages + '쪽 · ' + sizeStr(cur.size) + '</span></span></div>';
        cntEl.textContent = '(' + cur.pages + '쪽)';
        opts.style.display = '';
        makeBtn.disabled = false;
        syncMode();
      }

      var parseRanges = parsePageRanges;   // 공용(회전 도구와 같이 씀)

      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      fileInput.addEventListener('change', function () { if (fileInput.files[0]) setFile(fileInput.files[0]); fileInput.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'dragend'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { cur = null; render(); });
      host.querySelectorAll('input[name=psmode]').forEach(function (el) { el.addEventListener('change', syncMode); });

      function saveBlob(blob, name) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href = url; a.download = name;
        trackUtil('download_util', { format: 'pdf' });
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }
      async function split() {
        if (busy || !cur) return;
        var m = mode();
        var indices = null;
        if (m === 'range') {
          indices = parseRanges(rangeInput.value, cur.pages);
          if (!indices.length) { alert('추출할 페이지를 올바르게 입력하세요. (예: 1-3, 5) · 이 PDF는 1~' + cur.pages + '쪽입니다.'); return; }
        }
        busy = true;
        var failed = false, label = makeBtn.textContent; makeBtn.textContent = '처리 중...'; makeBtn.disabled = true;
        try {
          await ensurePdfLib();
          var PDFLib = window.PDFLib;
          var src = await PDFLib.PDFDocument.load(cur.bytes, { ignoreEncryption: true, password: '' });
          if (src.isEncrypted) throw new Error('암호가 걸린 PDF는 처리할 수 없습니다. 암호를 해제한 뒤 다시 시도해 주세요.');
          if (m === 'range') {
            var out = await PDFLib.PDFDocument.create();
            var copied = await out.copyPages(src, indices);
            copied.forEach(function (p) { out.addPage(p); });
            saveBlob(new Blob([await out.save()], { type: 'application/pdf' }), 'formda-extracted.pdf');
          } else {
            await ensureJsZip();
            var zip = new window.JSZip();
            var pad = String(cur.pages).length;
            for (var i = 0; i < cur.pages; i++) {
              var one = await PDFLib.PDFDocument.create();
              var pg = await one.copyPages(src, [i]);
              one.addPage(pg[0]);
              var pn = String(i + 1); while (pn.length < pad) pn = '0' + pn;
              zip.file('page-' + pn + '.pdf', await one.save());
            }
            saveBlob(await zip.generateAsync({ type: 'blob' }), 'formda-split.zip');
          }
        } catch (e) { failed = true;
          alert('PDF 분할 중 오류가 발생했습니다: ' + (e && e.message ? e.message : e));
        } finally { doneBtn(makeBtn, label, !failed); makeBtn.disabled = false; busy = false; }
      }
      makeBtn.addEventListener('click', split);
      render();
    },

    // 증명사진 규격 맞추기 - 사진을 규격 프레임에 이동·확대해 300DPI로 크롭 저장 (배경제거 없음)
    'idphoto': function (host) {
      var PRESETS = [
        // 12/10 반명함판 = 가로 3×세로 4cm(공무원 인사기록·통계 및 인사사무 처리 규정 별표 4 등). 학생증은 학교마다 달라 이 규격 안내에 넣는다
        { id: 'id34', label: '반명함·증명 3×4', w: 30, h: 40 },
        // 외교부 온라인 여권 신청 파일: JPG 500KB 이하, 413×531 권장(12/10 passport.go.kr 확인)
        { id: 'passport', label: '여권 3.5×4.5', w: 35, h: 45, maxKB: 500, head: [32, 36] }, // 외교부: 머리 길이(정수리~턱) 3.2~3.6cm (가이드 id-photo-requirements)
        // 12/10 주민등록증: 주민등록법 시행령 36조③ 3.5×4.5·6개월. 머리 길이 수치 규정 없음 → 안내선은 여권 기준(행안부 "여권 규격이면 둘 다 사용 가능")
        // 정부24 업로드 픽셀·용량은 공식 출처 없음 → maxKB 안 넣음. ?kind=jumin
        { id: 'jumin', label: '주민등록증 3.5×4.5', w: 35, h: 45, head: [32, 36], file: '주민등록증사진' }, // 머리 길이 수치 규정은 없어 여권 기준 안내선을 그린다
        // 11/30 운전면허: 도로교통법 시행규칙 57조 3.5×4.5. 경찰청·도로교통공단 "운전면허증·국제운전면허증 사진 규격"(안전운전 통합민원 사진규격 이미지):
        // 머리 길이 정수리~턱 3.2~3.6cm, 온라인 500KB 이하 JPG, 413×531 권장(395~431×507~550만 업로드). ?kind=driver 로 미리 선택.
        { id: 'driver', label: '운전면허 3.5×4.5', w: 35, h: 45, maxKB: 500, head: [32, 36], file: '운전면허사진' },
        // 12/10 영유아 여권: 외교부 기준은 어른과 같고 36개월 이하 입 벌림 허용·신생아 눕혀 촬영 가능. 온라인 파일 500KB. ?kind=baby
        { id: 'baby', label: '아기 여권 3.5×4.5', w: 35, h: 45, maxKB: 500, head: [32, 36], file: '아기여권사진' },
        // 12/10 수능 원서: 평가원 2027학년도 시행 세부계획 공고(2026-91호) 여권용 규격, 파일 500KB·413×531 권장. ?kind=csat
        { id: 'csat', label: '수능 원서 3.5×4.5', w: 35, h: 45, maxKB: 500, head: [32, 36], file: '수능원서사진' },
        // 미국 국무부(여권·비자 사진 페이지, 사진 구도 템플릿): 머리 1~1 3/8in(25~35mm), 눈 높이는 아래 끝에서 1 1/8~1 3/8in(28~35mm)
        { id: 'visa2', label: '미국비자 2×2in', w: 50.8, h: 50.8, maxKB: 240, head: [25.4, 34.9], top: 5, eyeFromBottom: [28.6, 34.9] }, // 240KB = DS-160 파일 용량 상한
        // 12/10 일본 비자: 주한일본대사관 "대강 가로3.5cm X 세로4.5cm. 무배경 6개월 이내", 신청서에 붙여 냄. 머리 크기 공관 원문 미확보 → 안내선 없음. ?kind=jp
        { id: 'jp', label: '일본비자 3.5×4.5', w: 35, h: 45, file: '일본비자사진' },
        // 12/10 중국 비자 온라인 신청: 주한중국대사관 게시 외교부 규격 354×472~420×560px(3:4), JPEG 40~120KB.
        // 종이 사진(33×48mm)은 업로드 불통과 때만이고 비율이 달라 인화용 저장은 끈다(noSheet). ?kind=cn
        { id: 'cn', label: '중국비자 온라인', w: 30, h: 40, outPx: [420, 560], maxKB: 120, minKB: 40, noSheet: true, file: '중국비자사진' },
      ];
      // 화질 0.95 고정 저장 시 preset.maxKB(있다면)를 넘을 수 있어, 넘으면 화질을 단계적으로 낮춰 재인코딩한다.
      function jpegWithinSize(canvas, maxKB, minKB) {
        var q = 0.95, url = canvas.toDataURL('image/jpeg', q);
        function kb(u) { return (u.length - u.indexOf(',') - 1) * 0.75 / 1024; }
        function kbMax(u) { return (u.length - u.indexOf(',') - 1) * 0.75 / 1000; }   // 상한은 1KB=1000바이트로 봐도 넘지 않게
        while (maxKB && kbMax(url) > maxKB && q > 0.4) { q -= 0.05; url = canvas.toDataURL('image/jpeg', q); }
        // 중국 비자처럼 최소 용량이 있으면(40KB) 화질을 최고로 올려 본다
        if (minKB && kb(url) < minKB) { var hi = canvas.toDataURL('image/jpeg', 1); if (kb(hi) > kb(url) && (!maxKB || kbMax(hi) <= maxKB)) url = hi; }
        return url;
      }
      // 12/10 중국 비자처럼 최소 용량(40KB)이 있는데 최고 화질로도 모자라면(흰 배경 위주 사진),
      // 그림에 영향이 없는 JPEG 주석(COM) 구역을 JFIF 머리(APP0) 뒤에 넣어 파일 크기만 하한 위로 맞춘다.
      function jpegPadTo(dataUrl, minKB) {
        if (!minKB) return dataUrl;
        var b64 = dataUrl.slice(dataUrl.indexOf(',') + 1), bin = atob(b64), need = Math.ceil(minKB * 1.05 * 1024) - bin.length;
        if (need <= 0) return dataUrl;
        var pad = '';
        while (need > 0) { var len = Math.min(65533, Math.max(need - 4, 1)); pad += '\xFF\xFE' + String.fromCharCode(((len + 2) >> 8) & 255, (len + 2) & 255) + new Array(len + 1).join(' '); need -= len + 4; }
        var at = 2;   // APP0(JFIF)는 SOI 바로 뒤에 있어야 하므로 그 뒤에 넣는다
        if (bin.charCodeAt(2) === 0xFF && bin.charCodeAt(3) === 0xE0) at = 4 + (bin.charCodeAt(4) << 8 | bin.charCodeAt(5));
        return 'data:image/jpeg;base64,' + btoa(bin.slice(0, at) + pad + bin.slice(at));
      }
      // 11/30: 캔버스 JPEG의 JFIF 머리에는 해상도 단위가 비어 있어 윈도우 등에서 96dpi로 보였다(픽셀은 300dpi 기준).
      // 머리의 단위=dpi, 밀도=300으로 적는다. JFIF 머리가 없으면 SOI 바로 뒤에 넣는다.
      function jpegSetDpi(dataUrl, dpi) {
        var b64 = dataUrl.slice(dataUrl.indexOf(',') + 1), bin = atob(b64), n = bin.length, u = new Uint8Array(n);
        for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
        var hasJfif = u[2] === 0xFF && u[3] === 0xE0 && u[6] === 0x4A && u[7] === 0x46 && u[8] === 0x49 && u[9] === 0x46 && u[10] === 0;
        var out;
        if (hasJfif) {
          out = u; out[13] = 1; out[14] = dpi >> 8; out[15] = dpi & 255; out[16] = dpi >> 8; out[17] = dpi & 255;
        } else {
          var app0 = [0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0];
          out = new Uint8Array(n + app0.length); out[0] = u[0]; out[1] = u[1];
          out.set(app0, 2); out.set(u.subarray(2), 2 + app0.length);
        }
        var s = ''; for (var j = 0; j < out.length; j += 8192) s += String.fromCharCode.apply(null, out.subarray(j, j + 8192));
        return 'data:image/jpeg;base64,' + btoa(s);
      }
      var DPI = 300, CW = 320, CH = 420; // 미리보기 캔버스 논리 크기
      host.innerHTML =
        '<div class="tt-wrap stack idp">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">증명사진 만들기</span>' +
              '<div class="tt-actions"><button class="mini-btn" data-act="reopen" style="display:none">다른 사진</button></div></div>' +
            '<div class="i2p-drop" id="idpDrop" tabindex="0" role="button" aria-label="사진 선택">' +
              '<input type="file" id="idpFile" accept="image/*" hidden>' +
              '<svg class="i2p-drop-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.6"/><path d="m4 17 4.5-4.5L13 17l3-3 4 4"/></svg>' +
              '<p class="i2p-drop-t">사진을 끌어다 놓거나 <b>클릭해서 선택</b></p>' +
              '<p class="i2p-drop-s">얼굴이 정면으로 나온 사진을 올린 뒤 규격에 맞춰 조정하세요</p>' +
            '</div>' +
            '<div class="idp-stage" id="idpStage" style="display:none">' +
              '<canvas id="idpCanvas" width="' + CW + '" height="' + CH + '"></canvas>' +
              '<p class="idp-low" id="idpLow" style="display:none">원본 해상도가 낮아 저장 사진이 흐릴 수 있습니다. 여권·운전면허는 저해상도 사진을 받지 않으니 더 큰 원본을 쓰세요.</p>' +
              '<div class="idp-zoom"><span>축소</span><input type="range" id="idpZoom" min="1" max="3" step="0.01" value="1"><span>확대</span></div>' +
              '<p class="tt-hint">사진을 드래그해 위치를, 슬라이더로 크기를 맞추세요. 파란 테두리 안이 저장 영역이고, 흰 점선에 얼굴 가운데를 맞추세요. 초록 안내선이 있는 규격은 정수리(미국비자는 머리카락 맨 위)를 초록 선에, 턱을 초록 띠 안에 두세요(여권·운전면허·아기 여권·수능 원서: 머리 길이 3.2~3.6cm 외교부·경찰청·평가원 기준, 주민등록증은 수치 규정이 없어 여권 기준으로 표시, 미국비자: 머리카락 맨 위부터 턱까지 25~35mm(1~1⅜인치) 국무부 기준이며 눈은 파란 띠 안에). 정수리 선 위치는 규정을 맞추기 쉬운 권장 위치입니다. 안내선은 저장 사진에 들어가지 않습니다.</p>' +
            '</div>' +
          '</div>' +
          '<div class="tt-side">' +
            '<div class="i2p-opts"><div class="i2p-opt"><div class="i2p-opt-h">규격</div><div class="tt-opt-row" id="idpPresets">' +
              PRESETS.map(function (p, i) { return '<label class="tt-chip"><input type="radio" name="idpsize" value="' + i + '"' + (i === 0 ? ' checked' : '') + '>' + p.label + '</label>'; }).join('') +
            '</div></div></div>' +
            '<div class="idp-note" id="idpNote" style="display:none"></div>' +
            '<button class="mini-btn i2p-make" id="idpSave" disabled>사진 저장 (JPG)</button>' +
            '<button class="mini-btn i2p-make idp-sheet" id="idpSheet" disabled>인화용 저장 (4×6)</button>' +
            '<p class="tt-hint">사진 저장은 300DPI 규격 크기(예: 3×4cm=354×472px, 중국비자 온라인은 업로드 규격 420×560px) 한 장입니다.<span id="idpSheetHint"> 인화용 저장은 4×6인치(약 10×15cm) 인화지 한 장에 같은 사진을 여러 장 배치한 파일입니다. 사진관·편의점 인화기에서 4×6 크기로 확대나 자르기 없이 뽑은 뒤 회색 선 바로 안쪽을 따라 자르세요(회색 선이 남으면 테두리로 보여 반려될 수 있습니다).</span> 배경은 원본 그대로이며, 사진 처리는 모두 브라우저에서 이루어져 서버로 전송되지 않습니다.</p>' +
          '</div>' +
        '</div>';

      var drop = host.querySelector('#idpDrop');
      var stage = host.querySelector('#idpStage');
      var fileInput = host.querySelector('#idpFile');
      var canvas = host.querySelector('#idpCanvas');
      var ctx = canvas.getContext('2d');
      var zoom = host.querySelector('#idpZoom');
      var saveBtn = host.querySelector('#idpSave');
      var reopenBtn = host.querySelector('[data-act=reopen]');
      var sheetBtn = host.querySelector('#idpSheet');
      var noteEl = host.querySelector('#idpNote');
      var lowEl = host.querySelector('#idpLow');
      var img = null, preset = PRESETS[0];
      // 규격별 안내. 운전면허 근거: 공단 사진규격(면허민원처), 도로교통법 시행규칙 57·78·81·98조
      var NOTES = {
        // 12/10 규격별 안내. 근거 원문 ~/notes/formda-idphoto/(SOURCES.txt·SOURCES_id.txt)
        passport: '<b>여권 사진 기준</b>(외교부 여권안내)<ul>' +
          '<li>3.5×4.5cm, 6개월 이내 촬영, 모자 없는 컬러 상반신 정면 사진입니다.</li>' +
          '<li>머리 길이는 정수리(머리카락 제외)부터 턱까지 3.2~3.6cm. 초록 안내선에 맞추세요.</li>' +
          '<li>배경은 균일한 흰색, 테두리 없이. 편집으로 배경을 지우거나 합성한 사진은 안 됩니다.</li>' +
          '<li>입을 다문 무표정(치아 노출 불가), 머리카락이 눈썹·얼굴 윤곽을 가리지 않게, 색안경·써클렌즈 불가.</li>' +
          '<li>AI 등으로 편집·가공·합성한 사진은 안 됩니다. 방문 신청은 인화지에 뽑은 사진만 받으니 인화용 저장을 쓰세요.</li>' +
          '<li>온라인 재발급 파일: JPG 500KB 이하, 413×531픽셀 권장(가로 395~431, 세로 507~550픽셀만 업로드). 사진 저장을 누르면 413×531로 맞춰집니다.</li></ul>',
        id34: '<b>반명함판 3×4cm</b><ul>' +
          '<li>법령에서 반명함판은 가로 3cm × 세로 4cm입니다(공무원 인사기록·통계 및 인사사무 처리 규정 별표 4 등). 이력서·자격증 원서에 "반명함판"이라고 적혀 있으면 이 규격을 고르세요.</li>' +
          '<li>학생증 사진은 학교마다 다릅니다. 서울대·포스텍은 3×4cm 사진을 받고, 파일 용량은 200KB 이하(연세대)·200KB 미만(포스텍)부터 1MB 이하(서울대)까지 달라 학교 안내를 확인하세요.</li>' +
          '<li>주민등록증·여권·운전면허·수능 원서는 3.5×4.5cm라 이 규격이 아닙니다.</li></ul>',
        jumin: '<b>주민등록증 사진 기준</b>(주민등록법 시행령 제36조, 행정안전부)<ul>' +
          '<li>3.5×4.5cm, 6개월 이내 촬영, 모자 등을 쓰지 않은 상반신 컬러 사진입니다. 2019년 2월부터 3×4cm에서 바뀌었습니다.</li>' +
          '<li>배경은 흰색을 권장합니다(옅은 단색도 가능). 색안경은 안 되고, 안경은 렌즈에 조명이 반사되지 않아야 합니다.</li>' +
          '<li>입을 다문 자연스러운 표정으로 눈을 뜨고 정면을 봅니다.</li>' +
          '<li>인화된 사진이 아닌 이미지·스티커·복사 사진은 보완을 요구받을 수 있고(시행규칙 제9조), AI로 만든 프로필 사진은 쓸 수 없습니다(행정안전부).</li>' +
          '<li>여권 규격으로 찍으면 주민등록증과 여권에 모두 쓸 수 있습니다(행정안전부). 초록 안내선은 여권 기준(정수리~턱 3.2~3.6cm)이고, 주민등록증에는 머리 길이 수치 규정이 따로 없습니다.</li></ul>',
        baby: '<b>아기 여권사진 기준</b>(외교부 여권안내)<ul>' +
          '<li>크기 3.5×4.5cm, 머리 길이(정수리~턱 3.2~3.6cm) 등 기준은 어른과 같습니다.</li>' +
          '<li>입을 다물기 어려운 36개월 이하는 입을 조금 벌려도 됩니다. 눈은 뜨고 정면을 봐야 합니다.</li>' +
          '<li>아기 혼자 찍힌 사진이어야 하고, 보호자 손·의자·장난감이 보이면 안 됩니다.</li>' +
          '<li>신생아는 무늬 없는 흰 이불 위에 눕혀 찍어도 됩니다. 배경에 그림자가 생기지 않게 하세요.</li>' +
          '<li>생애 첫 여권은 온라인으로 신청할 수 없어 방문해 인화 사진 1장을 냅니다. 인화용 저장을 쓰세요.</li>' +
          '<li>온라인 재발급은 JPG 500KB 이하, 413×531픽셀 권장입니다. 사진 저장을 누르면 이 크기로 맞춰집니다.</li></ul>',
        csat: '<b>수능 원서 사진 기준</b>(한국교육과정평가원 2027학년도 시행 세부계획 공고)<ul>' +
          '<li>여권용 규격(3.5×4.5cm)으로 6개월 이내에 찍은 사진입니다.</li>' +
          '<li>온라인 사전입력 파일: JPG 500KB 이하, 413×531픽셀 권장(가로 395~431, 세로 507~550픽셀만 업로드), 300dpi 권장. 사진 저장을 누르면 413×531로 맞춰집니다.</li>' +
          '<li>사전입력을 하지 않으면 인화 사진 2장을 원서에 붙입니다. 인화용 저장을 쓰세요.</li>' +
          '<li>해마다 공고로 정하므로 접수 전에 그해 공고를 확인하세요.</li></ul>',
        visa2: '<b>미국 비자 사진 기준</b>(미국 국무부)<ul>' +
          '<li>2×2인치(51×51mm), 6개월 이내 촬영, 흰색이나 흰색에 가까운 무늬 없는 배경의 컬러 사진입니다.</li>' +
          '<li>머리 길이는 <b>머리카락 맨 위부터</b> 턱까지 1~1⅜인치(25~35mm)로, 머리카락을 빼고 재는 한국 여권과 다릅니다. 눈 높이는 사진 아래에서 1⅛~1⅜인치(28~35mm)라 파란 띠 안에 둡니다.</li>' +
          '<li>정면을 보고 무표정, 두 눈을 뜹니다. 안경은 2016년 11월부터 쓸 수 없고(의료 사유 예외), 종교 목적이 아닌 모자도 안 됩니다.</li>' +
          '<li>비이민 비자(DS-160)는 신청서에 사진 파일을 올립니다. JPEG, 정사각형, 600×600~1200×1200픽셀, 240KB 이하이고 사진 저장을 누르면 600×600으로 맞춰집니다.</li>' +
          '<li>인터뷰에 인화 사진 1장을 가져오라는 대사관도 있고, 이민 비자(DS-260)는 인화 사진 2장을 냅니다. 이때 인화용 저장을 쓰세요.</li>' +
          '<li>신분증 사진을 복사·스캔한 것, 모습을 바꾸도록 보정한 사진은 안 됩니다.</li></ul>',
        jp: '<b>일본 비자 사진</b>(주한일본대사관)<ul>' +
          '<li>가로 3.5cm × 세로 4.5cm, 신청일 기준 6개월 이내에 찍은 무배경 사진입니다. 스냅사진은 안 됩니다.</li>' +
          '<li>신청서에 붙여 대리신청기관에 내므로 인화용 저장으로 뽑아 쓰세요.</li>' +
          '<li>한국 일반여권은 90일 이내 단기체재면 비자가 필요 없습니다. 취업·유학·워킹홀리데이처럼 비자를 받을 때 씁니다.</li>' +
          '<li>대사관 안내에 머리 크기 수치가 없어 안내선은 그리지 않았습니다. 얼굴이 가운데 오도록 맞추세요.</li></ul>',
        cn: '<b>중국 비자 온라인 신청 사진</b>(주한중국대사관 게시 중국 외교부 규격)<ul>' +
          '<li>온라인 신청서에 올리는 파일은 354×472~420×560픽셀, JPEG 40~120KB입니다. 사진 저장을 누르면 420×560픽셀로 맞춰집니다.</li>' +
          '<li>흰색 또는 흰색에 가까운 배경, 6개월 이내, 입을 다물고 눈을 뜨며 귀가 보이게 찍습니다. 머리카락이 눈썹·눈·귀를 가리면 안 됩니다.</li>' +
          '<li>올린 사진이 통과되지 않았을 때만 종이 사진(33×48mm) 1장을 냅니다. 비율이 달라 이 규격에는 인화용 저장이 없습니다.</li>' +
          '<li>한국 일반여권은 관광·비즈니스·친지 방문 등 30일 이내면 2028년 12월 31일까지 비자가 필요 없습니다.</li></ul>',
        driver: '<b>운전면허 사진 기준</b>(경찰청·도로교통공단)<ul>' +
          '<li>온라인 신청: JPG 500KB 이하, 413 × 531픽셀 권장(가로 395~431, 세로 507~550픽셀만 업로드 가능). 사진 저장을 누르면 413×531로 맞춰집니다.</li>' +
          '<li>방문 제출은 인화지에 뽑은 사진만 받습니다. 인화용 저장을 쓰세요.</li>' +
          '<li>머리 길이는 정수리(머리카락 제외)부터 턱까지 3.2~3.6cm. 초록 안내선에 맞추세요.</li>' +
          '<li>흰색 배경(균일하고 테두리 없이), 모자 벗은 상반신, 6개월 이내 촬영한 컬러 사진</li>' +
          '<li>정면을 보고 무표정, 치아가 보이지 않게, 색안경·컬러렌즈로 눈을 가리지 않기</li>' +
          '<li>인화 사진을 휴대전화로 다시 찍거나 신분증 사진을 스캔한 것, 저해상도 사진은 안 됩니다.</li>' +
          '<li>AI나 사진 편집 프로그램으로 만들거나 합성·과도하게 보정한 사진은 인정되지 않습니다.</li>' +
          '<li>필요 장수: 시험 응시 3장, 적성검사 2장, 갱신·영문 면허증·국제운전면허증 1장</li></ul>'
      };
      function sheetLayout() {   // 4×6인치(101.6×152.4mm) 인화지에 가장 많이 들어가는 배치(여백 3mm, 간격 2mm)
        var best = null;
        [[101.6, 152.4], [152.4, 101.6]].forEach(function (pg) {
          var cols = Math.floor((pg[0] - 6 + 2) / (preset.w + 2)), rows = Math.floor((pg[1] - 6 + 2) / (preset.h + 2));
          if (!best || cols * rows > best.n) best = { pw: pg[0], ph: pg[1], cols: cols, rows: rows, n: cols * rows };
        });
        return best;
      }
      function syncPreset() {
        var n = NOTES[preset.id];
        noteEl.innerHTML = n || ''; noteEl.style.display = n ? '' : 'none';
        sheetBtn.style.display = preset.noSheet ? 'none' : '';
        var sh = host.querySelector('#idpSheetHint'); if (sh) sh.style.display = preset.noSheet ? 'none' : '';
        var sl = '인화용 저장 (4×6, ' + sheetLayout().n + '장)';
        clearTimeout(sheetBtn._doneT); sheetBtn.classList.remove('is-done');   // 저장 직후 규격을 바꿔도 옛 장수로 되돌아가지 않게
        sheetBtn.textContent = sl; sheetBtn.setAttribute('data-label', sl);   // doneBtn이 되돌릴 글자도 규격에 맞춘다
      }
      var crop = { x: 0, y: 0, w: 0, h: 0 };
      var view = { scale: 1, min: 1, x: 0, y: 0 };

      function computeCrop() {
        var aspect = preset.w / preset.h;                 // 폭/높이
        var maxW = CW * 0.82, maxH = CH * 0.82;
        var w = maxW, h = w / aspect;
        if (h > maxH) { h = maxH; w = h * aspect; }
        crop.w = w; crop.h = h; crop.x = (CW - w) / 2; crop.y = (CH - h) / 2;
      }
      function clamp() {
        view.min = Math.max(crop.w / img.naturalWidth, crop.h / img.naturalHeight);
        if (view.scale < view.min) view.scale = view.min;
        if (view.scale > view.min * 3) view.scale = view.min * 3;
        var dw = img.naturalWidth * view.scale, dh = img.naturalHeight * view.scale;
        // 크롭 창이 이미지 밖으로 나가지 않도록 위치 제한
        view.x = Math.min(crop.x, Math.max(crop.x + crop.w - dw, view.x));
        view.y = Math.min(crop.y, Math.max(crop.y + crop.h - dh, view.y));
      }
      function draw() {
        ctx.clearRect(0, 0, CW, CH);
        ctx.fillStyle = '#eef0f4'; ctx.fillRect(0, 0, CW, CH);
        var dw = img.naturalWidth * view.scale, dh = img.naturalHeight * view.scale;
        ctx.drawImage(img, view.x, view.y, dw, dh);
        // 크롭 밖 어둡게
        ctx.save();
        ctx.fillStyle = 'rgba(20,24,36,.55)';
        ctx.beginPath();
        ctx.rect(0, 0, CW, CH);
        ctx.rect(crop.x, crop.y, crop.w, crop.h);
        ctx.fill('evenodd');
        ctx.restore();
        // 크롭 테두리
        ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2;
        ctx.strokeRect(crop.x + 1, crop.y + 1, crop.w - 2, crop.h - 2);
        drawGuide();
        // 잘라 낼 원본 영역(px)이 저장 크기보다 작으면 확대 저장이라 흐려진다
        var needW = preset.outPx ? preset.outPx[0] : Math.round(preset.w / 25.4 * DPI);
        lowEl.style.display = (crop.w / view.scale) < needW * 0.9 ? '' : 'none';
      }
      // 11/30 얼굴 위치 안내선(미리보기에만, 저장 사진에는 없음). 가운데 세로선은 모든 규격,
      // 정수리선·턱 범위 띠는 공식 머리 길이 규정이 확인된 규격(preset.head, mm)에만 그린다.
      function drawGuide() {
        var mm = crop.h / preset.h;
        ctx.save();
        ctx.setLineDash([5, 4]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath(); ctx.moveTo(crop.x + crop.w / 2, crop.y + 4); ctx.lineTo(crop.x + crop.w / 2, crop.y + crop.h - 4); ctx.stroke();
        if (preset.head) {
          var top = preset.top || 4, crownY = crop.y + top * mm, chin1 = crop.y + (top + preset.head[0]) * mm, chin2 = crop.y + (top + preset.head[1]) * mm;
          ctx.fillStyle = 'rgba(16,185,129,.28)'; ctx.fillRect(crop.x + 2, chin1, crop.w - 4, chin2 - chin1);
          ctx.strokeStyle = 'rgba(16,185,129,.95)';
          ctx.beginPath(); ctx.moveTo(crop.x + 2, crownY); ctx.lineTo(crop.x + crop.w - 2, crownY); ctx.stroke();
          ctx.setLineDash([]); ctx.font = '600 11px Pretendard, sans-serif'; ctx.textBaseline = 'bottom';
          var tag = function (txt, y) { var w = ctx.measureText(txt).width + 8; ctx.fillStyle = 'rgba(6,95,70,.85)'; ctx.fillRect(crop.x + 4, y - 15, w, 15); ctx.fillStyle = '#fff'; ctx.fillText(txt, crop.x + 8, y - 2); };
          if (preset.eyeFromBottom) {   // 눈 높이 띠(사진 아래 끝 기준)
            var e1 = crop.y + crop.h - preset.eyeFromBottom[1] * mm, e2 = crop.y + crop.h - preset.eyeFromBottom[0] * mm;
            ctx.fillStyle = 'rgba(59,130,246,.22)'; ctx.fillRect(crop.x + 2, e1, crop.w - 4, e2 - e1);
          }
          tag('정수리', crownY); tag('턱이 이 띠 안에', chin1);
          if (preset.eyeFromBottom) { var tagE = crop.y + crop.h - preset.eyeFromBottom[1] * mm; var w2 = ctx.measureText('눈이 이 띠 안에').width + 8; ctx.fillStyle = 'rgba(30,64,175,.85)'; ctx.fillRect(crop.x + crop.w - 4 - w2, tagE - 15, w2, 15); ctx.fillStyle = '#fff'; ctx.fillText('눈이 이 띠 안에', crop.x + crop.w - w2, tagE - 2); }
        }
        ctx.restore();
      }
      function reset() {
        computeCrop();
        view.min = Math.max(crop.w / img.naturalWidth, crop.h / img.naturalHeight);
        view.scale = view.min;
        view.x = crop.x + (crop.w - img.naturalWidth * view.scale) / 2;
        view.y = crop.y + (crop.h - img.naturalHeight * view.scale) / 2;
        zoom.value = 1; clamp(); draw();
      }
      function setFile(file) {
        if (!file || !/^image\//.test(file.type)) return;
        var url = URL.createObjectURL(file);
        var im = new Image();
        im.onload = function () {
          img = im; drop.style.display = 'none'; stage.style.display = '';
          reopenBtn.style.display = ''; saveBtn.disabled = false; sheetBtn.disabled = false;
          reset();
          setTimeout(function () { URL.revokeObjectURL(url); }, 100);
        };
        im.onerror = function () { URL.revokeObjectURL(url); alert('이미지를 열 수 없습니다. 다른 사진을 선택하세요.'); };
        im.src = url;
      }

      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      reopenBtn.addEventListener('click', function () { fileInput.click(); });
      fileInput.addEventListener('change', function () { if (fileInput.files[0]) setFile(fileInput.files[0]); fileInput.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'dragend'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); });

      // 드래그 이동
      var dragging = false, lastX = 0, lastY = 0;
      function pt(e) { var r = canvas.getBoundingClientRect(); var t = e.touches ? e.touches[0] : e; return { x: (t.clientX - r.left) * (CW / r.width), y: (t.clientY - r.top) * (CH / r.height) }; }
      canvas.addEventListener('pointerdown', function (e) { if (!img) return; dragging = true; var p = pt(e); lastX = p.x; lastY = p.y; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', function (e) { if (!dragging) return; var p = pt(e); view.x += p.x - lastX; view.y += p.y - lastY; lastX = p.x; lastY = p.y; clamp(); draw(); });
      canvas.addEventListener('pointerup', function () { dragging = false; });
      canvas.addEventListener('pointercancel', function () { dragging = false; });

      zoom.addEventListener('input', function () {
        if (!img) return;
        var cx = crop.x + crop.w / 2, cy = crop.y + crop.h / 2;  // 크롭 중심 기준 확대
        var old = view.scale;
        view.scale = view.min * parseFloat(zoom.value);
        clamp();
        var f = view.scale / old;
        view.x = cx - (cx - view.x) * f; view.y = cy - (cy - view.y) * f;
        clamp(); draw();
      });
      host.querySelectorAll('input[name=idpsize]').forEach(function (el) {
        el.addEventListener('change', function () { preset = PRESETS[+el.value]; syncPreset(); if (img) reset(); });
      });
      // ?kind=driver 처럼 규격 id로 들어오면 그 규격을 미리 고른다(블로그 링크용)
      (function () {
        var k = ''; try { k = new URLSearchParams(location.search).get('kind') || ''; } catch (e) {}
        for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === k) {
          preset = PRESETS[i]; var r = host.querySelector('input[name=idpsize][value="' + i + '"]'); if (r) r.checked = true;
        }
        syncPreset();
      })();

      function cropCanvas() {
        var outW = preset.outPx ? preset.outPx[0] : Math.round(preset.w / 25.4 * DPI), outH = preset.outPx ? preset.outPx[1] : Math.round(preset.h / 25.4 * DPI);
        // 크롭 창(캔버스 좌표) → 원본 이미지 좌표
        var sx = (crop.x - view.x) / view.scale, sy = (crop.y - view.y) / view.scale;
        var sw = crop.w / view.scale, sh = crop.h / view.scale;
        var out = document.createElement('canvas'); out.width = outW; out.height = outH;
        var octx = out.getContext('2d');
        octx.fillStyle = '#fff'; octx.fillRect(0, 0, outW, outH);
        octx.imageSmoothingQuality = 'high';
        octx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        return out;
      }
      function fileBase() { return preset.file || ('증명사진_' + preset.w + 'x' + preset.h); }
      function download(url, name) {
        var a = document.createElement('a'); a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      }
      saveBtn.addEventListener('click', function () {
        if (!img) return;
        download(jpegPadTo(jpegSetDpi(jpegWithinSize(cropCanvas(), preset.maxKB, preset.minKB), DPI), preset.minKB), fileBase() + '.jpg');
        trackUtil('download_util', { format: 'jpg', preset: preset.w + 'x' + preset.h, size_id: preset.id });
        doneBtn(saveBtn, saveBtn.textContent, true);
      });
      // 인화용: 4×6인치 300DPI 한 장에 규격 사진을 격자로 배치하고, 자르기 쉽게 회색 테두리 선을 그린다
      sheetBtn.addEventListener('click', function () {
        if (!img || preset.noSheet) return;
        var L = sheetLayout(), px = DPI / 25.4, one = cropCanvas();
        var sheet = document.createElement('canvas'); sheet.width = Math.round(L.pw * px); sheet.height = Math.round(L.ph * px);
        var c = sheet.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, sheet.width, sheet.height);
        var gw = L.cols * preset.w + (L.cols - 1) * 2, gh = L.rows * preset.h + (L.rows - 1) * 2;
        var x0 = (L.pw - gw) / 2, y0 = (L.ph - gh) / 2;
        c.strokeStyle = '#b8bcc4'; c.lineWidth = 1;
        for (var r = 0; r < L.rows; r++) for (var k = 0; k < L.cols; k++) {
          var x = Math.round((x0 + k * (preset.w + 2)) * px), y = Math.round((y0 + r * (preset.h + 2)) * px);
          c.drawImage(one, x, y, one.width, one.height);
          c.strokeRect(x - 0.5, y - 0.5, one.width + 1, one.height + 1);
        }
        download(jpegSetDpi(sheet.toDataURL('image/jpeg', 0.95), DPI), fileBase() + '_인화용_4x6.jpg');
        trackUtil('download_util', { format: 'sheet', preset: preset.w + 'x' + preset.h, size_id: preset.id });
        doneBtn(sheetBtn, sheetBtn.textContent, true);
      });
    },

    // PDF 워터마크 삽입 - 캔버스로 텍스트를 그려 PNG로 만든 뒤 각 페이지에 도장처럼 찍기 (한글 폰트 임베딩 없이 브라우저 렌더링 재사용)
    'pdfwatermark': function (host) {
      host.innerHTML =
        '<div class="tt-wrap stack i2p">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">PDF 선택 <span id="wmCnt" class="tt-cnt"></span></span>' +
              '<div class="tt-actions"><button class="mini-btn danger" data-act="clear">지우기</button></div></div>' +
            '<div class="i2p-drop" id="wmDrop" tabindex="0" role="button" aria-label="PDF 선택">' +
              '<input type="file" id="wmFile" accept="application/pdf,.pdf" hidden>' +
              '<svg class="i2p-drop-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>' +
              '<p class="i2p-drop-t">PDF를 끌어다 놓거나 <b>클릭해서 선택</b></p>' +
              '<p class="i2p-drop-s">한 개의 PDF · 모든 페이지에 워터마크가 반복해서 찍힙니다</p>' +
            '</div>' +
            '<div class="pdf-list" id="wmList"></div>' +
          '</div>' +
          '<div class="tt-side">' +
            '<div class="i2p-opts" id="wmOpts" style="display:none">' +
              '<div class="i2p-opt"><div class="i2p-opt-h">워터마크 문구</div>' +
                '<input id="wmText" placeholder="예: 대외비" value="대외비" maxlength="20"></div>' +
              '<div class="i2p-opt"><div class="i2p-opt-h">배치</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="wmpos" value="tile" checked>반복(타일)</label>' +
                '<label class="tt-chip"><input type="radio" name="wmpos" value="center">가운데 1개</label>' +
              '</div></div>' +
              '<div class="i2p-opt"><div class="i2p-opt-h">진하기</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="wmop" value="18">연하게</label>' +
                '<label class="tt-chip"><input type="radio" name="wmop" value="32" checked>보통</label>' +
                '<label class="tt-chip"><input type="radio" name="wmop" value="50">진하게</label>' +
              '</div></div>' +
            '</div>' +
            '<button class="mini-btn i2p-make" id="wmMake" disabled>워터마크 넣기</button>' +
            '<p class="tt-hint">처리는 모두 사용자 브라우저에서 이루어지며, 파일이 서버로 전송되지 않습니다.</p>' +
          '</div>' +
        '</div>';

      var cur = null;   // { name, size, pages, bytes }
      var listEl = host.querySelector('#wmList');
      var drop = host.querySelector('#wmDrop');
      var fileInput = host.querySelector('#wmFile');
      var makeBtn = host.querySelector('#wmMake');
      var cntEl = host.querySelector('#wmCnt');
      var opts = host.querySelector('#wmOpts');
      var textInput = host.querySelector('#wmText');
      var busy = false;

      var pdflibPromise = null;
      function ensurePdfLib() {
        if (window.PDFLib) return Promise.resolve();
        if (!pdflibPromise) {
          pdflibPromise = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = PDFLIB_URL;
            s.async = true;
            s.onload = resolve;
            s.onerror = function () { pdflibPromise = null; reject(new Error('PDF 라이브러리를 불러오지 못했습니다.')); };
            document.head.appendChild(s);
          });
        }
        return pdflibPromise;
      }
      function sizeStr(b) { return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1) + ' MB'; }
      function opt(name) { return (host.querySelector('input[name=' + name + ']:checked') || {}).value; }

      async function setFile(file) {
        if (!file) return;
        if (!isPdfFile(file)) { alert(NOT_PDF_MSG); return; }
        try { await ensurePdfLib(); } catch (e) { alert(e.message); return; }
        try {
          var bytes = await file.arrayBuffer();
          var doc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, password: '' });
          if (doc.isEncrypted) throw new Error('UNDECRYPTED');
          cur = { name: file.name, size: file.size, pages: doc.getPageCount(), bytes: bytes };
        } catch (e) { alert(pdfOpenErr(e)); return; }
        render();
      }
      function render() {
        if (!cur) { listEl.innerHTML = ''; cntEl.textContent = ''; opts.style.display = 'none'; makeBtn.disabled = true; return; }
        listEl.innerHTML = '<div class="pdf-item">' +
          '<span class="pdf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4"/></svg></span>' +
          '<span class="pdf-meta"><span class="pdf-name">' + esc(cur.name) + '</span><span class="pdf-sub">' + cur.pages + '쪽 · ' + sizeStr(cur.size) + '</span></span></div>';
        cntEl.textContent = '(' + cur.pages + '쪽)';
        opts.style.display = '';
        makeBtn.disabled = false;
      }

      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      fileInput.addEventListener('change', function () { if (fileInput.files[0]) setFile(fileInput.files[0]); fileInput.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'dragend'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { cur = null; render(); });

      // 워터마크 텍스트는 pdf-lib 표준 폰트가 한글을 지원하지 않아, 브라우저 캔버스로 그린 뒤 PNG로 임베드한다.
      function dataUrlToBytes(dataUrl) {
        var base64 = dataUrl.split(',')[1];
        var bin = atob(base64);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
      }
      function makeWatermarkPng(text, opacityPct, maxTile) {
        var fontSize = 40;
        var mCanvas = document.createElement('canvas');
        var mctx = mCanvas.getContext('2d');
        mctx.font = 'bold ' + fontSize + 'px sans-serif';
        var textW = Math.max(mctx.measureText(text).width, fontSize);
        var size = Math.ceil(Math.SQRT2 * (textW + fontSize));
        // 문구가 길어 타일 크기가 페이지 대비 너무 커지면(반복 모드가 성기어짐) 글자 크기를 줄여
        // 타일이 maxTile 이내로 들어오게 한다. 가운데 모드(maxTile 미지정)는 그대로 둔다.
        if (maxTile && size > maxTile) {
          var scale = maxTile / size;
          fontSize = Math.max(10, fontSize * scale);
          mctx.font = 'bold ' + fontSize + 'px sans-serif';
          textW = Math.max(mctx.measureText(text).width, fontSize);
          size = Math.ceil(Math.SQRT2 * (textW + fontSize));
        }
        var canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        var ctx = canvas.getContext('2d');
        ctx.translate(size / 2, size / 2);
        ctx.rotate(-Math.PI / 4);
        ctx.font = 'bold ' + fontSize + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(120,120,120,' + (opacityPct / 100) + ')';
        ctx.fillText(text, 0, 0);
        return { dataUrl: canvas.toDataURL('image/png'), size: size };
      }

      async function stamp() {
        if (busy || !cur) return;
        var text = (textInput.value || '').trim();
        if (!text) { alert('워터마크 문구를 입력하세요.'); return; }
        busy = true;
        var failed = false, label = makeBtn.textContent; makeBtn.textContent = '처리 중...'; makeBtn.disabled = true;
        try {
          await ensurePdfLib();
          var PDFLib = window.PDFLib;
          var src = await PDFLib.PDFDocument.load(cur.bytes, { ignoreEncryption: true, password: '' });
          if (src.isEncrypted) throw new Error('암호가 걸린 PDF는 처리할 수 없습니다. 암호를 해제한 뒤 다시 시도해 주세요.');
          var pos = opt('wmpos') || 'tile';
          var pages = src.getPages();
          var firstSize = pages.length ? pages[0].getSize() : { width: 595, height: 842 };
          // 타일 모드는 짧은 변의 1/2.5 정도를 상한으로 둬, 문구가 길어도 최소 격자 밀도를 보장한다.
          var maxTile = pos === 'tile' ? Math.min(firstSize.width, firstSize.height) / 2.5 : undefined;
          var wm = makeWatermarkPng(text, +opt('wmop') || 32, maxTile);
          var pngImage = await src.embedPng(dataUrlToBytes(wm.dataUrl));
          pages.forEach(function (page) {
            var size = page.getSize();
            if (pos === 'center') {
              var side = Math.min(size.width, size.height) * 0.6;
              page.drawImage(pngImage, { x: (size.width - side) / 2, y: (size.height - side) / 2, width: side, height: side });
            } else {
              var step = wm.size * 0.9;
              for (var y = -wm.size / 2; y < size.height + wm.size / 2; y += step) {
                for (var x = -wm.size / 2; x < size.width + wm.size / 2; x += step) {
                  page.drawImage(pngImage, { x: x, y: y, width: wm.size, height: wm.size });
                }
              }
            }
          });
          var bytes = await src.save();
          var blob = new Blob([bytes], { type: 'application/pdf' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a'); a.href = url; a.download = 'formda-watermarked.pdf';
          trackUtil('download_util', { format: 'pdf' });
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (e) { failed = true;
          alert('워터마크 삽입 중 오류가 발생했습니다: ' + (e && e.message ? e.message : e));
        } finally { doneBtn(makeBtn, label, !failed); makeBtn.disabled = false; busy = false; }
      }
      makeBtn.addEventListener('click', stamp);
      render();
    },

    // PDF 페이지 회전 - 전체/홀수/짝수 페이지를 90도 단위로 상대 회전
    'pdfrotate': function (host) {
      host.innerHTML =
        '<div class="tt-wrap stack i2p">' +
          '<div class="tt-main">' +
            '<div class="tt-bar"><span class="tt-bar-label">PDF 선택 <span id="rtCnt" class="tt-cnt"></span></span>' +
              '<div class="tt-actions"><button class="mini-btn danger" data-act="clear">지우기</button></div></div>' +
            '<div class="i2p-drop" id="rtDrop" tabindex="0" role="button" aria-label="PDF 선택">' +
              '<input type="file" id="rtFile" accept="application/pdf,.pdf" hidden>' +
              '<svg class="i2p-drop-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>' +
              '<p class="i2p-drop-t">PDF를 끌어다 놓거나 <b>클릭해서 선택</b></p>' +
              '<p class="i2p-drop-s">한 개의 PDF · 스캔이 옆으로 눕거나 거꾸로 나온 경우에 씁니다</p>' +
            '</div>' +
            '<div class="pdf-list" id="rtList"></div>' +
          '</div>' +
          '<div class="tt-side">' +
            '<div class="i2p-opts" id="rtOpts" style="display:none">' +
              '<div class="i2p-opt"><div class="i2p-opt-h">회전 방향</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="rtangle" value="90" checked>90° 시계방향</label>' +
                '<label class="tt-chip"><input type="radio" name="rtangle" value="-90">90° 반시계방향</label>' +
                '<label class="tt-chip"><input type="radio" name="rtangle" value="180">180°</label>' +
              '</div></div>' +
              '<div class="i2p-opt"><div class="i2p-opt-h">적용 범위</div><div class="tt-opt-row">' +
                '<label class="tt-chip"><input type="radio" name="rtscope" value="all" checked>전체 페이지</label>' +
                '<label class="tt-chip"><input type="radio" name="rtscope" value="odd">홀수 쪽만</label>' +
                '<label class="tt-chip"><input type="radio" name="rtscope" value="even">짝수 쪽만</label>' +
                '<label class="tt-chip"><input type="radio" name="rtscope" value="pick">쪽 지정</label>' +
              '</div>' +
              '<input id="rtPages" class="ps-range" placeholder="예: 1, 3-5" style="display:none;margin-top:8px" aria-label="회전할 쪽 번호">' +
              '</div>' +
              '<p class="tt-hint">양면 스캔에서 뒷면만 거꾸로 나왔다면 홀수 쪽·짝수 쪽만, 몇 장만 뒤집혔다면 쪽 지정으로 골라 회전하세요.</p>' +
            '</div>' +
            '<button class="mini-btn i2p-make" id="rtMake" disabled>회전하기</button>' +
            '<p class="tt-hint">처리는 모두 사용자 브라우저에서 이루어지며, 파일이 서버로 전송되지 않습니다.</p>' +
          '</div>' +
        '</div>';

      var cur = null;   // { name, size, pages, bytes }
      var listEl = host.querySelector('#rtList');
      var drop = host.querySelector('#rtDrop');
      var fileInput = host.querySelector('#rtFile');
      var makeBtn = host.querySelector('#rtMake');
      var cntEl = host.querySelector('#rtCnt');
      var opts = host.querySelector('#rtOpts');
      var busy = false;

      var pdflibPromise = null;
      function ensurePdfLib() {
        if (window.PDFLib) return Promise.resolve();
        if (!pdflibPromise) {
          pdflibPromise = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = PDFLIB_URL;
            s.async = true;
            s.onload = resolve;
            s.onerror = function () { pdflibPromise = null; reject(new Error('PDF 라이브러리를 불러오지 못했습니다.')); };
            document.head.appendChild(s);
          });
        }
        return pdflibPromise;
      }
      function sizeStr(b) { return b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1) + ' MB'; }
      function opt(name) { return (host.querySelector('input[name=' + name + ']:checked') || {}).value; }

      async function setFile(file) {
        if (!file) return;
        if (!isPdfFile(file)) { alert(NOT_PDF_MSG); return; }
        try { await ensurePdfLib(); } catch (e) { alert(e.message); return; }
        try {
          var bytes = await file.arrayBuffer();
          var doc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, password: '' });
          if (doc.isEncrypted) throw new Error('UNDECRYPTED');
          cur = { name: file.name, size: file.size, pages: doc.getPageCount(), bytes: bytes };
        } catch (e) { alert(pdfOpenErr(e)); return; }
        render();
      }
      function render() {
        if (!cur) { listEl.innerHTML = ''; cntEl.textContent = ''; opts.style.display = 'none'; makeBtn.disabled = true; return; }
        listEl.innerHTML = '<div class="pdf-item">' +
          '<span class="pdf-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4"/></svg></span>' +
          '<span class="pdf-meta"><span class="pdf-name">' + esc(cur.name) + '</span><span class="pdf-sub">' + cur.pages + '쪽 · ' + sizeStr(cur.size) + '</span></span></div>';
        cntEl.textContent = '(' + cur.pages + '쪽)';
        opts.style.display = '';
        makeBtn.disabled = false;
      }

      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      fileInput.addEventListener('change', function () { if (fileInput.files[0]) setFile(fileInput.files[0]); fileInput.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'dragend'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]); });
      host.querySelector('[data-act=clear]').addEventListener('click', function () { cur = null; render(); });

      async function rotate() {
        if (busy || !cur) return;
        var pick = null;
        if (opt('rtscope') === 'pick') {
          pick = parsePageRanges(host.querySelector('#rtPages').value, cur.pages);
          if (!pick.length) { alert('회전할 쪽을 올바르게 입력하세요. (예: 1, 3-5) · 이 PDF는 1~' + cur.pages + '쪽입니다.'); return; }
        }
        busy = true;
        var failed = false, label = makeBtn.textContent; makeBtn.textContent = '처리 중...'; makeBtn.disabled = true;
        try {
          await ensurePdfLib();
          var PDFLib = window.PDFLib;
          var src = await PDFLib.PDFDocument.load(cur.bytes, { ignoreEncryption: true, password: '' });
          if (src.isEncrypted) throw new Error('암호가 걸린 PDF는 처리할 수 없습니다. 암호를 해제한 뒤 다시 시도해 주세요.');
          var delta = +opt('rtangle') || 90;
          var scope = opt('rtscope') || 'all';
          src.getPages().forEach(function (page, idx) {
            var pageNum = idx + 1;
            var apply = pick ? pick.indexOf(idx) >= 0 : (scope === 'all' || (scope === 'odd' && pageNum % 2 === 1) || (scope === 'even' && pageNum % 2 === 0));
            if (!apply) return;
            var next = ((page.getRotation().angle + delta) % 360 + 360) % 360;
            page.setRotation(PDFLib.degrees(next));
          });
          var bytes = await src.save();
          var blob = new Blob([bytes], { type: 'application/pdf' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a'); a.href = url; a.download = 'formda-rotated.pdf';
          trackUtil('download_util', { format: 'pdf' });
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        } catch (e) { failed = true;
          alert('PDF 회전 중 오류가 발생했습니다: ' + (e && e.message ? e.message : e));
        } finally { doneBtn(makeBtn, label, !failed); makeBtn.disabled = false; busy = false; }
      }
      makeBtn.addEventListener('click', rotate);
      // '쪽 지정'을 고르면 쪽 번호 입력칸을 보여 준다(11/30: 스캔본 한 장만 뒤집힌 경우)
      var rtPages = host.querySelector('#rtPages');
      host.querySelectorAll('input[name=rtscope]').forEach(function (el) {
        el.addEventListener('change', function () { var on = opt('rtscope') === 'pick'; rtPages.style.display = on ? '' : 'none'; if (on) rtPages.focus(); });
      });
      render();
    },
  };

  function boot() {
    var t = root.FORMDA_TEXT_TOOL;
    if (!t) return;
    var host = document.getElementById('textTool');
    if (!host || !TOOLS[t.kind]) return;
    TOOLS[t.kind](host, t.sample || {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // 빌드(노드)에서 썸네일/테스트용으로 코어 노출
  root.FormdaText = { romanizeWord: romanizeWord, syllables: syllables, surname: surname, romanizeAddress: romanizeAddress };
})(typeof window !== 'undefined' ? window : this);
