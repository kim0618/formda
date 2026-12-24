// 폼다 엔진 - 문서 미리보기 렌더 (docType별, A4 페이지 단위 + 표준 양식 + 자동 페이지네이션)
// 기본: 여러 .doc-page (품목 많으면 2페이지+). opts.single=true: 썸네일용 1페이지.
(function (root) {
  'use strict';
  root.Formda = root.Formda || {};
  var calc = root.Formda.calc;

  var PAGE_ROWS = 14;  // 무료: 한 페이지(=14행)로 고정. 멀티페이지는 추후 프리미엄
  var THUMB_MIN = 9;   // 썸네일 최소 채움 행

  function esc(s) { return calc.esc(s); }
  // 문서 번호: '2026-001' -> '제 2026-001 호'. 사용자가 '제 12 호'·'제12호'·'12호'처럼 이미 적었으면 겹치지 않게 정리
  function docNoText(v) {
    var n = String(v == null ? '' : v).trim().replace(/^제\s*/, '').replace(/\s*호$/, '').trim();
    return n ? '제 ' + n + ' 호' : '';
  }
  // 수신인 뒤 존칭: 사용자가 이미 '님'·'귀하'·'귀중' 등을 적었으면 자동 존칭을 붙이지 않는다(귀하 중복 방지)
  var HONORIFIC_RE = /(귀하|귀중|님|앞|께|좌하|貴下|貴中)$/;
  function hasHonorific(name) { return HONORIFIC_RE.test(String(name == null ? '' : name).trim()); }
  function recvHTML(name, suffix, bold) {
    var n = String(name == null ? '' : name).trim();
    if (!n) return '&nbsp;' + (suffix ? ' ' + (bold ? '<b>' + esc(suffix) + '</b>' : esc(suffix)) : '');
    if (!suffix || hasHonorific(n)) return esc(n);
    return esc(n) + ' ' + (bold ? '<b>' + esc(suffix) + '</b>' : esc(suffix));
  }
  function comma(n) { return calc.comma(n); }

  function sealHTML(state, cfg) {
    if (!cfg.showSeal) return '';
    if (state.sealImg) return '<img class="qt-seal-img" src="' + state.sealImg + '" alt="도장">';
    return '<span class="qt-seal">(인)</span>';
  }

  // 품목 1행. 거래명세서(cfg.taxColumns): 월일 + 공급가액·세액 분리(표준)
  function row(items, gi, cfg, vat, mmdd) {
    var tax = !!cfg.taxColumns;
    var cols = tax ? 7 : 6;
    var it = items[gi];
    if (!it) {
      var e = ''; for (var j = 0; j < cols; j++) e += '<td></td>';
      return '<tr class="qt-er">' + e + '</tr>';
    }
    var qty = it.qty || 0, price = it.price || 0, line = qty * price;
    // 첫 열: 거래명세서=월일, 그 외=No
    var common =
      '<td class="c">' + ((tax || cfg.dateColumn) ? mmdd : (gi + 1)) + '</td>' +
      '<td class="l">' + (esc(it.name) || '') + '</td>' +
      '<td class="c">' + (esc(it.spec) || '') + '</td>' +
      '<td class="c">' + (qty || '') + '</td>' +
      '<td class="r">' + (price ? comma(price) : '') + '</td>';
    if (tax) {
      var supply, svat;
      if (vat === '0.1') { supply = line; svat = calc.rnd(line * 0.1); }
      else if (vat === 'incl') { supply = calc.rnd(line / 1.1); svat = line - supply; }
      else { supply = line; svat = 0; }
      return '<tr>' + common +
        '<td class="r">' + (line ? comma(supply) : '') + '</td>' +
        '<td class="r">' + (line ? comma(svat) : '') + '</td></tr>';
    }
    return '<tr>' + common + '<td class="r">' + (line ? comma(line) : '') + '</td></tr>';
  }

  function rowsFor(items, start, count, cfg, vat, mmdd) {
    var h = '';
    for (var k = 0; k < count; k++) h += row(items, start + k, cfg, vat, mmdd);
    return h;
  }

  // 정보 박스 (공급자 / 공급받는자 공통). rows: 5행(등록번호·상호·대표자·주소·전화)
  function partyBox(label, f, seal) {
    var bizRow = f.biz ? '<tr><td class="k">업태/종목</td><td class="v">' + esc(f.biz) + '</td></tr>' : '';
    return '<table class="qt-supplier"><tbody>' +
      '<tr><th class="qt-side" rowspan="' + (f.biz ? 6 : 5) + '">' + label + '</th><td class="k">등록번호</td><td class="v">' + (esc(f.reg) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">상　호</td><td class="v">' + (esc(f.name) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">대표자</td><td class="v"><span>' + (esc(f.ceo) || '&nbsp;') + '</span>' + (seal || '') + '</td></tr>' +
      '<tr><td class="k">주　소</td><td class="v">' + (esc(f.addr) || '&nbsp;') + '</td></tr>' +
      bizRow +
      '<tr><td class="k">전　화</td><td class="v">' + (esc(f.tel) || '&nbsp;') + '</td></tr>' +
      '</tbody></table>';
  }

  function amountBox(t, cfg) {
    return '<div class="qt-amount">' +
      '<div class="k">' + ((cfg && cfg.amountLabel) || '합계금액') + '</div>' +
      // 반품이 더 커서 합계가 마이너스면 (-)를 붙여 적는다 (빈칸이면 금액 없는 문서로 보임)
      '<div class="v"><b>' + (t.total > 0 ? '一金 ' + calc.korAmount(t.total) + '원整' : (t.total < 0 ? '一金 (-) ' + calc.korAmount(-t.total) + '원整' : '')) + '</b>' +
      '<span>' + (t.total > 0 ? '(₩' + comma(t.total) + ')' : (t.total < 0 ? '(₩' + comma(t.total) + ')' : '')) + '</span></div>' +
    '</div>';
  }

  function titleMeta(state, cfg) {
    return '<div class="qt-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="qt-meta"><span>' + (state.date ? cfg.dateLabel + ' : ' + esc(state.date) : '') + '</span>' +
      '<span>' + (state.no ? cfg.numberLabel + ' : ' + esc(state.no) : '') + '</span></div>';
  }

  function firstHeader(state, cfg, t) {
    // 거래명세서: 공급받는자 + 공급자 두 박스 나란히 (세금계산서식 표준 구조)
    if (cfg.twoParty) {
      return titleMeta(state, cfg) +
        '<div class="qt-lead">' + esc(cfg.leadPhrase) + '</div>' +
        '<div class="qt-parties">' +
          partyBox(cfg.partyToLabel || '공급받는자', { reg: state.toReg, name: state.to, ceo: state.toCeo, addr: state.toAddr, tel: state.toTel }, '') +
          partyBox(cfg.partyFromLabel || '공급자', { reg: state.fromReg, name: state.from, ceo: state.fromCeo, addr: state.fromAddr, tel: state.fromTel, biz: state.fromBiz }, sealHTML(state, cfg)) +
        '</div>' +
        amountBox(t, cfg);
    }
    // 견적서 등: 수신("○○ 귀하") + 공급자 박스 1개(업태/종목 포함 6행)
    return titleMeta(state, cfg) +
      '<div class="qt-head">' +
        '<div class="qt-recv"><div class="qt-recv-name">' + recvHTML(state.to, cfg.recipientSuffix, true) + '</div>' +
          '<div class="qt-recv-sub">' + esc(cfg.leadPhrase) + '</div></div>' +
        '<table class="qt-supplier"><tbody>' +
          '<tr><th class="qt-side" rowspan="6">공급자</th><td class="k">등록번호</td><td class="v">' + (esc(state.fromReg) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">상　호</td><td class="v">' + (esc(state.from) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">대표자</td><td class="v"><span>' + (esc(state.fromCeo) || '&nbsp;') + '</span>' + sealHTML(state, cfg) + '</td></tr>' +
          '<tr><td class="k">주　소</td><td class="v">' + (esc(state.fromAddr) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">업태/종목</td><td class="v">' + (esc(state.fromBiz) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">전　화</td><td class="v">' + (esc(state.fromTel) || '&nbsp;') + '</td></tr>' +
        '</tbody></table>' +
      '</div>' +
      amountBox(t, cfg) +
      (cfg.receiptConfirm ? '<div class="qt-confirm">위 금액을 정히 영수합니다.</div>' : '');
  }

  function itemsTable(cfg, rowsHtml) {
    if (cfg.taxColumns) {
      return '<table class="qt-items tax">' +
        '<colgroup><col class="c-date"><col class="c-item"><col class="c-spec"><col class="c-qty"><col class="c-price"><col class="c-supply"><col class="c-tax"></colgroup>' +
        '<thead><tr><th>월일</th><th>품　목</th><th>규격</th><th>수량</th><th>단가</th><th>공급가액</th><th>세액</th></tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody></table>';
    }
    // 영수증: 첫 열을 월일로 (taxColumns 없이 단일 금액)
    var firstCol = cfg.dateColumn ? 'c-date' : 'c-no';
    var firstTh = cfg.dateColumn ? '월일' : 'No';
    return '<table class="qt-items">' +
      '<colgroup><col class="' + firstCol + '"><col class="c-item"><col class="c-spec"><col class="c-qty"><col class="c-price"><col class="c-amt"></colgroup>' +
      '<thead><tr><th>' + firstTh + '</th><th>품　목</th><th>규격</th><th>수량</th><th>단가</th><th>금액</th></tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody></table>';
  }

  function totalsBlock(state, cfg, t) {
    // 영수증: 부가세 분리 없이 합계만 (간이영수증 표준)
    if (cfg.singleTotal) {
      return '<table class="qt-tot"><tbody>' +
          '<tr class="sum"><td class="k">합　계</td><td class="v">' + comma(t.total) + ' 원</td></tr>' +
        '</tbody></table>' +
        (state.note ? '<div class="qt-note">' + esc(state.note) + '</div>' : '');
    }
    var tax = !!cfg.taxColumns;
    var vatLabel = tax ? '세　액' : '부 가 세';
    var sumLabel = tax ? '합계금액' : '합　계';
    var supplyLabel = tax ? '공급가액 합계' : '공급가액';
    var vatRow = cfg.showVat
      ? '<tr><td class="k">' + vatLabel + '</td><td class="v">' + comma(t.vat) + ' 원</td></tr>' : '';
    // 거래명세서 표준: 인수자 확인란
    var receiver = tax
      ? '<div class="qt-receiver">인수자 <span class="qt-sign"></span> (인)</div>' : '';
    var validity = (cfg.validity && state.validity)
      ? '<div class="qt-validity">견적 유효기간 : ' + esc(state.validity) + '</div>' : '';
    // 발주서 표준: 납품 조건란 (납기일자 / 납품장소 / 결제조건)
    var terms = '';
    if (cfg.deliveryTerms) {
      terms = '<table class="qt-terms"><tbody>' +
        '<tr><td class="k">납기일자</td><td class="v">' + (esc(state.deliveryDate) || '&nbsp;') + '</td>' +
            '<td class="k">납품장소</td><td class="v">' + (esc(state.deliveryPlace) || '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">결제조건</td><td class="v" colspan="3">' + (esc(state.paymentTerms) || '&nbsp;') + '</td></tr>' +
        '</tbody></table>';
    }
    // 청구서 표준: 결제 안내란 (납부기한 / 예금주 / 입금계좌)
    var payInfo = '';
    if (cfg.payInfo) {
      payInfo = '<table class="qt-terms"><tbody>' +
        '<tr><td class="k">납부기한</td><td class="v">' + (esc(state.payDue) || '&nbsp;') + '</td>' +
            '<td class="k">예금주</td><td class="v">' + (esc(state.payHolder) || '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">입금계좌</td><td class="v" colspan="3">' + (esc(state.payAccount) || '&nbsp;') + '</td></tr>' +
        '</tbody></table>';
    }
    // 거래명세서 표준: 미수금 정산란 (전잔액 + 당월 거래액 - 입금액 = 미수 잔액)
    var balance = '';
    if (cfg.balance) {
      // 전잔액·입금액을 비우면 0 대신 빈칸으로 (미수 잔액 계산에는 0으로 넣음)
      var blank = function (v) { return v === '' || v == null; };
      var prev = +state.prevBalance || 0, paid = +state.paidAmount || 0;
      var outstanding = prev + t.total - paid;
      balance = '<table class="qt-balance"><tbody><tr>' +
        '<td class="k">전잔액</td><td class="v">' + (blank(state.prevBalance) ? '&nbsp;' : comma(prev)) + '</td>' +
        '<td class="k">당월 거래액</td><td class="v">' + comma(t.total) + '</td>' +
        '<td class="k">입금액</td><td class="v">' + (blank(state.paidAmount) ? '&nbsp;' : comma(paid)) + '</td>' +
        '<td class="k hl">미수 잔액</td><td class="v hl">' + comma(outstanding) + '</td>' +
        '</tr></tbody></table>';
    }
    return '<table class="qt-tot"><tbody>' +
        '<tr><td class="k">' + supplyLabel + '</td><td class="v">' + comma(t.supply) + ' 원</td></tr>' +
        vatRow +
        '<tr class="sum"><td class="k">' + sumLabel + '</td><td class="v">' + comma(t.total) + ' 원</td></tr>' +
      '</tbody></table>' +
      balance +
      terms +
      payInfo +
      validity +
      (state.note ? '<div class="qt-note">' + esc(state.note) + '</div>' : '') +
      receiver;
  }

  // .doc-fit = 뷰어 확대·축소 대상 요소(콘텐츠 높이 초과 시 자동 축소는 하지 않음; 긴 자유 텍스트는 개별 CSS max-height로 클리핑됨)
  function pageEl(inner, cls) { return '<div class="doc-page' + (cls ? ' ' + cls : '') + '"><div class="doc-fit">' + inner + '</div><div class="doc-wm" aria-hidden="true"></div><div class="doc-url" aria-hidden="true">formda.kr · 무료 문서 작성</div></div>'; }

  function wrap(inner, opts, cls) {
    return opts.single ? pageEl(inner, cls) : '<div class="doc-pages">' + pageEl(inner, cls) + '</div>';
  }

  // 기본 레이아웃 (견적서 / 거래명세서)
  function renderDefault(state, cfg, opts) {
    var t = calc.totals(state.items, state.vat, !!cfg.taxColumns);
    var minRows = opts.single ? THUMB_MIN : (cfg.maxItems || PAGE_ROWS);
    var n = Math.max(state.items.length, minRows);
    var mmdd = '';
    if (state.date) { var dp = String(state.date).split('-'); if (dp.length === 3) mmdd = dp[1] + '/' + dp[2]; }
    return wrap(firstHeader(state, cfg, t) + itemsTable(cfg, rowsFor(state.items, 0, n, cfg, state.vat, mmdd)) + totalsBlock(state, cfg, t), opts);
  }

  // 영수증 레이아웃: 금액이 주인공인 슬립형 (제목 → 받는분 → 큰 금액 → 영수확인 → 내역 → 공급자)
  // 긴 금액(조 단위)이 좁은 칸에서 잘리지 않게 글자를 줄이고, 그래도 넘치면 줄을 바꾼다(12/17)
  function numTd(v, span) { return '<td class="r' + (String(v).replace(/<[^>]+>/g, '').length > (span ? 22 : 11) ? ' n-sm' : '') + '"' + (span ? ' colspan="' + span + '"' : '') + '>' + v + '</td>'; }
  function renderReceipt(state, cfg, opts) {
    var t = calc.totals(state.items, state.vat, !!cfg.taxColumns);
    var minRows = opts.single ? 5 : (cfg.maxItems || 8);
    var n = Math.max(state.items.length, minRows);
    var rows = '';
    for (var k = 0; k < n; k++) {
      var it = state.items[k];
      if (!it) { rows += '<tr class="qt-er"><td></td><td></td><td></td><td></td><td></td></tr>'; continue; }
      var line = (it.qty || 0) * (it.price || 0);
      rows += '<tr><td class="l">' + (esc(it.name) || '') + '</td>' +
        '<td class="l">' + (esc(it.spec) || '') + '</td>' +
        '<td class="c">' + (it.qty || '') + '</td>' +
        numTd(it.price ? comma(it.price) : '') +
        numTd(line ? comma(line) : '') + '</tr>';
    }
    var inner =
      '<div class="rc-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="qt-meta"><span>No. ' + (esc(state.no) || '') + '</span>' +
        '<span>' + (state.date ? cfg.dateLabel + ' : ' + esc(state.date) : '') + '</span></div>' +
      '<div class="rc-recv">' + recvHTML(state.to, cfg.recipientSuffix, true) + '</div>' +
      '<div class="rc-amount">' +
        '<div class="rc-amount-kr">일금 ' + (t.total > 0 ? calc.korAmount(t.total) + '원정' : '') + '</div>' +
        '<div class="rc-amount-num">₩ ' + comma(t.total) + '</div></div>' +
      '<div class="rc-confirm">위 금액을 정히 영수합니다.</div>' +
      '<table class="rc-items"><colgroup><col style="width:38%"><col style="width:16%"><col style="width:12%"><col style="width:17%"><col style="width:17%"></colgroup>' +
        '<thead><tr><th>품　목</th><th>규격</th><th>수량</th><th>단가</th><th>금액</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      (state.note ? '<div class="qt-note">' + esc(state.note) + '</div>' : '') +
      rcSupplier(state, cfg);
    return wrap(inner, opts);
  }
  // 영수증·입금표 공급자(돈을 받은 쪽) 표
  function rcSupplier(state, cfg) {
    return '<table class="qt-supplier rc-supplier"><tbody>' +
        '<tr><th class="qt-side" rowspan="6">공급자</th><td class="k">등록번호</td><td class="v">' + (esc(state.fromReg) || '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">상　호</td><td class="v">' + (esc(state.from) || '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">대표자</td><td class="v"><span>' + (esc(state.fromCeo) || '&nbsp;') + '</span>' + sealHTML(state, cfg) + '</td></tr>' +
        '<tr><td class="k">주　소</td><td class="v">' + (esc(state.fromAddr) || '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">업태/종목</td><td class="v">' + (esc(state.fromBiz) || '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">전　화</td><td class="v">' + (esc(state.fromTel) || '&nbsp;') + '</td></tr>' +
      '</tbody></table>';
  }

  // ===== 12/09 입금표 (영수증 도구 depKind) =====
  // 법정 서식 없음. 영수증 틀 + 입금일·입금 방법 + 내역(내역·비고·금액) + 외상 잔액 정산(입금 전 잔액이 있을 때만)
  function renderDeposit(state, cfg, opts) {
    var s = state, t = calc.totals(state.items, '0', false);
    var minRows = opts.single ? 4 : (cfg.maxItems || 8);
    var n = Math.max(state.items.length, minRows), rows = '';
    for (var k = 0; k < n; k++) {
      var it = state.items[k];
      if (!it) { rows += '<tr class="qt-er"><td></td><td></td><td></td><td></td></tr>'; continue; }
      var line = (it.qty || 0) * (it.price || 0);
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + (esc(it.name) || '') + '</td><td class="l">' + (esc(it.spec) || '') + '</td><td class="r">' + (line ? comma(line) : '') + '</td></tr>';
    }
    var hasPrev = s.prevBalance !== '' && s.prevBalance != null, prev = Number(s.prevBalance) || 0, rest = prev - t.total;
    var bal = hasPrev
      ? '<table class="dp-bal"><tbody><tr><td class="k">입금 전 잔액</td><td class="v">' + comma(prev) + ' 원</td>' +
          '<td class="k">이번 입금액</td><td class="v">' + comma(t.total) + ' 원</td>' +
          '<td class="k">남은 잔액</td><td class="v' + (rest < 0 ? ' pm-neg' : '') + '"><b>' + (rest < 0 ? '-' + comma(-rest) : comma(rest)) + ' 원</b></td></tr></tbody></table>'
      : '';
    var inner =
      '<div class="rc-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="qt-meta"><span>No. ' + (esc(s.no) || '') + '</span>' +
        '<span>' + (s.date ? cfg.dateLabel + ' : ' + esc(s.date) : '') + '</span></div>' +
      '<div class="rc-recv">' + recvHTML(s.to, cfg.recipientSuffix, true) + '</div>' +
      '<div class="rc-amount">' +
        '<div class="rc-amount-kr">일금 ' + (t.total > 0 ? calc.korAmount(t.total) + '원정' : '') + '</div>' +
        '<div class="rc-amount-num">₩ ' + comma(t.total) + '</div></div>' +
      '<div class="rc-confirm">위 금액을 정히 영수합니다.</div>' +
      '<table class="dp-info"><tbody><tr><td class="k">입금일</td><td class="v">' + (korDate(s.depDate) || '&nbsp;') + '</td>' +
        '<td class="k">입금 방법</td><td class="v">' + (esc(s.depMethod) || '&nbsp;') + '</td></tr></tbody></table>' +
      '<table class="rc-items dp-items"><colgroup><col style="width:8%"><col style="width:40%"><col style="width:30%"><col style="width:22%"></colgroup>' +
        '<thead><tr><th>No</th><th>내　역</th><th>비　고</th><th>금　액</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      bal +
      (s.note ? '<div class="qt-note">' + esc(s.note) + '</div>' : '') +
      rcSupplier(s, cfg);
    return wrap(inner, opts);
  }

  // ===== 12/23 현금수령증 (영수증 도구 crKind) =====
  // 법정 서식 없음. 민법 제474조(변제자는 변제받는 자에게 영수증을 청구할 수 있다). 근거 ~/notes/formda-cashrecv/조사요약_1223.md
  // [값, 칩 이름, 문서에 적는 명목]
  var CR_WHY = [
    ['goods', '물품·차량 대금', '물품 대금'], ['deposit', '계약금', '계약금'], ['mid', '중도금', '중도금'], ['bal', '잔금', '잔금'],
    ['guar', '보증금', '보증금'], ['wage', '급여', '급여'], ['loan', '빌려준 돈 상환', '빌려준 돈 상환'],
    ['settle', '합의금', '합의금'], ['etc', '기타', ''],
  ];
  function crWhyText(s) {
    if (s.crWhy === 'etc') return String(s.crWhyEtc || '').trim();
    for (var i = 0; i < CR_WHY.length; i++) if (CR_WHY[i][0] === s.crWhy) return CR_WHY[i][2];
    return '';
  }
  function crTitle(s) {
    var pre = s.crWhy === 'wage' ? '급여 ' : '';
    var t = s.crTitle === 'conf' ? '현금 수령 확인서' : '현금수령증';
    return pre ? pre + t : (s.crTitle === 'conf' ? t : '현 금 수 령 증');
  }
  // 입력 화면 안내와 문서가 같은 값을 쓰도록 계산을 한곳에 둔다
  function crCalc(s) {
    var amt = Number(s.crAmt) || 0, cash = Number(s.crCash) || 0, gross = Number(s.crGross) || 0, ded = Number(s.crDed) || 0;
    var total = Number(s.crTotal) || 0, prev = Number(s.crPrev) || 0;
    var pay = s.crWhy === 'wage';
    return {
      amt: amt, cash: cash, bank: amt - cash, mixBad: s.crHow === 'mix' && (cash <= 0 || cash >= amt),
      pay: pay, gross: gross, ded: ded, net: gross - ded, netShow: pay && gross > 0,
      part: s.crPart === 'on' && total > 0, total: total, prev: prev, left: total - prev - amt,
    };
  }
  function renderCash(state, cfg, opts) {
    var s = state, c = crCalc(s), why = crWhyText(s);
    var row = function (k, v) { return '<tr><td class="k">' + k + '</td><td class="v" colspan="3">' + v + '</td></tr>'; };
    var won = function (n) { return comma(n) + '원'; };
    var how = s.crHow === 'bank' ? '계좌이체' : s.crHow === 'mix' ? (c.mixBad ? '현금 + 계좌이체' : '현금 ' + won(c.cash) + ', 계좌이체 ' + won(c.bank)) : '현금';
    var itemOn = s.crItem && !c.pay && s.crWhy !== 'etc';
    var rows =
      row('명　목', vOr(why)) +
      (itemOn ? row('내　용', esc(s.crItem)) : '') +
      (c.pay && s.crPeriod ? row('해당 기간', esc(s.crPeriod)) : '') +
      (c.netShow ? '<tr><td class="k">지급 총액</td><td class="v">' + won(c.gross) + '</td><td class="k">공제액</td><td class="v">' + won(c.ded) + '</td></tr>' : '') +
      row('받은 날', korDate(s.crDate) || '&nbsp;') +
      row('받은 방법', how) +
      (c.part ? '<tr><td class="k">전체 금액</td><td class="v">' + won(c.total) + '</td><td class="k">전에 받은 금액</td><td class="v">' + won(c.prev) + '</td></tr>' +
        '<tr><td class="k">이번에 받은 금액</td><td class="v">' + won(c.amt) + '</td><td class="k">남은 금액</td><td class="v">' + (c.left >= 0 ? won(c.left) : '&nbsp;') + '</td></tr>' : '');
    var payer = (s.crPName || s.crPTel || s.crPAddr) ?
      '<table class="kp-tbl kp-tbl2 cr-payer"><tbody>' +
        '<tr><th class="kp-side" rowspan="' + (s.crPAddr ? 2 : 1) + '">준<br>사람</th><td class="k">' + (c.pay ? '상호(성명)' : '성　명') + '</td><td class="v">' + vOr(s.crPName) + '</td><td class="k">연락처</td><td class="v">' + vOr(s.crPTel) + '</td></tr>' +
        (s.crPAddr ? row('주　소', esc(s.crPAddr)) : '') +
      '</tbody></table>' : '';
    var confirm = '위 금액을 ' + (why ? esc(why) + ' 명목으로 ' : '') + '정히 수령하였' + (s.crTitle === 'conf' ? '음을 확인합니다.' : '습니다.');
    var inner =
      '<div class="kp-page cr-page">' +
        '<div class="rc-title' + (crTitle(s).length > 7 ? ' cr-title-long' : '') + '">' + esc(crTitle(s)) + '</div>' +
        '<div class="rc-amount kp-amount">' +
          '<div class="rc-amount-kr">一金 ' + (c.amt > 0 ? calc.korAmount(c.amt) + '원整' : '') + '</div>' +
          '<div class="rc-amount-num">(₩ ' + comma(c.amt) + ')</div></div>' +
        '<table class="kp-tbl"><tbody>' + rows + '</tbody></table>' +
        payer +
        '<div class="rc-confirm kp-confirm">' + confirm + '</div>' +
        (s.note ? '<div class="kp-note"><b>비고</b> ' + esc(s.note) + '</div>' : '') +
        '<div class="kp-foot">' +
          '<div class="kp-date">' + korDate(s.date) + '</div>' +
          '<table class="kp-sign"><tbody>' +
            '<tr><th class="kp-side" rowspan="3">받은<br>사람</th><td class="k">성　명</td><td class="v"><span>' + vOr(s.crName) + '</span><span class="kp-sig">(서명 또는 인)</span>' + (s.sealImg ? '<img class="qt-seal-img" src="' + s.sealImg + '" alt="도장">' : '') + '</td>' +
              '<td class="k">생년월일</td><td class="v">' + (korDate(s.crBirth) || '&nbsp;') + '</td></tr>' +
              row('주　소', vOr(s.crAddr)) + row('연락처', vOr(s.crTel)) +
          '</tbody></table>' +
          (s.crAgent === 'on' ? '<div class="kp-ownsign">위 금액을 대신 받았습니다.　대리인　<b>' + vOr(s.crAgName) + '</b>' + (s.crAgRel ? '　(받은 사람의 ' + esc(s.crAgRel) + ')' : '') + '　(서명 또는 인)</div>' : '') +
          '<div class="kp-to">' + (s.crPName ? esc(s.crPName) + ' 귀하' : '') + '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 12/09 현금보관증 (영수증 도구 kpKind) =====
  // 개인 간 법정 서식 없음. 금액 표기·"위의 금액을 정히 보관합니다"는 관공서 금전 보관증(출입국관리법 시행규칙 별지26 등) 원문,
  // 약정은 민법 694(동의 없이 사용 금지)·698·699(언제든 반환 청구, 소비임치는 702)·475(채권증서 반환)
  function renderKeep(state, cfg, opts) {
    var s = state, amt = Number(s.kpAmt) || 0;
    var terms = String(s.kpTerms || '').split('|');
    var demand = s.kpRetType === 'demand' || !s.kpRetDate;
    var when = demand ? '맡긴 사람이 돌려 달라고 하면 즉시' : korDate(s.kpRetDate) + '까지';
    var how = s.kpRetMethod === 'account' ? (s.kpRetAcct ? '위 계좌로 이체하여' : '맡긴 사람의 계좌로 이체하여') : '현금으로';
    var list = [];
    if (terms.indexOf('nouse') >= 0) list.push('보관인은 맡긴 사람의 동의 없이 위 금액을 사용하지 않습니다.');
    list.push('보관인은 위 금액을 ' + when + ' 맡긴 사람에게 ' + how + ' 돌려드립니다.');
    if (terms.indexOf('return') >= 0) list.push('위 금액을 돌려받을 때 맡긴 사람은 이 보관증을 보관인에게 돌려줍니다.');
    var row = function (k, v) { return '<tr><td class="k">' + k + '</td><td class="v" colspan="3">' + v + '</td></tr>'; };
    var person = function (nm, birth, addr, tel) {
      return '<tr><td class="k">성　명</td><td class="v">' + vOr(nm) + '</td><td class="k">생년월일</td><td class="v">' + (korDate(birth) || '&nbsp;') + '</td></tr>' +
        row('주　소', vOr(addr)) + row('연락처', vOr(tel));
    };
    var inner =
      '<div class="kp-page">' +
        '<div class="rc-title">' + esc(cfg.docTitle) + '</div>' +
        '<div class="rc-amount kp-amount">' +
          '<div class="rc-amount-kr">一金 ' + (amt > 0 ? calc.korAmount(amt) + '원整' : '') + '</div>' +
          '<div class="rc-amount-num">(₩ ' + comma(amt) + ')</div></div>' +
        '<table class="kp-tbl"><tbody>' +
          '<tr><th class="kp-side" rowspan="3">맡긴<br>사람</th>' + person(s.kpOwnName, s.kpOwnBirth, s.kpOwnAddr, s.kpOwnTel).replace(/^<tr>/, '') +
        '</tbody></table>' +
        '<table class="kp-tbl kp-tbl2"><tbody>' +
          (s.kpPurpose ? row('보관 목적', esc(s.kpPurpose)) : '') +
          row('돌려줄 날', demand ? '맡긴 사람이 요구할 때' : korDate(s.kpRetDate)) +
          row('돌려줄 방법', s.kpRetMethod === 'account' ? '계좌이체' + (s.kpRetAcct ? ' · ' + esc(s.kpRetAcct) : '') : '현금') +
        '</tbody></table>' +
        '<div class="rc-confirm kp-confirm">위의 금액을 정히 보관합니다.</div>' +
        '<ol class="kp-terms">' + list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>' +
        (s.note ? '<div class="kp-note"><b>특약</b> ' + esc(s.note) + '</div>' : '') +
        '<div class="kp-foot">' +
          '<div class="kp-date">' + korDate(s.date) + '</div>' +
          '<table class="kp-sign"><tbody>' +
            '<tr><th class="kp-side" rowspan="3">보관인</th><td class="k">성　명</td><td class="v"><span>' + vOr(s.kpName) + '</span><span class="kp-sig">(서명 또는 인)</span>' + (s.sealImg ? '<img class="qt-seal-img" src="' + s.sealImg + '" alt="도장">' : '') + '</td>' +
              '<td class="k">생년월일</td><td class="v">' + (korDate(s.kpBirth) || '&nbsp;') + '</td></tr>' +
              row('주　소', vOr(s.kpAddr)) + row('연락처', vOr(s.kpTel)) +
          '</tbody></table>' +
          (s.kpOwnSign === 'on' ? '<div class="kp-ownsign">위 내용을 확인하고 위 금액을 맡겼습니다.　맡긴 사람　<b>' + vOr(s.kpOwnName) + '</b>　(서명 또는 인)</div>' : '') +
          '<div class="kp-to">' + (s.kpOwnName ? esc(s.kpOwnName) + ' 귀하' : '') + '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 12/22 기부금 영수증 (영수증 도구 dnKind) =====
  // 소득세법 시행규칙 별지 제45호의2서식(개정 2026. 1. 2.), 법인 기부자는 법인세법 시행규칙 별지 제63호의3서식(칸 같음). 뒤쪽 작성방법의 근거법령 코드·기부금 구분 코드
  var DN_LAWS = [
    ['101', '「법인세법」 제24조제2항제1호가목·나목', '국가·지방자치단체, 국방헌금'],
    ['102', '「법인세법」 제24조제2항제1호다목', '이재민 구호금품'],
    ['103', '「법인세법」 제24조제2항제1호라목', '사립학교·비영리 교육재단 등'],
    ['104', '「법인세법」 제24조제2항제1호마목', '병원(시설비·교육비·연구비)'],
    ['105', '「법인세법」 제24조제2항제1호바목', '사회복지 모금·배분 법인(지정)'],
    ['116', '「소득세법」 제34조제2항제1호나목', '특별재난지역 자원봉사 용역'],
    ['201', '「정치자금법」에 따른 정당', '정당(후원회, 선거관리위원회 포함)'],
    ['401', '「법인세법 시행령」 제39조제1항제1호가목', '사회복지법인'],
    ['402', '「법인세법 시행령」 제39조제1항제1호나목', '어린이집'],
    ['403', '「법인세법 시행령」 제39조제1항제1호다목', '유치원·학교 등'],
    ['404', '「법인세법 시행령」 제39조제1항제1호라목', '의료법인'],
    ['405', '「법인세법 시행령」 제39조제1항제1호마목', '종교 목적 비영리법인(소속단체 포함)'],
    ['406', '「법인세법 시행령」 제39조제1항제1호바목', '재정경제부장관 지정 법인'],
    ['407', '「법인세법 시행령」 제39조제1항제2호가목', '학교장 등 추천 개인 장학금'],
    ['408', '「법인세법 시행령」 제39조제1항제2호나목', '공익신탁'],
    ['409', '「법인세법 시행령」 제39조제1항제2호다목', '재정경제부장관 지정 기부금'],
    ['410', '「법인세법 시행령」 제39조제1항제4호', '무료·실비 사회복지시설'],
    ['411', '「법인세법 시행령」 제39조제1항제6호', '지정 국제기구'],
    ['421', '「소득세법 시행령」 제80조제1항제2호', '노동조합 등 회비'],
    ['422', '「소득세법 시행령」 제80조제1항제5호', '공익단체'],
    ['461', '「조세특례제한법」 제88조의4', '우리사주조합'],
    ['462', '「조세특례제한법」 제58조', '고향사랑 기부금'],
  ];
  var DN_CODES = [
    ['10', '특례기부금'], ['20', '조특법 제76조 기부금(정치자금)'], ['40', '일반기부금 (종교단체 제외)'], ['41', '일반기부금 중 종교단체 기부금'],
    ['42', '우리사주조합 기부금'], ['43', '고향사랑 기부금'], ['44', '고향사랑 기부금 (특별재난지역)'], ['50', '공제 대상 아닌 기부금'],
  ];
  function dnLawText(s) {
    if (s.dnLaw === 'etc') return s.dnLawEtc || '';
    for (var i = 0; i < DN_LAWS.length; i++) if (DN_LAWS[i][0] === s.dnLaw) return DN_LAWS[i][1];
    return '';
  }
  function dnAmt(it, gd) { return gd ? (Number(it.qty) || 0) * (Number(it.price) || 0) : (Number(it.price) || 0); }
  function renderDonation(state, cfg, opts) {
    var s = state, corp = s.dnDonorType === 'corp', gd = s.dnType === 'goods', br = s.dnBranch === 'on', via = s.dnVia === 'on';
    var items = (s.items || []).filter(function (it) { return it && (it.d || it.name || Number(it.price)); });
    var k = function (t, extra) { return '<td class="k"' + (extra || '') + '>' + t + '</td>'; };
    var v = function (t, extra) { return '<td class="v"' + (extra || '') + '>' + (t || '&nbsp;') + '</td>'; };
    var sec = function (mark, label, rows) { return '<tr><th class="dn-side" rowspan="' + rows + '"><span class="dn-mk">' + mark + '</span><br>' + label + '</th>'; };
    var dRows = items.map(function (it) {
      return '<tr><td class="c">' + esc(s.dnCode || '') + '</td><td class="c">' + (gd ? '현물' : '금전') + '</td><td class="c">' + esc(it.d || '') + '</td>' +
        '<td>' + (gd ? esc(it.name || '') : '') + '</td><td class="c">' + (gd && it.qty ? comma(it.qty) : '') + '</td><td class="r">' + (gd && it.price ? comma(it.price) : '') + '</td>' +
        '<td class="r">' + (dnAmt(it, gd) ? comma(dnAmt(it, gd)) : '') + '</td></tr>';
    });
    for (var e = dRows.length; e < (corp ? 4 : 6); e++) dRows.push('<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>');
    var inner =
      '<div class="dn-page">' +
        '<div class="dn-form">■ ' + (corp ? '법인세법 시행규칙 [별지 제63호의3서식]' : '소득세법 시행규칙 [별지 제45호의2서식]') + ' &lt;개정 2026. 1. 2.&gt;</div>' +
        '<table class="dn-no"><tbody><tr><td class="k">일련번호</td><td class="v">' + vOr(s.no) + '</td></tr></tbody></table>' +
        '<div class="rc-title dn-title">' + esc(cfg.docTitle) + '</div>' +
        '<table class="dn-tbl"><colgroup><col style="width:11%"><col style="width:17%"><col style="width:27%"><col style="width:19%"><col style="width:26%"></colgroup><tbody>' +
          sec('❶', '기부자', 2) + k('성명<br>(법인명)') + v(esc(s.dnDonor)) + k('주민등록번호<br>(사업자등록번호)') + v(esc(s.dnDonorId)) + '</tr>' +
          '<tr>' + k('주소<br>(소재지)') + v(esc(s.dnDonorAddr), ' colspan="3"') + '</tr>' +
          sec('❷', '기부금<br>단체', 4) + k('단 체 명') + v(esc(s.dnOrg)) + k('사업자등록번호<br>(고유번호)') + v(esc(s.dnOrgNo)) + '</tr>' +
          '<tr>' + k('(지점명' + (corp ? '*' : '') + ')') + v(br ? esc(s.dnBrName) : '') + k('(지점 사업자<br>등록번호 등)') + v(br ? esc(s.dnBrNo) : '') + '</tr>' +
          '<tr>' + k('소 재 지') + v(esc(s.dnOrgAddr)) + k(corp ? '기부금공제대상<br>공익법인등<br>근거법령' : '기부금공제대상<br>기부금단체<br>근거법령') + v('<span class="dn-law">' + esc(dnLawText(s)) + '</span>') + '</tr>' +
          '<tr>' + k('(지점 소재지)') + v(br ? esc(s.dnBrAddr) : '', ' colspan="3"') + '</tr>' +
          '<tr><td class="dn-note" colspan="5">* 기부금 단체의 지점(분사무소)이 기부받은 경우, 지점명 등을 추가로 기재할 수 있습니다.</td></tr>' +
          sec('❸', '기부금<br>모집처<br><span class="dn-sm">(언론기관 등)</span>', 2) + k('단 체 명') + v(via ? esc(s.dnViaName) : '') + k('사업자등록번호') + v(via ? esc(s.dnViaNo) : '') + '</tr>' +
          '<tr>' + k('소 재 지') + v(via ? esc(s.dnViaAddr) : '', ' colspan="3"') + '</tr>' +
        '</tbody></table>' +
        '<div class="dn-sec">❹ 기부내용</div>' +
        '<table class="dn-items"><colgroup><col style="width:8%"><col style="width:10%"><col style="width:22%"><col style="width:20%"><col style="width:8%"><col style="width:13%"><col style="width:19%"></colgroup>' +
          '<thead><tr><th rowspan="2">코 드</th><th rowspan="2">구 분<br><span class="dn-sm">(금전 또는<br>현물)</span></th><th rowspan="2">연월일</th><th colspan="3">내 용</th><th rowspan="2">금 액</th></tr>' +
          '<tr><th>품명</th><th>수량</th><th>단가</th></tr></thead><tbody>' + dRows.join('') +
        '</tbody></table>' +
        '<p class="dn-ask">「소득세법」 제34조, 「조세특례제한법」 제58조ㆍ제76조ㆍ제88조의4 및 「법인세법」 제24조에 따른 기부금을 위와 같이 기부하였음을 증명하여 주시기 바랍니다.</p>' +
        '<div class="dn-date">' + (korDate(s.date) || '년　　월　　일') + '</div>' +
        '<div class="dn-signline">신청인　<b>' + (s.dnApply === 'on' ? vOr(s.dnDonor) : '<span class="dn-blank"></span>') + '</b>　<span class="kp-sig">(서명 또는 인)</span></div>' +
        '<div class="dn-foot">' +
          '<div class="dn-confirm">위와 같이 기부금을 기부받았음을 증명합니다.</div>' +
          '<div class="dn-date">' + (korDate(s.date) || '년　　월　　일') + '</div>' +
          '<div class="dn-signline dn-recv">기부금 수령인　<b>' + vOr(s.dnRecv) + '</b>　<span class="kp-sig">(서명 또는 인)</span>' + (s.sealImg ? '<img class="qt-seal-img" src="' + s.sealImg + '" alt="도장">' : '') + '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 12/17 인수증 (영수증 도구 tkKind) =====
  // 법정 서식 없음. 받은 쪽이 써서 넘긴 쪽에 주는 확인(민법 474 변제자의 영수증청구권, 물건 인도도 변제).
  // 검수 결과 문구는 상법 69(상인간 매매: 받으면 지체없이 검사, 바로 알 수 없는 하자는 6월 안에 통지)를 바탕으로 폼다가 구성
  function renderTake(state, cfg, opts) {
    var s = state, w = s.tkWhat === 'docs' || s.tkWhat === 'car' ? s.tkWhat : 'goods';
    var title = w === 'docs' ? '서 류 인 수 증' : w === 'car' ? '차 량 인 수 증' : '인 수 증';
    var noun = w === 'docs' ? '위 서류를' : w === 'car' ? '위 차량과 물품을' : '위 물품을';
    var priced = s.tkPrice === 'on', items = s.items || [];
    var nameH = w === 'docs' ? '서　류' : w === 'car' ? '함께 받은 것' : '품　명', specH = w === 'docs' ? '원본·사본' : w === 'car' ? '비　고' : '규　격';
    var minRows = opts.single ? 3 : (w === 'car' ? 4 : w === 'docs' ? 6 : 8);
    var n = Math.max(items.length, minRows), rows = '', total = 0, cols = priced ? 7 : 5;
    for (var k = 0; k < n; k++) {
      var it = items[k];
      if (!it) { rows += '<tr class="qt-er">' + new Array(cols + 1).join('<td></td>') + '</tr>'; continue; }
      var line = (it.name || it.spec) ? (Number(it.qty) || 0) * (Number(it.price) || 0) : 0; total += line;
      var has = !!(it.name || it.spec);   // 품명·규격이 없는 행은 수량·단위·단가도 비운다(비운 직후 수량 1·단위만 남지 않게)
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + (esc(it.name) || '') + '</td><td class="l">' + (esc(it.spec) || '') + '</td>' +
        '<td class="r">' + (has && it.qty ? comma(it.qty) : '') + '</td><td class="c">' + (has ? esc(it.unit) || '' : '') + '</td>' +
        (priced ? numTd(has && it.price ? comma(it.price) : '') + numTd(has && line ? comma(line) : '') : '') + '</tr>';
    }
    if (priced) rows += '<tr class="tk-sum"><td colspan="5" class="c">합　계</td>' + numTd(total ? '<b>' + comma(total) + '</b>' : '', 2) + '</tr>';   // 합계는 단가·금액 두 칸에 걸쳐 조 단위도 한 줄로
    var colg = priced
      ? '<col style="width:6%"><col style="width:28%"><col style="width:20%"><col style="width:9%"><col style="width:8%"><col style="width:13%"><col style="width:16%">'
      : '<col style="width:7%"><col style="width:38%"><col style="width:29%"><col style="width:13%"><col style="width:13%">';
    var head = '<th>No</th><th>' + nameH + '</th><th>' + specH + '</th><th>수　량</th><th>단　위</th>' + (priced ? '<th>단　가</th><th>금　액</th>' : '');
    var side = function (t, rs) { return '<th class="kp-side"' + (rs > 1 ? ' rowspan="' + rs + '"' : '') + '>' + t + '</th>'; };
    var kv = function (k1, v1, k2, v2) { return '<td class="k">' + k1 + '</td><td class="v">' + v1 + '</td><td class="k">' + k2 + '</td><td class="v">' + v2 + '</td>'; };
    var toV = vOr(s.tkToName) + (s.tkToDept ? '<br><span class="tk-dept">' + esc(s.tkToDept) + '</span>' : '');
    var chk = s.tkCheck === 'ok' ? noun + ' 이상 없이 인수하였음을 확인합니다.' : s.tkCheck === 'issue' ? noun + ' 인수하였음을 확인합니다. 인수할 때 확인한 문제는 아래와 같습니다.' : noun + ' 정히 인수하였음을 확인합니다.';
    var issue = s.tkCheck === 'issue' ? '<div class="tk-issue"><b>확인한 문제</b> ' + (esc(s.tkIssue) || '&nbsp;') + '</div>' : '';
    var hidden = s.tkHidden === 'on' && s.tkCheck === 'ok' ?   // 유보 문구는 "이상 없이"를 확인할 때만 뜻이 있다
      '<p class="tk-hidden">인수할 때 겉으로 보아 알 수 없었던 하자나 부족은 이 인수증으로 이상이 없음을 확인한 것으로 보지 않습니다.</p>' : '';
    var inner =
      '<div class="kp-page">' +
        '<div class="rc-title">' + title + '</div>' +
        '<table class="kp-tbl tk-tbl"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:33%"><col style="width:12%"><col style="width:31%"></colgroup><tbody>' +
          '<tr>' + side('넘긴 쪽<br>(인계자)') + kv('상호·성명', vOr(s.tkFromName), '연락처', vOr(s.tkFromTel)) + '</tr>' +
          '<tr>' + side('받은 쪽<br>(인수자)') + kv('상호·성명', toV, '연락처', vOr(s.tkToTel)) + '</tr>' +
          '<tr>' + side('인　수', s.tkRef ? 2 : 1) + kv('인수일', korDate(s.date) || '&nbsp;', '장　소', vOr(s.tkPlace)) + '</tr>' +
          (s.tkRef ? '<tr><td class="k">계약·주문</td><td class="v" colspan="3">' + esc(s.tkRef) + '</td></tr>' : '') +
          (w === 'car'
            ? '<tr>' + side('차　량', 2) + kv('차량번호', vOr(s.tkCarNo), '차종·연식', vOr(s.tkCarModel)) + '</tr>' +
              '<tr>' + kv('주행거리', vOr(s.tkCarKm), '연료 잔량', vOr(s.tkCarFuel)) + '</tr>'
            : '') +
        '</tbody></table>' +
        '<table class="rc-items tk-items"><colgroup>' + colg + '</colgroup><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="rc-confirm kp-confirm tk-confirm">' + chk + '</div>' +
        issue + hidden +
        (s.note ? '<div class="kp-note"><b>비고</b> ' + esc(s.note) + '</div>' : '') +
        '<div class="kp-foot">' +
          '<div class="kp-date">' + korDate(s.date) + '</div>' +
          '<table class="kp-sign tk-sign"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:76%"></colgroup><tbody>' +
            '<tr>' + side('인수자') + '<td class="k">상호·성명</td><td class="v"><span>' + vOr(s.tkToName) + (s.tkToDept ? '　' + esc(s.tkToDept) : '') + '</span><span class="kp-sig">(서명 또는 인)</span>' + (s.sealImg ? '<img class="qt-seal-img" src="' + s.sealImg + '" alt="도장">' : '') + '</td></tr>' +
            (s.tkFromSign === 'on' ? '<tr>' + side('인계자') + '<td class="k">상호·성명</td><td class="v"><span>' + vOr(s.tkFromName) + '</span><span class="kp-sig">(서명 또는 인)</span></td></tr>' : '') +
          '</tbody></table>' +
          '<div class="kp-to">' + (s.tkFromName ? esc(s.tkFromName) + ' 귀하' : '') + '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 12/17 납품확인서·납품서 (거래명세서 도구 nbKind) =====
  // 민간 법정 서식 없음. 공급자가 만들어 납품받은 쪽 확인 서명을 받는다. 검수 결과 구분은 하도급법 8조②(검사 전이라도 수령증명서)·9조②(10일 안 검사 통지)를 바탕으로 폼다가 구성
  function renderDelivery(state, cfg, opts) {
    var s = state, slip = s.nbTitle === 'slip', sv = s.nbWhat === 'service';
    var title = slip ? '납 품 서' : '납 품 확 인 서';
    var noun = sv ? '위 용역 결과물을' : '위 물품을';
    var priced = s.nbPrice === 'on', items = s.items || [];
    var nameH = sv ? '과업·결과물' : '품　명', specH = sv ? '내용·검수 기준' : '규　격';
    var minRows = opts.single ? 3 : 8;
    var n = Math.max(items.length, minRows), rows = '', total = 0, cols = priced ? 7 : 5;
    for (var k = 0; k < n; k++) {
      var it = items[k];
      if (!it) { rows += '<tr class="qt-er">' + new Array(cols + 1).join('<td></td>') + '</tr>'; continue; }
      var has = !!(it.name || it.spec);
      var line = has ? (Number(it.qty) || 0) * (Number(it.price) || 0) : 0; total += line;
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + (esc(it.name) || '') + '</td><td class="l">' + (esc(it.spec) || '') + '</td>' +
        '<td class="r">' + (has && it.qty ? comma(it.qty) : '') + '</td><td class="c">' + (has ? esc(it.unit) || '' : '') + '</td>' +
        (priced ? numTd(has && it.price ? comma(it.price) : '') + numTd(has && line ? comma(line) : '') : '') + '</tr>';
    }
    if (priced) rows += '<tr class="tk-sum"><td colspan="5" class="c">합　계' + (s.nbVat === 'incl' ? ' (부가세 포함)' : s.nbVat === 'excl' ? ' (부가세 별도)' : s.nbVat === 'none' ? ' (부가세 없음)' : '') + '</td>' + numTd(total ? '<b>' + comma(total) + '</b>' : '', 2) + '</tr>';
    var colg = priced
      ? '<col style="width:6%"><col style="width:28%"><col style="width:20%"><col style="width:9%"><col style="width:8%"><col style="width:13%"><col style="width:16%">'
      : '<col style="width:7%"><col style="width:38%"><col style="width:29%"><col style="width:13%"><col style="width:13%">';
    var head = '<th>No</th><th>' + nameH + '</th><th>' + specH + '</th><th>수　량</th><th>단　위</th>' + (priced ? '<th>단　가</th><th>금　액</th>' : '');
    var side = function (t, rs) { return '<th class="kp-side"' + (rs > 1 ? ' rowspan="' + rs + '"' : '') + '>' + t + '</th>'; };
    var kv = function (k1, v1, k2, v2) { return '<td class="k">' + k1 + '</td><td class="v">' + v1 + '</td><td class="k">' + k2 + '</td><td class="v">' + v2 + '</td>'; };
    var chk = s.nbCheck === 'pass' ? noun + ' 납품받아 검수한 결과 합격임을 확인합니다.'
      : s.nbCheck === 'part' ? noun + ' 납품받아 검수하였으며, 아래 문제를 제외한 나머지는 합격임을 확인합니다.'
      : s.nbCheck === 'before' ? noun + ' 납품받았음을 확인합니다. 검수 결과는 따로 알립니다.'
      : noun + ' 납품받았음을 확인합니다.';
    var issue = s.nbCheck === 'part' ? '<div class="tk-issue nb-issue"><b>문제 내용</b> ' + (esc(s.nbIssue) || '&nbsp;') + '</div>' : '';
    var inner =
      '<div class="kp-page nb-page">' +
        '<div class="rc-title">' + title + '</div>' +
        '<div class="qt-meta"><span>' + (s.no ? 'No. ' + esc(s.no) : '') + '</span><span></span></div>' +
        '<table class="kp-tbl tk-tbl nb-tbl"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:33%"><col style="width:12%"><col style="width:31%"></colgroup><tbody>' +
          '<tr>' + side('납품한 쪽<br>(공급자)', 3) + kv('상　호', vOr(s.from), '등록번호', vOr(s.fromReg)) + '</tr>' +
          '<tr>' + kv('대표자', vOr(s.fromCeo), '연락처', vOr(s.fromTel)) + '</tr>' +
          '<tr><td class="k">주　소</td><td class="v" colspan="3">' + vOr(s.fromAddr) + '</td></tr>' +
          '<tr>' + side('납품<br>받은 쪽', s.toAddr ? 2 : 1) + kv('상호·성명', vOr(s.to), s.toReg && s.toTel ? '등록번호<br>연락처' : s.toReg ? '등록번호' : '연락처', s.toReg ? vOr(s.toReg) + (s.toTel ? '<br>' + esc(s.toTel) : '') : vOr(s.toTel)) + '</tr>' +
          (s.toAddr ? '<tr><td class="k">주　소</td><td class="v" colspan="3">' + esc(s.toAddr) + '</td></tr>' : '') +
          '<tr>' + side('납　품', s.nbRef ? 2 : 1) + kv('납품일', korDate(s.date) || '&nbsp;', '장　소', vOr(s.nbPlace)) + '</tr>' +
          (s.nbRef ? '<tr><td class="k">계약·발주</td><td class="v" colspan="3">' + esc(s.nbRef) + '</td></tr>' : '') +
        '</tbody></table>' +
        (slip ? '<div class="nb-lead">아래와 같이 납품합니다.</div>' : '') +
        '<table class="rc-items tk-items"><colgroup>' + colg + '</colgroup><thead><tr>' + head + '</tr></thead><tbody>' + rows + '</tbody></table>' +
        (s.note ? '<div class="kp-note"><b>비고</b> ' + esc(s.note) + '</div>' : '') +
        '<div class="kp-foot">' +
          '<div class="rc-confirm kp-confirm tk-confirm">' + chk + '</div>' +
          issue +
          '<div class="kp-date">' + korDate(s.nbChkDate || s.date) + '</div>' +
          '<table class="kp-sign tk-sign"><colgroup><col style="width:14%"><col style="width:13%"><col style="width:73%"></colgroup><tbody>' +
            '<tr>' + side('납품받은 쪽<br>확인') + '<td class="k">상호·확인자</td><td class="v"><span>' + vOr(s.to) + (s.nbToWho ? '　' + esc(s.nbToWho) : '') + '</span><span class="kp-sig">(서명 또는 인)</span></td></tr>' +
            '<tr>' + side('납품한 쪽') + '<td class="k">상호·대표자</td><td class="v"><span>' + vOr(s.from) + (s.fromCeo ? '　대표 ' + esc(s.fromCeo) : '') + '</span><span class="kp-sig">(인)</span>' + (s.sealImg ? '<img class="qt-seal-img" src="' + s.sealImg + '" alt="도장">' : '') + '</td></tr>' +
          '</tbody></table>' +
          (slip ? '<div class="kp-to">' + (s.to ? esc(s.to) + ' 귀중' : '') + '</div>' : '') +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 증명·증서 (certificate) 가족 =====
  function korDate(s) {
    if (!s) return '';
    var p = String(s).split('-');
    if (p.length !== 3) return esc(s);
    return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }
  function ctRow(label, v) {
    return '<tr><td class="k">' + label + '</td><td class="v">' + (esc(v) || '&nbsp;') + '</td></tr>';
  }
  // 입사일(시작일)부터 끝날(종료일 또는 발급일)까지 "N년 M개월"
  // 근속은 입사일을 포함해 센다: 끝날 다음 날까지의 만 개월 수(2018-03-01~2026-11-30 = 8년 9개월, 2024-02-29~2025-02-28 = 1년)
  function empSpan(from, to) {
    var f = String(from || '').split('-'), t0 = String(to || '').split('-');
    if (f.length !== 3 || t0.length !== 3) return '';
    var nd = new Date(+t0[0], +t0[1] - 1, +t0[2] + 1), t = [nd.getFullYear(), nd.getMonth() + 1, nd.getDate()];
    var m = (t[0] - +f[0]) * 12 + (t[1] - +f[1]) - (t[2] < +f[2] ? 1 : 0);
    if (m < 0) return '';
    var y = Math.floor(m / 12), r = m % 12;
    return (y ? y + '년' : '') + (y && r ? ' ' : '') + (r ? r + '개월' : '') || '1개월 미만';
  }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // ===== 12/02 재직증명서 종류: 알바 근무시간, 어린이집 [서식8호], 고용·임금확인서, 영문 =====
  var WEEK = ['월', '화', '수', '목', '금', '토', '일'];
  function wkDayList(v) { var a = String(v || '').split('|'); return WEEK.filter(function (d) { return a.indexOf(d) >= 0; }); }
  function hmMin(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? +m[1] * 60 + +m[2] : null; }
  // 시작~끝 분(자정 넘기면 다음 날로)
  function spanMin(a, b) { var x = hmMin(a), y = hmMin(b); if (x == null || y == null) return null; var d = y - x; return d < 0 ? d + 1440 : d; }
  function hmText(min) { var h = Math.floor(min / 60), m = min % 60; return (h ? h + '시간' : '') + (h && m ? ' ' : '') + (m ? m + '분' : '') || '0시간'; }
  function korTime(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? ('0' + +m[1]).slice(-2) + '시 ' + m[2] + '분' : ''; }
  function numOf(v) {
    var t = String(v == null ? '' : v).replace(/[,\s원]/g, ''), m = /^(\d+(?:\.\d+)?)만$/.exec(t);
    if (m) return Math.round(parseFloat(m[1]) * 10000);
    var n = t.replace(/[^\d]/g, ''); return n ? +n : 0;
  }
  function decOf(v) { var m = /\d+(?:\.\d+)?/.exec(String(v == null ? '' : v).replace(/,/g, '')); return m ? parseFloat(m[0]) : 0; }
  // 생년월일 칸 값을 YYYY-MM-DD로(1990-05-20, 1990.5.20, 19900520, 주민등록번호 900520-1······). 못 읽으면 ''
  function birthIso(v) {
    var t = String(v == null ? '' : v).trim(), m;
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?\.?$/.exec(t)) || (m = /^(\d{4})(\d{2})(\d{2})$/.exec(t))) return chkIso(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{2})(\d{2})(\d{2})\s*-?\s*([\d*])/.exec(t))) {
      var g = m[4], yy = +m[1], cen = /[3478]/.test(g) ? 2000 : /[1256]/.test(g) ? 1900 : (yy <= new Date().getFullYear() % 100 ? 2000 : 1900);
      return chkIso(cen + yy, +m[2], +m[3]);
    }
    return '';
  }
  function chkIso(y, mo, d) { var dt = new Date(y, mo - 1, d); return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2) : ''; }
  // 공식 서식 생년월일 칸: 주민등록번호를 넣었어도 생년월일만
  function ofBirth(v) { return birthIso(v) || esc(v); }
  function hasNum(v) { return /\d/.test(String(v == null ? '' : v)); }
  // 알바 재직증명서 근무 줄: 근무일, 근무시간(휴게), 주 소정근로시간. 요일마다 다르면 직접 적은 글 그대로
  function albaRows(s) {
    var days = wkDayList(s.wkDays), out = '';
    if (days.length) out += ctRow('근 무 일', '주 ' + days.length + '일 (' + days.join('·') + ')');
    var note = String(s.wkNote || '').trim();
    if (note) return out + ctRow('근무시간', note);
    var sp = spanMin(s.wkStart, s.wkEnd), br = Math.max(0, numOf(s.breakMin));
    if (sp == null) return out;
    out += ctRow('근무시간', s.wkStart + ' ~ ' + s.wkEnd + (br ? ' (휴게 ' + hmText(br) + ')' : ''));
    var per = sp - br;
    if (per > 0 && days.length) out += ctRow('주 소정근로시간', hmText(per * days.length) + ' (1일 ' + hmText(per) + ')');
    return out;
  }
  // 고용·임금확인서 월 라벨: 마지막 달(wMonth=YYYY-MM)부터 거꾸로 3개월. 비면 작성일 전달
  function wageMonths(s) {
    var m = /^(\d{4})-(\d{2})/.exec(s.wMonth || ''), y, mo;
    if (m) { y = +m[1]; mo = +m[2]; }
    else { var d = String(s.date || todayIso()).split('-'); y = +d[0]; mo = +d[1] - 1; if (mo < 1) { mo = 12; y--; } }
    var out = [];
    for (var i = 2; i >= 0; i--) { var yy = y, mm = mo - i; while (mm < 1) { mm += 12; yy--; } out.push(yy + '년 ' + mm + '월분'); }
    return out;
  }
  function blankDate() { return '　　년　　월　　일'; }
  function ofDate(v) { return v ? korDate(v) : blankDate(); }
  // 균등 배분 칸 이름(원본 서식의 "성　　명", "고 용 기 간"처럼 칸 폭에 맞춰 벌림)
  // 저장(html2canvas)이 text-align-last를 못 그려서 글자마다 나눠 flex로 벌린다
  function jl(t, cls) { return '<span class="of-j' + (cls ? ' ' + cls : '') + '">' + Array.prototype.map.call(t, function (c) { return '<span>' + c + '</span>'; }).join('') + '</span>'; }
  // 어린이집 [서식8호] 고용(근로) 확인서: 교육부 「2026년도 보육사업안내」 부록 p.156 서식 그대로(서식 번호·개정일·칸 구성·경고문 원문)
  function renderEmpDaycare(s, cfg) {
    var days = wkDayList(s.wkDays);
    var wt = (s.wkStart || s.wkEnd) ? (korTime(s.wkStart) || '　시　분') + ' ~ ' + (korTime(s.wkEnd) || '　시　분') : '시　　분 ~　　시　　분';
    var period = (s.hireDate || s.endDate) ? ofDate(s.hireDate) + '　~　' + (s.endDate ? korDate(s.endDate) : '현재') : '년　　월　　일　　~　　년　　월　　일';
    var line = function (k, v, right) { return '<div class="of-line"><span class="of-line-k">' + k + '</span><span class="of-c">:</span> <span class="of-line-v">' + v + '</span>' + (right || '') + '</div>'; };
    return '<div class="lg-page of-page of-dcp">' +
      '<div class="of-no"><b>[서식8호]</b> (개정 2017. 3. 1.)</div>' +
      '<table class="of-tbl of-dc"><colgroup><col style="width:7.5%"><col style="width:20.5%"><col style="width:26%"><col style="width:13.5%"><col style="width:32.5%"></colgroup><tbody>' +
        '<tr><td class="of-title" colspan="5">고용(근로) 확인서</td></tr>' +
        '<tr><th class="of-v" rowspan="3">피<br>고<br>용<br>자</th><th>' + jl('성명') + '</th><td>' + esc(s.name) + '</td><th>생년월일</th><td>' + ofBirth(s.birth) + '</td></tr>' +
        '<tr><th>' + jl('주소') + '</th><td colspan="3">' + esc(s.addr) + '</td></tr>' +
        '<tr class="of-tall"><th>' + jl('고용성격', 'of-j-s') + '<br>(피고용자 하는일<br>구체적으로 기재)</th><td colspan="3">' + esc(s.duty) + '</td></tr>' +
        '<tr><th colspan="2">' + jl('고용기간') + '</th><td colspan="3" class="of-cen">' + period + '</td></tr>' +
        '<tr><th colspan="2">' + jl('근무시간') + '</th><td class="of-cen">' + wt + '</td><th>근무일</th><td class="of-cen">' + (days.length ? '매주 ' + days.length + '일 근무' : '매주　　　일 근무') + '</td></tr>' +
        '<tr><td class="of-confirm" colspan="5">' +
          '<p>사업주 본인은 상기 기재된 사항이 사실과 동일함을 확인하고,  상기와 같이 피고용인이 본 사업장에 고용되어 있음을 확인합니다.</p>' +
          '<div class="of-date">' + (s.date ? korDate(s.date) : '20　년　　월　　일') + '</div>' +
          '<div class="of-lines">' + line(jl('사업장명'), esc(s.orgName)) + line(jl('사업장주소'), esc(s.orgAddr)) +
            line('사업자등록번호', esc(s.orgReg)) + '<div class="of-line of-line-sub">(영업허가번호)</div>' +
            line(jl('전화번호'), esc(s.orgTel)) + line(jl('사업주명'), esc(s.orgCeo), '<span class="of-seal of-seal-r"><b>(직인)</b>' + (s.sealImg ? sealHTML(s, cfg) : '') + '</span>') + '</div>' +
          '<div class="of-warn"><b>※ (영유아보육법 제54조)</b> 거짓이나 그 밖의 부정한 방법으로 영유아보육법 제34조(무상보육)에 따른 비용을 지원받거나 타인으로 하여금 지원을 받게 한 자는 1년 이하의 징역 또는 1천만원 이하의 벌금에 처한다.</div>' +
        '</td></tr>' +
      '</tbody></table>' +
    '</div>';
  }
  // 고용·임금확인서: 보건복지부 「2026 사회보장급여 공통업무 안내」 (사업별 서식 제8호) p.247 그대로(칸 구성·경고문 원문)
  function renderEmpWage(s, cfg) {
    var days = wkDayList(s.wkDays);
    var am = spanMin(s.amStart, s.amEnd), pm = spanMin(s.pmStart, s.pmEnd);
    var tm = function (lab, a, b, sp) { return '<div>일시간　' + lab + '　' + ((a || b) ? (a || '　:　') + ' ~ ' + (b || '　:　') + '　(' + (sp != null ? hmText(sp) : '　　시간') + ')' : ':　　~　　:　　　(　　　시간)') + '</div>'; };
    var perDay = (am || 0) + (pm || 0);
    var week = perDay && days.length ? hmText(perDay * days.length) : '';
    var daily = s.payType === '일당제', monthly = !daily;   // 비우기 뒤(payType 없음)는 월급제로 본다(입력칸도 월급제가 보임)
    var mons = wageMonths(s);
    var cell = function (v) { return monthly && hasNum(v) ? comma(numOf(v)) : ''; };
    var sum = function (n) { var t = numOf(s['wb' + n]) + numOf(s['wa' + n]) + numOf(s['we' + n]); return monthly && (hasNum(s['wb' + n]) || hasNum(s['wa' + n]) || hasNum(s['we' + n])) ? comma(t) : ''; };
    var mrow = function (label, key) { return '<tr><td class="of-cen">' + label + '</td>' + [1, 2, 3].map(function (n) { return '<td class="of-num">' + (key ? cell(s[key + n]) : sum(n)) + '</td>'; }).join('') + '</tr>'; };
    var line = function (k, v, right) { return '<div class="of-line"><span class="of-line-k">' + k + '</span><span class="of-c">:</span> <span class="of-line-v">' + v + '</span>' + (right || '') + '</div>'; };
    var period = (s.hireDate || s.endDate) ? ofDate(s.hireDate) + '부터　　' + (s.endDate ? korDate(s.endDate) : '현재') + '까지' : '년　　월　　일부터　　　년　　월　　일까지';
    return '<div class="lg-page of-page of-wage">' +
      '<div class="of-no">(사업별 서식 제8호)</div>' +
      '<table class="of-tbl"><colgroup><col style="width:6%"><col style="width:20%"><col style="width:9.5%"><col style="width:22%"><col style="width:14.5%"><col style="width:14%"><col style="width:14%"></colgroup><tbody>' +
        '<tr><td class="of-title" colspan="7">고 용･임 금 확 인 서</td></tr>' +
        '<tr><th class="of-v" rowspan="3">피<br>고<br>용<br>자</th><th>' + jl('성명') + '</th><td colspan="2">' + esc(s.name) + '</td><th colspan="2">생년월일</th><td>' + ofBirth(s.birth) + '</td></tr>' +
        '<tr><th>' + jl('주소') + '</th><td colspan="5">' + esc(s.addr) + '</td></tr>' +
        '<tr><th>' + jl('고용성격', 'of-j-s') + '<br>(피고용자하는일<br>구체적으로기재)</th><td colspan="5">' + esc(s.duty) + '</td></tr>' +
        '<tr><th colspan="2">' + jl('고용기간') + '</th><td colspan="5" class="of-cen">' + period + '</td></tr>' +
        '<tr><th colspan="2">근로시간</th><td colspan="5" class="of-hours">' + tm('오전', s.amStart, s.amEnd, am) + tm('오후', s.pmStart, s.pmEnd, pm) +
          '<div>주 당 근로일수:　' + (days.length ? days.length : '　　') + '　일</div><div>주 근로시간　:총　' + (week || '　　　시간') + '</div></td></tr>' +
        '<tr><th colspan="2" rowspan="7">' + jl('임금지급형태', 'of-j-w') + '</th><th rowspan="2">일당제</th><td colspan="4" class="of-cen">1 일 임 금 :　' + (daily && hasNum(s.dayWage) ? comma(numOf(s.dayWage)) : '　　　　　　　') + '　원</td></tr>' +
        '<tr><td colspan="4" class="of-cen">월평균 고용일수 :　' + (daily && hasNum(s.monthDays) ? decOf(s.monthDays) : '　　　　　　　') + '　일</td></tr>' +
        '<tr><th rowspan="5">월급제</th><td></td>' + mons.map(function (m) { return '<td class="of-cen of-mon">' + (monthly ? m : '월분') + '</td>'; }).join('') + '</tr>' +
        mrow(jl('기본급'), 'wb') + mrow(jl('각종수당'), 'wa') + mrow(jl('기타금액', 'of-j-s') + '<br>(여비, 자동차유지비 등)', 'we') + mrow(jl('합계금액'), '') +
        '<tr><th colspan="2">국민건강보험 가입여부</th><td colspan="5" class="of-cen">' + (s.nhis === '가입' ? '■' : '□') + ' 가　　입　　　　' + (s.nhis === '미가입' ? '■' : '□') + ' 미　가　입</td></tr>' +
        '<tr><td class="of-confirm" colspan="7">' +
          '<p>상기와 같이 피고용인이 본 사업장에 고용되어 있음을 확인합니다.</p>' +
          '<div class="of-date">' + (s.date ? korDate(s.date) : '년　　월　　일') + '</div>' +
          '<div class="of-lines">' + line(jl('사업장명'), esc(s.orgName)) + line(jl('사업장주소'), esc(s.orgAddr)) +
            line('사업자등록번호', esc(s.orgReg), '<span class="of-tel">전화번호 : ' + esc(s.orgTel) + '</span>') + '<div class="of-line of-line-sub">(영업허가번호)</div>' +
            line(jl('사업주명'), esc(s.orgCeo), '<span class="of-seal of-seal-w">(서명 또는 날인)' + (s.sealImg ? sealHTML(s, cfg) : '') + '</span>') + '</div>' +
        '</td></tr>' +
        '<tr><td class="of-warn-cell" colspan="7">※｢국민기초생활 보장법｣ 제49조<br>속임수나 그 밖의 부정한 방법으로 급여를 받거나 타인으로 하여금 급여를 받게 한 자는 1년 이하의 징역. 1,000만원이하의 벌금･구류 또는 과료에 처한다.</td></tr>' +
      '</tbody></table>' +
    '</div>';
  }
  // 영문 재직증명서(Certificate of Employment): 정해진 공식 서식 없음. 미국 비자 안내(직위·급여·근무 기간·승인 휴가), 솅겐(레터헤드·서명·날인·휴가 승인) 요구 항목
  var EN_MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function enDate(v) { var p = String(v || '').split('-'); return p.length === 3 && +p[1] >= 1 && +p[1] <= 12 ? EN_MON[+p[1] - 1] + ' ' + +p[2] + ', ' + p[0] : esc(v); }
  function renderEmpEn(s, cfg) {
    var v = function (x) { return String(x || '').trim() ? esc(x) : '&nbsp;'; };
    var row = function (k, x) { return '<tr><th>' + k + '</th><td>' + x + '</td></tr>'; };
    var opt = function (k, x) { return String(x || '').trim() ? row(k, esc(x)) : ''; };
    var issue = s.date || todayIso();
    var co = String(s.orgNameEn || '').trim() ? esc(s.orgNameEn) : 'the Company';
    var leave = '';
    if (s.leaveFrom && s.leaveTo && s.leaveTo >= s.leaveFrom) {
      leave = '<p>The employee has been granted leave from <b>' + enDate(s.leaveFrom) + '</b> to <b>' + enDate(s.leaveTo) + '</b>' +
        (String(s.leaveDest || '').trim() ? ' to travel to ' + esc(s.leaveDest) : '') + '. The employee\'s position will be held during this period, and the employee is expected to return to work ' +
        (s.returnDate ? 'on <b>' + enDate(s.returnDate) + '</b>' : 'at the end of the leave') + '.</p>';
    }
    var contact = [s.orgTel ? 'Tel. ' + esc(s.orgTel) : '', s.orgEmail ? esc(s.orgEmail) : ''].filter(Boolean);
    return '<div class="lg-page en-page">' +
      '<div class="en-head"><div class="en-co">' + v(s.orgNameEn) + '</div>' +
        '<div class="en-co-sub">' + v(s.orgAddrEn) + (contact.length ? '<br>' + contact.join('　|　') : '') + '</div></div>' +
      '<div class="en-meta"><div>' + (String(s.docNo || '').trim() ? 'Ref. No. ' + esc(String(s.docNo).replace(/^제\s*|\s*호$/g, '')) : '') + '</div><div>Date: ' + enDate(issue) + '</div></div>' +
      '<div class="en-title">CERTIFICATE OF EMPLOYMENT</div>' +
      '<p class="en-to">To Whom It May Concern,</p>' +
      '<p>This is to certify that the person named below is currently employed by ' + co + ' as follows.</p>' +
      '<table class="en-tbl"><tbody>' +
        row('Full Name', v(s.nameEn)) +
        row('Date of Birth', birthIso(s.birth) ? enDate(birthIso(s.birth)) : '&nbsp;') +
        opt('Passport No.', s.passNo) +
        row('Position', v(s.posEn)) +
        opt('Department', s.deptEn) +
        row('Date of Joining', s.hireDate ? enDate(s.hireDate) : '&nbsp;') +
        row('Period of Employment', s.hireDate ? enDate(s.hireDate) + ' to present' + (enSpan(s.hireDate, issue) ? ' (' + enSpan(s.hireDate, issue) + ')' : '') : '&nbsp;') +
        opt('Employment Type', s.empTypeEn) +
        opt('Salary', s.salaryEn) +
      '</tbody></table>' +
      leave +
      '<p>This certificate is issued at the request of the employee' + (String(s.purposeEn || '').trim() ? ' for ' + esc(s.purposeEn) : '') + '.' +
        (contact.length ? ' Should you require any further information, please do not hesitate to contact us.' : '') + '</p>' +
      '<div class="en-sign">' +
        '<div>Sincerely,</div>' +
        '<div class="en-sign-box">' + (s.sealImg ? sealHTML(s, cfg) : '') + '</div>' +
        '<div class="en-sign-line">' + v(s.signName) + '</div>' +
        '<div>' + v(s.signTitle) + ', ' + co + '</div>' +
      '</div>' +
    '</div>';
  }
  // 영문 근속: "8 years and 9 months"
  function enSpan(from, to) {
    var k = empSpan(from, to); if (!k) return '';
    if (k === '1개월 미만') return 'less than a month';
    var y = /(\d+)년/.exec(k), m = /(\d+)개월/.exec(k), out = [];
    if (y) out.push(y[1] + (y[1] === '1' ? ' year' : ' years'));
    if (m) out.push(m[1] + (m[1] === '1' ? ' month' : ' months'));
    return out.join(' and ');
  }
  // 12/21 면접확인서: 고용24 서식자료실 「실업급여 수급자 면접확인서, 면접사실확인서(서식)」(2026. 5. 28. 등록) 칸·안내 문구 그대로.
  // 면접 대체서약서는 고용센터가 임의 서식으로 받는다(고용노동부 상담 2025-12). 근거 ~/notes/formda-interview/조사요약_1221.md
  var IV_ROUTE = [['w24', '고용24'], ['portal', '타 취업포털사이트'], ['paper', '생활정보지(교차로 등)'], ['friend', '지인소개'], ['center', '고용센터 알선'], ['local', '지자체 일자리센터 알선']];
  var IV_PROOF = [['notice', '면접 참석 통보(문자·이메일 등)'], ['result', '면접결과 통보'], ['ticket', '면접 수험표']];
  function ivWhen(s) {
    var d = /^\d{4}-\d{2}-\d{2}$/.test(s.ivDate || '') ? korDate(s.ivDate) : '', t = korTime(s.ivTime);
    return [d, t].filter(Boolean).join(' ');
  }
  function renderEmpInterview(s, cfg) {
    var pledge = s.ivDoc === 'pledge', etc = s.ivUse === 'etc';
    var bx = function (on) { return on ? '■' : '□'; };
    var v = function (x) { return String(x || '').trim() ? esc(x) : ''; };
    var when = ivWhen(s), place = v(s.ivPlace);
    var whenCell = bx(!!when) + '면접일시: ' + (when || '<span class="iv-gap"></span>') + '　　' + bx(!!place) + '장소: ' + place;
    var route = '<div class="iv-route">' + IV_ROUTE.map(function (r) { return '<span>' + bx(s.ivRoute === r[0]) + r[1] + '</span>'; }).join('') + '</div>';
    var purpose = etc ? '<tr><th>용　　도</th><td colspan="3">' + v(s.ivPurpose) + '</td></tr>' : '';
    var dateTxt = s.date ? korDate(s.date) : '년　　　월　　　일';
    if (pledge) {
      var pf = String(s.ivProof || '').split('|');
      var proofs = IV_PROOF.map(function (r) { return '<span>' + bx(pf.indexOf(r[0]) >= 0) + r[1] + '</span>'; }).join('') +
        '<span>' + bx(!!String(s.ivProofEtc || '').trim()) + '기타' + (String(s.ivProofEtc || '').trim() ? '(' + esc(s.ivProofEtc) + ')' : '') + '</span>';
      return '<div class="lg-page of-page of-iv">' +
        '<div class="iv-title">면접 대체서약서</div>' +
        '<div class="iv-sub">(면접확인서를 발급받지 못한 경우 작성합니다)</div>' +
        '<table class="of-tbl"><colgroup><col style="width:13%"><col style="width:18%"><col style="width:29%"><col style="width:16%"><col style="width:24%"></colgroup><tbody>' +
          '<tr><th class="of-v" rowspan="5">면접<br>회사</th><th>회사명</th><td>' + v(s.orgName) + '</td><th>연락처</th><td>' + v(s.orgTel) + '</td></tr>' +
          '<tr><th>주소</th><td colspan="3">' + v(s.orgAddr) + '</td></tr>' +
          '<tr><th>모집분야<br><small>(구체적 업무 내용)</small></th><td colspan="3">' + v(s.ivField) + '</td></tr>' +
          '<tr><th>면접 경로</th><td colspan="3">' + route + '</td></tr>' +
          '<tr><th>면접일시<br>및 장소</th><td colspan="3">' + whenCell + '</td></tr>' +
          '<tr><th class="of-v" rowspan="' + (etc ? 3 : 2) + '">서약자<br>(구직자)</th><th>성명</th><td>' + v(s.name) + '</td><th>생년월일</th><td>' + ofBirth(s.birth) + '</td></tr>' +
          '<tr><th>연락처</th><td colspan="3">' + v(s.ivTel) + '</td></tr>' +
          purpose +
          '<tr><th colspan="2">첨부 증빙자료</th><td colspan="3"><div class="iv-route iv-proof">' + proofs + '</div></td></tr>' +
        '</tbody></table>' +
        '<p class="iv-body">본인은 위 회사에 입사하기 위하여 위 일시에 면접에 응시하였으나 면접확인서를 발급받지 못하여, 면접 사실을 확인할 수 있는 위 증빙자료를 첨부합니다. 위 기재 내용과 첨부한 증빙자료에 거짓이 없음을 서약합니다.</p>' +
        '<div class="iv-date">' + dateTxt + '</div>' +
        '<div class="iv-signs"><div class="iv-sl"><span class="iv-sk">서 약 자:</span> <span class="iv-sv">' + v(s.name) + '</span><span class="iv-seal">(서명 또는 인)' + (s.sealImg ? sealHTML(s, cfg) : '') + '</span></div></div>' +
        '<div class="iv-notes">' +
          (etc ? '<p>※ 면접 사실이 없거나 증빙자료를 위조·변조해 제출하면 제출처가 정한 바에 따라 불이익을 받을 수 있고, 관계 법령에 따라 처벌받을 수 있습니다.</p>'
            : '<p>※ 면접 사실을 확인할 수 있는 증빙자료(면접 참석 통보, 면접결과 통보, 면접 수험표 등) 중 하나 이상을 함께 제출하십시오.</p>' +
              '<p>※ 거짓이나 그 밖의 부정한 방법으로 실업급여를 받으면 받은 금액의 반환과 함께 그 금액의 2배 이하를 추가로 징수당할 수 있으며, 형사처벌을 받을 수 있습니다(고용보험법 제62조·제116조).</p>') +
        '</div>' +
      '</div>';
    }
    return '<div class="lg-page of-page of-iv">' +
      '<div class="iv-title">면접사실 확인서</div>' +
      '<div class="iv-sub">(현재 직원을 모집 중인 경우에만 작성하여 주시기 바랍니다)</div>' +
      '<table class="of-tbl"><colgroup><col style="width:13%"><col style="width:18%"><col style="width:29%"><col style="width:16%"><col style="width:24%"></colgroup><tbody>' +
        '<tr><th class="of-v" rowspan="5">사업장</th><th>사업장명</th><td>' + v(s.orgName) + '</td><th>사업자<br>등록번호</th><td>' + v(s.orgReg) + '</td></tr>' +
        '<tr><th>주소</th><td colspan="3">' + v(s.orgAddr) + '</td></tr>' +
        '<tr><th>사업장<br>전화번호</th><td>' + v(s.orgTel) + '</td><th>사업장<br>팩스</th><td>' + v(s.orgFax) + '</td></tr>' +
        '<tr><th>모집분야<br><small>(구체적 업무 내용)</small></th><td colspan="3">' + v(s.ivField) + '</td></tr>' +
        '<tr><th>면접 경로</th><td colspan="3">' + route + '</td></tr>' +
        '<tr><th class="of-v" rowspan="' + (etc ? 3 : 2) + '">지원자<br>(구직자)</th><th>성명</th><td>' + v(s.name) + '</td><th>생년월일</th><td>' + ofBirth(s.birth) + '</td></tr>' +
        '<tr><th>면접일시<br>및 장소</th><td colspan="3">' + whenCell + '</td></tr>' +
        purpose +
      '</tbody></table>' +
      '<p class="iv-body">당사는 현재 위 모집분야에 직원을 구인 중이며, 위 사람(지원자)은 당사에 입사하기 위하여 서류 제출 및 면접 응시 사실이 있음을 확인합니다.</p>' +
      '<div class="iv-date">' + dateTxt + '</div>' +
      '<div class="iv-signs">' +
        '<div class="iv-sl"><span class="iv-sk">사업장명:</span> <span class="iv-sv">' + v(s.orgName) + '</span></div>' +
        '<div class="iv-sl"><span class="iv-sk">대 표 자:</span> <span class="iv-sv">' + v(s.orgCeo) + '</span></div>' +
        '<div class="iv-sl iv-sl-w"><span class="iv-sk">면접관 또는 인사담당자:</span> <span class="iv-sv">' + v(s.ivWho) + '</span><span class="iv-seal">(서명 또는 인)' + (s.sealImg ? sealHTML(s, cfg) : '') + '</span></div>' +
      '</div>' +
      '<div class="iv-notes">' +
        (etc ? '<p>※ 본 확인서는 위 용도의 면접 사실 확인에만 사용되며, 그 외 용도로는 사용되지 않으니 사실에 근거하여 작성해 주시기 바랍니다.</p>'
          : '<p>※ 첨부 서류: 구인공고, 명함</p>' +
            '<p>※ 별도의 구인공고 없이 지인 소개로 면접에 응시한 경우, 인사담당자(면접관)께서는 반드시 위 사항을 충실하게 기재한 후 서명하여 주시기 바랍니다.</p>' +
            '<p class="iv-cut">※ 본 면접확인서는 고용센터에 면접 사실을 확인하는 용도로 사용되며, 그 외 용도로는 사용되지 않으니 사실에 근거하여 작성해 주시기 바랍니다.</p>') +
      '</div>' +
    '</div>';
  }
  // 12/22 퇴직확인서 종류: 고른 제목(퇴직확인서·퇴사확인서·퇴사증명서)
  var RT_TITLES = ['퇴직확인서', '퇴사확인서', '퇴사증명서'];
  function rtTitle(s) { return RT_TITLES.indexOf(s.rtTitle) >= 0 ? s.rtTitle : RT_TITLES[0]; }
  // 12/22 증명서 서명 줄 직함: 대표이사는 회사(법인)의 직함이라 회사명에 법인 표시가 있을 때만 쓰고, 개인사업자·가게는 "대표"
  // 회사명을 아직 안 적었으면 예전처럼 대표이사(빈 양식 미리보기가 바뀌지 않게)
  function ceoTitleOf(org) {
    var o = String(org || '').trim();
    if (!o) return '대표이사';
    return /주식회사|\(주\)|㈜|유한회사|유한책임회사|합자회사|합명회사/.test(o) ? '대표이사' : '대표';
  }
  function renderEmployment(state, cfg) {
    var s = state;
    if (cfg.empKind === 'daycare') return renderEmpDaycare(s, cfg);
    if (cfg.empKind === 'wage') return renderEmpWage(s, cfg);
    if (cfg.empKind === 'en') return renderEmpEn(s, cfg);
    if (cfg.empKind === 'interview') return renderEmpInterview(s, cfg);   // 12/21 면접확인서
    var en = cfg.empV2 && cfg.entrust;
    var v2 = '';
    if (cfg.empV2) {
      var issue = s.date || todayIso();
      // 위촉 종료일이 발급일 이전이면 지난 위촉, 이후(계약 만료 예정)면 아직 위촉 중
      var ended = !!(en && s.endDate && s.endDate <= issue);
      var to = ended ? s.endDate : issue;
      var span = s.hireDate ? empSpan(s.hireDate, to) : '';
      var plan = (en && s.endDate && !ended) ? '계약 만료 예정 ' + korDate(s.endDate) : '';
      var paren = [span, plan].filter(Boolean).join(', ');
      var periodText = s.hireDate ? korDate(s.hireDate) + ' ~ ' + (ended ? korDate(s.endDate) : '현재') + (paren ? ' (' + paren + ')' : '') : s.period;
      var opt = function (label, v) { return String(v || '').trim() ? ctRow(label, v) : ''; };
      // 생년월일 칸에 주민등록번호 형태(앞 6자리-뒤 7자리, 뒤는 * 가림 허용)를 넣으면 줄 이름도 주민등록번호로
      var idLabel = /^\s*\d{6}\s*-\s*[\d*]{1,7}\s*$/.test(String(s.birth || '')) ? '주민등록번호' : '생년월일';
      if (cfg.haechok) {
        // 해촉증명서: 위촉 기간은 시작일~해촉일(근속 개월), 해촉일·사유·마지막 보수 지급일은 따로 줄
        var hspan = (s.hireDate && s.endDate) ? empSpan(s.hireDate, s.endDate) : '';
        var hperiod = s.hireDate ? korDate(s.hireDate) + ' ~ ' + (s.endDate ? korDate(s.endDate) : '') + (hspan ? ' (' + hspan + ')' : '') : '';
        v2 = ctRow('성　명', s.name) + ctRow(idLabel, s.birth) + ctRow('주　소', s.addr) +
          ctRow('위촉 업무', s.duty) + opt('계약 형태', s.contractType) + opt('위촉 직함', s.position) +
          ctRow('위촉 기간', hperiod) + ctRow('해촉일', s.endDate ? korDate(s.endDate) : '') + opt('해촉 사유', s.hcReason) +
          opt('소득 구분', s.income) + (s.lastPay ? ctRow('마지막 보수 지급일', korDate(s.lastPay)) : '');
      } else
      v2 = en
        ? ctRow('성　명', s.name) + ctRow(idLabel, s.birth) + ctRow('주　소', s.addr) +
          ctRow('위촉 업무', s.duty) + opt('계약 형태', s.contractType) + opt('위촉 직함', s.position) +
          ctRow('위촉 기간', periodText) + opt('소득 구분', s.income) + opt('보　수', s.pay)
        : ctRow('성　명', s.name) + ctRow(idLabel, s.birth) + ctRow('주　소', s.addr) +
          ctRow('소　속', s.dept) + (cfg.empKind === 'alba' ? opt('직　위', s.position) : ctRow('직　위', s.position)) + opt('담당업무', s.duty) +
          (s.hireDate ? ctRow('입사일자', korDate(s.hireDate)) : '') + ctRow('재직기간', periodText) +
          (cfg.empKind === 'alba' ? albaRows(s) : '') + opt('급　여', s.pay);
    }
    var info = cfg.empV2 ? '<table class="ct-info"><tbody>' + v2 + '</tbody></table>' : '<table class="ct-info"><tbody>' +
      ctRow('성　명', s.name) + ctRow('생년월일', s.birth) +
      ctRow('주　소', s.addr) +
      ctRow('소　속', s.dept) + ctRow('직　위', s.position) +
      ctRow('재직기간', s.period) +
      // 종류별 추가 줄(알바 재직증명서의 근무 형태 등): 채운 것만
      (cfg.extraRows || []).filter(function (r) { return String(s[r.k] || '').trim(); }).map(function (r) { return ctRow(r.docLabel || r.label, s[r.k]); }).join('') +
      '</tbody></table>';
    var meta = [];
    if (s.orgReg) meta.push('사업자등록번호 ' + esc(s.orgReg));
    if (s.orgTel) meta.push('전화 ' + esc(s.orgTel));
    if (s.orgAddr) meta.push(esc(s.orgAddr));
    return '<div class="ct-page">' +
      '<div class="ct-top">' +
        (String(s.docNo || '').trim() ? '<div class="ct-docno">' + esc(docNoText(s.docNo)) + '</div>' : '') +
        '<div class="ct-title">' + esc(cfg.rtKind ? rtTitle(s).split('').join(' ') : cfg.docTitle) + '</div>' + info +
        '<div class="ct-body">' + (esc(s.body) || (cfg.haechok ? '위 사람은 당사와 위촉계약을 맺고 업무를 수행하다가 ' + (s.endDate ? korDate(s.endDate) + '자로 ' : '') + '해촉되었음을 증명합니다.' : en ? (ended ? '위 사람은 당사와 위촉계약을 맺고 위와 같이 업무를 수행하였음을 증명합니다.' : '위 사람은 당사와 위촉계약을 맺고 위와 같이 업무를 수행하고 있음을 증명합니다.') : '') || (cfg.rtKind ? '위 사람은 당사에 위와 같이 재직하다가 퇴직하였음을 ' + (rtTitle(s) === '퇴사증명서' ? '증명' : '확인') + '합니다.' : '') || cfg.bodyDefault || '위 사람은 당사에 위와 같이 재직하고 있음을 증명합니다.') +
          (cfg.haechok && s.noPayAfter === 'on' ? '<br>해촉일 이후 당사가 위 사람에게 지급할 보수는 없습니다.' : '') + '</div>' +
        (s.purpose ? '<div class="ct-purpose">용　도 : ' + esc(s.purpose) + '</div>' : '') +
      '</div>' +
      '<div class="ct-bottom">' +
        '<div class="ct-date">' + korDate(s.date) + '</div>' +
        '<div class="ct-issuer">' +
          '<div class="ct-org">' + (esc(s.orgName) || '&nbsp;') + '</div>' +
          '<div class="ct-ceo">' + (cfg.ceoTitle || ceoTitleOf(s.orgName)) + ' ' + (esc(s.orgCeo) || '&nbsp;') + sealHTML(s, cfg) + '</div>' +
          '<div class="ct-meta">' + meta.join('　·　') + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  // 사유 칸을 비워 두면 위 칸(입사일자·소속·퇴직희망일) 값으로 본문을 만든다.
  // 예시 문장에 박힌 남의 날짜·부서가 문서에 찍히지 않게 하려는 것.
  // 받침이 있으면 '으로', 없거나 ㄹ 받침이면 '로' (한글이 아니면 '(으)로')
  function roJosa(w) {
    var t = String(w).trim().replace(/\s*\([^)]*\)\s*$/, '');   // 끝의 괄호 설명은 건너뛰고 앞말로 판정
    var last = t.slice(-1);
    // 숫자로 끝나면 읽는 소리로: 1(일)·3(삼)·6(육)·7(칠)·8(팔)·0(영)은 받침, 1·7·8은 ㄹ받침이라 '로'
    if (/\d/.test(last)) return '013678'.indexOf(last) >= 0 && '178'.indexOf(last) < 0 ? '으로' : '로';
    var c = last.charCodeAt(0);
    if (!(c >= 0xAC00 && c <= 0xD7A3)) return '(으)로';
    var jong = (c - 0xAC00) % 28;
    return (jong === 0 || jong === 8) ? '로' : '으로';
  }
  function resignationBody(s, cfg) {
    var hire = String(s.hireDate || '').trim(), dept = String(s.dept || '').trim(), last = String(s.lastDay || '').trim();
    var head = '상기 본인은 ';
    if (cfg && cfg.rsRec) {   // 권고사직서: 권고에 따른 퇴직임을 사실대로
      var rd = String(s.recDate || '').trim(), rb = String(s.recBy || '').trim(), rr = String(s.recReason || '').trim();
      if (hire && dept) head += hire + ' 입사하여 ' + dept + '에서 근무하여 왔으나, ';
      else if (hire) head += hire + ' 입사하여 근무하여 왔으나, ';
      else if (dept) head += dept + '에서 근무하여 왔으나, ';
      rr = rr.replace(/\s*(으로|로)\s*$/, '');   // "경영상 이유로"처럼 쓴 경우 조사 정리
      // 사유를 비우면 지어내지 않고 "회사의 퇴직 권고"로만 쓴다(사실과 다른 이직 사유 방지)
      var t = head + (rd ? rd + '에 ' : '') + (rb ? rb + roJosa(rb) + '부터 ' : '') + '회사의 ' + (rr ? rr + '에 따른 ' : '') + '퇴직 권고를 받았고, 이를 받아들여 ' +
        (last ? last + '자로 ' : '') + '퇴직하고자 본 사직서를 제출합니다. ' + (rr ? '이번 퇴직은 본인의 개인 사정이 아닌 회사의 권고에 따른 것입니다. ' : '');
      if (String(s.rsTerms || '').trim()) t += '퇴직에 따른 조건은 아래 합의 사항과 같습니다. ';
      return t + '퇴직 전까지 담당하던 업무를 후임자에게 차질 없이 인수인계하도록 하겠습니다.';
    }
    if (hire && dept) head += hire + ' 입사하여 ' + dept + '에서 근무하여 왔으나, ';
    else if (hire) head += hire + ' 입사하여 근무하여 왔으나, ';
    else if (dept) head += dept + '에서 근무하여 왔으나, ';
    var word = /^(사직원|퇴직원)$/.test(s.rsTitle || '') ? s.rsTitle : '사직서';   // 제목을 사직원·퇴직원으로 고르면 본문도 맞춘다
    var txt = head + ((cfg && cfg.reasonPhrase) || '일신상의 사유로 인하여 부득이 사직하고자') + ' 본 ' + word + (word === '사직서' ? '를' : '을') + ' 제출합니다. ';
    txt += last ? '퇴직 희망일은 ' + last + '이며, 그때까지 담당하던 업무를 후임자에게 차질 없이 인수인계하도록 하겠습니다. '
                : '퇴직 전까지 담당하던 업무를 후임자에게 차질 없이 인수인계하도록 하겠습니다. ';
    if (s.rsStyle === 'notice') {   // 퇴직 통보형: 회사 수리를 구하지 않고 퇴직 의사를 알린다
      txt = head + ((cfg && cfg.reasonPhrase) || '일신상의 사유로') + ' 회사를 퇴직하고자 하여 본 ' + word + (word === '사직서' ? '로' : '으로') + ' 퇴직 의사를 통보합니다. ';
      txt += last ? '퇴직일은 ' + last + '이며, 그때까지 담당하던 업무를 후임자에게 차질 없이 인수인계하도록 하겠습니다. '
                  : '퇴직 전까지 담당하던 업무를 후임자에게 차질 없이 인수인계하도록 하겠습니다. ';
      return txt + '재직 기간 동안 베풀어 주신 배려와 가르침에 깊이 감사드립니다.';
    }
    return txt + '재직 기간 동안 베풀어 주신 배려와 가르침에 깊이 감사드리며, 회사의 무궁한 발전을 진심으로 기원합니다. 아무쪼록 재가하여 주시기 바랍니다.';
  }
  function renderResignation(state, cfg) {
    var s = state;
    var rec = !!cfg.rsRec;
    var info = '<table class="ct-info"><tbody>' +
      ctRow('소　속', s.dept) + ctRow('직　위', s.position) +
      ctRow('성　명', s.name) + ctRow('생년월일', s.birth) +
      ctRow('입사일자', s.hireDate) + ctRow(rec ? '퇴 직 일' : '퇴직희망일', s.lastDay) +
      '</tbody></table>';   // 권고일·권고자·사유는 본문 문장에 들어가므로 표에는 다시 넣지 않는다(A4 한 장 유지)
    // 제목: 사직서 종류는 사직서·사직원·퇴직원 선택(글자 사이 띄움), 권고사직서는 고정
    var title = (!rec && s.rsTitle && s.rsTitle !== '사직서') ? s.rsTitle.split('').join(' ') : cfg.docTitle;
    var terms = rec && String(s.rsTerms || '').trim() ? '<div class="ct-sec">합의 사항</div><div class="ct-handover">' + esc(s.rsTerms) + '</div>' : '';
    var ack = s.rsAck === 'on'
      ? (rec
        ? '<div class="rs-ack"><div class="rs-ack-h">회사 확인</div><div class="rs-ack-b">위 사람에게 퇴직을 권고하였고, 위 사람이 이를 받아들여 퇴직함을 확인합니다.' + (String(s.rsTerms || '').trim() ? ' 위 합의 사항을 이행하겠습니다.' : '') + '</div>' +
          '<div class="rs-ack-s">확인일　　　　년　　월　　일　　　확인자　　　　　　　　(인)</div></div>'
        : '<div class="rs-ack"><div class="rs-ack-h">회사 접수 확인</div><div class="rs-ack-s">접수일　　　　년　　월　　일　　　접수자　　　　　　　　(인)</div></div>')
      : '';
    return '<div class="ct-page">' +
      '<div class="ct-top">' +
        '<div class="ct-title">' + esc(title) + '</div>' + info +
        '<div class="ct-body ct-letter">' + (String(s.body || '').trim() ? esc(s.body) : esc(resignationBody(s, cfg))) + '</div>' +
        // 인수인계 칸이 비면 제목·상자 모두 생략 (인수인계서를 따로 내는 경우 빈 상자가 남지 않게)
        terms +
        (String(s.handover || '').trim() ? '<div class="ct-sec">인수인계 사항</div><div class="ct-handover">' + esc(s.handover) + '</div>' : '') +
      '</div>' +
      '<div class="ct-bottom">' +
        '<div class="ct-date">' + korDate(s.date) + '</div>' +
        '<div class="ct-signer">작성자 : ' + (esc(s.name) || '&nbsp;') + sealHTML(s, cfg) + '</div>' +
        '<div class="ct-recipient">' + recvHTML(s.recipient, '귀하') + '</div>' +
        ack +
      '</div>' +
    '</div>';
  }
  // ----- 상장 계열 (11/26 실사용 조사 반영) -----
  // 실제 상장 배치: 제○호 → 제목 → [왼쪽 등급 | 오른쪽 소속·성명] → 본문 → 날짜 → 기관·직위·성명·직인.
  // 테두리는 단순 선 3종 + 없음(금박 상장용지에 글자만 인쇄). 없음일 때 위치(mm)·안쪽 여백(mm) 조정.
  var AW_STYLES = ['gold', 'classic', 'geo', 'phoenix', 'cloud', 'flower', 'double', 'corner', 'line', 'none'];
  // 그림 테두리(A4 배경 이미지, 11/26 사용자 제공 그림에서 선정): 금장·클래식 장식·기하학·봉황·전통 구름·꽃 넝쿨. 색 선택은 나중
  var AW_IMG = { gold: 1, classic: 1, geo: 1, phoenix: 1, cloud: 1, flower: 1 };
  var MM = 794 / 210;   // A4 1mm = 3.78px
  function awCornerImg() {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46" viewBox="0 0 46 46"><g fill="none" stroke="#a87a26" stroke-width="1.6">' +
      '<path d="M2 44V2h42"/><path d="M9 44V9h35"/><path d="M16 30V16h14v8h-6v-2"/></g></svg>';
    var src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return ['tl', 'tr', 'bl', 'br'].map(function (c) { return '<img class="aw-corner aw-c-' + c + '" alt="" width="46" height="46" src="' + src + '">'; }).join('');
  }
  function awRows(s, cfg) {
    var rows = (cfg.extraRows || []).filter(function (r) { return String(s[r.k] || '').trim(); });
    if (!rows.length) return '';
    return '<div class="aw-rows">' + rows.map(function (r) {
      return '<div><span class="k">' + esc(r.docLabel || r.label) + '</span><span class="v">' + esc(String(s[r.k]).trim()) + '</span></div>';
    }).join('') + '</div>';
  }
  // 금장: 제목이 월계수 사이(약 290px)에 들어가도록 글자 수에 맞춰 크기·자간 조정
  function awTitleFit(st, t) {
    if (!AW_IMG[st]) return '';
    var n = String(t || '').replace(/\s+/g, '').length;
    var wide = st !== 'gold';   // 월계수 없는 테두리는 제목 자리가 넓다(약 420px)
    var fs = n <= 2 ? 84 : n === 3 ? (wide ? 78 : 64) : n === 4 ? (wide ? 66 : 52) : n === 5 ? (wide ? 56 : 44) : (wide ? 46 : 36);
    var ls = n <= 2 ? 40 : n === 3 ? (wide ? 30 : 18) : n === 4 ? (wide ? 16 : 8) : (wide ? 8 : 4);
    return ' style="font-size:' + fs + 'px;letter-spacing:' + ls + 'px;margin-right:-' + ls + 'px"';
  }
  function awNum(v, lo, hi) { var n = parseFloat(v); if (!isFinite(n)) return 0; return Math.max(lo, Math.min(hi, n)); }
  function renderAward(state, cfg) {
    var s = state;
    var st = AW_STYLES.indexOf(s.awStyle) >= 0 ? s.awStyle : 'gold';
    if (AW_IMG[st] && s.awOrient === 'land') st = 'double';   // 그림 테두리는 세로 전용
    var font = { myeongjo: 1, gungseo: 1, gothic: 1 }[s.awFont] ? s.awFont : (cfg.awFont || 'myeongjo');
    var title = String(s.docTitle || '').trim() ? esc(s.docTitle) : esc(cfg.docTitle);
    var grade = cfg.showGrade === false ? '' : String(s.grade || '').trim();
    var inStyle = '';
    if (st === 'none') {
      var ox = awNum(s.awOffX, -30, 30), oy = awNum(s.awOffY, -30, 30), ins = awNum(s.awInset, 0, 40);
      inStyle = ' style="transform:translate(' + (ox * MM).toFixed(1) + 'px,' + (oy * MM).toFixed(1) + 'px);padding:' + (64 + ins * MM).toFixed(1) + 'px ' + (56 + ins * MM).toFixed(1) + 'px"';
    }
    var who = grade
      ? '<div class="aw-who aw-split"><div class="aw-grade">' + esc(grade) + '</div>' +
          '<div class="aw-person">' + (s.recipientSub ? '<div class="aw-sub">' + esc(s.recipientSub) + '</div>' : '') +
          '<div class="aw-pname"><span class="k">성명</span><span class="aw-name">' + (esc(s.name) || '&nbsp;') + '</span></div></div></div>'
      : '<div class="aw-who">' + (s.recipientSub ? '<div class="aw-sub">' + esc(s.recipientSub) + '</div>' : '') +
          '<div class="aw-name">' + (esc(s.name) || '&nbsp;') + '</div></div>';
    return '<div class="aw-page aw-s-' + st + (AW_IMG[st] ? ' aw-s-img' : '') + ' aw-f-' + font + '">' +
      '<span class="aw-frame aw-fr1"></span>' +
      (st === 'corner' ? awCornerImg() : '') +
      '<div class="aw-in"' + inStyle + '>' +
        (String(s.docNo || '').trim() ? '<div class="aw-no">' + esc(docNoText(s.docNo)) + '</div>' : '') +
        '<div class="aw-title"' + awTitleFit(st, s.docTitle || cfg.docTitle) + '>' + (AW_IMG[st] ? esc(String(s.docTitle || cfg.docTitle || '').replace(/\s+/g, '')) : title) + '</div>' +
        who +
        awRows(s, cfg) +
        '<div class="aw-body">' + (esc(s.body) || esc(cfg.bodyDefault) || '위 사람은 평소 맡은 바 직무에 성실하고 그 성과가 우수하여 다른 이의 모범이 되므로, 그 공로를 기리어 이 상장을 수여합니다.') + '</div>' +
        '<div class="aw-bottom">' +
          '<div class="aw-date">' + korDate(s.date) + '</div>' +
          '<div class="aw-org">' + (esc(s.orgName) || '&nbsp;') + '</div>' +
          '<div class="aw-ceo">' + (esc(s.orgTitle) || '대표이사') + '　<span class="aw-ceo-name">' + (esc(s.orgCeo) || '&nbsp;') + '</span>' + sealHTML(s, cfg) + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  // 여러 명 한 번에: '이름 / 소속 / 등급' 한 줄에 한 명 (소속·등급 생략 가능), 최대 60명
  function awBatch(state) {
    return String(state.batch || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 60).map(function (l) {
      var p = l.split(/\s*[\/,]\s*/);
      return { name: p[0] || '', sub: p[1] || '', grade: p[2] || '' };
    }).filter(function (r) { return r.name; });
  }
  function certificate(state, cfg, opts) {
    opts = opts || {};
    var inner;
    if (cfg.qnKind) {
      // 12/24 큐넷 제출용 경력증명서: [별지 제7호서식] 앞·뒤 2쪽. 썸네일은 앞쪽만
      var qnp = renderQnet(state, cfg, opts);
      if (qnp.length === 1) return wrap(qnp[0], opts);
      return '<div class="doc-pages">' + qnp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    if (cfg.variant === 'resignation') inner = renderResignation(state, cfg);
    else if (cfg.variant === 'award') {
      var land = state.awOrient === 'land' ? 'aw-land' : (AW_IMG[state.awStyle || 'gold'] ? 'aw-img-' + (state.awStyle || 'gold') : '');
      // 금장: 왕관·월계수·모서리 문양 테두리 이미지를 A4 페이지 배경으로(저장용 html2canvas가 배경 이미지는 정확히 그림)
      var list = opts.single ? [] : awBatch(state);
      if (list.length) {
        // 한 사람에 한 장: 이름·소속·등급만 바꿔 여러 페이지 → PDF는 페이지별, PNG는 이어 붙임
        return '<div class="doc-pages">' + list.map(function (r) {
          var one = Object.assign({}, state, { name: r.name, recipientSub: r.sub || state.recipientSub, grade: r.grade || state.grade });
          return pageEl(renderAward(one, cfg), land);
        }).join('') + '</div>';
      }
      return wrap(renderAward(state, cfg), opts, land);
    }
    else inner = renderEmployment(state, cfg);
    return wrap(inner, opts);
  }

  // ===== 12/24 큐넷 제출용 경력증명서 종류 =====
  // 국가기술자격법 시행규칙 [별지 제7호서식](개정 2016. 12. 30.) 칸·순서·문구 그대로. 앞쪽 증명사항 9줄, 뒤쪽 동의서·유의사항·작성방법
  // 대표자 (인)과 제출인 (서명 또는 인)은 출력 뒤 직접 찍으므로 도장 이미지는 쓰지 않는다
  function renderQnet(s, cfg, opts) {
    var v = function (x) { return esc(String(x == null ? '' : x).trim()); };
    var iso = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')); };
    var blankD = '<span class="qn-bd">년<i></i>월<i></i>일</span>';
    var dateOr = function (x) { return iso(x) ? korDate(x) : blankD; };
    var n = Math.max(1, Math.min(9, parseInt(s.qnN, 10) || 1)), rows = '';
    for (var i = 1; i <= 9; i++) {
      var on = i <= n, f = on ? s['qnF' + i] : '', t = on ? s['qnT' + i] : '';
      var range = (iso(f) || iso(t)) ? dateOr(f) + ' ~ ' + dateOr(t) : '<span class="qn-bd">년<i></i>월<i></i>일 ~</span><span class="qn-bd">년<i></i>월<i></i>일</span>';
      var sp = iso(f) && iso(t) ? empSpan(f, t) : '';
      rows += '<tr class="qn-r"><td class="qn-dt">' + range + '</td><td class="qn-sp">' + (sp || '<span class="qn-bd">년<i></i>개월</span>') + '</td>' +
        '<td class="qn-dp">' + (on ? v(s['qnD' + i]) : '') + '</td><td class="qn-wk">' + (on ? v(s['qnW' + i]).replace(/\n/g, '<br>') : '') + '</td></tr>';
    }
    var sub = iso(s.qnSubDate) ? s.qnSubDate : s.date;
    var to = '<div class="qn-to"><b>수탁기관의 장</b> 귀하</div>';
    var p1 = '<div class="lg-page qn-page">' +
      '<div class="qn-form">■ 국가기술자격법 시행규칙 [별지 제7호서식] &lt;개정 2016. 12. 30.&gt;</div>' +
      '<div class="qn-title">경력증명서</div>' +
      '<div class="qn-note"><span>※ 뒤쪽의 경력증명서 작성방법을 읽고 작성해 주시기 바랍니다.</span><span>(앞쪽)</span></div>' +
      '<table class="qn-tbl qn-who"><colgroup><col style="width:13%"><col><col style="width:27%"></colgroup><tbody>' +
        '<tr><td class="k" rowspan="3">제출인<br>(본인)</td><td><span class="qn-l">성명</span>' + v(s.name) + '</td><td><span class="qn-l">주민등록번호</span>' + v(s.qnId) + '</td></tr>' +
        '<tr><td colspan="2"><span class="qn-l">전화번호</span>' + v(s.qnTel) + '</td></tr>' +
        '<tr><td colspan="2"><span class="qn-l">주소</span>' + v(s.addr) + '</td></tr>' +
      '</tbody></table>' +
      '<table class="qn-tbl qn-car"><colgroup><col style="width:13%"><col style="width:33%"><col style="width:13%"><col style="width:13%"><col></colgroup><tbody>' +
        '<tr class="qn-h"><td class="k" rowspan="10">증명사항</td><td colspan="2">재직기간</td><td>소속 및 직위</td><td>담당 업무 내용<div class="qn-hs">(구체적으로 작성할 것)</div></td></tr>' +
        rows +
      '</tbody></table>' +
      '<div class="qn-decl">「국가기술자격법 시행령」 제14조제7항 및 같은 법 시행규칙 제14조제2항에 따라 국가기술자격 검정 응시자격 증명을 위하여 경력증명서를 제출합니다.</div>' +
      '<div class="qn-date">' + dateOr(sub) + '</div>' +
      '<div class="qn-sign"><span class="l">제출인(본인)</span><b class="n">' + v(s.name) + '</b><span class="t">(서명 또는 인)</span></div>' +
      to + '<div class="qn-bar"></div>' +
      '<div class="qn-decl2">위 사항이 사실과 다름 없음을 증명합니다.</div>' +
      '<div class="qn-date">' + dateOr(s.date) + '</div>' +
      '<div class="qn-org"><div class="r2"><span>기관명: ' + v(s.orgName) + '</span><span>전화번호: ' + v(s.orgTel) + '</span></div>' +
        '<div>주소: ' + v(s.orgAddr) + '</div><div>사업자등록번호: ' + v(s.orgReg) + '</div></div>' +
      '<div class="qn-sign"><span class="l">대표자</span><b class="n">' + v(s.orgCeo) + '</b><span class="t">(인)</span></div>' +
      to + '<div class="qn-bar"></div>' +
      '<div class="qn-paper">210mm×297mm[백상지(80g/㎡) 또는 중질지(80g/㎡)]</div>' +
    '</div>';
    if (opts && opts.single) return [p1];
    var ag = String(s.qnAgree || '').split('|'), ck = function (k) { return '[' + (ag.indexOf(k) >= 0 ? '√' : '<i class="qn-sp0"></i>') + ']'; };
    var p2 = '<div class="lg-page qn-page qn-p2">' +
      '<div class="qn-note r"><span></span><span>(뒤쪽)</span></div><div class="qn-bar t"></div>' +
      '<div class="qn-back">' +
      '<table class="qn-tbl qn-fee"><colgroup><col style="width:13%"><col><col style="width:13%"></colgroup><tbody>' +
        '<tr><td class="k">첨부서류</td><td>없음</td><td class="k" rowspan="2">수수료<br>없음</td></tr>' +
        '<tr><td class="k">담당 직원<br>확인사항</td><td>국민연금가입자가입증명<br>건강보험자격득실확인서</td></tr>' +
      '</tbody></table>' +
      '<div class="qn-sh">행정정보 공동이용 동의서</div>' +
      '<div class="qn-agree">본인은 이 건의 업무처리와 관련하여 담당 직원이 「전자정부법」 제36조제1항에 따른 행정정보의 공동이용을 통하여 담당 직원이 위의 확인사항(' + ck('pension') + '국민연금가입자가입증명, ' + ck('nhis') + '건강보험자격득실확인서)을 확인하는 것에 동의합니다.</div>' +
      '<div class="qn-agree s">* 동의하지 않는 경우에는 제출인이 직접 관련 서류를 제출하여야 합니다.</div>' +
      '<div class="qn-sign c"><span class="l">본인</span><b class="n">' + v(s.name) + '</b><span class="t">(서명 또는 인)</span></div>' +
      '<div class="qn-sh">유의사항</div>' +
      '<div class="qn-warn">이 증명은 국가기술자격검정 응시자격 증명을 위한 것이므로 거짓으로 작성하거나 위조 등을 하여 사실과 다를 때에는 3년 이내에 동일한 자격 종목에 응시할 수 없으며, 이미 취득한 자격의 취소처분을 비롯하여 형사처벌(공문서ㆍ사문서의 위조, 변조 등)을 받을 수 있습니다.</div>' +
      '<div class="qn-sh">작성방법</div>' +
      '<ol class="qn-how">' +
        '<li>① 주소: 주민등록표에 따른 주소로 작성해 주시기 바랍니다.</li>' +
        '<li>② 전화번호: 자택 및 회사 또는 휴대전화번호 등 연락이 가능한 번호로 정확하게 작성해 주시기 바랍니다.</li>' +
        '<li>③ 성명: 한글로 작성하되, 정자로 쓰시기 바랍니다.</li>' +
        '<li>④ 주민등록번호: 주민등록번호를 정확하게 작성해 주시기 바랍니다.</li>' +
        '<li>⑤ 재직기간: 년ㆍ월ㆍ일 단위로 근무연수를 구체적으로 작성해 주시기 바랍니다.</li>' +
        '<li>⑥ 소속 및 직위: 소속 및 직위를 구체적으로 작성해 주시기 바랍니다.</li>' +
        '<li>⑦ 담당 업무 내용: 담당 업무는 실무경력을 바탕으로 구체적으로 작성해 주시기 바랍니다.</li>' +
      '</ol></div>' +
    '</div>';
    return [p1, p2];
  }

  // ===== 자기소개서 (cover-letter) - 멀티페이지 flow =====
  function renderCoverLetter(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var blocks = '<div class="cl-head"><div class="cl-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="cl-meta">' + [esc(s.name), esc(s.applyTo)].filter(Boolean).join('　|　') + '</div></div>';
    (s.items || []).forEach(function (it) {
      if (it.heading) blocks += '<div class="cl-q">' + esc(it.heading) + '</div>';
      String(it.body || '').split(/\n+/).forEach(function (p) {
        if (p.trim()) blocks += '<p class="cl-p">' + esc(p) + '</p>';
      });
    });
    // 브라우저에서 app.paginateFlow가 페이지로 분할. 노드(썸네일)에선 1페이지로 클리핑.
    return wrap('<div class="cl-flow">' + blocks + '</div>', opts);
  }

  // ===== 경력기술서 (career) - 멀티페이지 flow =====
  function renderCareer(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var blocks = '<div class="cl-head"><div class="cl-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="cl-meta">' + [esc(s.name), esc(s.contact)].filter(Boolean).join('　|　') + '</div></div>';
    if (s.summary && s.summary.trim()) {
      blocks += '<div class="cl-q">경력 요약</div>';
      String(s.summary).split(/\n+/).forEach(function (p) { if (p.trim()) blocks += '<p class="cl-p">' + esc(p) + '</p>'; });
    }
    if (s.skills && s.skills.trim()) {
      blocks += '<div class="cl-q">핵심 역량</div>';
      String(s.skills).split(/\n+/).forEach(function (p) { if (p.trim()) blocks += '<p class="cl-p">' + esc(p) + '</p>'; });
    }
    if ((s.items || []).length) blocks += '<div class="cl-q">경력 사항</div>';
    (s.items || []).forEach(function (it) {
      var head = [esc(it.company), esc(it.period), esc(it.role)].filter(Boolean).join('　|　');
      if (head) blocks += '<div class="cl-exp">' + head + '</div>';
      String(it.body || '').split(/\n+/).forEach(function (p) { if (p.trim()) blocks += '<p class="cl-p">' + esc(p) + '</p>'; });
    });
    return wrap('<div class="cl-flow">' + blocks + '</div>', opts);
  }

  // ===== 명함 (card) =====
  function renderCard(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var contacts = '';
    if (s.tel) contacts += '<div class="cd-line"><b>T</b>' + esc(s.tel) + '</div>';
    if (s.email) contacts += '<div class="cd-line"><b>E</b>' + esc(s.email) + '</div>';
    if (s.website) contacts += '<div class="cd-line"><b>W</b>' + esc(s.website) + '</div>';
    if (s.addr) contacts += '<div class="cd-line"><b>A</b>' + esc(s.addr) + '</div>';
    var role = [esc(s.position), esc(s.dept)].filter(Boolean).join('　·　');
    var inner =
      '<div class="cd" style="--accent:' + (esc(s.cardColor) || cfg.accent || '#1e3a8a') + '">' +
        '<div class="cd-top">' +
          '<div class="cd-brand">' +
            (s.logo ? '<img class="cd-logo" src="' + s.logo + '" alt="로고">' : '') +
            '<span class="cd-company">' + (esc(s.company) || '&nbsp;') + '</span>' +
          '</div>' +
          (s.slogan ? '<span class="cd-slogan">' + esc(s.slogan) + '</span>' : '') + '</div>' +
        '<div class="cd-id"><span class="cd-name">' + (esc(s.name) || '&nbsp;') + '</span>' +
          (role ? '<span class="cd-role">' + role + '</span>' : '') + '</div>' +
        '<div class="cd-divider"></div>' +
        '<div class="cd-contacts">' + contacts + '</div>' +
      '</div>';
    return wrap(inner, opts, 'card');
  }

  // ===== 가정통신문·안내문 (notice) =====
  function renderNotice(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var reply = (cfg.reply === false) ? '' :
      '<div class="nt-cut"><span>✂ 절취선</span></div>' +
      '<div class="nt-reply-confirm">' + (esc(s.reply) || '위 가정통신문 내용을 확인하였습니다.') + '</div>' +
      '<table class="nt-reply-tbl"><tbody><tr>' +
        '<td class="k">학년 / 반</td><td class="v">&nbsp;</td>' +
        '<td class="k">학생 이름</td><td class="v">&nbsp;</td>' +
        '<td class="k">학부모</td><td class="v">(서명)</td>' +
      '</tr></tbody></table>';
    var inner =
      '<div class="nt-page">' +
        '<div class="nt-content">' +
          '<div class="nt-head">' + (esc(s.orgName) || '&nbsp;') + '</div>' +
          '<div class="nt-meta"><span>' + esc(cfg.docTitle) + '</span><span>' + esc(docNoText(s.docNo)) + '</span></div>' +
          '<div class="nt-title">' + (esc(s.title) || '&nbsp;') + '</div>' +
          '<div class="nt-body">' + (esc(s.body) || '') + '</div>' +
          '<div class="nt-date">' + korDate(s.date) + '</div>' +
          '<div class="nt-sender">' + (esc(s.sender) || '&nbsp;') + sealHTML(s, cfg) + '</div>' +
        '</div>' +
        (reply ? '<div class="nt-reply-block">' + reply + '</div>' : '') +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 이력서 (resume) 가족 =====
  function rsTable(list, cols, minRows, headers, widths) {
    var n = Math.max((list || []).length, minRows);
    var rows = '';
    for (var i = 0; i < n; i++) {
      var it = (list || [])[i];
      // 내용 없는 채움 행은 rs-er: 담당업무가 여러 줄이 돼 페이지가 넘치면 app이 아래부터 뺀다
      rows += '<tr' + (it ? '' : ' class="rs-er"') + '>' + cols.map(function (c) {
        var val = it ? (esc(it[c.key]) || '') : '';
        // wrap 열(담당업무)은 줄바꿈해 최대 3줄까지 보여 준다 (한 줄 고정이면 긴 내용이 …로 잘림)
        return '<td class="' + (c.cls || '') + (c.wrap ? ' w' : '') + '">' + (c.wrap && val ? '<div class="rs-cell">' + val + '</div>' : val) + '</td>';
      }).join('') + '</tr>';
    }
    var thead = '<tr>' + headers.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>';
    var colgroup = widths ? '<colgroup>' + widths.map(function (w) { return '<col style="width:' + w + '%">'; }).join('') + '</colgroup>' : '';
    return '<table class="rs-table">' + colgroup + '<thead>' + thead + '</thead><tbody>' + rows + '</tbody></table>';
  }
  // 알바 이력서 근무 가능 시간에 밤 10시 이후·아침 6시 전이 들어 있는지(18세 미만 경고용, 12/09).
  // "18:00", "18시 30분", "오후 9시", "밤 11시"를 시각으로 본다("5시간"은 제외). 오후·저녁·밤이 붙은 시각 뒤의 숫자만 있는 시각은
  // 같은 오후로 이어 본다("오후 3시~9시"). 접두어 없는 "N시"가 6시 전이면 오후일 수 있어 경고하지 않는다. 22:00 정각 퇴근은 허용
  function albaNight(txt) {
    var t = String(txt || ''), night = false, carry = '';
    var re = /(오전|오후|아침|저녁|밤|새벽)?\s*(\d{1,2})\s*(?::\s*(\d{2})|시(?!간)\s*(?:(\d{1,2})\s*분|(반))?)/g, mt;
    while ((mt = re.exec(t))) {
      var pre = mt[1] || '', h = +mt[2], m = mt[5] ? 30 : +(mt[3] || mt[4] || 0), colon = mt[3] != null;
      if (pre) carry = pre;
      var eff = pre || carry;
      if (eff === '새벽' || eff === '오전' || eff === '아침') { if (h < 6) night = true; continue; }
      if (eff === '오후' || eff === '저녁' || eff === '밤') { if (h < 12) h += 12; else if (h === 12 && eff !== '오후') h = 24; }
      else if (!colon && h < 6) continue;   // "1시~5시"처럼 오전·오후가 없는 6시 전 숫자는 오후일 수 있어 경고하지 않는다
      // 밤 10시 정각에 끝나는 것은 허용, 밤 10시부터 시작하는 것("22시부터", "22:00~", "22:00 이후")은 야간
      var after = t.slice(re.lastIndex).replace(/^\s+/, '');
      if (h > 22 || (h === 22 && m > 0) || h < 6 || (h === 22 && /^(~|-|–|부터|이후)/.test(after))) night = true;
    }
    return night;
  }
  function renderAlbaResume(state, cfg, opts) {
    var s = state;
    var photo = s.photo ? '<img src="' + s.photo + '" alt="사진">' : '<span>사진<br>3 × 4</span>';
    function v(x) { return esc(x) || '&nbsp;'; }
    var info = '<table class="rs-info"><tbody>' +
      '<tr><td class="k">성　명</td><td class="v">' + v(s.name) + '</td></tr>' +
      '<tr><td class="k">생년월일</td><td class="v">' + v(s.birth) + '</td></tr>' +
      '<tr><td class="k">연락처</td><td class="v">' + v(s.tel) + '</td></tr>' +
      '<tr><td class="k">이메일</td><td class="v">' + v(s.email) + '</td></tr>' +
      '<tr><td class="k">거주지</td><td class="v">' + v(s.addr) + '</td></tr>' +
      '</tbody></table>';
    var wish = '<table class="rs-info rs-wish"><colgroup><col style="width:84px"><col><col style="width:84px"><col></colgroup><tbody>' +
      '<tr><td class="k">지원 업무</td><td class="v" colspan="3">' + v(s.applyPart) + '</td></tr>' +
      '<tr><td class="k">가능 요일</td><td class="v">' + v(s.availDays) + '</td><td class="k">가능 시간</td><td class="v">' + v(s.availTime) + '</td></tr>' +
      '<tr><td class="k">시작 가능일</td><td class="v">' + v(s.availStart) + '</td><td class="k">희망 기간</td><td class="v">' + v(s.availPeriod) + '</td></tr>' +
      (cfg.firstKind ? '<tr><td class="k">알바 경력</td><td class="v" colspan="3">없음 (첫 아르바이트)</td></tr>' : '') +
      '<tr><td class="k">보건증·자격</td><td class="v" colspan="3">' + v(String(s.etc || '').split(/\n+/).filter(Boolean).join(' · ')) + '</td></tr>' +
      (cfg.firstKind && s.fiParent === 'on' ? '<tr><td class="k">부모님 동의</td><td class="v" colspan="3">부모님 동의서 · 가족관계증명서 준비됨</td></tr>' : '') +
      '</tbody></table>';
    var eduCols = [{ key: 'period', cls: 'c' }, { key: 'school', cls: 'l' }, { key: 'major', cls: 'l' }, { key: 'status', cls: 'c' }];
    var carCols = [{ key: 'period', cls: 'c' }, { key: 'company', cls: 'l' }, { key: 'role', cls: 'l', wrap: true }, { key: 'task', cls: 'l' }];
    var eduMin = opts.single ? 2 : (cfg.maxEdu || 2);
    var carMin = opts.single ? 3 : (cfg.maxCareer || 4);
    // 첫 알바(경력 없음): 경력 표 대신 한 줄, 적은 활동만 표로(빈 채움 행 없음), 자기소개는 세 단으로 크게
    if (cfg.firstKind) {
      var acts = (s.acts || []).filter(function (a) { return a && (String(a.period || '').trim() || String(a.act || '').trim() || String(a.role || '').trim()); });
      var actCols = [{ key: 'period', cls: 'c' }, { key: 'act', cls: 'l' }, { key: 'role', cls: 'l', wrap: true }];
      // 세 칸은 비어도 늘 둔다(손으로 쓸 자리). 표가 남은 세로 공간을 채워 자기소개 칸이 커진다
      var fi = [['지원 동기', s.fiMotive], ['나의 장점', s.fiStrength], ['근무 약속', s.fiPromise]];
      var fiHtml = '<table class="rs-info rs-fi"><colgroup><col style="width:84px"><col></colgroup><tbody>' +
        fi.map(function (x) { return '<tr><td class="k">' + x[0] + '</td><td class="v rs-fi-t">' + (esc(x[1]) || '&nbsp;') + '</td></tr>'; }).join('') + '</tbody></table>';
      var innerF =
        '<div class="rs-page rs-alba rs-first">' +
        '<div class="rs-title">' + esc(cfg.docTitle) + '</div>' +
        '<div class="rs-top"><div class="rs-info-wrap">' + info + '</div><div class="rs-photo">' + photo + '</div></div>' +
        '<div class="rs-sec">희망 근무 조건·경력·보건증</div>' + wish +
        '<div class="rs-sec">학력사항</div>' + rsTable(s.edu, eduCols, 1, ['기간', '학교명', '전공·학년', '상태'], [22, 32, 30, 16]) +
        (acts.length ? '<div class="rs-sec">경험·활동</div>' + rsTable(acts, actCols, acts.length, ['기간', '활동', '맡은 일'], [22, 30, 48]) : '') +
        '<div class="rs-sec">자기소개</div>' + fiHtml +
        '<div class="rs-foot"><span>' + (s.date ? '작성일 : ' + korDate(s.date) : '') + '</span>' +
          '<span>지원자 : ' + v(s.name) + ' (인)</span></div>' +
        '</div>';
      return wrap(innerF, opts);
    }
    var inner =
      '<div class="rs-page rs-alba">' +
      '<div class="rs-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="rs-top"><div class="rs-info-wrap">' + info + '</div><div class="rs-photo">' + photo + '</div></div>' +
      '<div class="rs-sec">희망 근무 조건·보건증</div>' + wish +
      '<div class="rs-sec">학력사항</div>' + rsTable(s.edu, eduCols, eduMin, ['기간', '학교명', '전공·학년', '상태'], [22, 32, 30, 16]) +
      '<div class="rs-sec">아르바이트 경력</div>' + rsTable(s.career, carCols, carMin, ['근무기간', '근무지', '담당업무', '근무형태'], [22, 24, 30, 24]) +
      '<div class="rs-sec">자기소개</div><div class="rs-etc rs-intro">' + v(s.selfIntro) + '</div>' +
      '<div class="rs-foot"><span>' + (s.date ? '작성일 : ' + korDate(s.date) : '') + '</span>' +
        '<span>지원자 : ' + v(s.name) + ' (인)</span></div>' +
      '</div>';
    return wrap(inner, opts);
  }
  function renderResume(state, cfg, opts) {
    opts = opts || {};
    if (cfg.variant === 'alba') return renderAlbaResume(state, cfg, opts);
    if (cfg.enKind) return renderEnResume(state, cfg, opts);
    var s = state;
    var photo = s.photo ? '<img src="' + s.photo + '" alt="사진">' : '<span>사진<br>3 × 4</span>';
    var info = '<table class="rs-info"><tbody>' +
      '<tr><td class="k">성　명</td><td class="v">' + (esc(s.name) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">생년월일</td><td class="v">' + (esc(s.birth) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">연락처</td><td class="v">' + (esc(s.tel) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">이메일</td><td class="v">' + (esc(s.email) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">주　소</td><td class="v">' + (esc(s.addr) || '&nbsp;') + '</td></tr>' +
      '</tbody></table>';
    var eduCols = [{ key: 'period', cls: 'c' }, { key: 'school', cls: 'l' }, { key: 'major', cls: 'l' }, { key: 'status', cls: 'c' }];
    var carCols = [{ key: 'period', cls: 'c' }, { key: 'company', cls: 'l' }, { key: 'role', cls: 'l' }, { key: 'task', cls: 'l', wrap: true }];
    var eduMin = opts.single ? 3 : (cfg.maxEdu || 4);
    var carMin = opts.single ? 4 : (cfg.maxCareer || 5);
    var inner =
      '<div class="rs-page">' +
      '<div class="rs-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="rs-top"><div class="rs-info-wrap">' + info + '</div><div class="rs-photo">' + photo + '</div></div>' +
      '<div class="rs-sec">학력사항</div>' + rsTable(s.edu, eduCols, eduMin, ['재학기간', '학교명', '전공·학위', '졸업구분'], [22, 30, 32, 16]) +
      '<div class="rs-sec">경력사항</div>' + rsTable(s.career, carCols, carMin, ['근무기간', '회사명', '직위·부서', '담당업무'], [20, 20, 18, 42]) +
      '<div class="rs-sec">자격·기타</div><div class="rs-etc">' + (esc(s.etc) || '&nbsp;') + '</div>' +
      '<div class="rs-foot"><span>' + (s.date ? '작성일 : ' + korDate(s.date) : '') + '</span>' +
        '<span>작성자 : ' + (esc(s.name) || '&nbsp;') + ' (인)</span></div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 12/10 영문 이력서 (resume 종류 en) - 여러 장 flow =====
  // 이름 → 연락처 한 줄 → Summary → Experience/Education(순서 선택) → Skills → (References 줄).
  // 섹션 제목은 첫 항목과 한 덩어리(cl-exp)로 묶어 페이지 끝에 제목만 남지 않게 한다(app.paginateFlow는 cl-exp·cl-q에서 나눈다)
  var EN_MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function enMonth(v) {
    var t = String(v || '').trim(), m = /^(\d{4})\s*[-.\/년\s]\s*(\d{1,2})(?!\d)/.exec(t) || /^(\d{4})(\d{2})$/.exec(t), y, mo;
    if (m) { y = m[1]; mo = +m[2]; }
    else if ((m = /^(\d{1,2})\s*[-.\/]\s*(\d{4})$/.exec(t))) { y = m[2]; mo = +m[1]; }   // 미국식 03/2022
    if (y && mo >= 1 && mo <= 12) return EN_MON3[mo - 1] + ' ' + y;
    return esc(t);
  }
  function enRange(it) {
    var a = enMonth(it.start), b = it.cur ? 'Present' : enMonth(it.end);
    return a && b ? a + ' – ' + b : (a || b);
  }
  function enLines(t) { return String(t || '').split('\n').map(function (l) { return l.replace(/^\s*(?:[•·*▪●]\s*|[-–]\s+)/, '').trim(); }).filter(Boolean); }
  function renderEnResume(state, cfg, opts) {
    var s = state;
    var has = function (x) { return String(x || '').trim() !== ''; };
    var contact = [s.enLoc, s.enTel, s.email, s.enLink].filter(has).map(esc).join('<span class="en-dot">|</span>');
    var blocks = '<div class="en-head"><div class="en-name">' + (has(s.enName) ? esc(s.enName) : 'YOUR NAME') + '</div>' +
      (contact ? '<div class="en-contact">' + contact + '</div>' : '') + '</div>';
    var sec = function (t) { return '<div class="en-sec">' + t + '</div>'; };
    if (has(s.enSummary)) blocks += '<div class="cl-exp en-blk">' + sec('Summary') + '<p class="en-sum">' + esc(String(s.enSummary).trim()).replace(/\n+/g, ' ') + '</p></div>';
    var exp = (s.enExp || []).filter(function (it) { return has(it.company) || has(it.title) || has(it.bullets) || has(it.start); });
    var edu = (s.enEdu || []).filter(function (it) { return has(it.school) || has(it.degree) || has(it.end); });
    var expHtml = exp.map(function (it, i) {
      var bl = enLines(it.bullets);
      // 업무 줄은 한 줄씩 따로 둔다: 경력 한 건이 한 장보다 길어도 줄 단위로 다음 장에 넘어가게(12/10 재검증, app._paginate)
      return '<div class="cl-exp en-blk' + (bl.length ? ' en-hd' : '') + '">' + (i === 0 ? sec('Experience') : '') +
        '<div class="en-row"><b>' + esc(it.company) + '</b><span>' + esc(it.loc) + '</span></div>' +
        '<div class="en-row en-sub"><i>' + esc(it.title) + '</i><span>' + enRange(it) + '</span></div></div>' +
        bl.map(function (l, k) { return '<ul class="en-ul en-one' + (k === bl.length - 1 ? ' en-last' : '') + '"><li>' + esc(l) + '</li></ul>'; }).join('');
    }).join('');
    var eduHtml = edu.map(function (it, i) {
      return '<div class="cl-exp en-blk">' + (i === 0 ? sec('Education') : '') +
        '<div class="en-row"><b>' + esc(it.school) + '</b><span>' + esc(it.loc) + '</span></div>' +
        '<div class="en-row en-sub"><i>' + esc(it.degree) + '</i><span>' + enMonth(it.end) + '</span></div>' +
        (has(it.note) ? '<ul class="en-ul"><li>' + esc(it.note) + '</li></ul>' : '') + '</div>';
    }).join('');
    blocks += s.enEduFirst ? eduHtml + expHtml : expHtml + eduHtml;
    var sk = [['Languages', s.enLang], ['Certifications', s.enCert], ['Computer Skills', s.enComp]].filter(function (p) { return has(p[1]); });
    if (sk.length) blocks += '<div class="cl-exp en-blk">' + sec('Skills') + sk.map(function (p) { return '<div class="en-skill"><b>' + p[0] + ':</b> ' + esc(String(p[1]).trim()) + '</div>'; }).join('') + '</div>';
    if (s.enRef) blocks += '<div class="cl-exp en-blk en-ref">References available upon request</div>';
    return wrap('<div class="cl-flow">' + blocks + '</div>', opts);
  }

  // ===== 차용증·위임장 (legal) =====
  function lgRows(pairs) {
    return pairs.map(function (p) {
      return '<tr><td class="k">' + p[0] + '</td><td class="v">' + p[1] + '</td></tr>';
    }).join('');
  }
  function lgParty(title, pairs) {
    return '<div class="lg-party">' +
      '<div class="lg-party-t">' + title + '</div>' +
      '<table class="lg-ptbl"><tbody>' + lgRows(pairs) + '</tbody></table></div>';
  }
  function vOr(v) { return esc(v) || '&nbsp;'; }
  // YYYY-MM-DD면 한글 날짜로, 아니면 그대로 (변제기일은 "만기 시" 등 자유 입력도 허용)
  function lgDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) ? korDate(v) : vOr(v); }
  // 차용증(11/26 조항식): 당사자·금액 → 제1조 차용금 → 제2조 이자 → 제3조 변제기일과 방법 → (지연손해금) → (특약) → 맺음 → 날짜·서명
  // 조항 번호는 들어간 조항만 차례로 매긴다. jakup·쓰다·빈칸폼 등 2026년 차용증 도구 기본 형식과 생활법령 작성례 순서를 따름.
  // 매달 나눠 갚기(원금균등): 매회 같은 원금 + 남은 원금에 대한 그달 이자(연이율/12). 원 단위 버림, 남는 원금은 마지막 회차에.
  function loanSchedule(s) {
    if (s.repayType !== 'monthly') return null;
    var amt = Math.floor(Number(s.amount) || 0), n = Math.max(0, Math.min(600, parseInt(s.payCount, 10) || 0));
    var m = /^(\d{4})-(\d{2})$/.exec(String(s.firstMonth || ''));
    if (!amt || !n || !m) return null;
    var rs = String(s.rate == null ? '' : s.rate).trim(), r = rs === '' ? 0 : Math.max(0, parseFloat(rs) || 0);
    var y0 = +m[1], mo0 = +m[2] - 1, day = String(s.payDay || 'end');
    var base = Math.floor(amt / n), bal = amt, rows = [], tp = 0, ti = 0;
    for (var k = 0; k < n; k++) {
      var y = y0 + Math.floor((mo0 + k) / 12), mo = (mo0 + k) % 12;
      var last = new Date(y, mo + 1, 0).getDate(), d = day === 'end' ? last : Math.min(parseInt(day, 10) || last, last);
      var interest = Math.floor(bal * r / 100 / 12);
      var prin = k === n - 1 ? bal : base;
      bal -= prin; tp += prin; ti += interest;
      rows.push({ no: k + 1, date: y + '. ' + (mo + 1) + '. ' + d + '.', iso: y + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'), prin: prin, interest: interest, left: bal });
    }
    return { rows: rows, n: n, base: base, lastPrin: rows[n - 1].prin, totalPrin: tp, totalInt: ti, hasInt: r > 0, dayText: day === 'end' ? '말일' : (parseInt(day, 10) + '일') };
  }
  function loanSchedulePages(s, sc, lc) {
    // 한 장 30줄, 합계 줄·안내가 붙는 마지막 장은 28줄 이하가 되게 나눈다(A4 넘침 방지)
    // 장 수는 최소로, 줄은 장마다 고르게(60회 → 20·20·20). 마지막 장(합계 줄)이 28줄을 넘지 않을 때까지 장을 늘린다
    var N = sc.rows.length, k = 1;
    while (Math.ceil(N / k) > 30 || Math.floor(N / k) > 28) k++;
    var chunks = [], i0 = 0, base = Math.floor(N / k), extra = N % k;
    for (var c = 0; c < k; c++) { var size = base + (c < extra ? 1 : 0); chunks.push(sc.rows.slice(i0, i0 + size)); i0 += size; }
    var pages = [], total = chunks.length;
    for (var p = 0; p < total; p++) {
      var chunk = chunks[p];
      var body = chunk.map(function (r) {
        return '<tr><td>' + r.no + '</td><td>' + r.date + '</td><td class="n">' + comma(r.prin) + '</td>' +
          (sc.hasInt ? '<td class="n">' + comma(r.interest) + '</td><td class="n">' + comma(r.prin + r.interest) + '</td>' : '') +
          '<td class="n">' + comma(r.left) + '</td></tr>';
      }).join('');
      var foot = p === total - 1 ? '<tr class="sum"><td colspan="2">합계</td><td class="n">' + comma(sc.totalPrin) + '</td>' +
        (sc.hasInt ? '<td class="n">' + comma(sc.totalInt) + '</td><td class="n">' + comma(sc.totalPrin + sc.totalInt) + '</td>' : '') + '<td></td></tr>' : '';
      pages.push('<div class="lg-page lg-sched">' +
        '<div class="lg-sched-title">붙임: 상환 일정표' + (total > 1 ? ' <span>(' + (p + 1) + '/' + total + ')</span>' : '') + '</div>' +
        '<div class="lg-sched-meta">' + (lc ? '대여인 ' : '채권자 ') + vOr(s.crName) + (lc ? ' · 차용인 ' : ' · 채무자 ') + vOr(s.dbName) + ' · 원금 ' + comma(Number(s.amount) || 0) + '원' +
          (sc.hasInt ? ' · 이자 연 ' + esc(s.rate) + '%' : ' · 무이자') + ' · 매월 ' + sc.dayText + ' · ' + sc.n + '회</div>' +
        '<table class="lg-sched-tbl"><thead><tr><th>회차</th><th>상환일</th><th>원금</th>' + (sc.hasInt ? '<th>이자</th><th>합계</th>' : '') + '<th>남은 원금</th></tr></thead>' +
        '<tbody>' + body + foot + '</tbody></table>' +
        (sc.hasInt ? '<div class="lg-sched-note">이자는 남은 원금에 연 ' + esc(s.rate) + '%를 12로 나눈 비율을 곱해 원 단위 아래를 버렸습니다.</div>' : '') +
      '</div>');
    }
    return pages;
  }
  function schedAttached(s) { return !(s.sched === false || s.sched === 'off'); }
  // 12/18 조사(은/는 등)를 앞말 받침에 맞춰 붙인다(차용증 채권자·채무자 ↔ 금전소비대차 계약서 대여인·차용인)
  function jo(w, j) {
    var c = String(w).charCodeAt(String(w).length - 1), bat = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
    var M = { '는': '은', '가': '이', '를': '을', '와': '과', '로부터': '으로부터', '로': '으로' };
    return w + (bat && M[j] ? M[j] : j);
  }
  function renderLoan(state, cfg) {
    var s = state;
    var lc = !!cfg.lcKind;   // 12/18 금전소비대차 계약서(서울중앙지방법원 금전대차계약서 양식 구성)
    var CR = lc ? '대여인' : '채권자', DB = lc ? '차용인' : '채무자';
    var T = function (t) { return t.replace(/\{([CD]):?([^}]*)\}/g, function (_, r, j) { return jo(r === 'C' ? CR : DB, j); }); };
    var amount = Number(s.amount) || 0;
    var rsv = String(s.rate == null ? '' : s.rate).trim();
    var noRate = rsv === '' || !(parseFloat(rsv) > 0);   // 빈칸·0은 무이자로 처리(조항·일정표 일치)
    var blankDate = '　　　　년　　월　　일';
    var due = s.dueDate ? lgDate(s.dueDate) : blankDate;
    var lent = s.loanDate ? lgDate(s.loanDate) : (s.date ? korDate(s.date) : blankDate);
    var cl = [];
    if (!lc) cl.push(['차용금', '채무자는 채권자로부터 위 금액을 ' + lent + '에 빌렸으며, 이를 틀림없이 받았다.']);
    else if (s.lcPay === 'later') {
      var acct = [s.lcDbBank, s.lcDbAcct].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' ');
      cl.push(['금액과 지급', '대여인은 위 금액을 ' + (s.loanDate ? lgDate(s.loanDate) : blankDate) + '까지 ' + (acct ? '차용인 명의 계좌(' + esc(acct) + ')로 보내어' : '차용인에게') + ' 빌려주고, 차용인은 이를 빌린다.' +
        (noRate ? '' : '<br>이자는 차용인이 돈을 받은 날부터 계산한다.')]);
    } else {
      cl.push(['금액', '대여인은 차용인에게 위 금액을 ' + lent + '에 빌려주고 차용인은 이를 빌린다.' +
        '<span class="lc-recv">[받은 사람의 확인:　' + (s.dbName ? esc(s.dbName) : '　　　　　') + '　(서명 또는 인)]</span>']);
    }
    var sc = loanSchedule(s);
    var att = sc && schedAttached(s);   // 상환 일정표를 뒷장으로 붙이는지(끄면 본문 1장만)
    // 금전소비대차 계약서: 갚는 방법 대신 대여인이 지정한 계좌(법원 양식 "지정은행·계좌번호·예금주")
    var rbank = lc ? [s.lcBank, s.lcAcct].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' ') : '';
    // 예금주를 비우면 계좌가 있을 때 대여인 이름을 예금주로 적는다(12/18 재검증: 예시 예금주가 바뀐 대여인 이름과 어긋나던 문제)
    var holder = lc ? (String(s.lcHolder || '').trim() || (rbank ? String(s.crName || '').trim() : '')) : '';
    var how = lc ? (rbank || holder ? '차용인은 대여인이 지정하는 계좌' + (rbank ? '(' + esc(rbank) + (holder ? ', 예금주 ' + esc(holder) : '') + ')' : '(예금주 ' + esc(holder) + ')') + '로 보내어 갚는다.' : '')
      : (String(s.repayMethod || '').trim() ? '갚는 방법: ' + esc(s.repayMethod) : '');
    if (sc) {
      var lastRow = sc.rows[sc.n - 1];
      cl.push(['이자', noRate ? '이 차용금에는 이자를 붙이지 않는다.' : T('이자는 연 ' + esc(s.rate) + '%로 하며, {D:는} 매회 상환일에 그때까지 남은 원금에 대한 그달 이자를 원금과 함께 지급한다.')]);
      cl.push(['변제기일과 방법', T('① {D:는} 원금을 ') + (function (f) { return f[0] + '년 ' + (+f[1]) + '월'; })(sc.rows[0].iso.split('-')) + '부터 매월 ' + sc.dayText + '에 ' + sc.n + '회로 나누어 매회 ' + comma(sc.base) + '원씩' +
        (sc.lastPrin !== sc.base ? '(마지막 회차는 ' + comma(sc.lastPrin) + '원)' : '') + ' 갚는다. 마지막 상환일(변제기일)은 ' + korDate(lastRow.iso) + '이다.' +
        (att ? '<br>② 회차별 상환일과 금액은 붙임 상환 일정표와 같다.' : '') +
        (how ? '<br>' + (att ? '③' : '②') + ' ' + how : '')]);
    } else {
      var ip = String(s.intPay || 'end'), ipMonthly = !noRate && ip !== 'maturity';
      cl.push(['이자', noRate ? '이 차용금에는 이자를 붙이지 않는다.'
        : '이자는 연 ' + esc(s.rate) + '%로 하며, ' + (ipMonthly ? T('{D:는} 매월 ') + (ip === 'end' ? '말일' : (parseInt(ip, 10) + '일')) + T('에 그달 이자를 {C:에게} 지급한다.') : '원금을 갚을 때 함께 지급한다.')]);
      cl.push(['변제기일과 방법', T('① {D:는} ') + (noRate || ipMonthly ? '원금을' : '원금과 이자를') + ' ' + due + T('까지 {C:에게} 갚는다.') +
        (how ? '<br>② ' + how : '')]);
    }
    var dlr = String(s.delayRate || '').trim().replace(/^연\s*/, '').replace(/\s*[%％]+$/, ''); // 12/17 '12%' 입력 시 %% 방지
    if (dlr) cl.push(['지연손해금', sc
      ? T('{D:가} 각 회차 상환일에 갚지 않으면 그다음 날부터 다 갚는 날까지 밀린 금액에 연 ') + esc(dlr) + '%의 지연손해금을 더하여 지급한다. 기한의 이익을 잃은 때에는 남은 원금 전부에 대하여 같다.'
      : T('{D:가} 변제기일까지 갚지 않으면 그다음 날부터 다 갚는 날까지 남은 원금에 연 ') + esc(dlr) + '%의 지연손해금을 더하여 지급한다.']);
    if (s.accel !== false && s.accel !== 'off') {
      var items = [];
      var monthlyInt = !noRate && (sc || String(s.intPay || 'end') !== 'maturity');
      if (sc || monthlyInt) items.push((sc && monthlyInt ? '이자 또는 분할 상환금을' : sc ? '분할 상환금을' : '이자를') + ' 2회 이상 연속하여 지급하지 않은 때');
      items.push((lc ? '제3자로부터' : '다른 채권자로부터') + ' 압류·가압류를 받거나 파산·회생 절차 개시를 신청한 때');
      cl.push(['기한의 이익 상실', T('{D:에게} 다음 사유가 생기면 {C:의} 청구에 따라 변제기일 전이라도 남은 ') + (noRate ? '원금을' : '원금과 이자를') + ' 한꺼번에 갚아야 한다.' +
        items.map(function (t, k) { return '<br>' + (k + 1) + '. ' + t; }).join('')]);
    }
    var guar = s.hasGuar === true || s.hasGuar === 'on';
    if (guar) {
      var gmax = Number(s.gtMax) || 0;
      cl.push(['연대보증', '① 연대보증인은 이 ' + (lc ? '계약' : '차용증') + T('에 따른 {D:의} 채무에 대하여 {D:와} 연대하여 보증하며, 보증채무의 최고액은 ') +
        (gmax > 0 ? '금 ' + calc.korAmount(gmax) + '원정(₩' + comma(gmax) + ')' : '금 　　　　　　원정') + '으로 한다.' +
        (s.gtUntil ? '<br>② 보증기간은 ' + lgDate(s.gtUntil) + '까지로 한다.' : '') +
        '<br>' + (s.gtUntil ? '③' : '②') + T(' {C:는} {D:가} 원금이나 이자를 3개월 이상 갚지 않거나, {D:가} 기한에 갚을 수 없음을 미리 안 때에는 지체 없이 연대보증인에게 그 사실을 알린다.')]);
    }
    // 12/18 저당권(법원 양식 3·4): 차용인 소유 / 다른 사람(저당권설정자) 소유 부동산
    var mort = lc && (s.lcMort === 'own' || s.lcMort === 'third') ? s.lcMort : '';
    if (mort) {
      var rank = String(s.lcMgRank || '').trim().replace(/^제\s*/, '').replace(/\s*순위$/, '');
      var prop = String(s.lcMgProp || '').trim();
      cl.push(['저당권의 설정', (mort === 'own'
        ? '차용인은 위 채무를 담보하기 위하여 차용인 소유의 아래 부동산에 대여인을 저당권자로 하는 '
        : (function () {   // 다른 사람 소유: 저당권설정자 인적사항은 조항 안에 적는다(표를 하나 더 두면 한 장을 넘는다)
            var nm = String(s.lcMgName || '').trim(), info = [['주민등록번호', s.lcMgId], ['주소', s.lcMgAddr], ['연락처', s.lcMgTel]]
              .filter(function (x) { return String(x[1] || '').trim(); }).map(function (x) { return x[0] + ' ' + esc(String(x[1]).trim()); }).join(', ');
            return '저당권설정자 ' + (nm ? esc(nm) : '　　　　') + (info ? '(' + info + ')' : '(주민등록번호　　　　　　　, 주소　　　　　　　　　　)') + jo(nm || '자', '는').slice((nm || '자').length);
          })() + ' 차용인의 위 채무를 담보하기 위하여 자기 소유의 아래 부동산에 대여인을 저당권자로, 차용인을 채무자로 하는 ') +
        (rank ? '제' + esc(rank) + '순위 ' : '') + '저당권을 설정하여 주기로 한다.' +
        '<br>부동산의 표시: ' + (prop ? '<span class="lg-cl-pre">' + esc(prop) + '</span>' : '　')]);
    }
    var sp = lc ? String(s.lcSp || '').split('|').filter(Boolean) : [];
    var spl = [];
    if (sp.indexOf('use') >= 0) spl.push('차용인은 빌린 돈을 ' + (String(s.lcUse || '').trim() ? esc(s.lcUse) : '　　　　　　') + '에만 쓴다.');
    if (sp.indexOf('notary') >= 0) spl.push('차용인은 대여인이 요청하면 이 계약에 관하여 강제집행을 승낙하는 취지가 적힌 공정증서를 작성하는 데 협조한다.');
    if (sp.indexOf('court') >= 0) spl.push('이 계약에 관한 소송은 대여인의 주소지를 관할하는 법원을 제1심 관할법원으로 한다.');
    if (String(s.special || '').trim()) spl.push('<span class="lg-cl-pre">' + esc(s.special) + '</span>');
    if (spl.length) cl.push([lc ? '특별히 정하는 사항' : '특약', spl.length > 1 ? spl.map(function (t, k) { return (k ? '<br>' : '') + '①②③④⑤'.charAt(k) + ' ' + t; }).join('') : spl[0]]);
    var corp = function (t) { return lc && s[t] === 'corp'; };
    var pairs = function (p, ceo, kind) {
      return corp(kind) ? [['상　호', vOr(s[p + 'Name'])], ['대　표　자', vOr(s[ceo])], ['사업자등록번호', vOr(s[p + 'Id'])], ['본점 주소', vOr(s[p + 'Addr'])], ['연　락　처', vOr(s[p + 'Tel'])]]
        : [['성　명', vOr(s[p + 'Name'])], ['주민등록번호', vOr(s[p + 'Id'])], ['주　소', vOr(s[p + 'Addr'])], ['연　락　처', vOr(s[p + 'Tel'])]];
    };
    var creditor = lgParty(lc ? '대여인 (빌려주는 사람)' : '채권자 (빌려준 사람)', pairs('cr', 'lcCrCeo', 'lcCrType'));
    var debtor = lgParty(lc ? '차용인 (빌리는 사람)' + (mort === 'own' ? ' 겸 저당권설정자' : '') : '채무자 (빌린 사람)', pairs('db', 'lcDbCeo', 'lcDbType'));
    var third = mort === 'third';
    var signer = function (role, name, ceo, kind, seal) {
      var nm = corp(kind) ? vOr(s[name]) + (s[ceo] ? '　대표 ' + esc(s[ceo]) : '') : vOr(s[name]);
      // 법원 양식처럼 당사자마다 대리인 서명·주민등록번호 자리를 두되, 같은 줄 오른쪽에 둔다(한 장 안에 들어가도록)
      return '<tr><td class="lc-role">' + role + '</td><td class="lc-nm"><span class="lg-sign">' + nm + (seal || '<span class="lc-sm">(서명 또는 인)</span>') + '</span></td>' +
        (s.lcAgent === 'on' ? '<td class="lc-agent">대리인　　　　　<span class="lc-sm">(서명 또는 인)</span><span class="lc-agid">주민등록번호:</span></td>' : '') + '</tr>';
    };
    var who = [CR, DB].concat(guar ? ['연대보증인'] : []).concat(third ? ['저당권설정자'] : []);
    var close = lc
      ? '위 계약을 증명하기 위하여 이 계약서 ' + who.length + '부를 작성하고 ' + who.join('·') + jo(who[who.length - 1], '가').slice(who[who.length - 1].length) + ' 서명 또는 날인한 뒤 각 1부씩 보관한다.'
      : '위 내용을 증명하기 위하여 이 차용증 ' + (guar ? '3부를 작성하고 채권자·채무자·연대보증인이' : '2부를 작성하고 채권자와 채무자가') + ' 서명·날인한 뒤 각 1부씩 보관한다.';
    var tight = guar || mort || (lc && s.lcAgent === 'on');
    var dense = lc && [guar, mort, s.lcAgent === 'on'].filter(Boolean).length >= 2;
    return '<div class="lg-page' + (tight ? ' lg-compact' : '') + (lc ? ' lc-page' : '') + (dense ? ' lc-dense' : '') + '">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + creditor + debtor + '</div>' +
      (guar ? '<div class="lg-parties lg-guar">' +
        lgParty('연대보증인', [['성　명', vOr(s.gtName)], ['주민등록번호', vOr(s.gtId)]]) + lgParty('&nbsp;', [['주　소', vOr(s.gtAddr)], ['연　락　처', vOr(s.gtTel)]]) +
      '</div>' : '') +
      '<div class="lg-amount"><div class="lg-amount-kr">일금 ' + (amount > 0 ? calc.korAmount(amount) + '원정' : '&nbsp;') + '</div>' +
        '<div class="lg-amount-num">₩ ' + comma(amount) + '</div></div>' +
      (lc ? '<div class="lc-lead">대여인과 차용인은 다음과 같이 금전소비대차계약을 맺는다.</div>' : '') +
      '<div class="lg-clauses' + (tight ? ' lg-cl-tight' : '') + '">' + cl.map(function (c, k) {
        return '<div class="lg-cl"><span class="lg-cl-h">제' + (k + 1) + '조(' + c[0] + ')</span> ' + c[1] + '</div>';
      }).join('') + '</div>' +
      '<div class="lg-body lg-close">' + close + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      (lc
        ? '<table class="lc-signs' + (s.lcAgent === 'on' ? ' lc-signs-ag' : '') + '">' + signer('대여인', 'crName', 'lcCrCeo', 'lcCrType') + signer('차용인' + (mort === 'own' ? '(저당권설정자)' : ''), 'dbName', 'lcDbCeo', 'lcDbType', s.sealImg && cfg.showSeal ? sealHTML(s, cfg) : '') +
          (guar ? signer('연대보증인', 'gtName') : '') + (third ? signer('저당권설정자', 'lcMgName') : '') + '</table>'
        : '<div class="lg-signrow">' +
          '<span class="lg-signcell">채권자　<span class="lg-sign">' + vOr(s.crName) + '<span class="qt-seal">(인)</span></span></span>' +
          '<span class="lg-signcell">채무자　<span class="lg-sign">' + vOr(s.dbName) + sealHTML(s, cfg) + '</span></span>' +
          (guar ? '<span class="lg-signcell">연대보증인　<span class="lg-sign">' + vOr(s.gtName) + '<span class="qt-seal">(인)</span></span></span>' : '') +
        '</div>') +
    '</div>';
  }
  // 12/01 위임장 종류. 일반·부동산 계약·자동차는 기존 배치(위임인→수임인→위임 내용→선언→날짜→서명),
  // 부동산 등기는 인터넷등기소 "위임장(등기신청)" 양식, 가족관계증명서는 가족관계등록 문서 양식 예규 별지 제12호 그대로.
  var RE_VERB = { '매도인': ['매매', '매도'], '매수인': ['매매', '매수'], '임대인': ['임대차', '임대'], '임차인': ['임대차', '임차'] };
  function mdMulti(v) { return String(v || '').split('|').filter(Boolean); }
  function mdAutoContent(s, cfg) {
    var mk = cfg.mdKind;
    if (mk === 're') {
      var t = s.reType || '', vb = RE_VERB[t] || ['매매·임대차', ''], rights = mdMulti(s.reRights), recv = t === '매도인' || t === '임대인';
      var R = { sign: '계약의 체결 및 계약서 서명·날인', money: recv ? '계약금·중도금·잔금의 수령' + (s.reAccount ? '(위임인 명의 계좌 ' + s.reAccount + '로 받음)' : '') : '계약금·중도금·잔금의 지급', special: '특약사항의 협의', change: '계약 내용의 변경 및 해제에 관한 협의' };
      var list = ['sign', 'money', 'special', 'change'].filter(function (k) { return rights.indexOf(k) >= 0; }).map(function (k, n) { return (n + 1) + '. ' + R[k]; });
      // 소재지가 없으면 '아래'가 가리킬 줄이 없으므로 빼고, 권한을 하나도 안 골랐으면 목록 없이 끝맺는다
      return (s.reAddr ? '아래 ' : '') + '부동산의 ' + vb[0] + ' 계약에 관하여 ' + (t ? '위임인(' + t + ')을 대리하여 ' : '') + (list.length ? '다음 행위를 할 권한\n' + list.join('\n') : '그 계약에 관한 행위를 할 권한');
    }
    if (mk === 'inh') {
      var IT = { pay: '상속예금의 해지와 지급 청구', docs: '지급청구서·손해담보약정서 등 은행 서류의 작성과 서명', rename: '상속예금의 명의변경', cont: '상속예금의 계속거래', cert: '잔액증명서·거래내역 등 관련 서류의 발급' };
      var it = ['pay', 'docs', 'rename', 'cont', 'cert'].filter(function (k) { return mdMulti(s.inhTasks).indexOf(k) >= 0; });
      // 지역농협 안내: 위임장에 "상속예금의 일체 지급을 ○○○에게 위임한다"는 내용이 있어야 함. 피상속인·은행은 아래 표에만 적는다(한 장 분량)
      var who = s.agName ? s.agName + '에게' : '위 대리인에게';
      var head = (s.decName || s.bankName ? '아래 ' : '') + '상속예금' + (it.indexOf('pay') >= 0 ? '의 지급 일체를 ' + who + ' 위임하며, 이를 위하여 다음 행위를 할 권한을 위임합니다.' : '에 관하여 ' + (it.length ? '다음 행위를 할 권한을 위임합니다.' : '그 상속예금에 관한 행위를 할 권한을 위임합니다.'));
      return head + (it.length ? '\n' + it.map(function (k, n) { return (n + 1) + '. ' + IT[k]; }).join('\n') : '');
    }
    if (mk === 'car') {
      var tasks = mdMulti(s.carTasks);
      return ((s.carNo || s.carModel || s.carVin) ? '아래 ' : '') + '자동차의 ' + (tasks.length ? tasks.join('·') : '등록') + ' 신청 및 이와 관련된 서류의 제출·수령에 관한 일체의 행위';
    }
    return '';
  }
  // 법인 옵션은 일반·부동산·자동차에만 있다(가족관계·상속예금은 개인만). 다른 종류에서 켠 값이 넘어와도 무시
  function mdCorp(s, cfg) { var k = (cfg && cfg.mdKind) || 'general'; return s.prCorp === 'on' && k !== 'fam' && k !== 'inh'; }
  function mdPrincipal(s, cfg) {
    if (mdCorp(s, cfg)) return lgParty('위임인 (법인)', [['상　호', vOr(s.prName)], ['법인등록번호', vOr(s.prId)], ['본점 소재지', vOr(s.prAddr)], ['대 표 자', vOr(s.prCeo)], ['연　락　처', vOr(s.prTel)]]);
    var PL = cfg.prLabels || {};
    return lgParty(cfg.prHead || (cfg.mdKind === 'inh' ? '위임인 (상속인)' : '위임인 (본인)'), [
      [PL.name || '성　명', vOr(s.prName)], [PL.id || '주민등록번호', vOr(s.prId)],
      [PL.addr || '주　소', vOr(s.prAddr)], [PL.tel || '연　락　처', vOr(s.prTel)],
    ]);
  }
  function mdSignName(s, cfg) { return mdCorp(s, cfg) ? vOr(s.prName) + (s.prCeo ? '　대표자 ' + esc(s.prCeo) : '') : vOr(s.prName); }
  function renderMandateReg(s, cfg) {
    var rows = [['부동산의 표시', vOr(s.reAddr)], ['등기원인과 그 연월일', vOr(s.regCause)], ['등 기 의 목 적', vOr(s.regPurpose)]];
    rows.push(['이 전 할 지 분', vOr(s.regShare)]);   // 공식 양식은 ④란이 늘 있다
    rows.push(['대　리　인', vOr(s.agName) + (s.agAddr ? '<br>' + esc(s.agAddr) : '')]);
    // 법인은 상호·본점과 대표자의 성명·주소(인터넷등기소 위임장 기재요령 ⑦)
    var who = mdCorp(s, cfg) ? vOr(s.prName) + (s.prAddr ? '<br>' + esc(s.prAddr) : '') + '<br>대표자 ' + vOr(s.prCeo) + (s.prCeoAddr ? '<br>' + esc(s.prCeoAddr) : '') : vOr(s.prName) + (s.prAddr ? '<br>' + esc(s.prAddr) : '');
    return '<div class="lg-page md-reg">' +
      '<div class="lg-title">위 임 장</div>' +
      '<table class="lg-terms md-reg-tbl"><tbody>' + lgRows(rows) + '</tbody></table>' +
      '<div class="lg-decl">위 사람을 대리인으로 정하고 위 부동산 등기신청 및 취하에 관한 모든 권한을 위임한다.' + (s.regSub === 'on' ? ' 또한 복대리인 선임을 허락한다.' : '') + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<table class="lg-terms md-reg-tbl md-reg-sign"><tbody><tr><td class="k">위　임　인</td><td class="v">' + who + '</td><td class="md-reg-stamp"><div class="md-reg-stamp-h">날　인</div>' + sealHTML(s, cfg) + '</td></tr></tbody></table>' +
    '</div>';
  }
  function renderMandateFam(s, cfg) {
    var d = String(s.date || '').split('-'), dt = d.length === 3 ? d[0] + '. ' + (+d[1]) + '. ' + (+d[2]) + '.' : '20　　.　　.　　.';
    var row = function (k, v) { return '<div class="md-fam-line"><span class="md-fam-k">' + k + ' :</span> ' + v + '</div>'; };   // 원본 서식은 "성 명:" 줄 형식
    return '<div class="lg-page md-fam">' +
      '<div class="md-fam-top"><span class="md-fam-no">[서식 제12호]</span><table class="md-fam-chk"><tbody><tr><td>접수공무원의<br>수임인 신분확인</td><td class="md-fam-stamp">　</td></tr></tbody></table></div>' +
      '<div class="lg-title">위 임 장</div>' +
      '<div class="md-fam-h">위임받은 사람</div>' +
      '<div class="md-fam-box">' + row('성　　명', vOr(s.agName)) + row('주민등록번호', vOr(s.agId)) + row('주　　소', vOr(s.agAddr)) + '</div>' +
      '<div class="md-fam-p">위임인 <u class="md-fam-u">　' + vOr(s.prName) + '　</u> 는(은) 아래행위에 관한 권한을 위 <u class="md-fam-u">　' + vOr(s.agName) + '　</u>에게 위임합니다.</div>' +
      '<div class="md-fam-c">- 다 음 -</div>' +
      '<div class="md-fam-p">「가족관계의 등록 등에 관한 법률」제14조 및「가족관계의 등록 등에 관한 규칙」제19조에 따라 등록부 등의 기록사항 등에 관한 증명신청서 제출 및 수령 등에 관한 일체의 행위</div>' +
      '<div class="lg-date">' + dt + '</div>' +
      '<div class="md-fam-h">위임인</div>' +
      '<div class="md-fam-box">' + row('성　　명', vOr(s.prName) + '　<span class="md-fam-sg">(서명 또는 날인)</span>' + (s.sealImg ? sealHTML(s, cfg) : '')) + row('주민등록번호', vOr(s.prId)) + row('주　　소', vOr(s.prAddr)) + row('전 화 번 호', vOr(s.prTel)) + '</div>' +
      '<div class="md-fam-att">○ 첨부서류<br>1. 위임인의 신분증명서 사본 1부.</div>' +
      '<div class="md-fam-note"><div class="md-fam-c">◇ 유의 사항 ◇</div>' +
        '1. 타인의 서명 또는 인장의 도용 등으로 허위의 위임장을 작성하여 증명서의 신청 또는 수령한 경우에는「형법」제231조 또는 제237조의2에 따라 5년 이하의 징역 또는 1천만원 이하의 벌금형에 처해집니다.<br>' +
        '2. ‘접수공무원의 수임인 신분확인란’은 접수공무원이 수임인인 출석자의 신분증을 통하여 수임인의 인적 사항을 확인한 후 접수공무원이 날인을 하여야 합니다.</div>' +
    '</div>';
  }
  function renderMandate(state, cfg) {
    var s = state, mk = cfg.mdKind || 'general';
    if (mk === 'fam') return renderMandateFam(s, cfg);
    if (mk === 're' && s.reMode === 'reg') return renderMandateReg(s, cfg);
    // 표준 순서: 위임인(본인) → 수임인(대리인) → 위임내용 → 선언문 → 날짜 → 위임인 서명
    var principal = mdPrincipal(s, cfg);
    var agent = lgParty('수임인 (대리인)', [
      ['성　명', vOr(s.agName)], ['주민등록번호', vOr(s.agId)],
      ['주　소', vOr(s.agAddr)], ['연　락　처', vOr(s.agTel)],
      [mdCorp(s, cfg) ? '소속·직위' : (cfg.relLabel || '위임인과의 관계'), vOr(s.relation)],
    ]);
    var extra = [];
    if (mk === 're') {
      if (s.reAddr) extra.push(['부동산 소재지', esc(s.reAddr)]);
      if (s.reAmount) extra.push(['금　　액', esc(s.reAmount)]);
      if (s.reCounter) extra.push(['계약 상대방', esc(s.reCounter)]);
    }
    if (mk === 'inh') {
      if (s.decName || s.decDate || s.decBirth) extra.push(['피 상 속 인', vOr(s.decName) + (s.decBirth ? '　(생년월일 ' + esc(s.decBirth) + ')' : '') + (s.decDate ? '　' + korDate(s.decDate) + ' 사망' : '')]);
      if (s.bankName || s.bankAcct) extra.push(['금융기관·계좌', vOr(s.bankName) + (s.bankAcct ? '　' + esc(s.bankAcct) : '')]);
    }
    if (mk === 'car') {
      if (s.carNo) extra.push(['자동차등록번호', esc(s.carNo)]);
      if (s.carModel) extra.push(['차　　명', esc(s.carModel)]);
      if (s.carVin) extra.push(['차 대 번 호', esc(s.carVin)]);
      if (s.carFrom || s.carTo) extra.push(['양도인 → 양수인', vOr(s.carFrom) + ' → ' + vOr(s.carTo)]);
    }
    if (s.period) extra.push(['위 임 기 간', esc(s.period)]);
    if (s.attach) extra.push(['첨 부 서 류', esc(s.attach)]);
    var auto = mdAutoContent(s, cfg), own = String(s.content || '').trim();
    var content = mk === 'general' ? own : (auto + (own ? '\n' + own : ''));
    return '<div class="lg-page">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties lg-parties-col">' + principal + agent + '</div>' +
      '<div class="lg-sec">위임 내용</div>' +
      '<div class="lg-content">' + (esc(content) || '&nbsp;') + '</div>' +
      (extra.length ? '<table class="lg-terms"><tbody>' + lgRows(extra) + '</tbody></table>' : '') +
      '<div class="lg-decl">' + (esc(s.lead) || (mdCorp(s, cfg) ? '위 법인은' : '위 본인은') + ' 위 사람을 대리인으로 정하여, 위 위임 내용에 관한 일체의 권한을 위임합니다.') + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signline">위임인　<span class="lg-sign">' + mdSignName(s, cfg) + sealHTML(s, cfg) + '</span></div>' +
      (mk === 'car' && String(s.office || '').trim() ? '<div class="md-office">' + esc(s.office) + ' 귀하</div>' : '') +
      (mk === 'inh' && String(s.bankName || '').trim() ? '<div class="md-office">' + esc(s.bankName) + ' 귀중</div>' : '') +
    '</div>';
  }
  // 지불각서(지불확약서) - 채무자가 채권자에게 일정 기일·방법으로 지불을 확약
  function renderPledge(state, cfg) {
    var s = state;
    var amount = Number(s.amount) || 0;
    var creditor = lgParty('채권자 (받는 사람)', [
      ['성　명', vOr(s.crName)], ['주민등록번호', vOr(s.crId)],
      ['주　소', vOr(s.crAddr)], ['연　락　처', vOr(s.crTel)],
    ]);
    var debtor = lgParty('채무자 (지불인)', [
      ['성　명', vOr(s.dbName)], ['주민등록번호', vOr(s.dbId)],
      ['주　소', vOr(s.dbAddr)], ['연　락　처', vOr(s.dbTel)],
    ]);
    var terms = [];
    if (s.debtReason) terms.push(['채무 발생 원인', vOr(s.debtReason)]);
    terms.push(['지 불 기 일', lgDate(s.dueDate)], ['지 불 방 법', vOr(s.repayMethod)]);
    // 12/17 공백만 넣거나 '12%'처럼 %를 붙여도 표·본문이 같은 값으로 찍히게 한 번 정리
    var dr = String(s.delayRate || '').trim().replace(/^연\s*/, '').replace(/\s*[%％]+$/, '');
    if (dr) terms.push(['지연손해금', '연 ' + esc(dr) + ' %']);
    var reason = s.debtReason ? esc(s.debtReason) + '에 관하여 ' : '';
    // 12/17 율을 비우면 막연한 "지연손해금"이 아니라 법정이율(민법 제397조·제379조, 상사는 상법 제54조)임을 밝힌다
    var delayTxt = dr ? '연 ' + esc(dr) + '%의 지연손해금' : '법정이율에 따른 지연손해금';
    var defBody = '위 채무자는 ' + reason + '위 금액을 채권자에게 아래에 정한 기일과 방법에 따라 틀림없이 지불할 것을 확약합니다. 만약 이를 이행하지 아니할 경우 ' + delayTxt + '을 가산하여 지불하며, 채권자의 강제집행에 대하여 이의를 제기하지 아니할 것을 확약합니다.';
    return '<div class="lg-page">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + creditor + debtor + '</div>' +
      '<div class="lg-amount"><div class="lg-amount-kr">일금 ' + (amount > 0 ? calc.korAmount(amount) + '원정' : '&nbsp;') + '</div>' +
        '<div class="lg-amount-num">₩ ' + comma(amount) + '</div></div>' +
      '<div class="lg-body">' + (esc(s.body) || defBody) + '</div>' +
      '<table class="lg-terms"><tbody>' + lgRows(terms) + '</tbody></table>' +
      (s.special ? '<div class="lg-sec">특약사항</div><div class="lg-special">' + esc(s.special) + '</div>' : '') +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signline">채무자(지불인)　<span class="lg-sign">' + vOr(s.dbName) + sealHTML(s, cfg) + '</span></div>' +
    '</div>';
  }
  // 합의서·각서 - 당사자(갑·을)가 합의 내용을 정하고 이행을 확약
  // 12/02 협의이혼 재산분할·위자료 합의서. 조항 순서·문구 = 공증서식규칙 별지 제30호(협의이혼 계약공정증서),
  // 연금 문구 = 국민연금공단 이혼신청자 배포 안내 예시("혼인기간에 해당하는 A의 노령연금 중 40%를 B에게 분할한다").
  // 조항 번호는 들어간 조항만 차례로 매긴다.
  var DV_PEN = { nps: ['국민연금', '노령연금'], gep: ['공무원연금', '퇴직연금'], tp: ['사학연금', '퇴직연금'], mil: ['군인연금', '퇴역연금'] };
  function dvWho(v) { return v === 'B' ? '을' : '갑'; }
  function dvOther(v) { return v === 'B' ? '갑' : '을'; }
  function dvWon(n) { return '금 ' + calc.korAmount(n) + '원정(₩' + comma(n) + ')'; }
  // 비율·이율 칸: '40%'·' 12 ' 등에서 숫자만(소수 허용), 0~max 밖이거나 숫자가 아니면 빈 값
  function dvPct(v, max) { var t = String(v == null ? '' : v).replace(/[%\s,]/g, ''); if (!/^\d+(\.\d+)?$/.test(t)) return ''; var n = parseFloat(t); return n >= 0 && n <= max ? String(n) : ''; }
  function dvBlank() { return '　　　　년　　월　　일'; }
  function dvRows(s) {
    var out = [];
    for (var n = 1; n <= 5; n++) {
      var w = String(s['dvP' + n] || '').trim();
      if (w) out.push({ what: w, to: s['dvP' + n + 'To'] === 'B' ? 'B' : 'A', due: s['dvP' + n + 'Due'] || '' });
    }
    return out;
  }
  function dvIdRow(s, p) {
    var id = String(s[p + 'Id'] || '').trim();
    if (id) return ['주민등록번호', esc(id)];
    var b = String(s[p + 'Birth'] || '').trim(), iso = birthIso(b);
    return ['생년월일', iso ? korDate(iso) : vOr(b)];
  }
  function renderDivorce(s, cfg) {
    var cl = [], A = vOr(s.prName), B = vOr(s.agName);
    cl.push(['목적', '남편 ' + A + '(이하 "갑"이라 한다)와 아내 ' + B + '(이하 "을"이라 한다)는 협의이혼을 하기로 합의하고, 이혼에 따른 재산분할과 위자료에 관하여 다음과 같이 계약한다.']);
    if (s.dvChild === 'on') cl.push(['자녀의 양육', '갑과 을 사이의 미성년 자녀(임신 중인 자녀를 포함한다)의 친권자와 양육자, 양육비, 면접교섭에 관하여는 가정법원에 제출하는 「자의 양육과 친권자결정에 관한 협의서」에서 정한 바에 따른다.']);
    var rows = dvRows(s), split = Math.floor(Number(s.dvSplitAmt) || 0), ali = Math.floor(Number(s.dvAliAmt) || 0);
    if (rows.length || split > 0) {
      var t = [], k = 0, num = function () { k++; return '①②③④⑤'.charAt(k - 1) + ' '; };
      if (rows.length) {
        t.push(num() + '갑과 을은 재산분할로 다음 재산을 각 받는 사람이 취득하기로 한다.' +
          '<table class="lg-dvtbl"><thead><tr><th>재산</th><th>받는 사람</th><th>넘겨줄 기한</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td class="w">' + esc(r.what) + '</td><td>' + dvWho(r.to) + '</td><td>' + (r.due ? lgDate(r.due) : '이혼 신고 후 지체 없이') + '</td></tr>'; }).join('') +
          '</tbody></table>');
        t.push(num() + '재산을 넘겨주는 사람은 넘겨줄 기한까지 소유권이전등기나 명의변경에 필요한 서류를 받는 사람에게 넘겨주고 그 절차에 협력한다.');
      }
      if (split > 0) t.push(num() + dvWho(s.dvSplitPayer) + '은 ' + dvOther(s.dvSplitPayer) + '에게 재산분할금으로 ' + dvWon(split) + '을 ' + (s.dvSplitDue ? lgDate(s.dvSplitDue) : dvBlank()) + '까지 지급한다.');
      cl.push(['재산분할', t.map(function (x, i) { return i ? '<div class="lg-dvsub">' + x + '</div>' : x; }).join('')]);
    }
    if (ali > 0) {
      var pay = dvWho(s.dvAliPayer), get = dvOther(s.dvAliPayer), txt;
      if (s.dvAliPay === 'install') {
        // 횟수는 2~120 정수만, 매회 1원 이상일 때만 숫자로 적고 아니면 빈칸(일시불 문구로 바뀌지 않게)
        var cs = String(s.dvAliCnt == null ? '' : s.dvAliCnt).trim(), cnt = /^\d+$/.test(cs) ? +cs : 0;
        var okCnt = cnt >= 2 && cnt <= 120 && Math.floor(ali / cnt) >= 1;
        var each = okCnt ? Math.floor(ali / cnt) : 0, last = okCnt ? ali - each * (cnt - 1) : 0, m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s.dvAliDue || ''));
        txt = pay + '은 ' + get + '에게 위자료로 ' + dvWon(ali) + '을 ' + (m ? m[1] + '년 ' + (+m[2]) + '월부터 매월 ' + (+m[3] === 31 ? '말일에' : +m[3] + '일에' + (+m[3] >= 29 ? '(그날이 없는 달은 말일)' : '')) : '　　　　년　　월부터 매월 　　일에') +
          ' ' + (okCnt ? cnt + '회로 나누어 매회 금 ' + comma(each) + '원씩' + (last !== each ? '(마지막 회는 금 ' + comma(last) + '원)' : '') : '　　회로 나누어 매회 금 　　　　원씩') + ' 지급한다. ' +
          pay + '이 분할금을 2회 이상 연속하여 지급하지 아니한 때에는 ' + get + '의 청구에 따라 남은 금액 전부를 즉시 지급한다.';
      } else {
        txt = pay + '은 ' + get + '에게 위자료로 ' + dvWon(ali) + '을 ' + (s.dvAliDue ? lgDate(s.dvAliDue) : dvBlank()) + '까지 지급한다.';
      }
      cl.push(['위자료', txt]);
    }
    if (split > 0 || ali > 0) {
      if (String(s.dvPayMethod || '').trim()) cl.push(['지급 방법', '이 합의서에 따른 돈은 ' + esc(String(s.dvPayMethod).trim().replace(/[.。]+$/, '')) + '의 방법으로 지급한다.']);
      var dl = dvPct(s.dvDelay, 100);
      if (dl) cl.push(['지연손해금', '돈을 줄 사람이 지급 기한까지 지급하지 않으면 그다음 날부터 다 갚는 날까지 지체된 금액에 연 ' + dl + '%의 비율에 의한 지연손해금을 더하여 지급한다.']);
    }
    if (s.dvPen === 'split' || s.dvPen === 'none') {
      var pn = DV_PEN[s.dvPenType] || DV_PEN.nps, rate = dvPct(s.dvPenRate, 100), rt = rate ? rate + '%' : '　　%';
      var ptxt = s.dvPen === 'none' ? '갑과 을은 서로의 ' + pn[0] + '을 나누지 않고 각자 수령한다.'
        : s.dvPenHolder === 'both' ? '혼인기간에 해당하는 갑과 을 각자의 ' + pn[0] + ' ' + pn[1] + ' 중 ' + rt + '를 상대방에게 분할연금으로 분할한다.'
        : '혼인기간에 해당하는 ' + dvWho(s.dvPenHolder) + '의 ' + pn[0] + ' ' + pn[1] + ' 중 ' + rt + '를 ' + dvOther(s.dvPenHolder) + '에게 분할연금으로 분할한다.';
      cl.push(['연금의 분할', ptxt + ' 갑과 을은 이 내용을 연금 기관에 신고하는 데 필요한 서류를 서로 제공한다.']);
    }
    cl.push(['효력', '이 계약은 갑과 을의 협의이혼이 성립하는 것을 조건으로 효력이 생긴다. 협의이혼이 이루어지지 않고 혼인관계가 계속되거나 재판상 이혼(조정·화해에 의한 이혼을 포함한다)을 하게 된 때에는 이 계약은 효력이 생기지 아니한다.']);
    if (s.dvNoInterf === 'on') cl.push(['상호 불간섭', '갑과 을은 이후 상대방에 대하여 금전적 요구 기타 사생활의 간섭 등 일체의 행위를 하지 아니하기로 서로 확약한다. 다만 자녀의 양육비와 면접교섭, 이 합의서에서 정한 의무의 이행 청구는 그러하지 아니하다.']);
    if (s.dvExec === 'on' && (split > 0 || ali > 0)) {
      var ps = {}; if (split > 0) ps[dvWho(s.dvSplitPayer)] = 1; if (ali > 0) ps[dvWho(s.dvAliPayer)] = 1;
      var pw = ps['갑'] && ps['을'] ? '갑과 을은' : ps['을'] ? '을은' : '갑은';
      cl.push(['강제집행의 인낙', pw + ' 이 합의서에 따른 금전채무를 이행하지 아니할 때에는 즉시 강제집행을 하여도 이의가 없음을 인낙한다.']);
    }
    if (String(s.special || '').trim()) cl.push(['특약', '<span class="lg-cl-pre">' + esc(s.special) + '</span>']);
    var pA = lgParty('남편 (갑)', [['성　명', A], dvIdRow(s, 'pr'), ['주　소', vOr(s.prAddr)], ['연　락　처', vOr(s.prTel)]]);
    var pB = lgParty('아내 (을)', [['성　명', B], dvIdRow(s, 'ag'), ['주　소', vOr(s.agAddr)], ['연　락　처', vOr(s.agTel)]]);
    return '<div class="lg-page lg-compact lg-divorce">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + pA + pB + '</div>' +
      '<div class="lg-clauses lg-cl-tight">' + cl.map(function (c, k) {
        return '<div class="lg-cl"><span class="lg-cl-h">제' + (k + 1) + '조(' + c[0] + ')</span> ' + c[1] + '</div>';
      }).join('') + '</div>' +
      '<div class="lg-body lg-close">' + (esc(s.lead) || '갑과 을은 위 내용을 증명하기 위하여 이 합의서 2부를 작성하여 각자 서명·날인한 뒤 1부씩 보관한다.') + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signrow">' +
        '<span class="lg-signcell">남편(갑)　<span class="lg-sign">' + A + '<span class="qt-seal">(인)</span></span></span>' +
        '<span class="lg-signcell">아내(을)　<span class="lg-sign">' + B + sealHTML(s, cfg) + '</span></span>' +
      '</div>' +
    '</div>';
  }
  // ===== 12/03 합의서 형사·폭행·교통사고 종류 =====
  // 문장 구조 = 경찰민원24 [수사] 합의서 서식("…로부터 치료비 명목으로 ○원을 받아 가해자의 처벌을 원치 않으며 피해자는 차후로 이 사건으로
  // 민·형사상의 이의를 제기하지 않겠습니다", 경찰서장 귀하). 조항은 들어간 것만 번호를 매긴다.
  // 민사 정리는 "이 사건으로 인한" 손해로 한정하고, 후유장해 유보는 선택(대법원 99다63176·99다42797 법리: 예상할 수 없었던 중대한 손해).
  // 교통사고: 보험 관계(형사합의금이 보험 보상과 별개인지, 95다53942: 위자료 명시 없으면 손해배상의 일부로 봄),
  // 형사합의금 특약 보험금 수령권 위임 + 양측 서면 동의(금감원 2017.1.5. 보도자료, 2017.3.1. 이후 신규 계약).
  // 처벌불원서 별지(선택): renderNonPros를 그대로 써서 둘째 장으로 붙인다.
  function crWon(n) { return '금 ' + calc.korAmount(n) + '원정(₩' + comma(n) + ')'; }
  function crIncText(s) {
    var a = [];
    if (String(s.crIncDate || '').trim()) a.push(esc(s.crIncDate));
    if (String(s.crPlace || '').trim()) a.push(esc(s.crPlace));
    return a.join('　');
  }
  function renderCrimAgree(s, cfg) {
    var traffic = cfg.crType === 'traffic';
    var pA = lgParty('피해자 (갑)', [['성　명', vOr(s.prName)], ['생년월일', lgDate(s.prBirth)], ['주　소', vOr(s.prAddr)], ['연 락 처', vOr(s.prTel)]]);
    var pB = lgParty('가해자 (을)', [['성　명', vOr(s.agName)], ['생년월일', lgDate(s.agBirth)], ['주　소', vOr(s.agAddr)], ['연 락 처', vOr(s.agTel)]]);
    var rows = [];
    var when = crIncText(s);
    rows.push(['사건 일시·장소', when || '&nbsp;']);
    rows.push([traffic ? '사고 내용' : '사건 내용', vOr(s.crDesc)]);
    if (traffic && (String(s.crCarNo || '').trim() || String(s.crInsurer || '').trim())) {
      rows.push(['가해 차량·보험', [String(s.crCarNo || '').trim() ? '차량번호 ' + esc(s.crCarNo) : '', String(s.crInsurer || '').trim() ? esc(s.crInsurer) + (String(s.crInsNo || '').trim() ? ' (사고접수번호 ' + esc(s.crInsNo) + ')' : '') : ''].filter(Boolean).join('　')]);
    }
    if (String(s.npAgency || '').trim() || String(s.npCaseNo || '').trim()) rows.push(['담당 기관', esc(s.npAgency || '') + (String(s.npCaseNo || '').trim() ? '　(' + esc(s.npCaseNo) + ')' : '')]);
    var amt = Number(s.crAmt) || 0, paid = s.crPaid !== 'due';
    var cl = [];
    // 합의금
    if (amt > 0) {
      cl.push(['합의금', paid
        ? '을은 이 사건의 합의금으로 갑에게 ' + crWon(amt) + '을 지급하였고, 갑은 ' + (s.crPayDate ? lgDate(s.crPayDate) + ' ' : '') + '이를 틀림없이 받았다.'
        : '을은 이 사건의 합의금으로 갑에게 ' + crWon(amt) + '을 ' + (s.crPayDate ? lgDate(s.crPayDate) + '까지 ' : '') + '지급한다' + (String(s.crPayMethod || '').trim() ? '(지급 방법: ' + esc(s.crPayMethod) + ')' : '') + '.']);
    }
    // 보험 관계(교통사고)
    // 95다53942: 위자료라고 밝히지 않은 형사합의금은 재산상 손해배상금의 일부로 본다. 위자료로 정해도 손해배상(위자료)의 일부이므로 "보험과 별도"라고 쓰지 않는다
    if (traffic && amt > 0 && s.crInsRel === 'separate') cl.push(['합의금의 성격', '위 합의금은 갑이 입은 정신적 손해에 대한 위자료로 지급하는 것이고, 치료비·휴업손해 등 재산상 손해의 배상금에 포함되지 아니한다.']);
    if (traffic && amt > 0 && s.crInsRel === 'include') cl.push(['합의금의 성격', '위 합의금은 이 사건으로 인한 손해배상금의 일부로 지급하는 것이다.']);
    // 보험금 직접 수령(금감원 2017.1.5.): 아직 지급 전일 때만. 특약 보험금은 지급사유·한도 안에서만 나오므로 부족분 조항을 함께 둔다
    if (traffic && amt > 0 && !paid && s.crInsDirect === 'on') cl.push(['보험금 직접 수령', '을은 을이 가입한 보험의 형사합의금(교통사고처리지원금 등) 특약 보험금의 수령 권한을 갑에게 위임하고, 갑과 을은 보험회사가 그 보험금을 위 합의금 중 그 보험금 상당액의 지급에 갈음하여 갑에게 직접 지급하는 데 동의한다. 보험금으로 지급되지 않는 부분은 을이 ' + (s.crPayDate ? '제1조의 기한까지' : '보험회사의 지급 여부가 정해진 뒤 지체 없이') + ' 갑에게 지급한다.']);
    // 처벌불원
    if (s.crNoPunish === 'on') cl.push(['처벌불원', amt > 0 && !paid
      ? '갑은 제1조의 합의금을 모두 받은 날 을에 대한 처벌을 원하지 않는다는 처벌불원서를 작성하여 이 합의서와 함께 수사기관이나 법원에 제출한다.'
      : '갑은 이 합의에 따라 을에 대한 처벌을 원하지 않는다.']);
    // 민사 정리
    // 교통사고: 가해자에 대한 청구권 포기가 보험회사 직접청구까지 막는 결과가 될 수 있어(대법원 93다42979 참조) 보험 청구는 제외한다
    var crEx = [];
    if (traffic) crEx.push('을이 가입한 보험회사나 공제조합에 갑이 손해배상금·보험금을 청구하는 것');
    if (s.crReserve === 'on') crEx.push('이 합의 당시 예상할 수 없었던 후유장해로 인한 손해를 청구하는 것');
    if (s.crCivil === 'on') cl.push(['민사상 청구', '갑은 이 사건으로 인한 손해에 관하여 ' + (amt > 0 ? '위 합의금 외에 ' : '') + '을에게 민사상 청구를 하지 아니한다.' +
      (crEx.length ? ' 다만 ' + crEx.join('과, ') + '에는 영향이 없다.' : '')]);
    if (String(s.special || '').trim()) cl.push(['특약', '<span class="lg-cl-pre">' + esc(s.special) + '</span>']);
    var page1 = '<div class="lg-page lg-crim">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + pA + pB + '</div>' +
      '<table class="lg-terms lg-crcase"><tbody>' + lgRows(rows) + '</tbody></table>' +
      '<div class="lg-clauses lg-cl-tight">' + cl.map(function (c, k) {
        return '<div class="lg-cl"><span class="lg-cl-h">제' + (k + 1) + '조(' + c[0] + ')</span> ' + c[1] + '</div>';
      }).join('') + '</div>' +
      '<div class="lg-decl">' + (esc(s.lead) || '위 합의를 증명하기 위하여 이 합의서 2부를 작성하여 갑과 을이 서명 또는 날인한 뒤 각 1부씩 보관한다.') + '</div>' +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
      '<div class="lg-signrow">' +
        '<span class="lg-signcell">갑(피해자)　<span class="lg-sign">' + vOr(s.prName) + '<span class="np-sg">(서명 또는 날인)</span></span></span>' +
        '<span class="lg-signcell">을(가해자)　<span class="lg-sign">' + vOr(s.agName) + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="np-sg">(서명 또는 날인)</span>') + '</span></span>' +
      '</div>' +
    '</div>';
    return page1;
  }
  // 합의서 형사 종류의 처벌불원서 별지: 합의서 칸을 처벌불원서 칸으로 옮겨 renderNonPros로 그린다
  function crNonProsState(s, cfg) {
    var amt = Number(s.crAmt) || 0, paid = s.crPaid !== 'due';
    return {
      npTo: s.npTo || 'police', npAgency: s.npAgency, npDept: '', npCaseNo: s.npCaseNo, npCrime: s.crCrime || (cfg.crType === 'traffic' ? '교통사고처리특례법위반(치상)' : cfg.crType === 'assault' ? '폭행' : ''),
      npIncident: (function () { var w = [String(s.crIncDate || '').trim(), String(s.crPlace || '').trim() ? String(s.crPlace).trim() + '에서' : ''].filter(Boolean).join(' '); return w ? w + ' 있었던 일' : ''; })(),
      vcName: s.prName, vcBirth: s.prBirth, vcAddr: s.prAddr, vcTel: s.prTel, ofName: s.agName,
      npReason: 'agree', npBody: '', npDetail: amt > 0 ? '합의금 ' + comma(amt) + '원에 합의하였습니다. (별도 합의서 참고)' : '',
      // 합의금을 나중에 받으면 별지 작성일은 비워 둔다(다 받은 날 적어 제출)
      npMinor: '', npSub: 'self', npAttach: '합의서 사본 1부', date: amt > 0 && !paid ? '' : s.date,
    };
  }
  function renderAgreement(state, cfg) {
    var s = state;
    if (cfg.agKind === 'divorce') return renderDivorce(s, cfg);
    if (cfg.agKind === 'criminal') return renderCrimAgree(s, cfg);
    var pA = lgParty(cfg.partyA || '갑 (당사자 1)', [
      ['성　명', vOr(s.prName)], ['주민등록번호', vOr(s.prId)],
      ['주　소', vOr(s.prAddr)], ['연　락　처', vOr(s.prTel)],
    ]);
    var pB = lgParty(cfg.partyB || '을 (당사자 2)', [
      ['성　명', vOr(s.agName)], ['주민등록번호', vOr(s.agId)],
      ['주　소', vOr(s.agAddr)], ['연　락　처', vOr(s.agTel)],
    ]);
    return '<div class="lg-page">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties lg-parties-col">' + pA + pB + '</div>' +
      '<div class="lg-sec">합의 내용</div>' +
      '<div class="lg-content">' + (esc(s.content) || '&nbsp;') + '</div>' +
      (s.special ? '<div class="lg-sec">특약사항</div><div class="lg-special">' + esc(s.special) + '</div>' : '') +
      '<div class="lg-decl">' + (esc(s.lead) || '위 당사자는 위 내용에 합의하며, 이를 성실히 이행할 것을 확약한다. 본 합의서는 2부를 작성하여 각 1부씩 보관한다.') + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signrow">' +
        // 갑 정보가 없으면(각서: 한쪽만 작성) 갑 서명셀을 생략해 자연스럽게 처리
        (s.prName ? '<span class="lg-signcell">갑　<span class="lg-sign">' + esc(s.prName) + '<span class="qt-seal">(인)</span></span></span>' : '') +
        '<span class="lg-signcell">을　<span class="lg-sign">' + vOr(s.agName) + sealHTML(s, cfg) + '</span></span>' +
      '</div>' +
    '</div>';
  }
  // 내용증명 - 발신인이 수신인에게 통고 내용을 공식 발송·증거화 (강제력은 없고 발송 사실·내용만 증명)
  var NZ_TYPE = [['walk', '뛰거나 걷는 소리'], ['door', '문 여닫는 소리'], ['drop', '물건 떨어지는 소리'], ['furn', '가구 끄는 소리'], ['hammer', '망치질'], ['av', 'TV·음향기기'], ['inst', '악기'], ['gym', '운동기구'], ['pet', '반려동물']];
  var NZ_DONE = [['talk', '직접 이야기함'], ['office', '관리사무소(관리주체)에 알림'], ['comm', '층간소음관리위원회'], ['center', '층간소음 이웃사이센터 상담']];
  var NZ_ASK = [['night', '밤 10시부터 아침 6시까지는 특히 소음을 줄여 주시기 바랍니다.'], ['mat', '거실·복도에 매트를 깔고 실내화를 신어 주시기 바랍니다.'], ['pad', '의자·가구 다리에 소음 방지 패드를 붙여 주시기 바랍니다.'], ['time', '운동기구·악기는 낮 시간에만 사용해 주시기 바랍니다.'], ['pet', '반려동물이 오래 짖지 않도록 살펴 주시기 바랍니다.']];
  var NZ_ASK_SHORT = { night: '밤 10시~아침 6시 자제', mat: '매트·실내화', pad: '가구 다리 패드', time: '운동기구·악기는 낮에', pet: '반려동물 짖음' };
  var NZ_BODY = 3;   // 기록이 이보다 많으면 붙임 둘째 장(첫 장 여백 실측: 예시 3줄일 때 꽉 참)
  // 12/14 층간소음: 시작·끝 시각으로 주간(06~22시)·야간(22~06시) 표시. 규칙 별표 비고 시간대
  function nzDayNight(t1, t2) {
    var m = function (t) { var x = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return x ? +x[1] * 60 + +x[2] : null; };
    var a = m(t1), b = m(t2), day = function (v) { return v >= 360 && v < 1320; };
    if (a == null && b == null) return '';
    if (a == null || b == null || b === a) { var one = a == null ? b : a; return day(one) ? '주간' : '야간'; }   // 한쪽 시각만 있으면 그 시각으로
    // 끝이 시작보다 이르면 자정을 넘긴 것. 1분 단위로 본다(12/14 재검증: 21:59~22:01이 주간으로만 나오던 문제)
    var end = b > a ? b : b + 1440, hasDay = false, hasNight = false;
    for (var v = a; v < end; v++) { if (day(v % 1440)) hasDay = true; else hasNight = true; }
    return hasDay && hasNight ? '주간·야간' : hasDay ? '주간' : '야간';
  }
  function nzLogFilled(s) { return (s.nzLog || []).filter(function (r) { return r && ['d', 't1', 't2', 'w', 'n'].some(function (k) { return String(r[k] || '').trim(); }); }); }
  function nzLogTable(rows) {
    return '<table class="lg-nzlog"><thead><tr><th>날짜</th><th>시간</th><th>구분</th><th>소음 종류</th><th>지속시간·횟수</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var tm = (r.t1 || r.t2) ? esc(r.t1 || '') + (r.t2 ? ' ~ ' + esc(r.t2) : '') : '&nbsp;';
        return '<tr><td>' + (r.d ? lgDate(r.d) : '&nbsp;') + '</td><td>' + tm + '</td><td>' + nzDayNight(r.t1, r.t2) + '</td><td>' + (esc(r.w) || '&nbsp;') + '</td><td>' + (esc(r.n) || '&nbsp;') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function nzLabels(v, list) {
    var on = String(v || '').split('|');
    return list.filter(function (x) { return on.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; });
  }
  // 층간소음 종류: [본문] 또는 [본문, 붙임 기록]
  function renderNoiseProof(s, cfg, opts) {
    var sender = lgParty('발신인 (통고인)', [['성　명', vOr(s.srName)], ['주　소', vOr(s.srAddr)], ['연　락　처', vOr(s.srTel)]].concat(String(s.srId || '').trim() ? [['주민등록번호', esc(s.srId)]] : []));
    var receiver = lgParty('수신인 (피통고인)', [['성　명', vOr(s.rcName)], ['주　소', vOr(s.rcAddr)]].concat(String(s.rcTel || '').trim() ? [['연　락　처', esc(s.rcTel)]] : []).concat(String(s.rcId || '').trim() ? [['주민등록번호', esc(s.rcId)]] : []));
    var rows = nzLogFilled(s), annex = rows.length > NZ_BODY;
    var terms = [];
    var ty = nzLabels(s.nzType, NZ_TYPE);
    if (ty.length) terms.push(['소 음 종 류', ty.join(', ')]);
    var dn = nzLabels(s.nzDone, NZ_DONE), dnote = String(s.nzDoneNote || '').trim();
    if (dn.length || dnote) terms.push(['그동안 한 조치', (dn.length ? esc(dn.join(', ')) : '') + (dn.length && dnote ? '<br>' : '') + esc(dnote)]);
    var asks = nzLabels(s.nzAsk, NZ_ASK).concat(String(s.nzAskEtc || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean));
    if (asks.length) terms.push(['요 청 사 항', asks.map(function (a, i) { return (asks.length > 1 ? (i + 1) + '. ' : '') + esc(a); }).join('<br>')]);
    if (s.deadline) terms.push(['회 신 기 한', lgDate(s.deadline) + ' 까지']);
    if (String(s.special || '').trim()) terms.push(['유 의 사 항', esc(s.special).replace(/\n/g, '<br>')]);   // 한 장에 들어가게 표 안으로
    var logHtml = !rows.length ? '' : '<div class="lg-sec">소음 발생 기록</div>' +
      (annex ? '<div class="lg-nznote">소음 발생 기록 ' + rows.length + '건은 붙임과 같습니다.</div>' : nzLogTable(rows));
    var page1 = '<div class="lg-page lg-noise">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + sender + receiver + '</div>' +
      '<div class="lg-sec">' + (esc(s.subject) || '통고 내용') + '</div>' +
      '<div class="lg-content">' + (esc(s.content) || '&nbsp;') + '</div>' +
      logHtml +
      (terms.length ? '<table class="lg-terms"><tbody>' + lgRows(terms) + '</tbody></table>' : '') +
      '<div class="lg-decl">' + (esc(s.lead) || '위와 같이 층간소음을 줄여 주실 것을 요청하오니 협조하여 주시기 바랍니다.') + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signline">발신인　<span class="lg-sign">' + vOr(s.srName) + sealHTML(s, cfg) + '</span></div>' +
    '</div>';
    if (!annex || (opts && opts.single)) return [page1];
    var page2 = '<div class="lg-page lg-noise">' +
      '<div class="lg-title lg-title-sm">붙임　층간소음 발생 기록</div>' +
      '<div class="lg-nznote">발신인 ' + vOr(s.srName) + '　/　수신인 ' + vOr(s.rcName) + '</div>' +
      nzLogTable(rows) +
      '<div class="lg-nznote">구분은 시각 기준입니다(주간 06~22시, 야간 22~06시).</div>' +
    '</div>';
    return [page1, page2];
  }
  // 12/21 임대차 내용증명(보증금 반환·월세 미납). 근거 ~/notes/formda-leaseproof/조사요약_1221.md
  // 주택임대차보호법 제4조②·제6조·제6조의2·제6조의3·제3조의3, 상가건물 임대차보호법 제2조③·제6조·제9조②·제10조·제10조의8, 민법 제640조
  var LP_WHAT = {
    tenant: [['end', '계약 만료, 보증금 반환 요청'], ['cancel', '갱신된 계약 해지 통지'], ['over', '끝났는데 보증금을 안 돌려줌']],
    landlord: [['rent', '밀린 월세 지급 요청'], ['term', '월세 연체로 계약 해지'], ['deny', '계약 갱신 거절 통지']],
  };
  var LP_SUBJ = { end: '임대차 계약 만료에 따른 보증금 반환 요청', cancel: '임대차계약 해지 통지', over: '임대차 보증금 반환 청구',
    rent: '밀린 차임(월세) 지급 요청', term: '차임 연체에 따른 임대차계약 해지 통지', deny: '임대차계약 갱신 거절 통지' };
  var LP_ARR_MAX = 6;   // 밀린 달은 6줄까지(한 장 안)
  function lpWho(s) { return s.lpWho === 'landlord' ? 'landlord' : 'tenant'; }
  function lpWhat(s) { var l = LP_WHAT[lpWho(s)].map(function (x) { return x[0]; }); return l.indexOf(s.lpWhat) >= 0 ? s.lpWhat : l[0]; }
  function lpShop(s) { return s.lpType === 'shop'; }
  function lpArrFilled(s) { return (s.lpArr || []).filter(function (r) { return r && (String(r.m || '').trim() || Number(r.a)); }); }
  // 밀린 월세 합계와 해지할 수 있는 연체액(주택 2기 민법 제640조, 상가 3기 상가법 제10조의8)에 이르렀는지
  function lpInfo(s) {
    var rows = lpArrFilled(s), sum = rows.reduce(function (a, r) { return a + (Number(r.a) || 0); }, 0), rent = Number(s.lpRent) || 0, k = lpShop(s) ? 3 : 2;
    return { rows: rows, sum: sum, rent: rent, k: k, need: rent * k, reach: rent > 0 && sum >= rent * k };
  }
  // 날짜에서 n개월 앞뒤(그 달에 같은 날이 없으면 그 달 말일). 통지 기간 안내용
  function lpMonths(iso, n) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return '';
    var t = new Date(+m[1], +m[2] - 1 + n, 1), last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    var d = Math.min(+m[3], last), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(d);
  }
  function lpMonthLabel(m) { var x = /^(\d{4})-(\d{2})$/.exec(String(m || '')); return x ? x[1] + '년 ' + (+x[2]) + '월분' : esc(m); }
  function renderLeaseProof(s, cfg) {
    var who = lpWho(s), what = lpWhat(s), shop = lpShop(s), T = who === 'tenant';
    var law = shop ? '상가건물 임대차보호법' : '주택임대차보호법', bld = shop ? '상가건물' : '주택', place = shop ? '점포' : '집';
    var won = function (n) { return comma(n) + '원'; };
    var party = function (title, p, idFirst) {
      var rows = [['성　명', vOr(s[p + 'Name'])], ['주　소', vOr(s[p + 'Addr'])]];
      if (String(s[p + 'Tel'] || '').trim()) rows.push(['연　락　처', esc(s[p + 'Tel'])]);
      if (String(s[p + 'Id'] || '').trim()) rows.push(['주민등록번호', esc(s[p + 'Id'])]);
      return lgParty(title, rows);
    };
    var sender = party('발신인 (' + (T ? '임차인' : '임대인') + ')', 'sr'), receiver = party('수신인 (' + (T ? '임대인' : '임차인') + ')', 'rc');
    var dep = Number(s.lpDep) || 0, rent = Number(s.lpRent) || 0, pd = parseInt(s.lpPayDay, 10), I = lpInfo(s);
    var endOk = /^\d{4}-\d{2}-\d{2}$/.test(s.lpEnd || ''), endK = endOk ? korDate(s.lpEnd) : '　　년　월　일';
    var dk = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? korDate(v) : '　　년　월　일'; };
    var period = (s.lpStart || s.lpEnd) ? dk(s.lpStart) + ' ~ ' + dk(s.lpEnd) : '&nbsp;';
    var contract = [['임대 목적물', vOr(s.lpAddr)], ['계 약 기 간', period], ['보　증　금', dep ? won(dep) : '&nbsp;']];
    if (rent) contract.push(['차　　임', '월 ' + won(rent) + (pd >= 1 && pd <= 31 ? ' (매월 ' + pd + '일 지급)' : '')]);
    var depT = dep ? '보증금 ' + won(dep) : '보증금';
    var rentT = rent ? '차임(월세) ' + won(rent) + '을' + (pd >= 1 && pd <= 31 ? ' 매월 ' + pd + '일에' : '') : '차임(월세)을';
    var placeO = shop ? '점포를' : '집을';
    var toBank = String(s.lpBank || '').trim() ? '아래 계좌로 ' : '', byDl = s.deadline ? '아래 기한까지 ' : '';
    var P = ['발신인과 수신인은 위 ' + bld + '에 관하여 임대차계약을 맺었습니다.'];
    if (what === 'end') {
      P.push('위 임대차는 ' + endK + '에 기간이 끝납니다. 발신인은 계약을 갱신하지 않을 것임을 알려 드리며, 기간이 끝나는 날 ' + depT + '을 ' + toBank + '돌려주시기 바랍니다.' +
        (s.lpMove ? ' 발신인은 ' + lgDate(s.lpMove) + '에 ' + placeO + ' 비워 드릴 예정입니다.' : ''));
    } else if (what === 'cancel') {
      P.push(shop ? '위 임대차는 임대인이 기간 안에 갱신 거절이나 조건 변경을 통지하지 않아, 기간이 끝난 때 같은 조건으로 다시 임대차한 것으로 보게 되었습니다(' + law + ' 제10조 제4항). 발신인은 같은 조 제5항에 따라 이 통지로 계약 해지를 알려 드립니다.'
        : '위 임대차는 기간이 끝난 뒤 갱신되었습니다. 발신인은 ' + law + ' 제6조의2(계약갱신요구로 갱신된 경우 제6조의3 제4항)에 따라 이 통지로 계약 해지를 알려 드립니다.');
      P.push('해지는 수신인이 이 통지를 받은 날부터 3개월이 지나면 효력이 생기므로, 그날 ' + depT + '을 ' + toBank + '돌려주시기 바랍니다.');
    } else if (what === 'over') {
      P.push('위 임대차는 ' + endK + '에 기간이 끝났으나, 발신인은 아직 ' + depT + '을 돌려받지 못했습니다.' + (shop ? '' : ' ' + law + ' 제4조 제2항에 따라 임차인이 보증금을 돌려받을 때까지 임대차 관계는 이어지는 것으로 봅니다.'));
      P.push(byDl + '보증금을 ' + toBank + '돌려주시기 바랍니다.');
    } else if (what === 'rent' || what === 'term') {
      var arrT = I.rows.length ? '아래와 같이 ' + I.rows.length + '개월분 합계 ' + won(I.sum) + '을 지급하지 않았습니다' : '차임을 지급하지 않았습니다';
      if (what === 'rent') {
        P.push('수신인은 ' + rentT + ' 지급하기로 하였으나, ' + arrT + '. ' + byDl + '밀린 차임을 ' + toBank + '지급하여 주시기 바랍니다.');
        if (I.reach) P.push('현재 연체액이 ' + I.k + '기의 차임액에 이르렀으며, 이 경우 임대인은 계약을 해지할 수 있습니다(' + (shop ? '상가건물 임대차보호법 제10조의8' : '민법 제640조') + ').');
      } else {
        P.push('수신인은 ' + rentT + ' 지급하기로 하였으나, ' + arrT + (I.reach ? '. 연체액이 ' + I.k + '기의 차임액에 이르렀으므로 발신인은 ' + (shop ? '상가건물 임대차보호법 제10조의8' : '민법 제640조') + '에 따라' : '. 이에 발신인은') + ' 이 통지로 위 임대차계약을 해지합니다.');
        P.push(byDl + placeO + ' 비워 주시기 바랍니다. 보증금은 밀린 차임 등을 뺀 나머지를 ' + placeO + ' 비워 주실 때 돌려드리겠습니다.');
      }
    } else if (what === 'deny') {
      P.push('위 임대차는 ' + endK + '에 기간이 끝납니다. 발신인은 ' + (shop ? '' : law + ' 제6조 제1항에 따라 ') + '계약을 갱신하지 않는다는 뜻을 알려 드리며, 기간이 끝나는 날 ' + placeO + ' 비워 주시기 바랍니다. ' + depT + '은 ' + placeO + ' 비워 주실 때 돌려드리겠습니다.');
      if (s.lpDenyWhy === 'live' && !shop) P.push('수신인이 계약갱신을 요구하더라도, 임대인(직계존속·직계비속 포함)이 위 주택에 실제 거주하려 하므로 갱신을 거절합니다(같은 법 제6조의3 제1항 제8호).');
      if (s.lpDenyWhy === 'arrear') P.push('수신인은 ' + I.k + '기의 차임액에 해당하는 금액에 이르도록 차임을 연체한 사실이 있으므로, 계약갱신을 요구하더라도 거절합니다(' + law + ' ' + (shop ? '제10조 제1항 제1호' : '제6조의3 제1항 제1호') + ').');
    }
    var extra = String(s.content || '').trim();
    var arrHtml = (what === 'rent' || what === 'term') && I.rows.length ? '<table class="lg-nzlog lp-arr"><thead><tr><th>밀린 달</th><th>미납 금액</th></tr></thead><tbody>' +
      I.rows.map(function (r) { return '<tr><td>' + (lpMonthLabel(r.m) || '&nbsp;') + '</td><td class="r">' + (Number(r.a) ? won(Number(r.a)) : '&nbsp;') + '</td></tr>'; }).join('') +
      '<tr class="lp-sum"><td>합　계</td><td class="r">' + won(I.sum) + '</td></tr></tbody></table>' : '';
    var terms = [], bank = String(s.lpBank || '').trim(), dl = s.deadline ? lgDate(s.deadline) + ' 까지' : '';
    if (what === 'end') { terms.push(['반 환 일', endOk ? korDate(s.lpEnd) + ' (계약 만료일)' : '&nbsp;']); if (bank) terms.push(['반 환 계 좌', esc(bank)]); }
    if (what === 'cancel') { terms.push(['해 지 효 력', '이 통지를 받은 날부터 3개월이 지난 날']); if (bank) terms.push(['반 환 계 좌', esc(bank)]); }
    if (what === 'over') { if (dl) terms.push(['반 환 기 한', dl]); if (bank) terms.push(['반 환 계 좌', esc(bank)]); }
    if (what === 'rent') { if (dl) terms.push(['지 급 기 한', dl]); if (bank) terms.push(['입 금 계 좌', esc(bank)]); }
    if (what === 'term' && dl) terms.push(['비워 줄 기한', dl]);
    if (what === 'deny' && endOk) terms.push(['계약 만료일', korDate(s.lpEnd)]);
    if (String(s.special || '').trim()) terms.push(['유 의 사 항', esc(s.special).replace(/\n/g, '<br>')]);
    var LEAD = { end: '위와 같이 통지하오니 보증금 반환에 협조하여 주시기 바랍니다.', cancel: '위와 같이 계약 해지를 통지하오니 보증금 반환에 협조하여 주시기 바랍니다.', over: '위와 같이 보증금 반환을 청구하오니 ' + (s.deadline ? '기한 안에' : '조속히') + ' 돌려주시기 바랍니다.',
      rent: '위와 같이 밀린 차임의 지급을 요청하오니 ' + (s.deadline ? '기한 안에' : '조속히') + ' 지급하여 주시기 바랍니다.', term: '위와 같이 임대차계약 해지를 통지합니다.', deny: '위와 같이 임대차계약 갱신 거절을 통지합니다.' };
    return '<div class="lg-page lg-lease">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + sender + receiver + '</div>' +
      '<div class="lg-sec">' + (esc(s.subject) || LP_SUBJ[what]) + '</div>' +
      '<table class="lg-terms lp-contract"><tbody>' + lgRows(contract) + '</tbody></table>' +
      '<div class="lg-content">' + P.join('\n') + (extra ? '\n' + esc(extra) : '') + '</div>' +
      arrHtml +
      (terms.length ? '<table class="lg-terms"><tbody>' + lgRows(terms) + '</tbody></table>' : '') +
      '<div class="lg-decl">' + (esc(s.lead) || LEAD[what]) + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signline">발신인　<span class="lg-sign">' + vOr(s.srName) + sealHTML(s, cfg) + '</span></div>' +
    '</div>';
  }
  function renderContentProof(state, cfg) {
    var s = state;
    var amount = Number(s.amount) || 0;
    var sender = lgParty('발신인 (통고인)', [
      ['성　명', vOr(s.srName)], ['주민등록번호', vOr(s.srId)],
      ['주　소', vOr(s.srAddr)], ['연　락　처', vOr(s.srTel)],
    ]);
    var receiver = lgParty('수신인 (피통고인)', [
      ['성　명', vOr(s.rcName)], ['주민등록번호', vOr(s.rcId)],
      ['주　소', vOr(s.rcAddr)], ['연　락　처', vOr(s.rcTel)],
    ]);
    var terms = [];
    if (s.deadline) terms.push(['이 행 기 한', lgDate(s.deadline) + ' 까지']);
    return '<div class="lg-page">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties">' + sender + receiver + '</div>' +
      '<div class="lg-sec">' + (esc(s.subject) || '통고 내용') + '</div>' +
      (amount > 0 ? '<div class="lg-amount"><div class="lg-amount-kr">일금 ' + calc.korAmount(amount) + '원정</div>' +
        '<div class="lg-amount-num">₩ ' + comma(amount) + '</div></div>' : '') +
      '<div class="lg-content">' + (esc(s.content) || '&nbsp;') + '</div>' +
      (terms.length ? '<table class="lg-terms"><tbody>' + lgRows(terms) + '</tbody></table>' : '') +
      (s.special ? '<div class="lg-sec">유의사항</div><div class="lg-special">' + esc(s.special) + '</div>' : '') +
      '<div class="lg-decl">' + (esc(s.lead) || '위와 같은 사실을 통고하오니 참고하시기 바랍니다.') + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signline">발신인　<span class="lg-sign">' + vOr(s.srName) + sealHTML(s, cfg) + '</span></div>' +
    '</div>';
  }
  // 미성년자 해외여행동의서 - 친권자·미성년자·동행인 3자 정보 + 여행정보
  function renderTravelConsent(state, cfg) {
    var s = state;
    var parent = lgParty('친권자 (동의인)', [
      ['성　명', vOr(s.parentName)], ['자녀와의 관계', vOr(s.relation)],
      ['주　소', vOr(s.parentAddr)], ['연　락　처', vOr(s.parentTel)],
      ['여권번호(선택)', vOr(s.parentPassport)],
    ]);
    var child = lgParty('미성년자 (여행자)', [
      ['성　명', vOr(s.childName)], ['생년월일', lgDate(s.childBirth)],
      ['여권번호(선택)', vOr(s.childPassport)],
    ]);
    var comp = lgParty('동행인', [
      ['성　명', vOr(s.compName)], ['자녀와의 관계·소속', vOr(s.compRelation)],
      ['연　락　처', vOr(s.compTel)], ['여권번호(선택)', vOr(s.compPassport)],
    ]);
    var tripRows = [
      ['여행 국가·도시', vOr(s.destination)],
      ['여행 기간', (s.startDate ? lgDate(s.startDate) : '&nbsp;') + (s.endDate ? ' ~ ' + lgDate(s.endDate) : '')],
    ];
    if (s.purpose) tripRows.push(['여행 목적', esc(s.purpose)]);
    if (s.lodging) tripRows.push(['숙　소', esc(s.lodging)]);
    // 3자 정보표가 길어 기본 여백이면 서명란이 A4 밖으로 밀린다(11/27 실측 107px 초과) → 촘촘한 배치
    return '<div class="lg-page lg-compact lg-travel">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="lg-parties lg-parties-col">' + parent + child + comp + '</div>' +
      '<div class="lg-sec">여행 정보</div>' +
      '<table class="lg-terms"><tbody>' + lgRows(tripRows) + '</tbody></table>' +
      '<div class="lg-decl">' + (esc(s.content) || '위 본인은 미성년자인 자녀의 친권자로서, 위 자녀가 위 기간 동안 위 동행인과 함께 여행하는 것에 동의합니다.') + '</div>' +
      (s.special ? '<div class="lg-sec">특이사항</div><div class="lg-special">' + esc(s.special) + '</div>' : '') +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      '<div class="lg-signline">친권자　<span class="lg-sign">' + vOr(s.parentName) + sealHTML(s, cfg) + '</span></div>' +
    '</div>';
  }
  // 12/11 부모 동의서(parent-consent). 근거 ~/notes/formda-parentconsent/설계안_1211.txt
  // alba = 고용노동부 「개정 표준근로계약서(2025)」 안 「친권자(후견인) 동의서」 칸·문구 그대로(근로기준법 제66조)
  // sauna = 공중위생관리법 시행규칙 별표4 2.라.(11) 출입동의서 기재사항 (가)~(라) 그대로
  // stay·etc = 법정 서식 없음(청소년 보호법·민법 제5조). 칸은 숙소·주최 측이 확인하는 것
  // 만 나이: 작성일 기준(작성일이 없으면 오늘)
  function pcAge(birth, at) {
    var b = String(birth || '').split('-'), d = String(at || '').split('-');
    if (b.length !== 3 || !+b[0]) return null;
    if (d.length !== 3 || !+d[0]) { var t = new Date(); d = [t.getFullYear(), t.getMonth() + 1, t.getDate()]; }
    var a = +d[0] - +b[0];
    if (+d[1] < +b[1] || (+d[1] === +b[1] && +d[2] < +b[2])) a--;
    return a >= 0 ? a : null;
  }
  function pcSpan(f, t) {
    if (!f && !t) return '&nbsp;';
    var out = (f ? korDate(f) : '') + (t ? ' ~ ' + korDate(t) : '');
    var a = /^\d{4}-\d{2}-\d{2}$/.test(f) && /^\d{4}-\d{2}-\d{2}$/.test(t) ? Math.round((Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8)) - Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8))) / 864e5) : null;
    return out + (a != null && a >= 0 ? (a === 0 ? ' (당일)' : ' (' + a + '박 ' + (a + 1) + '일)') : '');
  }
  function renderParentConsent(s, cfg) {
    var k = cfg.pcKind || 'alba', age = pcAge(s.pcCBirth, k === 'sauna' && s.pcDay ? s.pcDay : s.date);   // 찜질방은 출입일 기준
    var sec = function (t, rows) { return '<div class="lg-sec">' + t + '</div><table class="lg-terms"><tbody>' + lgRows(rows) + '</tbody></table>'; };
    var nm = String(s.pcCName || '').trim();
    var sign = function (label, name, mark) { return '<div class="lg-signline">' + label + '　<span class="lg-sign">' + vOr(name) + '</span>　' + mark + '</div>'; };
    // 찜질방은 별표4 (11)(다)가 친권자 "서명"을 기재사항으로 정해, 도장 이미지를 넣어도 (서명) 표시를 남긴다
    var mark1 = cfg.showSeal && s.sealImg ? sealHTML(s, cfg) + (k === 'sauna' ? ' <span class="pc-mk">(서명)</span>' : '') : '<span class="pc-mk">' + (k === 'sauna' ? '(서명)' : k === 'alba' ? '(인)' : '(서명 또는 인)') + '</span>';
    var html = '';
    if (k === 'alba') {
      html = '<div class="lg-title">친권자(후견인) 동의서</div>' +
        sec('친권자(후견인) 인적사항', [['성　　명', vOr(s.pcPName)], ['생년월일', lgDate(s.pcPBirth)], ['주　　소', vOr(s.pcPAddr)], ['연 락 처', vOr(s.pcPTel)], ['연소근로자와의 관계', vOr(s.pcPRel)]]) +
        sec('연소근로자 인적사항', [['성　　명', vOr(s.pcCName) + (age != null ? '　(만 ' + age + '세)' : '　(만　　세)')], ['생년월일', lgDate(s.pcCBirth)], ['주　　소', vOr(s.pcCAddr)], ['연 락 처', vOr(s.pcCTel)]]) +
        sec('사업장 개요', [['회 사 명', vOr(s.pcBizName)], ['회사주소', vOr(s.pcBizAddr)], ['대 표 자', vOr(s.pcBizCeo)], ['회사전화', vOr(s.pcBizTel)]]) +
        '<div class="lg-decl">본인은 위 연소근로자 ' + (nm ? esc(nm) + npJosa(nm, '이', '가') : '　　　가') + ' 위 사업장에서 근로를 하는 것에 대하여 동의합니다.</div>' +
        '<div class="lg-date">' + (korDate(s.date) || '　　년　　월　　일') + '</div>' +
        sign('친권자(후견인)', s.pcPName, mark1) +
        '<div class="pc-att">첨　부 : 가족관계증명서 1부</div>';
    } else {
      var who = [['성　　명', vOr(s.pcCName) + (age != null ? '　(만 ' + age + '세)' : '')], ['생년월일', lgDate(s.pcCBirth)]];
      if (k === 'sauna') who.push(['주　　소', vOr(s.pcCAddr)]);
      else { who.push(['연 락 처', vOr(s.pcCTel)]); if (String(s.pcCSchool || '').trim()) who.push(['학교·학년', esc(s.pcCSchool)]); }
      var mid, title, decl;
      if (k === 'stay') {
        title = '미성년자 숙박 동의서';
        var st = [['숙　　소', vOr(s.pcPlace)]];
        if (String(s.pcPlaceAddr || '').trim()) st.push(['숙소 주소', esc(s.pcPlaceAddr)]);
        st.push(['숙박 기간', pcSpan(s.pcFrom, s.pcTo)]);
        var wl = String(s.pcWith || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        if (wl.length) st.push(['함께 묵는 사람', wl.map(esc).join('<br>')]);
        mid = sec('숙박 정보', st);
        decl = '본인은 위 청소년의 보호자로서, 위 청소년이 위 기간 동안 위 숙소에 숙박하는 것에 동의합니다. 숙박 중 연락이 필요하면 위 보호자 연락처로 바로 연락받겠습니다.';
      } else if (k === 'sauna') {
        title = '청소년 출입동의서';
        var tm = function (v) { return /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : ''; }, tf = tm(s.pcTFrom), tt = tm(s.pcTTo);
        var when = s.pcDay ? korDate(s.pcDay) : '';
        if (tf || tt) when += ' ' + (tf || '　') + ' ~ ' + (tt && tf && tt <= tf ? '다음 날 ' : '') + (tt || '　');
        var sr = [];
        if (String(s.pcPlace || '').trim()) sr.push(['업　　소', esc(s.pcPlace)]);
        sr.push(['출입 사유', vOr(s.pcReason)], ['출입 허용 일시', when || '&nbsp;']);
        mid = sec('출입 사유 및 출입 허용 일시', sr);
        decl = '본인은 위 청소년의 친권자(후견인)로서, 위 청소년이 위 일시에 출입하는 것에 동의합니다.';
      } else {
        title = '보호자 동의서';
        var U = { trip: '국내 여행', camp: '수련회·캠프', event: '행사·대회 참가', other: '그 밖의 활동' };
        var ar = [];
        if (U[s.pcUse]) ar.push(['활동 구분', U[s.pcUse]]);
        ar.push(['활동 내용', vOr(s.pcAct)], ['장　　소', vOr(s.pcPlace)]);
        if (String(s.pcPlaceAddr || '').trim()) ar.push(['주최·숙소', esc(s.pcPlaceAddr)]);
        ar.push(['기　　간', pcSpan(s.pcFrom, s.pcTo)]);
        if (String(s.pcLead || '').trim() || String(s.pcLeadTel || '').trim()) ar.push(['인솔자·동행인', vOr(s.pcLead) + (String(s.pcLeadTel || '').trim() ? '　' + esc(s.pcLeadTel) : '')]);
        mid = sec('활동 정보', ar);
        decl = '본인은 위 청소년의 보호자로서, 위 청소년이 위 기간 동안 위 활동에 참가하는 것에 동의합니다.';
      }
      var pr = k === 'sauna'
        ? [['성　　명', vOr(s.pcPName)], ['생년월일', lgDate(s.pcPBirth)], ['주　　소', vOr(s.pcPAddr)], ['연락전화', vOr(s.pcPTel)], ['청소년과의 관계', vOr(s.pcPRel)]]
        : [['성　　명', vOr(s.pcPName)], ['관　　계', vOr(s.pcPRel)], ['연 락 처', vOr(s.pcPTel)]];
      var two = k !== 'sauna' && s.pcTwo === 'on';
      // 두 번째 보호자는 한 줄에(한 장 안에 들어가게): 이름 (관계)　연락처
      if (two) pr.push(['보호자 2', vOr(s.pcQName) + (String(s.pcQRel || '').trim() ? ' (' + esc(s.pcQRel) + ')' : '') + (String(s.pcQTel || '').trim() ? '　' + esc(s.pcQTel) : '')]);
      html = '<div class="lg-title">' + title + '</div>' +
        sec(k === 'sauna' ? '청소년 인적사항' : '청소년', who) + mid +
        sec(k === 'sauna' ? '친권자(후견인) 인적사항' : '보호자', pr) +
        (String(s.pcSpecial || '').trim() ? '<div class="lg-sec">특이사항</div><div class="lg-special pc-sp">' + esc(s.pcSpecial) + '</div>' : '') +
        '<div class="lg-decl">' + decl + '</div>' +
        '<div class="lg-date">' + (korDate(s.date) || '　　년　　월　　일') + '</div>' +
        sign(k === 'sauna' ? '친권자(후견인)' : '보호자', s.pcPName, mark1) +
        (two ? sign('보호자', s.pcQName, '<span class="pc-mk">(서명 또는 인)</span>') : '') +
        (s.pcAtt === 'on' ? '<div class="pc-att">첨　부 : 가족관계증명서 1부</div>' : '') +
        (k === 'sauna' ? '<div class="lg-sec pc-biz">영업자 확인</div><table class="lg-terms"><tbody>' + lgRows([['확인 여부', '□ 확인함　□ 확인하지 않음'], ['확 인 자', '&nbsp;'], ['확인 일시', '&nbsp;']]) + '</tbody></table>' : '');
    }
    return '<div class="lg-page lg-compact lg-pc lg-pc-' + k + '">' + html + '</div>';
  }
  // 12/14 체험학습 신청서·보고서(field-trip). 근거 ~/notes/formda-trip/(규정조사_1214.md, 수요서식조사_1214.md)
  // 법정 공통 서식 없음(초·중등교육법 시행령 제48조⑤: 학교장 허가 + 보호자 동의, 학칙 범위에서 수업 인정).
  // 칸은 2026학년도 학교 서식 8곳 공통 칸: 학년·반·번·성명, 기간, 목적지, 학습형태(□ 선택), 목적·계획, 보호자·인솔자, 5일 이상 통화, 서명, 학교장 귀하, 결재란
  // 서약 문구는 대전 교육청 서식1 "교외체험학습 중에 발생하는 문제에 대하여 책임을 질 것을 서약", 위임장·서약서는 대전 서식3 구성
  var TP_TYPES = [['family', '가족 동반 여행'], ['kin', '친인척 방문'], ['heritage', '고적 답사·향토 행사'], ['exp', '체험 활동'], ['etc', '기타']];
  // 평일 수(토·일만 뺀다. 공휴일·재량휴업일은 사용자가 뺀다)
  function tpWeekdays(f, t) {
    var re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(f || '') || !re.test(t || '') || t < f) return null;
    var a = Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8)), b = Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8)), n = 0;
    if ((b - a) / 864e5 > 400) return null;
    for (var d = a; d <= b; d += 864e5) { var w = new Date(d).getUTCDay(); if (w !== 0 && w !== 6) n++; }
    return n;
  }
  function tpWord(s) { return s.tpName === 'field' ? '현장체험학습' : '교외체험학습'; }
  // 학교 이름 칸에 "○○초등학교장"·"○○중학교 교장"까지 적어도 학교 이름만 쓴다(12/14 재검증)
  // "폼다초"·"서울고"처럼 줄여 쓰면 초등학교·중학교·고등학교로 펴고, "교장님"·"교장선생님"도 뗀다
  function tpSchool(s) {
    var v = String(s.tpSchool || '').trim().replace(/\s*귀하$/, '').replace(/\s*(선생님|님)$/, '');
    v = v.replace(/(학교)\s*(학교장|교장)$/, '$1').replace(/\s+(학교장|교장)$/, '').replace(/학교장$/, '학교').trim();
    if (/.초$/.test(v)) v += '등학교'; else if (/.중$/.test(v)) v += '학교'; else if (/.고$/.test(v)) v += '등학교';
    return v;
  }
  function tpStuLine(s) {
    var g = String(s.tpGrade || '').trim(), c = String(s.tpClass || '').trim(), n = String(s.tpNo || '').trim();
    var out = (g ? esc(g) + '학년 ' : '　학년 ') + (c ? esc(c) + '반 ' : '　반 ') + (n ? esc(n) + '번' : '　번');
    var sc = tpSchool(s);
    return (sc ? esc(sc) + '　' : '') + out;
  }
  function tpSpan(s) {
    var f = s.tpFrom, t = s.tpTo;
    if (!f && !t) return '　　년　　월　　일 ~ 　　년　　월　　일';
    var out = (f ? korDate(f) : '　　년　　월　　일') + ' ~ ' + (t ? korDate(t) : '　　년　　월　　일');
    var d = String(s.tpDays || '').trim();
    return out + (d ? '　(' + esc(d) + (/^\d+(\.\d+)?$/.test(d) ? '일' : '') + ')' : '');   // 숫자만 적었을 때만 '일'을 붙인다
  }
  function tpPlace(s) { return vOr(s.tpPlace) + (s.tpAbroad === 'on' ? '　(국외)' : ''); }
  function tpTypeLabel(s) {
    var hit = TP_TYPES.filter(function (x) { return x[0] === s.tpType; })[0];
    if (!hit) return '';
    return hit[0] === 'etc' && String(s.tpTypeEtc || '').trim() ? '기타 (' + esc(s.tpTypeEtc) + ')' : hit[1];
  }
  function tpTypeBoxes(s) {
    return '<span class="tp-boxes">' + TP_TYPES.map(function (x) {
      var on = s.tpType === x[0];
      var lb = x[0] === 'etc' ? '기타' + (on && String(s.tpTypeEtc || '').trim() ? '(' + esc(s.tpTypeEtc) + ')' : '') : x[1];
      return '<span class="tp-box' + (x[0] === 'etc' ? ' tp-box-etc' : '') + '">' + (on ? '■' : '□') + ' ' + lb + '</span>';
    }).join('') + '</span>';
  }
  function tpApprove(s) {
    if (s.tpApprove !== 'on') return '';
    return '<table class="tp-appr"><tbody><tr><th rowspan="2">결<br>재</th><td>담임</td><td>교감</td><td>교장</td></tr><tr><td></td><td></td><td></td></tr></tbody></table>';
  }
  function tpTo(s) {
    var sc = tpSchool(s);
    return '<div class="tp-to">' + (sc ? esc(sc) + (/학교$/.test(sc) ? '장' : ' 학교장') : '○○학교장') + ' 귀하</div>';
  }
  function tpSign(label, name) { return '<div class="lg-signline">' + label + '　<span class="lg-sign">' + vOr(name) + '</span>　<span class="pc-mk">(서명)</span></div>'; }
  function tpLines(v) { return String(v || '').split('\n').map(function (x) { return esc(x); }).join('<br>'); }
  function tpApply(s) {
    var sec = function (t, rows) { return '<div class="lg-sec">' + t + '</div><table class="lg-terms"><tbody>' + lgRows(rows) + '</tbody></table>'; };
    var stu = [['학교·학년', tpStuLine(s)], ['성　　명', vOr(s.tpStu)]];
    if (String(s.tpStuTel || '').trim()) stu.push(['학생 연락처', esc(s.tpStuTel)]);
    var tr = [['기　　간', tpSpan(s)]];
    var used = String(s.tpUsed || '').trim();
    if (used) tr.push(['올해 사용 일수', '이번 신청 전까지 ' + esc(used) + (/^\d+(\.\d+)?$/.test(used) ? '일' : '')]);
    tr.push(['장　　소', tpPlace(s)]);
    if (String(s.tpStay || '').trim()) tr.push(['숙박 장소', esc(s.tpStay)]);
    tr.push(['학습 형태', tpTypeBoxes(s)], ['목　　적', vOr(s.tpPurpose)], ['계　　획', '<div class="tp-plan">' + (tpLines(s.tpPlan) || '&nbsp;') + '</div>']);
    var pr = [['보 호 자', vOr(s.tpPName) + (String(s.tpPRel || '').trim() ? '　(관계: ' + esc(s.tpPRel) + ')' : '') + (String(s.tpPTel || '').trim() ? '　' + esc(s.tpPTel) : '')]];
    pr.push(['인 솔 자', s.tpLead === 'other'
      ? vOr(s.tpLName) + (String(s.tpLRel || '').trim() ? '　(관계: ' + esc(s.tpLRel) + ')' : '') + (String(s.tpLTel || '').trim() ? '　' + esc(s.tpLTel) : '') + '<br><span class="tp-note">보호자가 위 사람에게 인솔을 위임함 (위임장 별지)</span>'
      : '보호자와 같음']);
    var notes = [];
    if (s.tpCall === 'on') notes.push('체험학습 기간이 연속 5일 이상이면 주 1회 이상 학생(또는 보호자)이 담임 선생님과 통화하겠습니다.');
    if (s.tpOath === 'on') notes.push('체험학습 중에 발생하는 문제에 대하여 보호자가 책임을 지겠습니다.');
    var w = tpWord(s);
    return '<div class="lg-page lg-compact lg-pc lg-trip tp-apply">' + tpApprove(s) +
      '<div class="lg-title">' + w + ' 신청서</div>' +
      sec('학생', stu) + sec('체험학습', tr) + sec('보호자·인솔자', pr) +
      (notes.length ? '<ul class="tp-notes">' + notes.map(function (x) { return '<li>☑ ' + x + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="lg-decl">위와 같이 ' + w + '을 신청합니다.</div>' +
      '<div class="lg-date">' + (korDate(s.date) || '　　년　　월　　일') + '</div>' +
      tpSign('학　생', s.tpStu) + tpSign('보호자', s.tpPName) + tpTo(s) + '</div>';
  }
  function tpProxy(s) {
    var sec = function (t, rows) { return '<div class="lg-sec">' + t + '</div><table class="lg-terms"><tbody>' + lgRows(rows) + '</tbody></table>'; };
    var w = tpWord(s);
    var ld = [['성　　명', vOr(s.tpLName)], ['학생과의 관계', vOr(s.tpLRel)], ['연 락 처', vOr(s.tpLTel)]];
    if (String(s.tpLAddr || '').trim()) ld.push(['주　　소', esc(s.tpLAddr)]);
    return '<div class="lg-page lg-compact lg-pc lg-trip tp-proxy">' +
      '<div class="lg-title">' + w + ' 대리 인솔 위임장</div>' +
      sec('학생', [['학교·학년', tpStuLine(s)], ['성　　명', vOr(s.tpStu)], ['기　　간', tpSpan(s)], ['장　　소', tpPlace(s)]]) +
      sec('인솔자 (위임받는 사람)', ld) +
      sec('위임 사유', [['사　　유', vOr(s.tpLWhy)]]) +
      '<div class="lg-decl">본인은 위 학생의 보호자로서, 위 기간 동안 위 학생의 ' + w + ' 인솔과 보호를 위 인솔자에게 위임합니다.</div>' +
      '<div class="lg-date">' + (korDate(s.date) || '　　년　　월　　일') + '</div>' +
      tpSign('보호자', s.tpPName) +
      '<div class="lg-sec tp-oath-h">인솔자 서약</div>' +
      '<div class="lg-decl tp-oath">본인은 위 학생의 ' + w + ' 기간 동안 학생을 안전하게 인솔하고 보호하며, 문제가 생기면 보호자와 담임 선생님께 바로 알리겠습니다.</div>' +
      tpSign('인솔자', s.tpLName) + tpTo(s) + '</div>';
  }
  function tpReport(s) {
    var sec = function (t, rows) { return '<div class="lg-sec">' + t + '</div><table class="lg-terms"><tbody>' + lgRows(rows) + '</tbody></table>'; };
    var w = tpWord(s);
    var tr = [['제　　목', vOr(s.tpTitle)], ['기　　간', tpSpan(s)], ['장　　소', tpPlace(s)]];
    var ty = tpTypeLabel(s);
    if (ty) tr.push(['학습 형태', ty]);
    if (String(s.tpWith || '').trim()) tr.push(['함께 간 사람', esc(s.tpWith)]);
    var blank = s.tpBlank === 'on', feel = !blank && String(s.tpFeel || '').trim();
    var body = blank
      ? '<div class="lg-sec">체험학습 내용</div><div class="tp-box-c tp-blank"></div>'
      : '<div class="lg-sec">체험학습 내용</div><div class="lg-content tp-box-c' + (feel ? ' tp-half' : '') + '">' + (esc(s.tpContent) || '&nbsp;') + '</div>' +
        (feel ? '<div class="lg-sec">느낀 점</div><div class="lg-content tp-box-c tp-feel">' + esc(s.tpFeel) + '</div>' : '');
    return '<div class="lg-page lg-compact lg-pc lg-trip tp-report">' + tpApprove(s) +
      '<div class="lg-title">' + w + ' 결과 보고서</div>' +
      sec('학생', [['학교·학년', tpStuLine(s)], ['성　　명', vOr(s.tpStu)]]) +
      sec('체험학습', tr) + body +
      '<div class="lg-decl">위와 같이 ' + w + ' 결과를 보고합니다.</div>' +
      '<div class="lg-date">' + (korDate(s.date) || '　　년　　월　　일') + '</div>' +
      tpSign('학　생', s.tpStu) + tpSign('보호자', s.tpPName) + tpTo(s) + '</div>';
  }
  function tpPhotos(s) {
    var ph = [1, 2, 3, 4].filter(function (i) { return s['tpPh' + i]; });
    if (!ph.length) return '';
    return '<div class="lg-page lg-compact lg-pc lg-trip tp-photos">' +
      '<div class="lg-title">' + tpWord(s) + ' 사진</div>' +
      '<div class="tp-ph-who">' + tpStuLine(s) + '　' + vOr(s.tpStu) + '</div>' +
      '<div class="tp-ph-grid tp-ph-n' + ph.length + '">' + ph.map(function (i) {
        return '<figure class="tp-ph"><div class="tp-ph-img"><img src="' + s['tpPh' + i] + '" alt=""></div><figcaption>' + (esc(s['tpPc' + i]) || '&nbsp;') + '</figcaption></figure>';
      }).join('') + '</div></div>';
  }
  function renderTrip(state, cfg, opts) {
    var s = state, k = cfg.tpKind || 'apply';
    if (k === 'report') {
      var r = [tpReport(s)];
      if (!(opts && opts.single)) { var ph = tpPhotos(s); if (ph) r.push(ph); }
      return r;
    }
    var p = [tpApply(s)];
    if (!(opts && opts.single) && s.tpLead === 'other') p.push(tpProxy(s));
    return p;
  }
  // 12/16 회의록(meeting-minutes): 종류 general(일반 회의록: 논의·결정·할 일) / resolution(의사록: 성원·표결·서명표, 회의 종류별 서명자)
  // 근거 ~/notes/formda-minutes/법령조사_1216.md(상법 373·391조의3, 민법 76, 협동조합기본법 30, 집합건물법 39, 근로자참여법 시행령 6), 서식조사_1216.md
  var MN_BODY = {
    board: { t: '이사회 의사록', who: '출석한 이사 및 감사가 기명날인 또는 서명한다', u: '명', mk: '(인)' },
    gm: { t: '주주총회 의사록', who: '의장과 출석한 이사가 기명날인 또는 서명한다', u: '주', mk: '(인)' },
    assoc: { t: '총회 의사록', who: '의장과 출석한 이사가 기명날인한다', u: '명', mk: '(인)' },
    coop: { t: '총회 의사록', who: '의장과 총회에서 선출한 조합원 3명 이상이 기명날인하거나 서명한다', u: '명', mk: '(인)' },
    bldg: { t: '관리단집회 의사록', who: '의장과 구분소유자 2명 이상이 서명날인한다', u: '명', mk: '(서명·날인)' },
    labor: { t: '노사협의회 회의록', who: '출석위원 전원이 서명하거나 날인한다', u: '명', mk: '(서명 또는 인)' },
    etc: { t: '회의록', who: '', u: '명', mk: '(서명)' }
  };
  function mnBody(s) { return MN_BODY[s.mnBody] ? s.mnBody : 'board'; }
  // "김대표(대표이사), 이사람" → [{n:'김대표', r:'대표이사'}, {n:'이사람', r:''}]
  function mnPeople(v) {
    // 괄호 안 쉼표("김대표(대표이사, 의장)")에서는 나누지 않는다
    var parts = [], cur = '', depth = 0;
    String(v || '').split('').forEach(function (c) {
      if (c === '(' || c === '（') depth++;
      else if ((c === ')' || c === '）') && depth > 0) depth--;
      if (depth === 0 && /[,，、\n]/.test(c)) { parts.push(cur); cur = ''; } else cur += c;
    });
    parts.push(cur);
    if (depth > 0) parts = String(v || '').split(/[,，、\n]/);   // 괄호를 닫지 않았으면 괄호를 무시하고 나눈다
    return parts.map(function (x) { return x.trim(); }).filter(function (x) { return x && !/^[\s(（)）]*$/.test(x); }).map(function (x) {
      var m = /^(.+?)\s*[(（]\s*(.+?)\s*[)）]$/.exec(x);
      return m ? { n: m[1].trim(), r: m[2] } : { n: x, r: '' };
    });
  }
  // "3", "1,000", "３", "3명", "120주"까지 숫자로 읽는다
  function mnNum(v) { var t = String(v == null ? '' : v).replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/[,\s]/g, '').replace(/(명|주|표|인)$/, ''); return /^\d+$/.test(t) ? Number(t) : null; }
  function mnFmt(n) { return Number(n).toLocaleString('ko-KR'); }
  function mnWhen(s) {
    var d = /^\d{4}-\d{2}-\d{2}$/.test(s.date || '') ? korDate(s.date) + ' (' + '일월화수목금토'.charAt(new Date(s.date + 'T00:00:00').getDay()) + ')' : '';
    var t = [s.mnStart, s.mnEnd].map(function (x) { return /^\d{1,2}:\d{2}$/.test(x || '') ? x : ''; });
    var tt = t[0] && t[1] ? t[0] + ' ~ ' + t[1] : t[0] ? t[0] : t[1] ? '~ ' + t[1] : '';
    return (d || '　　년　　월　　일') + (tt ? '　' + tt : '');
  }
  function mnLines(v) { return String(v || '').split('\n').map(function (x) { return esc(x); }).join('<br>'); }
  function mnAgN(s) { var n = Number(s.mnAgN); return n >= 1 && n <= 5 ? n : 1; }
  // 성원 문장: 주주총회는 주식 수, 그 밖은 사람 수. 이사회·노사협의회는 대리 출석 칸이 없다
  function mnQuorum(s) {
    var b = mnBody(s), T = mnNum(s.mnTotal), P = mnNum(s.mnPresent), X = (b === 'board' || b === 'labor') ? null : mnNum(s.mnProxy);
    if (T == null && P == null) return '';
    var px = X ? '(위임 ' + mnFmt(X) + (b === 'gm' ? '주' : '명') + ' 포함)' : '';
    if (b === 'gm') return '의결권 있는 발행주식 총수 ' + (T != null ? mnFmt(T) : '　') + '주 중 ' + (P != null ? mnFmt(P) : '　') + '주' + px + '를 가진 주주가 출석하여';
    var who = b === 'board' ? '이사' : b === 'labor' ? '위원' : b === 'coop' ? '조합원' : b === 'bldg' ? '구분소유자' : b === 'assoc' ? '사원' : '재적 인원';
    return who + ' ' + (T != null ? mnFmt(T) : '　') + '명 중 ' + (P != null ? mnFmt(P) : '　') + '명' + px + '이 출석하여';
  }
  // 표결 문장. 숫자를 비우면 결과만 적는다
  function mnVote(s, i) {
    var r = s['mnA' + i + 'S'], u = MN_BODY[mnBody(s)].u, b = mnBody(s);
    var y = mnNum(s['mnA' + i + 'Y']), n = mnNum(s['mnA' + i + 'N']), a = mnNum(s['mnA' + i + 'B']);
    if (r === 'report') return '보고 사항으로 표결 없이 보고를 받다.';
    if (r === 'unan') return '출석한 ' + ({ gm: '주주', board: '이사', labor: '위원', coop: '조합원', bldg: '구분소유자', assoc: '사원' }[b] || '구성원') + ' 전원의 찬성으로 가결하다.';
    var parts = [];
    if (y != null) parts.push('찬성 ' + mnFmt(y) + u);
    if (n != null) parts.push('반대 ' + mnFmt(n) + u);
    if (a != null) parts.push('기권 ' + mnFmt(a) + u);
    var verb = r === 'fail' ? '부결하다.' : r === 'pass' ? '가결하다.' : '표결하다.';
    if (!parts.length) return r ? verb : '';
    return parts.join(', ') + (u === '주' ? '로' : '으로') + ' ' + verb;
  }
  function mnVoteSum(s, i) {
    var y = mnNum(s['mnA' + i + 'Y']), n = mnNum(s['mnA' + i + 'N']), a = mnNum(s['mnA' + i + 'B']);
    if (y == null && n == null && a == null) return null;
    return (y || 0) + (n || 0) + (a || 0);
  }
  function mnTodos(s) {
    var rows = [1, 2, 3, 4, 5].filter(function (i) { return String(s['mnT' + i + 'W'] || '').trim(); });
    if (!rows.length) return '';
    return '<div class="lg-sec">할 일</div><table class="mn-todo"><thead><tr><th>할 일</th><th>담당</th><th>기한</th></tr></thead><tbody>' +
      rows.map(function (i) { return '<tr><td>' + esc(s['mnT' + i + 'W']) + '</td><td>' + vOr(s['mnT' + i + 'P']) + '</td><td>' + lgDate(s['mnT' + i + 'D']) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function mnPeopleLine(v) { return mnPeople(v).map(function (p) { return esc(p.n) + (p.r ? '(' + esc(p.r) + ')' : ''); }).join(', '); }
  function mnGeneral(s) {
    var att = mnPeople(s.mnAttend), head = [['회 의 명', vOr(s.mnTitle)]];
    if (String(s.mnOrg || '').trim()) head.push(['부서·단체', esc(s.mnOrg)]);
    head.push(['일　　시', mnWhen(s)], ['장　　소', vOr(s.mnPlace)], ['참 석 자', att.length ? mnPeopleLine(s.mnAttend) + '　<span class="mn-cnt">(' + att.length + '명)</span>' : '&nbsp;']);
    if (String(s.mnAbsent || '').trim()) head.push(['불 참 자', mnPeopleLine(s.mnAbsent)]);
    head.push(['작 성 자', vOr(s.mnWriter)]);
    var ag = '';
    for (var i = 1; i <= mnAgN(s); i++) {
      ag += '<div class="mn-ag"><div class="mn-ag-h">' + i + '. ' + (esc(s['mnA' + i + 'T']) || '안건 ' + i) + '</div><table class="mn-ag-t"><tbody>' +
        '<tr><th>논의</th><td>' + (mnLines(s['mnA' + i + 'D']) || '&nbsp;') + '</td></tr>' +
        '<tr><th>결정</th><td class="mn-dec">' + (mnLines(s['mnA' + i + 'R']) || '&nbsp;') + '</td></tr></tbody></table></div>';
    }
    var prev = String(s.mnPrev || '').trim() ? '<div class="lg-sec">지난 회의 할 일 점검</div><div class="mn-box">' + mnLines(s.mnPrev) + '</div>' : '';
    var etc = String(s.mnEtc || '').trim() ? '<div class="lg-sec">그 밖의 이야기</div><div class="mn-box">' + mnLines(s.mnEtc) + '</div>' : '';
    var next = String(s.mnNext || '').trim() ? '<div class="mn-next"><b>다음 회의</b>　' + esc(s.mnNext) + '</div>' : '';
    return '<div class="lg-page lg-compact lg-pc lg-minutes mn-gen">' +
      '<div class="lg-title">회 의 록</div>' +
      '<table class="lg-terms"><tbody>' + lgRows(head) + '</tbody></table>' +
      prev + '<div class="lg-sec">안건과 결정 사항</div>' + ag + mnTodos(s) + etc + next +
      '<div class="mn-signs">' +
        '<span>작성자　<b class="lg-sign">' + vOr(s.mnWriter) + '</b>　<span class="pc-mk">(서명)</span></span>' +
        '<span>' + '확인' + '　<b class="lg-sign">' + vOr(s.mnChair) + '</b>　<span class="pc-mk">(서명)</span></span>' +
      '</div></div>';
  }
  // 의사록 서명표: 이사회는 참석자(출석 이사·감사) 전부, 노사협의회는 근로자위원·사용자위원 두 줄, 그 밖은 의장 + 서명자 칸
  function mnSignList(s) {
    var b = mnBody(s), cp = mnPeople(s.mnChair)[0], chair = cp ? cp.n : '', list = [];   // 의장 칸에 "김대표(대표이사)"처럼 직함을 붙여도 이름으로 비교
    var seen = {}, add = function (p, role) { var key = p.n + '|' + (p.r || ''); if (!p.n || seen[key] || (role !== '의장' && b !== 'board' && p.n === chair)) return; seen[key] = 1; list.push({ n: p.n, r: p.r || role }); };   // 동명이인은 직함이 다르면 따로
    if (b === 'board') {
      var att = mnPeople(s.mnAttend);
      if (chair && !att.some(function (p) { return p.n === chair; })) add({ n: chair, r: cp.r }, '');
      att.forEach(function (p) { add(p, ''); });
      list.forEach(function (p) { if (p.n === chair && !/의장/.test(p.r)) p.r = (p.r ? p.r + ', ' : '') + '의장'; });
    } else {
      if (chair) add({ n: chair, r: '' }, '의장');
      mnPeople(s.mnSigners).forEach(function (p) { add(p, b === 'gm' || b === 'assoc' ? '이사' : b === 'coop' ? '조합원' : b === 'bldg' ? '구분소유자' : ''); });
    }
    return list;
  }
  function mnSignTable(s) {
    var b = mnBody(s), mk = MN_BODY[b].mk;
    if (b === 'labor') {
      var w = mnPeople(s.mnLW), e = mnPeople(s.mnLE), n = Math.max(w.length, e.length, 1), rows = '';
      for (var i = 0; i < n; i++) {
        var a = w[i], c = e[i];
        rows += '<tr><td>' + (a ? esc(a.n) + (a.r ? ' <span class="mn-r">' + esc(a.r) + '</span>' : '') : '&nbsp;') + '</td><td class="mn-mk">' + (a ? mk : '') + '</td>' +
          '<td>' + (c ? esc(c.n) + (c.r ? ' <span class="mn-r">' + esc(c.r) + '</span>' : '') : '&nbsp;') + '</td><td class="mn-mk">' + (c ? mk : '') + '</td></tr>';
      }
      return '<table class="mn-sign mn-sign2"><thead><tr><th colspan="2">근로자위원</th><th colspan="2">사용자위원</th></tr></thead><tbody>' + rows + '</tbody></table>';
    }
    var L = mnSignList(s);
    if (!L.length) L = [{ n: '', r: '의장' }];
    var cells = L.map(function (p) { return '<td class="mn-role">' + (esc(p.r) || '&nbsp;') + '</td><td>' + (esc(p.n) || '&nbsp;') + '</td><td class="mn-mk">' + mk + '</td>'; });
    var rows2 = '';
    for (var j = 0; j < cells.length; j += 2) rows2 += '<tr>' + cells[j] + (cells[j + 1] || '<td class="mn-role"></td><td></td><td class="mn-mk"></td>') + '</tr>';
    return '<table class="mn-sign"><tbody>' + rows2 + '</tbody></table>';
  }
  function mnResolution(s) {
    var b = mnBody(s), B = MN_BODY[b], head = [];
    if (String(s.mnOrg || '').trim()) head.push([b === 'gm' || b === 'board' ? '회 사 명' : '단 체 명', esc(s.mnOrg)]);
    head.push(['회 의 명', vOr(s.mnTitle)], ['일　　시', mnWhen(s)], ['장　　소', vOr(s.mnPlace)], ['의　　장', vOr(s.mnChair)]);
    if (b === 'labor') head.push(['출석 위원', (mnPeopleLine(s.mnLW) ? '근로자위원 ' + mnPeopleLine(s.mnLW) : '') + (mnPeopleLine(s.mnLE) ? (mnPeopleLine(s.mnLW) ? '<br>' : '') + '사용자위원 ' + mnPeopleLine(s.mnLE) : '') || '&nbsp;']);
    else if (b === 'board') head.push(['출석 이사·감사', mnPeopleLine(s.mnAttend) || '&nbsp;']);
    else if (String(s.mnAttend || '').trim()) head.push(['참 석 자', mnPeopleLine(s.mnAttend)]);
    if (String(s.mnAbsent || '').trim()) head.push(['불 참 자', mnPeopleLine(s.mnAbsent)]);
    var q = mnQuorum(s);
    var open = '<div class="mn-open"><b>개회</b>　' + (q ? esc(q) + ' ' : '') + '의장이 ' + (q ? '성원을 확인하고 ' : '') + '개회를 선언하다' + (/^\d{1,2}:\d{2}$/.test(s.mnStart || '') ? ' (' + s.mnStart + ')' : '') + '.</div>';
    var ag = '';
    for (var i = 1; i <= mnAgN(s); i++) {
      var v = mnVote(s, i), x = b === 'board' && String(s['mnA' + i + 'X'] || '').trim();
      ag += '<div class="mn-ag"><div class="mn-ag-h">제' + i + '호 의안　' + (esc(s['mnA' + i + 'T']) || '&nbsp;') + '</div><table class="mn-ag-t"><tbody>' +
        '<tr><th>경과</th><td>' + (mnLines(s['mnA' + i + 'D']) || '&nbsp;') + '</td></tr>' +
        '<tr><th>결과</th><td class="mn-dec">' + (esc(v) || '&nbsp;') + '</td></tr>' +
        (x ? '<tr><th>반대</th><td>' + mnLines(s['mnA' + i + 'X']) + '</td></tr>' : '') +
        '</tbody></table></div>';
    }
    var etc = String(s.mnEtc || '').trim() ? '<div class="lg-sec">그 밖의 토의사항</div><div class="mn-box">' + mnLines(s.mnEtc) + '</div>' : '';
    var close = '<div class="mn-open"><b>폐회</b>　의장은 이상으로 회의의 목적 사항을 모두 마쳤으므로 폐회를 선언하다' + (/^\d{1,2}:\d{2}$/.test(s.mnEnd || '') ? ' (' + s.mnEnd + ')' : '') + '.</div>';
    var who = B.who || (mnSignList(s).length > 1 ? '의장과 아래 사람이 서명한다' : '의장이 서명한다');
    return '<div class="lg-page lg-compact lg-pc lg-minutes mn-res">' +
      '<div class="lg-title">' + B.t + '</div>' +
      '<table class="lg-terms"><tbody>' + lgRows(head) + '</tbody></table>' +
      open + '<div class="lg-sec">의안과 결과</div>' + ag + mnTodos(s) + etc + close +
      '<div class="lg-decl">위 의사의 경과와 결과를 명확히 하기 위하여 이 ' + (b === 'labor' || b === 'etc' ? '회의록' : '의사록') + '을 작성하고 ' + who + '.</div>' +
      '<div class="lg-date">' + (korDate(s.date) || '　　년　　월　　일') + '</div>' +
      mnSignTable(s) + '</div>';
  }
  function renderMinutes(state, cfg) {
    return (cfg.mnKind || 'general') === 'resolution' ? mnResolution(state) : mnGeneral(state);
  }
  // 경위 문서 (시말서·경위서·사유서·진술서·반성문) - cfg 플래그로 칸을 켜고 끈다
  // cfg: showCause(원인) · showAction(조치·영향) · showPledge(재발 방지 다짐) · labels(칸 제목) · decl(맺음 문구)
  // 12/03 진술서 도구 "사실확인서" 종류. 범용 공식 서식이 없어(법원·법률구조공단·경찰, 12/3 조사) 칸 근거는
  // 대법원 [민사] 증인진술서(생년월일·당사자와의 관계·직접 경험 여부), [가사] 부재사실확인서(인감증명서 또는 본인서명사실확인서 첨부),
  // 군형집행법 시행규칙 별지10 「사실확인서」(대상자·확인자 생년월일·주소·본인과의 관계·○○ 귀하). 원문 ~/notes/formda-factcheck/
  var FC_ATT = { seal: '인감증명서 1부', sign: '본인서명사실확인서 1부', idc: '신분증 사본 1부' };
  // 직접 입력한 첨부: 줄바꿈과 괄호 밖 쉼표(숫자 사이 쉼표 제외)로 나눈다. "관리비 영수증(1월, 2월) 2부"는 한 항목
  function fcSplit(t) {
    var out = [], cur = '', depth = 0;
    t = String(t || '');
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (c === '(' || c === '[') depth++;
      else if ((c === ')' || c === ']') && depth > 0) depth--;
      if (c === '\n' || (c === ',' && depth === 0 && !/\d/.test(t[i + 1] || ''))) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  // 중복 비교: 공백과 끝의 "1부·1통"을 떼고 본다(대법원 서식은 "1통")
  function fcKey(x) { return String(x).replace(/\s+/g, '').replace(/\d+(부|통)$/, ''); }
  function fcAttachList(s) {
    var a = String(s.fcAtt || '').split('|').filter(Boolean).map(function (k) { return FC_ATT[k]; }).filter(Boolean);
    fcSplit(s.attach).forEach(function (x) { if (!a.some(function (y) { return fcKey(y) === fcKey(x); })) a.push(x); });
    return a;
  }
  function fcSignMark(s, cfg) {
    var at = String(s.fcAtt || ''), seal = /seal/.test(at), sign = /sign/.test(at);
    if (seal || sign) return '<span class="np-sg">' + (seal && sign ? '(인감 날인 또는 서명)' : seal ? '(인감 날인)' : '(서명)') + '</span>';
    return cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="np-sg">(서명 또는 날인)</span>';
  }
  function renderFact(s, cfg) {
    var idv = String(s.fcId || '').trim();
    var rows = '<tr><td class="k">확인자 성명</td><td class="v">' + vOr(s.name) + '</td><td class="k">' + (idv ? '주민등록번호' : '생년월일') + '</td><td class="v">' + (idv ? esc(idv) : lgDate(s.dept)) + '</td></tr>' +
      '<tr><td class="k">주　소</td><td class="v" colspan="3">' + vOr(s.addr) + '</td></tr>' +
      '<tr><td class="k">연 락 처</td><td class="v">' + vOr(s.tel) + '</td><td class="k">대상자와의 관계</td><td class="v">' + vOr(s.position) + '</td></tr>';
    var tgt = String(s.fcTgtName || '').trim() || String(s.fcTgtBirth || '').trim()
      ? '<tr><td class="k">확인 대상</td><td class="v">' + vOr(s.fcTgtName) + '</td><td class="k">생년월일</td><td class="v">' + (String(s.fcTgtBirth || '').trim() ? lgDate(s.fcTgtBirth) : '&nbsp;') + '</td></tr>' : '';
    var use = '<tr><td class="k">용　도</td><td class="v">' + vOr(s.fcPurpose) + '</td><td class="k">제 출 처</td><td class="v">' + (s.recipient ? recvHTML(s.recipient, '귀중') : '&nbsp;') + '</td></tr>';
    var n = 0, sec = function (t, b) { n++; return '<div class="lg-sec">' + n + '. ' + t + '</div>' + b; }, box = function (v) { return '<div class="lg-content">' + (esc(v) || '&nbsp;') + '</div>'; };
    var att = fcAttachList(s), cause = String(s.cause || '').trim();
    return '<div class="lg-page lg-incident lg-fact">' +
      '<div class="lg-title">사 실 확 인 서</div>' +
      '<table class="lg-terms lg-inc-head"><tbody>' + rows + tgt + use + '</tbody></table>' +
      sec('확인 내용', box(s.content)) +
      (cause ? sec('직접 확인하지 못한 부분', box(s.cause)) : '') +
      (att.length ? '<div class="lg-sec">첨부</div><div class="lg-special">' + att.map(function (x, i) { return (i + 1) + '. ' + esc(x); }).join('\n') + '</div>' : '') +
      '<div class="lg-decl">' + (esc(s.lead) || (cause ? '위 내용은 사실대로 적었으며, 직접 확인하지 못한 부분은 따로 구분하여 적었습니다.' : '위 내용은 사실과 다름없음을 확인합니다.')) + '</div>' +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
      // 인감증명서·본인서명사실확인서를 붙이면 출력 뒤 직접 날인·서명해야 하므로(본인서명사실확인법 제2조·제13조) 올린 이미지는 찍지 않고 자리 표시만 둔다
      '<div class="lg-signline">확인자　<span class="lg-sign">' + vOr(s.name) + fcSignMark(s, cfg) + '</span></div>' +
    '</div>';
  }
  // ===== 12/09 사고경위서 종류 =====
  // 근거: 공공기관·보험사 사고경위서 26틀(~/notes/formda-accident/). 사고 유형은 체크 칸(6/26), 차량 정보는 차량 서식(법제처 42/44), 관련자 표는 차량·연구실형 서식
  var AC_TYPES = [['car', '교통·차량'], ['work', '작업·안전사고'], ['fac', '시설·물품 파손'], ['etc', '기타']];
  function acHead(s) {
    var t = AC_TYPES.map(function (x) { return '<span class="lg-acc-ck">' + (s.acType === x[0] ? '■' : '□') + ' ' + x[1] + '</span>'; }).join('');
    var rows = '<tr><td class="k">사고 유형</td><td class="v lg-acc-types" colspan="3">' + t + '</td></tr>';
    if (s.acType === 'car') rows += '<tr><td class="k">우리 차량</td><td class="v">' + vOr(s.acCar1) + '</td><td class="k">상대 차량</td><td class="v">' + vOr(s.acCar2) + '</td></tr>' +
      '<tr><td class="k">보험 접수</td><td class="v" colspan="3">' + vOr(s.acIns) + '</td></tr>';
    return rows;
  }
  function acPeople(s) {
    var rows = [1, 2, 3].filter(function (n) { return ['acR', 'acN', 'acC', 'acH'].some(function (k) { return String(s[k + n] || '').trim(); }); });
    if (!rows.length) return '';
    return '<table class="lg-sched-tbl lg-acc-ppl"><colgroup><col style="width:14%"><col style="width:16%"><col style="width:34%"><col style="width:36%"></colgroup>' +
      '<thead><tr><th>관련자</th><th>성명</th><th>소속·연락처</th><th>피해 정도</th></tr></thead><tbody>' +
      rows.map(function (n) { return '<tr><td>' + esc(s['acR' + n] || '') + '</td><td>' + esc(s['acN' + n] || '') + '</td><td>' + esc(s['acC' + n] || '') + '</td><td>' + esc(s['acH' + n] || '') + '</td></tr>'; }).join('') +
      '</tbody></table>';
  }
  // 본문: 공공 사고경위서 서식처럼 왼쪽 항목명·오른쪽 내용 표(칸이 많아 제목 줄을 따로 두면 A4를 넘는다)
  // 재발 방지 대책은 회사가 요구할 때만 적어 비우면 줄째 뺀다
  function acBody(s, L) {
    var row = function (k, v, cls) { return '<tr><td class="k">' + k + '</td><td class="v lg-acc-txt' + (cls || '') + '">' + (esc(v) || '&nbsp;') + '</td></tr>'; };
    return '<table class="lg-terms lg-acc-body"><tbody>' +
      row(esc(L.content || '사고 경위'), s.content, ' lg-acc-main') + row(esc(L.cause || '원인'), s.cause) + row('피해 내용', s.acDmg) + row(esc(L.action || '조치 및 결과'), s.action) +
      (String(s.acPrev || '').trim() ? row('재발 방지<br>대책', s.acPrev) : '') +
      '</tbody></table>' +
      // 첨부는 짧은 목록이라 남는 높이를 받지 않게 표를 따로 둔다
      (String(s.attach || '').trim() ? '<table class="lg-terms lg-acc-body lg-acc-att"><tbody>' + row('첨　부', s.attach) + '</tbody></table>' : '');
  }
  // ===== 12/22 연장보육 신청 사유서 종류 =====
  // 교육부 「2026년도 보육사업안내」 부록 [서식7호](개정 2020. 3. 1.) 칸·행·문구 그대로, 3쪽. 원문 ~/notes/formda-yeonjang/
  // 행마다 [왼쪽 분류 칸들(시작하는 칸만: 글, 행 수, 열 수)], 서류, 표시 칸(G 가구·F 부·M 모), 보장기간(p: 기간 기입, d: 출산예정일, 없으면 자격유지시)
  var YB_ETC = '■ (상기 서류 제출이 어려운 경우) 증빙자료 미제출 사유 기재 및 보완자료 제출';
  var YB_HOSP = '■ 의사진단서(1개월 이상 입원 필요), 장기요양인정서(재가급여인 경우만), 산정특례대상(중증질환, 희귀난치질환) 중 1부';
  var YB_ROWS = [
    { id: 'w1', pg: 1, c: [['취업', 8, 1], ['임금<br>근로<br>자', 3, 1], ['주<br>15<br>시간<br>이상<br>근로', 2, 1], ['4대<br>보험<br>가입<br>자', 1, 1]], cols: 'FM', chip: '임금근로(4대보험 가입)', doc: '■ 직장건강보험자격득실확인서, 고용보험피보험자격내역서, 국민연금 가입증명서(사업장 가입자) 중 1부' },
    { id: 'w2', pg: 1, c: [['4대<br>보험<br>미가<br>입자', 1, 1]], cols: 'FM', chip: '임금근로(4대보험 미가입)', doc: '■ 재직증명서, 근로계약서, 위촉(탁)계약서, 고용확인서 등 기타 재직을 증명할 수 있는 서류 중 1부<div class="i">- 신청인이 원하는 경우 소득세 납세사실증명, 원천징수영수증, 소득금액증명원, 급여명세서 중 1부 제출 가능</div><div class="i2">* 육아휴직 복직(예정)자의 경우 복직예정신고서</div>' },
    { id: 'w3', pg: 1, c: [['주15시간<br>미만근로', 1, 2]], cols: 'FM', chip: '주 15시간 미만 근로', doc: '■ 근로계약서, 고용확인서 등 연장보육 시간(16:00~19:30)에 근무하는 사실을 증명할 수 있는 서류 1부' },
    { id: 'w4', pg: 1, c: [['자영업자<br>(특수고용형태<br>종사자)', 1, 3]], cols: 'FM', chip: '자영업·특고', doc: '■ 사업자등록증명원과 다음의 서류 중 1부<div class="i">- 소득금액증명원, 부가가치세과세표준증명원</div><div class="i">- 부가가치세신고서(사업자 등록일자 1년 미만인 자)</div>' },
    { id: 'w5', pg: 1, c: [['농어업인', 1, 3]], cols: 'G', chip: '농어업인', doc: '■ 농업(어업)인 확인서, 농업(어업)경영체등록증명서, 선원승선신고사실확인서 중 1부' },
    { id: 'w6', pg: 1, c: [['예술인', 1, 3]], cols: 'FM', chip: '예술인', doc: '■ 예술활동증명확인서 1부' },
    { id: 'w7', pg: 1, c: [['무급가족종사자<br>(배우자에 한정)', 1, 3]], cols: 'FM', chip: '무급가족종사자', doc: '■ 가족관계증명서 및 증빙자료 미제출 사유 기재<div class="i2">* 필요시 보완자료 제출 가능</div>' },
    { id: 'w8', pg: 1, c: [['기타', 1, 3]], cols: 'FM', chip: '취업 기타', doc: YB_ETC },
    { id: 'j1', pg: 1, c: [['구직/<br>취업준비', 5, 1], ['일반', 4, 3]], cols: 'FM', p: 1, chip: '구직급여 수급', doc: '■ 구직급여수급자격증 1부' },
    { id: 'j2', pg: 1, c: [], cols: 'FM', p: 1, chip: '직업훈련·취업지원프로그램', doc: '■ (정부지원)직업능력개발 훈련 수강증*, 각종 취업지원프로그램 참여확인서 중 1부<div class="i2">*<u>국민 평생 직업능력 개발법상</u> 고용노동부지정훈련시설 여부 명시</div>' },
    { id: 'j3', pg: 1, c: [], cols: 'FM', p: 1, chip: '구직등록', doc: '■ 구직등록확인증 1부' },
    { id: 'j4', pg: 1, c: [], cols: 'FM', p: 1, chip: '채용시험·자격시험·학원', doc: '■ 구직･취업준비를 위해 지속적으로 활동 중인 사실을 증명하기 위한 다음의 서류 중 1부<div class="i">- 공무원･공공기관･민간회사의 채용시험 접수증(응시표)･면접확인서</div><div class="i">- 「자격기본법」에 따른 국가자격시험의 접수증(응시표)</div><div class="i">- 구직･취업준비를 위한 「학원의 설립･운영 및 과외교습에 관한 법률」에 따른 학원 또는 교습소의 수강증</div>' },
    { id: 'j5', pg: 1, c: [['기타', 1, 3]], cols: 'FM', p: 1, chip: '구직 기타', doc: YB_ETC },
    { id: 'c1', pg: 2, c: [['돌봄<br>필요', 15, 1], ['장애', 2, 1], ['아동의<br>부모', 1, 2]], cols: 'G', chip: '부모 장애', doc: '■ 장애인등록증' },
    { id: 'c2', pg: 2, c: [['아동,<br>아동의<br>형제자매', 1, 2]], cols: 'G', chip: '아동·형제자매 장애', doc: '■ 장애인등록증, 의사진단서(5세 이하), 특수교육대상자 진단평가결과통지서(8세 이하) 중 1부' },
    { id: 'c3', pg: 2, c: [['다자녀', 1, 3]], cols: 'G', chip: '다자녀', doc: '■ 가족관계증명서(두자녀 이상) 1부' },
    { id: 'c4', pg: 2, c: [['임신', 1, 3]], cols: 'G', d: 1, chip: '임신', doc: '■ 임신진단서 등 임신을 증명할 수 있는 서류(출산예정일 명시)<div class="i2">* 임신 전체 기간 인정</div>' },
    { id: 'c5', pg: 2, c: [['유산', 1, 3]], cols: 'G', d: 1, chip: '유산', doc: '■ 임신진단서 등 임신을 증명할 수 있는 서류(출산예정일 명시)<br>■ 진단서 등 유산을 증명할 수 있는 서류' },
    { id: 'c6', pg: 2, c: [['한<br>부모<br>가구', 3, 1], ['법정', 1, 2]], cols: 'G', chip: '한부모(법정)', doc: '■ 한부모가족증명서' },
    { id: 'c7', pg: 2, c: [['비법정', 1, 2]], cols: 'G', chip: '한부모(비법정)', doc: '■ 가족관계증명서 1부' },
    { id: 'c8', pg: 2, c: [['기타<br>(사실상)', 1, 2]], cols: 'G', chip: '사실상 한부모', doc: YB_ETC },
    { id: 'c9', pg: 2, c: [['조손<br>가정', 2, 1], ['일반', 1, 2]], cols: 'G', chip: '조손가정', doc: '■ 가족관계증명서 1부' },
    { id: 'c10', pg: 2, c: [['기타<br>(사실상)', 1, 2]], cols: 'G', chip: '사실상 조손', doc: YB_ETC },
    { id: 'c11', pg: 2, c: [['입원<br>･<br>간병', 2, 1], ['아동의<br>형제자매,<br>조부모', 1, 2]], cols: 'FM', p: 1, chip: '형제자매·조부모 입원·간병', doc: YB_HOSP },
    { id: 'c12', pg: 2, c: [['부모', 1, 2]], cols: 'G', p: 1, chip: '부모 입원', doc: YB_HOSP },
    { id: 'c13', pg: 2, c: [['학업', 2, 1], ['재학', 1, 2]], cols: 'FM', chip: '재학', doc: '■ 대학, 대학원 등 재학증명서(방통대, 사이버대 인정 가능)' },
    { id: 'c14', pg: 2, c: [['학위과정', 1, 2]], cols: 'FM', chip: '학위과정(논문심사)', doc: '■ 논문심사의뢰서 1부(접수번호･일자 기재 필요)' },
    { id: 'c15', pg: 2, c: [['장기부재', 1, 3]], cols: 'G', p: 1, chip: '장기부재(군입대·교정시설)', doc: '■ (군입대, 교정시설 입소 등 부･모의 장기부재) 복무확인서, 입영사실확인서, 재소증명원 중 1부' },
    { id: 'x1', pg: 2, c: [['저소득층', 1, 4]], cols: 'G', chip: '저소득층', doc: '■ 생계급여 또는 의료급여 수급자 증명서 1부' },
    { id: 'x2', pg: 2, c: [['다문화가정', 1, 4]], cols: 'G', chip: '다문화가정', doc: '■ (결혼이민자 또는 귀화자와 대한민국 국민으로 이루어진 가족) 주민등록등본, 기본증명서, 외국인등록증 중 1부' },
    { id: 'x3', pg: 3, c: [['기타', 1, 4]], cols: 'GFM', chip: '기타', doc: YB_ETC },
  ];
  function ybSel(s, col) { return String(s['yb' + col] || '').split('|').filter(Boolean); }
  // 출산예정일이 속하는 달의 말일
  function ybMonthEnd(v) { var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(v || '')); if (!m) return ''; var d = new Date(Number(m[1]), Number(m[2]), 0); return m[1] + '. ' + Number(m[2]) + '. ' + d.getDate() + '.'; }
  function ybPer(s, r, on) {
    if (r.d) { var me = on ? ybMonthEnd(s.ybDue) : ''; return me ? '<span class="yb-pv">~ ' + me + '</span><span class="yb-pn">(출산예정일이 속하는 달의 말일)</span>' : '<i>(기간 기입 )출산 예정일이 속하는 달의 말일</i>'; }
    if (r.p) { var v = on ? String(s['ybP' + r.id] || '').trim() : ''; return v ? '<span class="yb-pv">' + esc(v) + '</span>' : '<i>(기간 기입)</i>'; }
    return '자격유지시';
  }
  function ybRow(s, r, sel) {
    var on = false, box = function (col) {
      if (r.cols.indexOf(col) < 0) return '<td class="yb-b"></td>';
      var hit = sel[col].indexOf(r.id) >= 0; if (hit) on = true;
      return '<td class="yb-b">' + (hit ? '☑' : '□') + '</td>';
    };
    var boxes = box('G') + box('F') + box('M');
    return '<tr>' + r.c.map(function (x) { return '<td class="k"' + (x[1] > 1 ? ' rowspan="' + x[1] + '"' : '') + (x[2] > 1 ? ' colspan="' + x[2] + '"' : '') + '>' + x[0] + '</td>'; }).join('') +
      '<td class="yb-d">' + r.doc + '</td>' + boxes + '<td class="yb-p">' + ybPer(s, r, on) + '</td></tr>';
  }
  function ybTable(s, pg, head) {
    var sel = { G: ybSel(s, 'G'), F: ybSel(s, 'F'), M: ybSel(s, 'M') };
    return '<table class="yb-tbl yb-list"><colgroup><col style="width:5.5%"><col style="width:5.5%"><col style="width:5.5%"><col style="width:6.5%"><col><col style="width:5.5%"><col style="width:5.5%"><col style="width:5.5%"><col style="width:11%"></colgroup><tbody>' +
      (head ? '<tr class="yb-hd"><td colspan="5" class="l"><b>연장보육 필요 사유별 제출 서류</b>(제출하는 모든 서류 항목에 ☑ 표기)<div class="yb-hs">※ <u>밑줄이 있는 서류</u>는 <b>시스템으로 담당 공무원이 확인가능</b>하므로 <b>별도 제출하지 않으셔도 됩니다.</b></div></td><td>가구</td><td>부</td><td>모</td><td>보장기간</td></tr>' : '') +
      YB_ROWS.filter(function (r) { return r.pg === pg; }).map(function (r) { return ybRow(s, r, sel); }).join('') +
      '</tbody></table>';
  }
  function renderExtCare(s, cfg, opts) {
    var v = function (x) { return esc(String(x == null ? '' : x).trim()); };
    var bd = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')) ? korDate(x) : v(x); };
    var agent = s.ybWho === 'agent', signer = agent ? v(s.ybAgName) : v(s.name), rel = agent ? v(s.ybAgRel) : '';
    var dt = s.date ? korDate(s.date) : '<span class="yb-dt">년<span class="g"></span>월<span class="g"></span>일</span>';
    var sign = function (tail) {
      return '<div class="yb-date">' + dt + '</div>' +
        '<div class="yb-sign"><span class="l">신청인(대리 신청인) :</span><b class="n">' + signer + '</b>' + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="t">(' + tail + ')</span>') + '</div>' +
        '<div class="yb-sign"><span class="l">신청인과의 관계 :</span><b class="n">' + rel + '</b><span class="t">(대리 신청의 경우)</span></div>';
    };
    var no = String(s.ybNo || '').split('|'), ck = function (k) { return no.indexOf(k) >= 0 ? '☑' : '□'; };
    var nt = function (k, f) { return no.indexOf(k) >= 0 && String(s[f] || '').trim() ? v(s[f]) : '<span class="yb-gap"></span>'; };   // 비면 원문처럼 손으로 적을 빈칸
    var p1 = '<div class="lg-page yb-page">' +
      '<div class="yb-form">[서식7호] (개정 2020. 3. 1.)</div>' +
      '<table class="yb-tbl yb-top"><colgroup><col style="width:11%"><col style="width:11%"><col style="width:36%"><col style="width:11%"><col></colgroup><tbody>' +
        '<tr><td colspan="5" class="yb-title">연장보육 신청 사유서</td></tr>' +
        '<tr><td class="k" rowspan="4">신청인</td><td class="k">성　　명</td><td>' + v(s.name) + '</td><td class="k">생년월일</td><td>' + bd(s.dept) + '</td></tr>' +
        '<tr><td class="k" rowspan="2">아동과의<br>관계</td><td rowspan="2">' + v(s.ybRel) + '</td><td class="k" rowspan="2">연락처</td><td>(집전화) ' + v(s.ybHome) + '</td></tr>' +
        '<tr><td>(휴대전화) ' + v(s.tel) + '</td></tr>' +
        '<tr><td class="k">주　　소</td><td colspan="3">' + v(s.addr) + '</td></tr>' +
        '<tr><td class="k">아 동 Ⅰ</td><td class="k">성　　명</td><td>' + v(s.ybC1Name) + '</td><td class="k">생년월일</td><td>' + bd(s.ybC1Birth) + '</td></tr>' +
        '<tr><td class="k">아 동 Ⅱ</td><td class="k">성　　명</td><td>' + v(s.ybC2Name) + '</td><td class="k">생년월일</td><td>' + bd(s.ybC2Birth) + '</td></tr>' +
      '</tbody></table>' +
      ybTable(s, 1, true) +
    '</div>';
    if (opts && opts.single) return [p1];
    var p2 = '<div class="lg-page yb-page yb-p2">' + ybTable(s, 2) + '</div>';
    var p3 = '<div class="lg-page yb-page yb-p3">' + ybTable(s, 3) +
      '<div class="yb-no">' +
        '<div><b>※ 증빙자료 미제출 사유</b> (해당 항목에 ☑ 표기)</div>' +
        '<div class="o">' + ck('deny') + ' 사업장 또는 관계기관에서 증빙서류의 발급을 거부한 경우 (발급거부기관 : <span class="yb-nv">' + nt('deny', 'ybNoDeny') + '</span>)</div>' +
        '<div class="o">' + ck('none') + ' 연장보육 필요 사유를 증명할 수 있는 방법이 없는 경우(<span class="yb-nv">' + nt('none', 'ybNoNone') + '</span>)</div>' +
        '<div class="o">' + ck('etc') + ' 그 밖에 증빙자료를 제출할 수 없었던 사유 (<i>사유 기재 필요</i> <span class="yb-nv">' + nt('etc', 'ybNoEtc') + '</span>)</div>' +
        '<div class="n">* (보완자료) 증빙자료 미제출 시 지자체 담당자는 신청인에게 연장보육 사유의 심사･판정에 필요하다고 판단하는 보완자료의 제출을 요청할 수 있습니다.</div>' +
        '<div class="n">* (주의사항) 신청서의 허위 기재 등 거짓이나 부정한 방법으로 보육료 및 보조금을 지원받거나 타인으로 하여금 지원을 받게 한 경우 「영유아보육법」에 따라 환수처분 및 형사처벌의 대상이 될 수 있습니다.</div>' +
      '</div>' +
      '<div class="yb-decl">위와 같은 사유로 연장반 자격을 신청하며, 관련된 증빙서류 및 보완자료를 제출함을 확인합니다.</div>' +
      sign('서명 또는 인') +
      '<div class="yb-nh">유 의 사 항</div>' +
      '<ol class="yb-notes">' +
        '<li>연장보육 서비스를 이용하고자 하는 경우에는 해당 사유에 대한 증빙 서류를 제출하셔야 하며, 특별한 사정없이 제출하지 않는 경우에는 ｢영유아보육법｣ 제34조의5에 의하여 신청이 각하되거나 지원결정이 취소･중지 또는 변경될 수 있습니다.</li>' +
        '<li>연장보육 필요 사유에 중복하여 해당되는 경우(예: 맞벌이+다자녀+장애 등 여러 요건을 동시 충족)에는 해당하는 자격확인에 필요한 증빙서류를 모두 제출하셔야 합니다. 이 경우 하나의 사유의 보장기간이 만료되면 다른 사유로 연장보육 필요 사유의 인정이 유지하실 수 있습니다.</li>' +
        '<li>연장보육을 신청하였더라도 지자체 자격확인 결과에 따라 기본보육이 제공될 수 있습니다. 또한 지자체 자격확인 과정에서 신청인이 제출한 증빙서류가 부적합한 자료라고 판단되는 경우에는 추가로 자료 제출을 요구할 수 있으며, 정당한 이유 없이 제출을 거부할 경우 신청이 각하되거나 기본보육 지원으로 결정될 수 있습니다.</li>' +
        '<li>연장보육 필요 사유가 인정된 이후, 그 사유에 변동이 생겨 더 이상 연장보육 필요가 인정되지 않게 된 경우에는 그 사실을 읍･면･동 주민센터에 알려야 하며, 그에 따른 변경 신청을 해야 합니다.</li>' +
        '<li>연장보육 필요의 인정 사유 변동에도 불구하고 변경사실을 신고하지 않거나 허위로 자격을 발급 받는 등 거짓이나 그 밖의 부정한 방법으로 보육료를 지원받거나 타인으로 하여금 지원을 받게 한 자는 영유아보육법 제54조에 의해 1년 이하의 징역 또는 1천만원 이하의 벌금에 처해질 수 있습니다.</li>' +
        '<li>4대보험 가입증명서, 재직증명서, 의사진단서 등의 공･사문서를 위･변조하고 부정행사하는 경우 공문서 위･변조는 형법 제225조에 따라 10년 이하의 징역에, 사문서 위조는 형법 제231조에 따라 5년 이하의 징역 또는 1천만원 이하의 벌금에 처해질 수 있습니다.</li>' +
      '</ol>' +
      '<div class="yb-decl">본인(대리신청인 포함)은 유의사항에 대하여 확인하고 담당공무원으로부터 충분히 안내받았음을 확인합니다.</div>' +
      sign('서명 또는 날인') +
      '<div class="yb-staff">* 업무담당자는 공적자료로 조회가 가능한 서류(밑줄이 있는 서류)를 신청자에게 요청하지 않도록 주의하시기 바라며, 신청자가 서류 구비의 어려움으로 신청을 포기하지 않도록 상담을 통하여 필요 서류를 최소화해야 합니다.</div>' +
    '</div>';
    return [p1, p2, p3];
  }
  // ===== 12/22 무상거주 사실확인서 종류 =====
  // 국민건강보험공단 [별첨 9] 무상거주사실확인서(서식자료실 articleNo=130637) 칸·순서·문구 그대로. 고른 관계·동의 칸은 서식 안내대로 √ 표시
  var FL_REL = [['parent', '부모'], ['child', '자녀'], ['sib', '형제'], ['spouse', '배우자'], ['kin', '친척']], FL_REL2 = [['friend', '친구'], ['emp', '고용'], ['etc', '기타']];
  function flBranch(v) { var b = String(v || '').trim().replace(/\s*지사장?\s*$/, ''); return b ? esc(b) : '○○'; }
  function renderFreeLive(s, cfg) {
    var ck = function (on) { return '<span class="fl-ck">' + (on ? '☑' : '□') + '</span>'; };
    var etc = esc(String(s.flRelEtc || '').trim());
    var rel1 = FL_REL.map(function (x) { return ck(s.flRel === x[0]) + ' ' + x[1]; }).join(' ') + ' (' + (s.flRel === 'kin' && etc ? etc : '<span class="fl-gap"></span>') + ')';
    var rel2 = FL_REL2.map(function (x) { return ck(s.flRel === x[0]) + ' ' + x[1] + (x[0] === 'etc' ? '(' + (s.flRel === 'etc' && etc ? etc : '<span class="fl-gap"></span>') + ')' : ''); }).join(' ');
    var d = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? korDate(v) : '　　　년　　월　　일'; };
    var sign = cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="fl-sg">(서명 또는 인)</span>';
    var owner = s.flCType !== 'tenant';
    return '<div class="lg-page lg-incident fl-page">' +
      '<div class="fl-attach">[별첨 9]</div>' +
      '<div class="fl-title"><span>무상거주사실확인서</span></div>' +
      '<div class="fl-h">❑ 무상거주자 인적사항</div>' +
      '<table class="fl-tbl"><colgroup><col style="width:20%"><col style="width:30%"><col style="width:16%"><col style="width:34%"></colgroup><tbody>' +
        '<tr><td class="k">증번호(납부자번호)</td><td>' + vOr(s.flNo) + '</td><td class="k">성　　명</td><td>' + vOr(s.name) + '</td></tr>' +
        '<tr><td class="k">생년월일</td><td>' + lgDate(s.dept) + '</td><td class="k">연 락 처</td><td>' + vOr(s.tel) + '</td></tr>' +
      '</tbody></table>' +
      '<table class="fl-tbl"><colgroup><col style="width:20%"><col></colgroup><tbody>' +
        '<tr><td class="k">주　　소</td><td>' + vOr(s.addr) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="fl-h">❑ 거주기간 및 무상거주 사유<span class="fl-hs">(□ : 해당 칸에\'√\'표기)</span></div>' +
      '<table class="fl-tbl"><colgroup><col style="width:22%"><col></colgroup><tbody>' +
        '<tr><td class="k">무 상 거 주 기 간</td><td class="c">' + d(s.flFrom) + '　~　' + d(s.flTo) + '</td></tr>' +
      '</tbody></table>' +
      '<table class="fl-tbl"><colgroup><col style="width:14%"><col style="width:14%"><col></colgroup><tbody>' +
        '<tr><td class="k" rowspan="2">무상거주<br>사　유<br>(관　계)</td><td class="k">친ㆍ인척</td><td>' + rel1 + '</td></tr>' +
        '<tr><td class="k">기　타</td><td>' + rel2 + '</td></tr>' +
      '</tbody></table>' +
      '<table class="fl-tbl fl-cfm"><colgroup><col style="width:14%"><col style="width:14%"><col></colgroup><tbody>' +
        '<tr><td class="k" rowspan="2">□방문여부<br><br>무상대여<br>확 인 자</td><td class="k">건물소유자<br>또는<br>전월세 계약자</td><td class="fl-lines">' +
          '<div><span class="fl-l">성　　　명 :</span> <b class="fl-v">' + esc(s.flCName || '') + '</b><span class="fl-sg r">(서명 또는 인)</span></div>' +
          '<div><span class="fl-l">생년월일(거주자와의관계) :</span> <span class="fl-v">' + (/^\d{4}-\d{2}-\d{2}$/.test(String(s.flCBirth || '')) ? korDate(s.flCBirth) : esc(s.flCBirth || '')) + '</span><span class="r">(관계 : ' + (esc(s.flCRel || '') || '<span class="fl-gap s"></span>') + ')</span></div>' +
          '<div><span class="fl-l">전 화 번 호 :</span> <span class="fl-v">' + esc(s.flCTel || '') + '</span></div>' +
        '</td></tr>' +
        '<tr><td class="k">무상거주 사유</td><td>' + vOr(s.flReason) + '</td></tr>' +
      '</tbody></table>' +
      '<p class="fl-decl">위와 같이 무상거주 사실을 신고하며, 향후 신고 사실과 다름이 확인될 경우 무상거주 사유로 조정(감액)받은 보험료를 다시 적용함에 이의 없음을 확인합니다.</p>' +
      '<div class="fl-date">' + (s.date ? korDate(s.date) : '20　　년　　월　　일') + '</div>' +
      '<div class="fl-sign">신청인　<b>' + vOr(s.name) + '</b>　' + sign + '</div>' +
      '<div class="fl-to">국민건강보험공단 ' + flBranch(s.flBranch) + '지사장 귀하</div>' +
      '<div class="fl-box"><div class="fl-bh">※ 제출서류</div>' +
        '<div>① 무상거주사실확인서〔공단 홈페이지(www.nhis.or.kr) 서식 자료실 및 지사 비치〕</div>' +
        '<div class="i">- 건물 소유자나 전월세 계약자의 확인(서명 또는 인)을 반드시 받아야 함</div>' +
        '<div>② 건축물관리대장, 등기부등본 등 (공단 전산상 확인 될 경우 전산화면 출력)</div>' +
        '<div class="i">- 무상대여 확인자가 건물 소유주일 경우 건물소유자 확인용으로 무상거주자의 주소와 반드시 일치해야 함</div>' +
        '<div class="i">- 공부상 서류 제출이 어려울시 아래 건물 소유자의 행정정보공동이용 사전동의서 작성</div>' +
        '<div class="fl-agree">본인은 위 사무의 처리를 위하여 「전자정부법」 제36조에 따라 행정정보(<b>건축물관리대장, 건물등기부등본</b>)의 공동이용을 통해 이용기관의 업무처리담당자가 전자적으로 본인의 구비서류를 확인하는 것에 동의합니다(구비서류 정보는 해당 사무 이외의 용도로 사용될 수 없으며, 만약 전자적 확인에 대하여 본인이 동의하지 아니하는 경우에는 본인의 선택에 따라 서류로 제출할 수 있음).　' +
          '<b>' + ck(s.flAgree === 'yes') + '동의　' + ck(s.flAgree === 'no') + '부동의</b>　건물주 성명 : <b>' + (owner && s.flAgree ? esc(s.flCName || '') : '') + '</b><span class="fl-gap"></span>(서명 또는 인)</div>' +
        '<div>③ 대여자의 신분증사본</div>' +
        '<div class="i">- 사실 확인을 위한 유선통화가 이루어질 수 있음.</div>' +
        '<div>④ 전월세계약서(확정일자 필수)</div>' +
        '<div class="i">- 무상대여 확인자가 전월세 계약자일 경우 임차권자 확인용</div>' +
        '<div class="i">- 무상거주자의 주소와 반드시 일치해야 함.</div>' +
        '<div>⑤ 무상 대여자가 법인 또는 단체의 경우 사업자등록증(공단 전산상 확인 될 경우 전산화면 출력)</div>' +
        '<div>⑥ 가족관계증명서, 혼인관계증명서(상세) (무상 대여자 관계확인 등 필요 시)</div>' +
      '</div>' +
    '</div>';
  }
  // ===== 12/24 명도확인서(법원 경매 배당용) 종류 =====
  // 법원 단일 서식 없음(전자소송 양식모음 "명도" 0건). 수원지법 민원 답변(사건번호·부동산 표시·명도 사실·매수인 인감 날인·인감증명서)과 서식사전 공통 칸.
  // 매수인 인감은 출력 뒤 직접 찍으므로 도장 이미지는 쓰지 않고 자리 표시만 둔다
  function renderMyeongdo(s, cfg) {
    var t = function (v) { return String(v == null ? '' : v).trim(); };
    var joint = s.myJoint === 'on';   // 공동 매수인을 켜면 칸이 비어도 손으로 적을 날인 자리를 둔다
    var tn = t(s.myTnName), day = /^\d{4}-\d{2}-\d{2}$/.test(t(s.myDay)) ? korDate(s.myDay) : '';
    var tnAddr = t(s.myTnAddr) || t(s.myProp);
    var head = '<table class="lg-terms lg-inc-head"><tbody>' +
      '<tr><td class="k">사 건 번 호</td><td class="v" colspan="3">' + vOr(s.myCase) + '</td></tr>' +
      '<tr><td class="k">부동산의 표시</td><td class="v" colspan="3">' + vOr(s.myProp) + '</td></tr>' +
      '<tr><td class="k">임 차 인</td><td class="v">' + vOr(s.myTnName) + '</td><td class="k">명 도 일</td><td class="v">' + (day || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">임차인 주소</td><td class="v" colspan="3">' + (tnAddr ? esc(tnAddr) : '&nbsp;') + '</td></tr>' +
      '</tbody></table>';
    var body = '위 사건에서 임차인 ' + (tn ? esc(jo(tn, '는')) : '<span class="my-gap"></span>은(는)') + ' 위 부동산을 ' + (day ? day + '에 ' : '') + '매수인에게 명도(인도)하였음을 확인합니다.';
    var ex = s.myExtra === 'on' ? [['넘겨받은 열쇠 등', t(s.myKey)], ['남은 물건', t(s.myLeft)], ['관리비·공과금 정산 기준일', /^\d{4}-\d{2}-\d{2}$/.test(t(s.myBill)) ? korDate(s.myBill) : t(s.myBill)]].filter(function (x) { return x[1]; }) : [];
    var exHTML = ex.length ? '<div class="lg-sec">인도 내용</div><table class="lg-terms my-ex"><tbody>' + ex.map(function (x) { return '<tr><td class="k">' + x[0] + '</td><td class="v">' + esc(x[1]) + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var buyer = function (label, name, addr, tel) {
      return '<div class="my-buyer"><div class="lg-signline">' + label + '　<span class="lg-sign">' + vOr(name) + '<span class="my-sg">(인감)</span></span></div>' +
        '<div class="my-sub">주소 ' + (t(addr) ? esc(t(addr)) : '<span class="my-gap l"></span>') + (t(tel) ? '　연락처 ' + esc(t(tel)) : '') + '</div></div>';
    };
    var court = t(s.myCourt).replace(/\s*귀중\s*$/, '');
    return '<div class="lg-page lg-incident lg-myd">' +
      '<div class="lg-title">명 도 확 인 서</div>' +
      head +
      '<div class="my-body">' + body + '</div>' +
      exHTML +
      '<div class="lg-sec">첨부</div><div class="lg-special">1. 매수인 인감증명서 ' + (joint ? '각 1통' : '1통') + '</div>' +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
      buyer(joint ? '매수인 1' : '매수인', s.name, s.addr, s.tel) +
      (joint ? buyer('매수인 2', s.myB2Name, s.myB2Addr, s.myB2Tel) : '') +
      '<div class="my-to">' + (court ? esc(court) : '○○지방법원') + ' 귀중</div>' +
    '</div>';
  }
  function renderIncident(state, cfg) {
    var s = state;
    if (cfg.flKind) return renderFreeLive(s, cfg);
    if (cfg.myKind) return renderMyeongdo(s, cfg);
    if (cfg.factKind) return renderFact(s, cfg);
    var L = cfg.labels || {}, acc = !!cfg.accKind;
    // 작성자·제출처·발생 일시를 4열 표 하나로 모아 본문(경위·원인·다짐) 공간을 확보한다
    // 진술서: labels.dept·position으로 머리 칸 이름을 바꾸고(생년월일·사건과의 관계), showAddr면 주소 줄을 넣는다
    var head = '<table class="lg-terms lg-inc-head"><tbody>' +
      '<tr><td class="k">' + esc(L.dept || '소　속') + '</td><td class="v">' + (L.dept === '생년월일' ? lgDate(s.dept) : vOr(s.dept)) + '</td><td class="k">' + esc(L.position || '직　위') + '</td><td class="v">' + vOr(s.position) + '</td></tr>' +
      '<tr><td class="k">성　명</td><td class="v">' + vOr(s.name) + '</td><td class="k">연 락 처</td><td class="v">' + vOr(s.tel) + '</td></tr>' +
      (cfg.showAddr ? '<tr><td class="k">주　소</td><td class="v" colspan="3">' + vOr(s.addr) + '</td></tr>' : '') +
      '<tr><td class="k">' + esc(L.when || '발생 일시') + '</td><td class="v">' + lgDate(s.incDate) + '</td><td class="k">' + esc(L.place || '발생 장소') + '</td><td class="v">' + vOr(s.place) + '</td></tr>' +
      (acc ? acHead(s) : '') +
      '<tr><td class="k">제 출 처</td><td class="v" colspan="3">' + (s.recipient ? recvHTML(s.recipient, '귀하') : '&nbsp;') + '</td></tr>' +
      '</tbody></table>';
    var n = 0;
    function sec(title, body) { n++; return '<div class="lg-sec">' + n + '. ' + title + '</div>' + body; }
    function box(v) { return '<div class="lg-content">' + (esc(v) || '&nbsp;') + '</div>'; }
    return '<div class="lg-page lg-incident' + (acc ? ' lg-acc' : '') + '">' +
      '<div class="lg-title">' + esc(cfg.docTitle) + '</div>' +
      head +
      (acc ? acPeople(s) + acBody(s, L) : sec(L.content || '경위', box(s.content)) +
      // causeOptional: 진술서의 "직접 확인하지 못한 부분"처럼 비우면 항목째 뺀다
      (cfg.showCause && (!cfg.causeOptional || s.cause) ? sec(L.cause || '원인', box(s.cause)) : '') +
      (cfg.showAction ? sec(L.action || '조치 및 영향', box(s.action)) : '') +
      // 다짐은 쓰지 않을 권리가 있어(대법원 2009두6605) 비우면 항목째 뺀다
      (cfg.showPledge && s.pledge ? sec(L.pledge || '재발 방지 다짐', box(s.pledge)) : '') +
      (s.attach ? '<div class="lg-sec">첨부</div><div class="lg-special">' + esc(s.attach) + '</div>' : '')) +
      '<div class="lg-decl">' + (esc(s.lead) || esc((cfg.causeOptional && s.cause && cfg.declWithCause) || cfg.decl || '위와 같이 제출합니다.')) + '</div>' +
      '<div class="lg-date">' + korDate(s.date) + '</div>' +
      // 사고경위서 확인자 서명란은 작성자와 한 줄에 둔다(한 장 안에 칸을 더 남기려고)
      (acc && s.acChk === 'on'
        ? '<div class="lg-signrow lg-acc-chk"><div class="lg-signcell">확인자　<span class="lg-sign">' + (String(s.acChkName || '').trim() ? esc(s.acChkName) : '<span class="lg-acc-blank"></span>') + '<span class="np-sg">(서명)</span></span></div>' +
          '<div class="lg-signcell">' + esc(cfg.signLabel || '작성자') + '　<span class="lg-sign">' + vOr(s.name) + sealHTML(s, cfg) + '</span></div></div>'
        : '<div class="lg-signline">' + esc(cfg.signLabel || '작성자') + '　<span class="lg-sign">' + vOr(s.name) + sealHTML(s, cfg) + '</span></div>') +
    '</div>';
  }
  // ===== 12/03 처벌불원서·고소취하서(고소취소장) =====
  // 구조 기준: 경찰민원24 [수사] 고소취소장(사건 → 고소인·피고소인 → "어떤 사유로 … 처벌을 원하지 않으므로 고소 내용 전체를 취소" → 경찰서장 귀하),
  // 법원 전자소송 [형사] 고소취하서(사건·피고인 → "원만히 합의하였으므로 고소를 모두 취하" → 고소인 서명·연락 전화 → 제출자·관계·생년월일·신분확인 → 법원 귀중).
  // "처벌불원서"라는 이름의 서식 파일은 없다(경찰·공소청·법원, 12/2 확인. 전자소송은 '고소취하서/처벌불원서' 제출 항목) → 같은 틀에 처벌불원 문장.
  // 제출처: 경찰서(형소법 237조 2026.10.2. 개정) / 송치 후 공소청(공소청사건사무규칙 9조③ 단서) / 기소 후 법원.
  function npJosa(w, a, b) {   // 받침 있으면 a, 없으면 b (한글 아니면 a(b) 꼴)
    var t = String(w || '').trim(); var c = t.charCodeAt(t.length - 1);
    if (!(c >= 0xAC00 && c <= 0xD7A3)) return a + '(' + b + ')';
    return (c - 0xAC00) % 28 ? a : b;
  }
  function npRoles(s, cfg) {
    var court = s.npTo === 'court', wd = cfg.npKind === 'withdraw';
    return { vc: wd ? '고소인' : '피해자', of: court ? '피고인' : (wd ? '피고소인' : '피의자'), court: court, wd: wd };
  }
  function npTitle(s, cfg) {
    if (cfg.npKind !== 'withdraw') return '처벌불원서';
    return s.npTo === 'court' ? '고소취하서' : '고소취소장';
  }
  // 사유: 'agree' 합의 · 'paid' 배상 · 'apology' 사과 · 'none' 사유 안 적음. end 'so' = ~하였으므로, 'a' = ~하여(경찰 서식 "변제 받아서")
  function npReason(key, who, end) {
    var w = who ? who + ' ' : '';
    var from = who ? who + roJosa(who) + '부터 ' : '';
    if (key === 'paid') return from + '피해를 모두 배상받' + (end === 'a' ? '아' : '았으므로');
    if (key === 'apology') return from + '진심 어린 사과를 받' + (end === 'a' ? '아' : '았으므로');
    if (key === 'none') return '';
    return (who ? w.trim() + npJosa(who, '과', '와') + ' ' : '') + '원만히 합의하' + (end === 'a' ? '여' : '였으므로');
  }
  function npBodyText(s, cfg) {
    var r = npRoles(s, cfg), name = String(s.ofName || '').trim();
    var ofN = r.of + (name ? ' ' + name : ''), key = s.npReason || 'agree';
    if (!r.wd) {
      var rs = npReason(key, ofN, 'so');
      return '위 사건에 관하여 피해자는 ' + (rs ? rs + ' ' + r.of + '에 대한' : ofN + '에 대한') + ' 처벌을 원하지 않습니다.\n이 의사는 누구의 강요도 없이 피해자 본인의 뜻에 따른 것입니다.';
    }
    if (r.court) {
      var rc = npReason(key, ofN, 'so');
      return '위 사건에 관하여 고소인은 ' + (rc ? rc + ' ' : '') + '고소를 모두 취하합니다.';
    }
    var crime = String(s.npCrime || '').trim(), ag = s.npTo === 'police' ? String(s.npAgency || '').trim() : '';
    var ra = npReason(key, '', 'a');
    var who = name ? r.of + ' ' + name + npJosa(name, '을', '를') : r.of + npJosa(r.of, '을', '를');
    return '위 고소인은 ' + who + ' ' + (crime ? crime + ' 혐의로 ' : '') + (ag ? ag + '에 ' : '') + '고소한 사실이 있는데, ' +
      (ra ? ra + ' ' : '') + r.of + '에 대한 처벌을 원하지 않으므로 고소 내용 전체를 취소합니다.';
  }
  // 받는 곳: 경찰서는 서식대로 "○○경찰서장 귀하", 공소청·법원은 "○○ 귀중"
  function npRecv(s) {
    var ag = String(s.npAgency || '').trim();
    if (!ag) return s.npTo === 'court' ? '○○지방법원 귀중' : s.npTo === 'spo' ? '○○지방공소청 귀중' : '○○경찰서장 귀하';
    if (s.npTo === 'police' || !s.npTo) return /경찰서$/.test(ag) ? ag + '장 귀하' : ag + ' 귀하';
    return ag + ' 귀중';
  }
  function npAttachList(s) {
    var a = [];
    // 변호인·법무사가 내면 재판예규 제2조 제3항 단서로 인감증명서 예외(변호인은 선임서로 낸다)
    if (s.npSub === 'agent' && !/변호|법무사/.test(String(s.sbRel || ''))) a.push('위임장 1부', '위임인(작성자) 인감증명서 1부');
    String(s.npAttach || '').split(/\n|,(?!\d)\s*/).forEach(function (x) { x = x.trim(); if (x && a.indexOf(x) < 0) a.push(x); });
    return a;
  }
  function renderNonPros(state, cfg) {
    var s = state, r = npRoles(s, cfg);
    var caseNo = String(s.npCaseNo || '').trim(), crime = String(s.npCrime || '').trim();
    var caseText = r.court
      ? ([caseNo, crime].filter(Boolean).map(esc).join('　') || '&nbsp;')
      : (crime ? esc(crime) + ' 사건' : '　　　　') + (caseNo ? '　(접수번호 ' + esc(caseNo) + ')' : '');
    var rows = [['사　　건', caseText]];
    var dept = String(s.npDept || '').trim();
    if (dept) rows.push([r.court ? '재 판 부' : '담　　당', esc(dept)]);
    if (String(s.npIncident || '').trim()) rows.push(['사건 개요', esc(s.npIncident)]);
    var vc = lgParty(r.vc + (r.wd ? ' (피해자)' : ''), [
      ['성　명', vOr(s.vcName)], ['생년월일', lgDate(s.vcBirth)], ['주　소', vOr(s.vcAddr)], ['연 락 처', vOr(s.vcTel)],
    ]);
    var ofRows = [['성　명', vOr(s.ofName)]];
    if (String(s.ofBirth || '').trim()) ofRows.push(['생년월일', lgDate(s.ofBirth)]);
    if (String(s.ofAddr || '').trim()) ofRows.push(['주　소', esc(s.ofAddr)]);
    var of = lgParty(r.of, ofRows);
    var body = String(s.npBody || '').trim() ? esc(s.npBody) : esc(npBodyText(s, cfg));
    var minor = s.npMinor === 'on';
    var mr = minor
      ? '<div class="np-minor"><div class="np-minor-t">법정대리인 확인</div>' +
          '<div class="np-minor-b">위 ' + r.vc + '의 법정대리인으로서, ' + r.vc + ' 본인이 위 내용을 이해하고 스스로 위와 같은 뜻을 밝혔음을 확인합니다.</div>' +
          '<div class="np-minor-s">' + (esc(s.mrRel) || '관계') + '　<span class="lg-sign">' + vOr(s.mrName) + '<span class="np-sg">(서명 또는 날인)</span></span>' +
          (String(s.mrTel || '').trim() ? '<span class="np-tel">연락처 ' + esc(s.mrTel) + '</span>' : '') + '</div></div>'
      : '';
    var att = npAttachList(s);
    var sub = '';
    if (r.court) {
      var ag = s.npSub === 'agent';
      sub = '<table class="np-sub"><tbody>' +
        '<tr><td class="k">제 출 자</td><td>' + (ag ? vOr(s.sbName) : vOr(s.vcName)) + '</td><td class="k">관　계</td><td>' + (ag ? vOr(s.sbRel) : '본인') + '</td></tr>' +
        '<tr><td class="k">생년월일</td><td>' + (ag ? lgDate(s.sbBirth) : lgDate(s.vcBirth)) + '</td><td class="k">신분확인</td><td class="np-chk">□ <span>(접수 담당자 확인란)</span></td></tr>' +
        '</tbody></table>';
    } else if (s.npSub === 'agent') {
      sub = '<div class="np-agent">제출 대리인　' + vOr(s.sbName) + (String(s.sbRel || '').trim() ? '　(작성자와의 관계: ' + esc(s.sbRel) + ')' : '') + '</div>';
    }
    return '<div class="lg-page lg-nonpros">' +
      '<div class="lg-title">' + esc(npTitle(s, cfg).split('').join(' ')) + '</div>' +
      '<table class="lg-terms np-case"><tbody>' + lgRows(rows) + '</tbody></table>' +
      '<div class="lg-parties">' + vc + of + '</div>' +
      '<div class="np-body">' + body + '</div>' +
      (String(s.npDetail || '').trim() ? '<div class="lg-sec">' + (r.wd ? '취소 사유 (참고)' : '합의 내용 (참고)') + '</div><div class="lg-special np-detail">' + esc(s.npDetail) + '</div>' : '') +
      (att.length ? '<div class="np-att">첨부　' + att.map(function (x, i) { return (i + 1) + '. ' + esc(x); }).join('　') + '</div>' : '') +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
      '<div class="lg-signline">' + (minor ? r.vc + ' 본인' : r.vc) + '　<span class="lg-sign">' + vOr(s.vcName) + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="np-sg">(서명 또는 날인)</span>') + '</span></div>' +
      (String(s.vcTel || '').trim() ? '<div class="np-tel-line">연락 가능한 전화번호　' + esc(s.vcTel) + '</div>' : '') +
      mr + sub +
      '<div class="np-recv">' + esc(npRecv(s)) + '</div>' +
    '</div>';
  }
  // 죄명 칸 글자로 "처벌불원서를 내면 사건이 끝나는지" 안내(입력 화면용). 구체적인 것(특수·치상)부터 본다.
  // 근거: 형법 260③·266②·283③·312②(반의사불벌), 312①·311·328(친고), 정보통신망법 70③, 교특법 3②, 근로기준법 107②(2026.10.8.)·퇴직급여법 43조,
  // 부정수표단속법 2조④, 저작권법 140조(친고, 영리·상습 예외), 스토킹처벌법(2023.7.11. 반의사불벌 삭제), 성범죄(친고죄 폐지).
  function npGuide(crime) {
    var t = String(crime || '').replace(/\s+/g, '');
    if (!t) return null;
    var END = 'end', SENT = 'sent', CHK = 'check';
    var rules = [
      [/상습/, SENT, '상습폭행·상습협박 등 상습범은 피해자가 처벌을 원하지 않아도 처벌할 수 있습니다(형법 제260조 제3항·제283조 제3항은 단순·존속 폭행·협박에만 적용). 처벌불원서는 형을 정할 때 참작되는 자료입니다.'],
      [/공동(폭행|협박|주거침입|재물손괴)|폭처법|폭력행위/, SENT, '2명 이상이 함께 한 폭행·협박 등(폭력행위 등 처벌에 관한 법률 제2조 제2항)은 피해자가 처벌을 원하지 않아도 처벌할 수 있습니다(같은 조 제4항). 처벌불원서는 형을 정할 때 참작되는 자료입니다.'],
      [/운전자\s*폭행|위험운전|보복운전|특가법|특정범죄/, SENT, '운전 중인 사람을 폭행하거나 위험운전·보복운전 등 특정범죄 가중처벌 등에 관한 법률이 적용되는 죄는 반의사불벌죄가 아니어서, 처벌불원서는 형을 정할 때 참작되는 자료가 됩니다.'],
      [/가정폭력|아동학대/, CHK, '가정폭력·아동학대 사건은 피해자가 처벌을 원하지 않아 형사처벌을 할 수 없는 경우에도 검사가 가정보호사건이나 아동보호사건으로 넘겨 보호처분을 받게 할 수 있습니다(가정폭력처벌법 제9조, 아동학대처벌법 제27조). 처벌불원서를 내도 절차가 끝나지 않을 수 있으니 담당 수사관에게 확인하세요.'],
      [/스토킹/, SENT, '스토킹범죄는 2023년 7월 11일부터 피해자가 처벌을 원하지 않아도 처벌할 수 있게 바뀌었습니다. 처벌불원서는 형을 정할 때 참작되는 자료입니다.'],
      [/성범죄|성폭행|성폭력|강제추행|추행|강간|불법촬영|카메라/, SENT, '성범죄는 친고죄가 폐지되어 처벌불원서를 내도 사건이 끝나지 않습니다. 형을 정할 때 참작될 수 있습니다.'],
      [/음주운전|음주.*(사고|운전)|도주|뺑소니|무면허/, SENT, '음주운전·도주·무면허 운전 사고는 합의해도 처벌 대상입니다(교통사고처리 특례법 제3조 제2항 단서). 처벌불원서는 형을 정할 때 참작됩니다.'],
      [/(교통|차량).*(사망|치사)|(사망|치사).*(교통|차량)/, SENT, '교통사고로 사람이 숨진 경우(업무상과실치사)는 교통사고처리 특례법의 처벌불원 특례가 적용되지 않아 합의해도 처벌 대상입니다. 처벌불원서는 형을 정할 때 참작됩니다.'],
      [/교통사고|교특|차량사고|접촉사고|추돌/, CHK, '교통사고로 사람이 다친 경우(업무상과실치상)는 중상해라도 피해자가 처벌을 원하지 않으면 공소를 제기할 수 없습니다(교통사고처리 특례법 제3조 제2항, 중상해는 보험 가입 특례만 적용되지 않음). 다만 신호위반·중앙선 침범·과속·음주 등 12개 예외 항목, 도주, 음주측정 거부·방해에 해당하면 합의해도 처벌 대상이고 처벌불원서는 참작 자료가 됩니다. 사망 사고는 해당하지 않습니다.'],
      [/특수폭행|폭행치상|특수협박|상해|치사|강도/, SENT, '이 죄는 처벌불원서를 내도 사건이 끝나지 않습니다. 판사가 형을 정할 때 유리하게 참작하는 자료가 됩니다(양형기준의 "처벌불원").'],
      [/업무상과실|중과실/, CHK, '업무상과실치상·중과실치상(형법 제268조)은 반의사불벌죄가 아니어서 처벌불원서를 내도 사건이 끝나지 않고 형을 정할 때 참작됩니다. 다만 차를 운전하다 낸 교통사고라면 교통사고처리 특례법 제3조 제2항에 따라 피해자가 처벌을 원하지 않으면 공소를 제기할 수 없습니다.'],
      [/사자명예|모욕/, END, '모욕죄와 사자명예훼손죄는 친고죄입니다. 고소를 취소하면 사건이 끝납니다. 고소한 사건이면 "고소취하서·고소취소장" 종류가 맞습니다.'],
      [/(정보통신망|인터넷|온라인|사이버).*명예훼손|명예훼손.*(정보통신망|인터넷|온라인|사이버)/, END, '정보통신망 명예훼손은 반의사불벌죄입니다(정보통신망법 제70조 제3항). 피해자가 처벌을 원하지 않는다고 밝히면 처벌할 수 없어 사건이 끝납니다. 단 1심 판결 선고 전까지만 효력이 있습니다.'],
      [/명예훼손/, END, '명예훼손은 반의사불벌죄입니다(형법 제312조 제2항). 피해자가 처벌을 원하지 않는다고 밝히면 처벌할 수 없어 사건이 끝납니다. 단 1심 판결 선고 전까지만 효력이 있습니다.'],
      [/협박/, END, '협박은 반의사불벌죄입니다(형법 제283조 제3항). 피해자가 처벌을 원하지 않는다고 밝히면 처벌할 수 없어 사건이 끝납니다. 단 1심 판결 선고 전까지만 효력이 있습니다.'],
      [/폭행/, END, '폭행은 반의사불벌죄입니다(형법 제260조 제3항). 피해자가 처벌을 원하지 않는다고 밝히면 처벌할 수 없어 사건이 끝납니다. 단 1심 판결 선고 전까지만 효력이 있습니다.'],
      [/과실치상/, END, '과실치상은 반의사불벌죄입니다(형법 제266조 제2항). 피해자가 처벌을 원하지 않는다고 밝히면 처벌할 수 없어 사건이 끝납니다. 단 1심 판결 선고 전까지만 효력이 있습니다.'],
      [/최저임금/, CHK, '최저임금 위반은 자동 안내 목록에 없습니다. 처벌불원서로 사건이 끝나는지 관할 지방고용노동관서나 담당 수사관에게 확인하세요.'],
      [/임금|체불|퇴직금/, CHK, '임금·퇴직금 체불은 근로자가 처벌을 원하지 않으면 처벌할 수 없습니다(근로기준법 제107조 제2항, 근로자퇴직급여 보장법 제43조). 다만 명단 공개 기간 중인 체불사업주가 그 기간에 체불한 경우에는 이 특례가 적용되지 않습니다.'],
      [/부도/, END, '부도수표는 수표를 회수하거나 소지인이 처벌을 원하지 않으면 공소를 제기할 수 없습니다(부정수표 단속법 제2조 제4항).'],
      [/수표/, CHK, '수표를 위조·변조했거나(부정수표 단속법 제5조) 처음부터 고의로 부정수표를 발행한 경우는 처벌불원 특례가 없습니다. 발행한 뒤 예금 부족 등으로 부도가 났거나 과실로 발행한 경우는 수표를 회수하거나 소지인이 처벌을 원하지 않으면 공소를 제기할 수 없습니다(같은 법 제2조 제4항).'],
      [/저작권/, CHK, '저작권 침해는 원칙적으로 친고죄라 고소를 취소하면 사건이 끝나지만, 영리를 목적으로 하거나 상습적으로 침해한 경우 등은 고소가 없어도 처벌됩니다(저작권법 제140조).'],
      [/친족|가족|횡령|절도|사기|배임|공갈/, CHK, '사기·공갈·절도·횡령 등은 처벌불원서를 내도 사건이 끝나지 않고 형을 정할 때 참작됩니다. 다만 피해자와 가해자가 친족이면 친고죄라 고소를 취소하면 끝날 수 있습니다(형법 제328조, 2025.12.31. 개정). 가족 사이 사건이면 담당 수사관에게 확인하세요.'],
    ];
    for (var i = 0; i < rules.length; i++) if (rules[i][0].test(t)) return { type: rules[i][1], text: rules[i][2] };
    return { type: CHK, text: '이 죄명은 자동 안내 목록에 없습니다. 처벌불원서로 사건이 끝나는지(반의사불벌죄·친고죄인지)는 담당 수사관이나 재판부에 확인하세요. 해당하지 않으면 형을 정할 때 참작되는 자료가 됩니다.' };
  }
  // ===== 12/09 탄원서(선처·엄벌) =====
  // 틀 = 법원 전자소송 [형사] 탄원서(사건·피고인 → 본문 → 날짜 → 탄원인 (서명 또는 날인) → ○○법원 귀중).
  // 받는 곳: 경찰은 경찰 서식 선례 "○○경찰서장 귀하", 공소청은 공소청 서식 선례 "○○지방공소청장 귀하", 법원은 "○○지방법원 귀중"(recheck1209/SOURCES.txt).
  // 본문은 사용자가 쓴 단락만 잇는다(완성 예문 없음). 앞뒤 한 문장만 표준 문장.
  function ptOfLabel(s) { return s.ptTo === 'court' || !s.ptTo ? '피고인' : '피의자'; }
  function ptRecv(s) {
    var ag = String(s.ptAgency || '').trim(), to = s.ptTo || 'court';
    if (/(귀하|귀중)$/.test(ag)) return ag;   // 사용자가 받는 말까지 적었으면 그대로
    if (/(서장|청장)$/.test(ag)) return ag + ' 귀하';
    if (!ag) return to === 'court' ? '○○지방법원 귀중' : to === 'spo' ? '○○지방공소청장 귀하' : '○○경찰서장 귀하';
    if (to === 'police') return /(경찰서|경찰청|지구대|파출소)$/.test(ag) ? ag + '장 귀하' : ag + ' 귀하';
    if (to === 'spo') return /(공소청|지청)$/.test(ag) ? ag + '장 귀하' : ag + ' 귀하';
    return ag + ' 귀중';
  }
  function ptBody(s, cfg) {
    var strict = cfg.ptKind === 'strict', of = ptOfLabel(s), keys = strict ? ['ptP1', 'ptP2', 'ptP3', 'ptP4'] : ['ptP1', 'ptP2', 'ptP3', 'ptP4', 'ptP5', 'ptP6'];
    var paras = keys.map(function (k) { return String(s[k] || '').trim(); }).filter(Boolean);
    var close = String(s.ptClose || '').trim() || (strict
      ? (s.ptTo === 'court' || !s.ptTo ? '이러한 피해와 사정을 살펴 주시어 ' + of + '에게 그 죄에 맞는 엄중한 처벌을 내려 주시기를 탄원합니다.' : '이러한 피해와 사정을 살펴 주시어 ' + of + '의 죄를 엄중히 처리하여 주시기를 탄원합니다.')
      : '이러한 사정을 헤아려 주시어 ' + of + '에게 너그러운 ' + (s.ptTo === 'court' || !s.ptTo ? '판결' : '처분') + '을 내려 주시기를 간곡히 탄원합니다.');
    return ['위 사건에 관하여 탄원인은 다음과 같이 탄원합니다.'].concat(paras, [close]);
  }
  var PT_ATT = { idc: '탄원인 신분증 사본 1부', emp: '탄원인 재직증명서 1부', fam: '가족관계증명서 1부' };
  function ptAttachList(s) {
    var a = [];
    String(s.ptAtt || '').split('|').forEach(function (k) { if (PT_ATT[k]) a.push(PT_ATT[k]); });
    if (s.ptList === 'on') a.push('탄원인 연명부 1부');
    String(s.ptAttEtc || '').split(/\n|,(?!\d)\s*/).forEach(function (x) { x = x.trim(); if (x && a.indexOf(x) < 0) a.push(x); });
    return a;
  }
  function ptCaseText(s) {
    var caseNo = String(s.ptCaseNo || '').trim(), crime = String(s.ptCrime || '').trim();
    if (s.ptTo === 'court' || !s.ptTo) return [caseNo, crime].filter(Boolean).map(esc).join('　') || '&nbsp;';
    return (crime ? esc(crime) + (/사건$/.test(crime) ? '' : ' 사건') : '　　　　') + (caseNo ? '　(' + (s.ptTo === 'spo' ? '사건번호 ' : '접수번호 ') + esc(caseNo) + ')' : '');
  }
  function renderPetition(state, cfg) {
    var s = state, of = ptOfLabel(s), court = s.ptTo === 'court' || !s.ptTo;
    var rows = [['사　　건', ptCaseText(s)]];
    if (String(s.ptDept || '').trim()) rows.push([court ? '재 판 부' : '담　　당', esc(s.ptDept)]);
    var ofv = vOr(s.ptOf) + (String(s.ptOfBirth || '').trim() ? '　(' + lgDate(s.ptOfBirth) + '생)' : '');
    rows.push([of.split('').join(' '), ofv]);
    // 탄원인은 2열 표(본문 자리를 넓히려고). 직업·관계는 적었을 때만
    var job = String(s.ptJob || '').trim(), rel = String(s.ptRel || '').trim();
    var pr = '<tr><td class="k">성　　명</td><td>' + vOr(s.ptName) + '</td><td class="k">생년월일</td><td>' + lgDate(s.ptBirth) + '</td></tr>' +
      '<tr><td class="k">주　　소</td><td colspan="3">' + vOr(s.ptAddr) + '</td></tr>' +
      '<tr><td class="k">연 락 처</td><td' + (job ? '' : ' colspan="3"') + '>' + vOr(s.ptTel) + '</td>' + (job ? '<td class="k">직　　업</td><td>' + esc(job) + '</td>' : '') + '</tr>' +
      (rel ? '<tr><td class="k">관　　계</td><td colspan="3">' + esc(rel) + '</td></tr>' : '');
    var att = ptAttachList(s);
    return '<div class="lg-page lg-petition">' +
      '<div class="lg-title">탄　원　서</div>' +
      '<table class="lg-terms pt-case"><tbody>' + lgRows(rows) + '</tbody></table>' +
      '<div class="pt-h">탄 원 인</div><table class="lg-terms pt-case pt-who"><tbody>' + pr + '</tbody></table>' +
      '<div class="pt-body">' + ptBody(s, cfg).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      (att.length ? '<div class="np-att">첨부　' + att.map(function (x, i) { return (i + 1) + '. ' + esc(x); }).join('　') + '</div>' : '') +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
      '<div class="lg-signline">탄원인　<span class="lg-sign">' + vOr(s.ptName) + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="np-sg">(서명 또는 날인)</span>') + '</span></div>' +
      '<div class="np-recv">' + esc(ptRecv(s)) + '</div>' +
    '</div>';
  }
  // 연명부 별지: 이름·관계는 미리 적을 수 있고, 서명 칸은 늘 비워 둔다(각자 직접 서명). 15줄 한 장
  var PT_LIST_ROWS = 15;
  function renderPetitionList(state, cfg) {
    var s = state, of = ptOfLabel(s);
    var names = String(s.ptListN || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, PT_LIST_ROWS);
    var rows = '';
    for (var i = 0; i < PT_LIST_ROWS; i++) {
      var parts = (names[i] || '').split(/\s*[,/]\s*/);
      rows += '<tr><td class="n">' + (i + 1) + '</td><td>' + (esc(parts[0] || '') || '&nbsp;') + '</td><td>' + esc(parts[1] || '') + '</td><td>' + esc(parts.slice(2).join(', ')) + '</td><td></td></tr>';
    }
    var head = ptCaseText(s);
    return '<div class="lg-page lg-petition pt-list">' +
      '<div class="lg-title">탄 원 인　연 명 부</div>' +
      '<div class="pt-list-lead">사건　' + head + '　/　' + of + '　' + vOr(s.ptOf) + '</div>' +
      '<div class="pt-list-lead">위 사건에 관한 탄원인 ' + vOr(s.ptName) + '의 탄원서 내용에 동의하여 아래와 같이 직접 서명합니다.</div>' +
      '<table class="pt-ltbl"><thead><tr><th class="n">번호</th><th>성명</th><th>관계</th><th>주소 (시·군·구)</th><th>서명</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="np-recv">' + esc(ptRecv(s)) + '</div>' +
    '</div>';
  }
  // ===== 12/18 반성문(court: 수사·재판 제출용 / general: 학교·가정용) =====
  // court 틀 = 탄원서와 같은 사건·작성자 표 → 본문 → 첨부 → 날짜 → 서명 → 받는 곳. 받는 곳은 법원 "○○지방법원 제○형사단독 귀중"(서식조사 1218 예시),
  // 경찰·공소청은 탄원서와 같은 "○○경찰서장 귀하"·"○○지방공소청장 귀하". 본문은 사용자가 쓴 단락만, 모두 비우면 손으로 쓸 줄 칸.
  // 다투는 부분이 있으면(rfAdmit=part) 범행을 인정하는 표준 문장을 넣지 않는다(형소법 313조, 법령조사 1218 8번)
  function rfOfLabel(s) { return s.rfTo === 'court' || !s.rfTo ? '피고인' : '피의자'; }
  // 기관 이름이 어느 단계 기관인지(받는 말·장은 떼고 본다). 모르면 ''
  function rfAgKind(ag) {
    var a = String(ag || '').trim().replace(/\s*(귀하|귀중)$/, '').replace(/(서|청|대|소|원)장$/, '$1').trim();
    if (/(경찰서|경찰청|지구대|파출소)$/.test(a)) return 'police';
    if (/(공소청|검찰청|지청)$/.test(a)) return 'spo';
    if (/(법원|지원|지법)$/.test(a)) return 'court';
    return '';
  }
  function rfRecv(s) {
    var raw = String(s.rfAgency || '').trim(), dept = String(s.rfDept || '').trim(), to = s.rfTo || 'court';
    var ag = raw.replace(/\s*(귀하|귀중)$/, '').trim();
    if (to === 'court') return /(법원장|지원장)$/.test(ag) ? ag + ' 귀하' : (ag || '○○지방법원') + (dept && ag.indexOf(dept) < 0 ? ' ' + dept : '') + ' 귀중';
    if (/(귀하|귀중)$/.test(raw)) return raw;
    if (/(서장|청장|대장|소장)$/.test(ag)) return ag + ' 귀하';
    if (!ag) return to === 'spo' ? '○○지방공소청장 귀하' : '○○경찰서장 귀하';
    if (to === 'police') return /(경찰서|경찰청|지구대|파출소)$/.test(ag) ? ag + '장 귀하' : ag + ' 귀하';
    return /(공소청|지청)$/.test(ag) ? ag + '장 귀하' : ag + ' 귀하';   // 지방검찰청의 장은 검사장이라 "검찰청장"을 만들지 않는다
  }
  var RF_ATT = { agr: '합의서', npl: '처벌불원서', dep: '공탁서 사본', car: '차량 처분 서류 사본', trt: '상담·치료 확인서', drv: '대리운전·대중교통 이용 내역', edu: '특별교통안전 의무교육 이수증', edu2: '특별교통안전 권장교육 이수증' };
  // 직접 적은 첨부: 줄바꿈이나 괄호 밖 쉼표로 나누고, 앞에 붙인 번호(1. / 1) / ①)는 뗀다
  function rfSplitEtc(t) {
    var out = [], cur = '', d = 0;
    String(t || '').split('').forEach(function (ch) {
      if (ch === '(' || ch === '（') d++; else if ((ch === ')' || ch === '）') && d > 0) d--;
      if (ch === '\n' || ((ch === ',' || ch === '，') && d === 0)) { out.push(cur); cur = ''; } else cur += ch;
    });
    out.push(cur);
    return out.map(function (x) { return x.trim().replace(/^(\d+[.)]|[①-⑳])\s*/, '').trim(); }).filter(Boolean);
  }
  // 칩 항목에는 "1부"를 붙이고, 직접 적은 항목은 수량이 없으면 "1부"를 붙인다. 같은 서류(수량·공백 무시)는 한 번만
  function rfAttachList(s) {
    var a = [], seen = {}, Q = /\d+\s*(부|매|장|개|건|통)$/, key = function (x) { return x.replace(/\s*\d+\s*(부|매|장|개|건|통)?$/, '').replace(/\s+/g, ''); };
    // 칩과 같은 서류를 수량까지 적었으면 그 수량으로 바꾼다. 띄어 쓴 숫자로 끝나면(주민등록등본 2) "부"를 붙인다
    var add = function (x, typed) {
      var k = key(x); if (!k) return;
      var v = Q.test(x) ? x : /\s\d+$/.test(x) ? x + '부' : x + ' 1부';
      if (seen[k] === undefined) { seen[k] = a.length; a.push(v); } else if (typed && Q.test(x)) a[seen[k]] = v;
    };
    String(s.rfAtt || '').split('|').forEach(function (k) { if (RF_ATT[k]) add(RF_ATT[k]); });
    rfSplitEtc(s.rfAttEtc).forEach(function (x) { add(x, true); });
    return a;
  }
  function rfLines(n) { var h = ''; for (var i = 0; i < n; i++) h += '<div class="rf-ln"></div>'; return '<div class="rf-lines">' + h + '</div>'; }
  function rfCaseText(s) {
    var caseNo = String(s.rfCaseNo || '').trim(), crime = String(s.rfCrime || '').trim();
    if (s.rfTo === 'court' || !s.rfTo) return [caseNo, crime].filter(Boolean).map(esc).join('　') || '&nbsp;';
    return (crime ? esc(crime) + (/사건$/.test(crime) ? '' : ' 사건') : '　　　　') + (caseNo ? '　(' + (s.rfTo === 'spo' ? '사건번호 ' : '접수번호 ') + esc(caseNo) + ')' : '');
  }
  function renderReflection(state, cfg) {
    var s = state;
    if (cfg.rfKind === 'general') {
      var gp = ['rfG1', 'rfG2', 'rfG3', 'rfG4'].map(function (k) { return String(s[k] || '').trim(); }).filter(Boolean);
      var gc = String(s.rfGClose || '').trim(), dear = String(s.rfDear || '').trim(), who = String(s.rfWho || '').trim();
      return '<div class="lg-page lg-reflection rf-gen">' +
        '<div class="lg-title">반　성　문</div>' +
        (dear ? '<div class="rf-dear">' + esc(dear) + '</div>' : '') +
        (gp.length ? '<div class="pt-body rf-body">' + gp.concat(gc ? [gc] : []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' : rfLines(18)) +
        '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
        '<div class="lg-signline">' + (who ? esc(who) + '　' : '') + '<span class="lg-sign">' + vOr(s.rfName) + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="np-sg">(서명)</span>') + '</span></div>' +
        (s.rfParent === 'on' ? '<div class="lg-signline rf-parent">보호자 확인　<span class="lg-sign"><span class="rf-blank"></span><span class="np-sg">(서명)</span></span></div>' : '') +
      '</div>';
    }
    var of = rfOfLabel(s), court = s.rfTo === 'court' || !s.rfTo;
    var rows = [['사　　건', rfCaseText(s)]];
    if (String(s.rfDept || '').trim()) rows.push([court ? '재 판 부' : '담　　당', esc(s.rfDept)]);
    var who2 = '<tr><td class="k">성　　명</td><td>' + vOr(s.rfName) + '</td><td class="k">생년월일</td><td>' + lgDate(s.rfBirth) + '</td></tr>' +
      (String(s.rfAddr || '').trim() ? '<tr><td class="k">주　　소</td><td colspan="3">' + esc(s.rfAddr) + '</td></tr>' : '') +
      (String(s.rfTel || '').trim() ? '<tr><td class="k">연 락 처</td><td colspan="3">' + esc(s.rfTel) + '</td></tr>' : '');
    var paras = ['rfP1', 'rfP2', 'rfP3', 'rfP4', 'rfP5'].map(function (k) { return String(s[k] || '').trim(); }).filter(Boolean);
    var hi = court ? '존경하는 재판장님께' : s.rfTo === 'spo' ? '존경하는 검사님께' : '담당 수사관님께';
    var open = s.rfAdmit === 'part' ? '저는 위 사건과 관련하여 반성하는 마음으로 이 글을 올립니다.' : '저는 위 사건에서 제가 저지른 잘못을 인정하고, 깊이 반성하는 마음으로 이 글을 올립니다.';
    var close = String(s.rfClose || '').trim() || (s.rfAdmit === 'part' ? '끝까지 읽어 주셔서 감사합니다.' : '다시는 같은 잘못을 저지르지 않겠습니다. 끝까지 읽어 주셔서 감사합니다.');
    var att = rfAttachList(s);
    return '<div class="lg-page lg-petition lg-reflection">' +
      '<div class="lg-title">반　성　문</div>' +
      '<table class="lg-terms pt-case"><tbody>' + lgRows(rows) + '</tbody></table>' +
      '<div class="pt-h">' + of.split('').join(' ') + '</div><table class="lg-terms pt-case pt-who"><tbody>' + who2 + '</tbody></table>' +
      '<div class="rf-hi">' + hi + '</div>' +
      (paras.length ? '<div class="pt-body rf-body">' + [open].concat(paras, [close]).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' : rfLines(att.length ? 12 : 14)) +
      (att.length ? '<div class="np-att rf-att">첨부　' + att.map(function (x, i) { return '<span>' + (i + 1) + '. ' + esc(x) + '</span>'; }).join('　') + '</div>' : '') +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
      '<div class="lg-signline">' + of + '　<span class="lg-sign">' + vOr(s.rfName) + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="np-sg">(서명 또는 날인)</span>') + '</span></div>' +
      '<div class="np-recv">' + esc(rfRecv(s)) + '</div>' +
    '</div>';
  }
  // ===== 12/21 개인정보 동의서(privacy-consent). 종류 pvKind: general(일반) / job(채용·직원) / child(아동, 법정대리인) / photo(사진·영상) =====
  // 근거 ~/notes/formda-privacy/조사요약_1221.md(끝 절이 확정안)·법령재확인_1221.md·재검증_법령_1221.md. 법정 표준 서식 없음 → 통합 안내서(2025.7.) 예시 틀:
  // 목적 넣은 머리 문장 → 동의 없이 처리하는 항목(제15조①4호 고지, 제22조③) → 필수·선택 수집·이용 표(제15조②) → 민감·고유식별 별도(제23·24조)
  // → 제3자 제공(제17조②) → 홍보(제22조①7호) → 철회(제37조) → 날짜·서명·귀하. 동의 칸은 늘 빈칸(통합 안내서 120쪽), 서명란에 생년월일·연락처 칸 없음(132쪽).
  // 중요 내용(시행령 제17조③: 보유 기간·제공받는 자와 목적·민감/고유식별 항목·홍보 연락)은 굵게
  var PV_ROWS = { K: 3, A: 3, B: 2, C: 2, D: 2 };
  function pvRows(s, g) {
    var out = [];
    for (var i = 1; i <= PV_ROWS[g]; i++) {
      var r = { to: String(s['pv' + g + i + 'to'] || '').trim(), p: String(s['pv' + g + i + 'p'] || '').trim(), i: String(s['pv' + g + i + 'i'] || '').trim(), t: String(s['pv' + g + i + 't'] || '').trim() };
      if (r.to || r.p || r.i || r.t) out.push(r);
    }
    return out;
  }
  function pvOn(s, k) { return s[k] === 'on'; }
  function pvTitle(s, cfg) {
    if (cfg.pvKind === 'photo') return '사진·영상 촬영 및 이용 동의서';
    return pvOn(s, 'pvShare') && pvRows(s, 'C').length ? '개인정보 수집·이용 및 제3자 제공 동의서' : '개인정보 수집·이용 동의서';
  }
  function pvCk(q) { return '<div class="pv-ck"><span>' + q + '</span><span class="pv-box">□ 동의함　　□ 동의하지 않음</span></div>'; }
  function pvTbl(head, rows, cols, boldCols) {
    return '<table class="pv-tbl"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + cols.map(function (c) { var v = esc(r[c]) || '&nbsp;'; return '<td>' + (boldCols.indexOf(c) >= 0 && r[c] ? '<b>' + v + '</b>' : v) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table>';
  }
  function renderPrivacy(state, cfg, opts) {
    // 12/21 재검증: 문장 중간에 들어가는 칸은 끝 마침표를 떼고, "위하여"로 끝나면 "에"를 붙이지 않는다
    var cut = function (v) { return String(v || '').trim().replace(/[\s.。…]+$/, ''); };
    var eo = function (v) { return /(위하여|위해서?|위한)$/.test(v) ? ' ' : '에 '; };
    var s = state, kind = cfg.pvKind || 'general', purpose = cut(s.pvPurpose);
    var orgT = esc(String(s.pvOrg || '').trim()) || '○○', n = 0, secs = [];
    var add = function (t, body) { n++; secs.push('<div class="pv-sec"><div class="pv-h">' + n + '. ' + t + '</div>' + body + '</div>'); };
    var dot = function (t) { return /[.!?…]$/.test(t) ? '' : '.'; };
    var head = '<div class="lg-title">' + pvTitle(s, cfg) + '</div>';
    if (kind === 'photo') head += '<p class="pv-lead">' + orgT + '에서 ' + (purpose ? esc(purpose) + eo(purpose) : '　　　　에 ') + '쓸 사진·영상을 아래와 같이 촬영하고 이용하려고 합니다. 내용을 읽고 동의 여부를 표시해 주세요.</p>';
    else head += '<p class="pv-lead">' + orgT + '에서 ' + (purpose ? esc(purpose) + eo(purpose) : '　　　　에 ') + '필요한 개인정보를 아래와 같이 처리하려고 합니다. 내용을 읽고 항목마다 동의 여부를 표시해 주세요.</p>';
    if (kind === 'child') head += '<div class="pv-kid"><b>어린이에게</b>　이 종이는 ' + orgT + '에서 여러분의 이름이나 연락처 같은 정보를 어디에, 얼마 동안 쓰는지 알려 주는 안내문이에요. 보호자와 함께 읽고, 동의는 보호자가 해 주세요.</div>';
    var K = pvRows(s, 'K');
    if (pvOn(s, 'pvNotice') && K.length) {
      var basis = cut(s.pvKBasis);
      add('동의 없이 처리하는 개인정보 (알려 드리는 사항)', pvTbl(['목적', '항목', '보유·이용 기간'], K, ['p', 'i', 't'], ['t']) +
        '<p class="pv-note">위 정보는 ' + (basis ? esc(basis) + eo(basis) : '계약 체결과 이행에 ') + '꼭 필요하여 개인정보 보호법 제15조 제1항 제4호에 따라 동의 없이 처리합니다. 따로 동의를 표시하지 않아도 됩니다.</p>');
    }
    if (kind === 'photo') {
      var ph = [['촬영 대상', s.pvPhWhat], ['쓰는 곳', s.pvPhWhere], ['편집 범위', s.pvPhEdit], ['대가', s.pvPhPay], ['보유·이용 기간', s.pvPhT]].filter(function (r) { return String(r[1] || '').trim() || r[0] === '보유·이용 기간'; });   // 기간은 비워도 빈칸으로 남긴다(알릴 사항, 손으로 적게)
      var pd = String(s.pvPhDeny || '').trim();
      add('사진·영상 촬영·이용 동의',
        (ph.length ? '<table class="lg-terms pv-kv"><tbody>' + ph.map(function (r) { return '<tr><td class="k">' + r[0] + '</td><td>' + (r[0] === '보유·이용 기간' ? '<b>' + esc(r[1]) + '</b>' : esc(r[1])) + '</td></tr>'; }).join('') + '</tbody></table>' : '') +
        '<p class="pv-note">동의하지 않을 수 있으며, ' + (pd ? '동의하지 않으면 ' + esc(pd) + dot(pd) : '동의하지 않아도 불이익은 없습니다.') + '</p>' +
        pvCk('위와 같이 사진·영상을 촬영하고 이용하는 데 동의합니까?'));
    }
    var A = pvRows(s, 'A');
    if (A.length) {
      var ad = String(s.pvADeny || '').trim();
      add('개인정보 수집·이용 동의 (필수)', pvTbl(['목적', '항목', '보유·이용 기간'], A, ['p', 'i', 't'], ['t']) +
        '<p class="pv-note">동의를 거부할 수 있으며, 거부하면 ' + (ad ? esc(ad) + dot(ad) : '신청을 처리하기 어렵습니다.') + '</p>' + pvCk('위와 같이 개인정보를 수집·이용하는 데 동의합니까?'));
    }
    var B = pvRows(s, 'B');
    if (B.length) add('개인정보 수집·이용 동의 (선택)', pvTbl(['목적', '항목', '보유·이용 기간'], B, ['p', 'i', 't'], ['t']) +
      '<p class="pv-note">선택 항목은 동의하지 않아도 ' + (kind === 'job' ? '채용 전형' : '신청과 이용') + '에 불이익이 없습니다.</p>' + pvCk('선택 항목을 수집·이용하는 데 동의합니까?'));
    var D = pvRows(s, 'D');
    if (pvOn(s, 'pvSens') && D.length) {
      var dd = String(s.pvDDeny || '').trim();
      add('민감정보·고유식별정보 처리 동의 (별도)', pvTbl(['항목', '목적', '보유·이용 기간'], D, ['i', 'p', 't'], ['i', 't']) +
        '<p class="pv-note">위 정보는 다른 개인정보와 구별하여 따로 동의를 받습니다(개인정보 보호법 제23조·제24조). 동의를 거부할 수 있으며, 거부하면 ' + (dd ? esc(dd) + dot(dd) : '이 정보를 처리하지 않습니다.') + '</p>' + pvCk('위 정보를 처리하는 데 동의합니까?'));
    }
    var C = pvRows(s, 'C');
    if (pvOn(s, 'pvShare') && C.length) {
      var cd = String(s.pvCDeny || '').trim();
      add('개인정보 제3자 제공 동의', pvTbl(['제공받는 자', '제공 목적', '제공 항목', '보유·이용 기간'], C, ['to', 'p', 'i', 't'], ['to', 'p', 't']) +
        '<p class="pv-note">동의를 거부할 수 있으며, ' + (cd ? '거부하면 ' + esc(cd) + dot(cd) : '거부해도 불이익은 없습니다.') + '</p>' + pvCk('위와 같이 개인정보를 제공하는 데 동의합니까?'));
    }
    if (pvOn(s, 'pvAd')) {
      var ai = cut(s.pvAdI), at = cut(s.pvAdT);
      add('홍보·광고 연락 동의 (선택)',
        '<p class="pv-note"><b>' + orgT + '의 행사·상품·서비스 안내 등 홍보에 개인정보(' + (esc(ai) || '이름, 휴대전화번호') + ')를 이용하고 연락할 수 있습니다.</b> 보유·이용 기간: <b>' + (esc(at) || '동의를 철회할 때까지') + '</b>. 동의하지 않아도 불이익은 없고, 동의한 뒤에도 언제든 연락을 그만 받겠다고 할 수 있습니다.</p>' +
        '<div class="pv-ck"><span>받을 방법 (모두 고를 수 있음)</span><span class="pv-box">□ 문자　□ 이메일　□ 전화</span></div>' + pvCk('홍보·광고 연락을 받는 데 동의합니까?'));
    }
    var tail = [];
    var ret = cut(s.pvJobRet).replace(/\s*(이내|안에|내|까지)$/, '');
    if (kind === 'job' && ret) tail.push('채용되지 않은 지원자는 ' + (/(부터|후|뒤)/.test(ret) ? '' : '채용 여부가 확정된 뒤 ') + esc(ret) + ' 안에, 우편이나 방문으로 제출한 채용 서류의 반환을 청구할 수 있습니다(홈페이지·이메일로 제출한 서류는 제외, 채용절차의 공정화에 관한 법률 제11조).');
    var off = String(s.pvPhOff || '').trim();
    if (kind === 'photo' && off) tail.push('동의는 언제든 철회할 수 있으며, 철회하면 새로 게시하지 않고 이미 게시한 사진·영상은 ' + esc(cut(off)) + (/(다|요)$/.test(cut(off)) ? '.' : ' 처리합니다.'));
    else tail.push('동의한 뒤에도 언제든 동의를 철회할 수 있습니다(개인정보 보호법 제37조).');
    if (String(s.pvContact || '').trim()) tail.push('문의·동의 철회: ' + esc(String(s.pvContact).trim()));
    var foot = '<div class="pv-tail">' + tail.map(function (t) { return '<p>' + t + '</p>'; }).join('') + '</div>' +
      '<div class="lg-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>';
    if ((pvOn(s, 'pvChild') && kind !== 'job') || kind === 'child') {   // 채용 종류에는 법정대리인 서명을 두지 않는다
      foot += '<div class="pv-kidline">만 14세 미만 아동의 법정대리인으로서 위 내용을 확인하고 동의 여부를 표시합니다.</div>' +
        '<div class="lg-signline">아동 성명　<span class="lg-sign"><span class="rf-blank"></span></span></div>' +
        '<div class="lg-signline">법정대리인 성명　<span class="lg-sign"><span class="rf-blank"></span>　(관계:<span class="pv-rel"></span>)　<span class="np-sg">(서명 또는 인)</span></span></div>';
    } else {
      foot += '<div class="lg-signline">' + (kind === 'job' ? '지원자' : '정보주체') + ' 성명　<span class="lg-sign"><span class="rf-blank"></span><span class="np-sg">(서명 또는 인)</span></span></div>';
    }
    foot += '<div class="np-recv">' + orgT + ' 귀하</div>';
    // 한 장에 안 들어가면 app.pvFit이 s._pvSplit(첫 장에 둘 구획 수)을 정해 다시 그린다. 서명·귀하는 늘 마지막 장
    var k = s._pvSplit;
    if (!(opts && opts.single) && typeof k === 'number' && k >= 0 && k < secs.length)
      return ['<div class="lg-page lg-privacy" data-secs="' + secs.length + '">' + head + secs.slice(0, k).join('') + '<div class="pv-cont">다음 장에 이어집니다</div></div>',
        '<div class="lg-page lg-privacy pv-p2"><div class="pv-cont pv-cont2">' + esc(pvTitle(s, cfg)) + ' (이어서)</div>' + secs.slice(k).join('') + foot + '</div>'];
    return ['<div class="lg-page lg-privacy" data-secs="' + secs.length + '">' + head + secs.join('') + foot + '</div>'];
  }
  // 입력 화면 경고용: 항목에 주민등록번호, 끝 없는 기간, 민감정보가 일반 표에, 채용 금지 항목
  function pvScan(s, cfg) {
    var all = ['K', 'A', 'B', 'C', 'D'].map(function (g) { return pvRows(s, g).map(function (r) { r.g = g; return r; }); }).reduce(function (a, b) { return a.concat(b); }, []);
    var on = function (g) { return g === 'K' ? pvOn(s, 'pvNotice') : g === 'C' ? pvOn(s, 'pvShare') : g === 'D' ? pvOn(s, 'pvSens') : true; };
    all = all.filter(function (r) { return on(r.g); });
    // 12/21 재검증: 홍보 칸이 꺼져 있으면 숨은 홍보 칸 값은 보지 않는다
    var ad = pvOn(s, 'pvAd');
    var items = all.map(function (r) { return r.i; }).concat([ad ? s.pvAdI || '' : '']).join(' ');
    var times = all.map(function (r) { return r.t; }).concat([ad ? s.pvAdT || '' : '', cfg.pvKind === 'photo' ? s.pvPhT || '' : '']).join(' ');
    var plain = all.filter(function (r) { return r.g !== 'D'; }).map(function (r) { return r.i; }).join(' ');
    // 채용 금지 항목은 행마다, 항목을 쉼표 등으로 나눈 낱말마다 본다(다른 행끼리 이어 붙어 걸리던 오탐, "키워드"·"스키" 같은 오탐을 막는다)
    var jobBad = function (w) {
      w = w.replace(/\s+/g, ' ').trim();
      return /^(키|신장|체중|몸무게|키[·\/]\s*체중|신장[·\/]\s*체중)(\s*\(.*\))?$/.test(w) || /^(키|신장)\s*(와|과|및|·)\s*(체중|몸무게)/.test(w) ||
        /출신\s*지|출신\s*지역|출신\s*학교\s*소재지|본적|고향|혼인|결혼|재산/.test(w) ||
        /(가족|부모|형제|자매|배우자)\S*\s*(의\s*)?(학력|직업|재산)/.test(w);
    };
    var jobWords = all.map(function (r) { return r.i; }).concat([ad ? s.pvAdI || '' : '']).join(',').split(/[,，、\/\n]+/);
    return {
      rrn: /주민\s*(등록)?\s*번호|주민번호|주민등록증/.test(items),
      forever: /영구|무기한|무제한|기한\s*없이|폐쇄\s*시|폐업\s*시|사업\s*종료|계속\s*(보관|보유)|평생(?!\s*회원)/.test(times),
      sens: /건강(?!\s*보험)|병력|질병|진단|장애|복용|알레르기|알러지|종교|신앙|정당(?!\s*한)|노동조합|노조|성생활|유전|범죄\s*경력|전과(?!\s*목)|지문|홍채|얼굴\s*인식|안면\s*인식|여권\s*번호|운전\s*면허\s*번호|외국인\s*등록\s*번호/.test(plain),
      job: cfg.pvKind === 'job' && jobWords.some(jobBad),
    };
  }
  // ===== 12/09 주택임대차계약서(전세·월세) + 무상임대차(사용대차) =====
  // 전세·월세 = 법무부 주택임대차표준계약서(2023.10.6. 개정, 공공누리 제1유형, 원본 ~/notes/formda-realestate/housing.pdf) 조항·특약·별지 문구 그대로.
  // 폼다가 바꾼 곳: ① 직거래면 제12조(중개보수)·제13조(확인설명서 교부)·개업공인중개사 칸을 빼고 맺음 문장에서 개업공인중개사를 뺌,
  // ② 직거래에서 미납 국세·선순위 확정일자 "있음"은 중개대상물 확인설명서 대신 내용을 직접 적음, ③ 쪽 나눔(원본 3쪽 → 3쪽, 별지1·2는 선택),
  // ④ 입력값에 맞춰 칸을 줄임: 중도금 0이면 중도금 행, 전세면 차임 행을 빼고, 관리비는 고른 방식(정액/비정액/없음)만, 임차할부분 칸의 기재 안내 문구 생략,
  // ⑤ 3쪽 "※ 기타" 칸 대신 사용자 특약 줄, 특약 1·2(담보권)·3(미고지 선순위·체납)은 사용자가 뺄 수 있음(빼면 입력 화면 경고). 12/9 독립 재검증(법령) 반영.
  // 무상 = 민법 제609조~제617조(사용대차) 조문으로 폼다가 구성(법정 서식 없음, ~/notes/formda-lease2/SOURCES.txt).
  var LS_MG = [['lsMg1', '일반관리비'], ['lsMg2', '전기료'], ['lsMg3', '수도료'], ['lsMg4', '가스사용료'], ['lsMg5', '난방비'], ['lsMg6', '인터넷사용료'], ['lsMg7', 'TV사용료'], ['lsMg8', '기타관리비']];
  function lsN(v) { return Math.max(0, Math.floor(Number(v) || 0)); }
  function lsWon(n) { n = lsN(n); return n > 0 ? '금 ' + calc.korAmount(n) + '원정(₩' + comma(n) + ')' : '금　　　　　　　　원정(₩　　　　　　　)'; }
  function lsCk(on) { return on ? '■' : '□'; }
  function lsDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? korDate(v) : (String(v || '').trim() ? esc(v) : blankDate()); }
  function lsArea(v) { v = String(v || '').trim(); return v ? esc(v.replace(/\s*(㎡|m2|m²|m\^2|제곱미터)$/i, '')) + ' ㎡' : '　　　㎡'; }
  function lsBal(s) { return Math.max(0, lsN(s.lsDep) - lsN(s.lsDown) - lsN(s.lsMid)); }
  function lsBroker(s) { return s.lsBroker === 'broker'; }
  function lsMgSum(s) { return LS_MG.reduce(function (a, m) { return a + lsN(s[m[0]]); }, 0); }
  // 표준계약서 맨 위 체크: 전세 / 보증금 있는 월세 / 월세(보증금 없는 월세)
  function lsRentKind(s, cfg) { return cfg.lsKind === 'jeonse' ? 'jeonse' : (lsN(s.lsDep) > 0 ? 'depwolse' : 'wolse'); }
  function lsSpecialLines(s) { return String(s.lsSpecial || '').split('\n').map(function (l) { return l.replace(/^\s*(?:[-·•ㆍ]+|\d{1,2}[.)])\s*/, '').trim(); }).filter(Boolean); }
  function lsPage1(s, cfg) {
    var rk = lsRentKind(s, cfg), bk = lsBroker(s), ty = s.lsType || 'new';
    var dep = lsN(s.lsDep), down = lsN(s.lsDown), mid = lsN(s.lsMid), bal = lsBal(s), rent = lsN(s.lsRent);
    var noDep = cfg.lsKind !== 'jeonse' && !dep && rent > 0;
    var have = function (v, b) { return v === 'yes' ? '■' : '□'; };
    var taxYes = bk ? '있음(중개대상물 확인‧설명서 제2쪽 Ⅱ. 개업공인중개사 세부 확인사항 ‘⑨ 실제 권리관계 또는 공시되지 않은 물건의 권리사항’에 기재)'
      : '있음(내용: ' + (String(s.lsTaxNote || '').trim() ? esc(s.lsTaxNote) : '　　　　　　　　') + ')';
    var snYes = bk ? '해당 있음(중개대상물 확인‧설명서 제2쪽 Ⅱ. 개업공인중개사 세부 확인사항 ‘⑨ 실제 권리관계 또는 공시되지 않은 물건의 권리사항’에 기재)'
      : '해당 있음(내용: ' + (String(s.lsSeniorNote || '').trim() ? esc(s.lsSeniorNote) : '　　　　　　　　') + ')';
    var prev = ty === 'renew'
      ? '<div class="ls-sub">* 갱신 전 임대차계약 기간 및 금액　계약 기간: ' + lsDate(s.lsPrevFrom) + ' ~ ' + lsDate(s.lsPrevTo) +
        '　보증금: ' + (lsN(s.lsPrevDep) ? comma(lsN(s.lsPrevDep)) : '　　　　') + '원,　차임: 월 ' + (lsN(s.lsPrevRent) ? comma(lsN(s.lsPrevRent)) : '　　　') + '원</div>'
      : '';
    var mg = '', mt = s.lsMgType || 'fixed';
    if (mt === 'none') mg = '없음';
    else if (mt === 'var') mg = '(정액이 아닌 경우) 관리비의 항목 및 산정방식: ' + (String(s.lsMgVar || '').trim() ? esc(s.lsMgVar) : '　　　　　　　　　　(예: 세대별 사용량 비례, 세대수 비례)');
    else {
      var tot = lsN(s.lsMgTotal);
      mg = '(정액인 경우) 총액 ' + lsWon(tot);
      if (tot >= 100000) {
        mg += '<table class="ls-mg"><tbody>' + [0, 2, 4, 6].map(function (i) {
          return '<tr>' + [LS_MG[i], LS_MG[i + 1]].map(function (m, j) {
            var n = lsN(s[m[0]]);
            return '<td>' + (i + j + 1) + '. ' + m[1] + '</td><td class="r">' + (n ? '금 ' + comma(n) + '원정' : '금　　　　원정') + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table>';
      } else mg += '<div class="ls-sub">월 10만원 이상인 경우 세부금액 기재</div>';
    }
    var rows = [
      // 보증금 없는 월세: 보증금·계약금·잔금 줄에 빈칸 양식을 남기지 않는다(나중에 금액을 써넣을 수 있게 되므로, 12/09 배포 전 재검증)
      ['보 증 금', noDep ? '없음' : lsWon(dep)],
      ['계 약 금', noDep && !down ? '없음' : lsWon(down) + '은 계약시에 지불하고 영수함. 영수자 (　　　　　　인)'],
    ];
    if (mid) rows.push(['중 도 금', lsWon(mid) + '은 ' + lsDate(s.lsMidDate) + '에 지불하며']);
    // 계약금·중도금으로 보증금을 다 치르면 잔금 줄에 빈칸 양식을 남기지 않는다(나중에 금액을 써넣을 수 있게 되므로, 12/09 재검증)
    if (noDep) rows.push(['잔　　금', '없음']);
    else if (dep && down + mid === dep) rows.push(['잔　　금', '없음(보증금 전액을 계약금' + (mid ? '·중도금' : '') + '으로 지불)']);
    else if (dep && down + mid > dep) rows.push(['잔　　금', '(계약금·중도금 합계가 보증금보다 큽니다. 금액을 확인하세요)']);
    else rows.push(['잔　　금', lsWon(bal) + '은 ' + lsDate(s.lsBalDate) + '에 지불한다']);
    if (cfg.lsKind !== 'jeonse') rows.push(['차임(월세)', (rent ? '금 ' + calc.korAmount(rent) + '원정(₩' + comma(rent) + ')' : '금　　　　　　원정') + '은 매월 ' + (String(s.lsRentDay || '').trim() ? esc(String(s.lsRentDay).trim().replace(/^매\s*(월|달)\s*/, '').replace(/\s*일$/, '')) : '　') + '일에 지불한다' +
      '(입금계좌: ' + (String(s.lsAcct || '').trim() ? esc(s.lsAcct) : '　　　　　　　　　　') + ')']);
    rows.push(['관 리 비', mg]);
    return '<div class="lg-page ls-page">' +
      '<div class="ls-kinds">' + lsCk(rk === 'depwolse') + ' 보증금 있는 월세　' + lsCk(rk === 'jeonse') + ' 전세　' + lsCk(rk === 'wolse') + ' 월세</div>' +
      '<div class="ls-title">주택임대차표준계약서</div>' +
      '<div class="ls-notice">이 계약서는 법무부가 국토교통부·서울시 및 관련 전문가들과 함께 민법, 주택임대차보호법, 공인중개사법 등 관계법령에 근거하여 만들었습니다. 법의 보호를 받기 위해 【중요확인사항】(별지1)을 꼭 확인하시기 바랍니다.</div>' +
      '<div class="ls-lead">임대인(' + (esc(s.lsLlName) || '　　　　') + ')과 임차인(' + (esc(s.lsTnName) || '　　　　') + ')은 아래와 같이 임대차 계약을 체결한다</div>' +
      '<div class="ls-h">[임차주택의 표시]</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-c1"><col><col class="ls-c3"><col class="ls-c4"></colgroup><tbody>' +
        '<tr><th>소 재 지</th><td colspan="3">(도로명주소) ' + vOr(s.lsAddr) + '</td></tr>' +
        '<tr><th>토　　지</th><td>지목 ' + vOr(s.lsLandType) + '</td><th>면적</th><td>' + lsArea(s.lsLandArea) + '</td></tr>' +
        '<tr><th>건　　물</th><td>구조‧용도 ' + vOr(s.lsBldg) + '</td><th>면적</th><td>' + lsArea(s.lsBldgArea) + '</td></tr>' +
        '<tr><th>임차할부분</th><td>' + vOr(s.lsPart) + '</td><th>면적</th><td>' + lsArea(s.lsPartArea) + '</td></tr>' +
        '<tr><th>계약의종류</th><td colspan="3">' + lsCk(ty === 'new') + ' 신규 계약　' + lsCk(ty === 're') + ' 합의에 의한 재계약　' + lsCk(ty === 'renew') + ' ｢주택임대차보호법｣ 제6조의3의 계약갱신요구권 행사에 의한 갱신계약' + prev + '</td></tr>' +
      '</tbody></table>' +
      '<table class="ls-tbl ls-chk"><colgroup><col><col><col class="ls-c-fix"></colgroup><thead><tr><th>미납 국세･지방세</th><th>선순위 확정일자 현황</th><th>확정일자 부여란</th></tr></thead><tbody><tr>' +
        '<td>' + lsCk(s.lsTax === 'none') + ' 없음 (임대인 서명 또는 날인　　　　　　)<br>' + lsCk(s.lsTax === 'yes') + ' ' + taxYes + '</td>' +
        '<td>' + lsCk(s.lsSenior === 'none') + ' 해당 없음 (임대인 서명 또는 날인　　　　　　)<br>' + lsCk(s.lsSenior === 'yes') + ' ' + snYes + '</td>' +
        '<td class="ls-fix">※ 주택임대차계약서를 제출하고 임대차 신고의 접수를 완료한 경우에는 별도로 확정일자 부여를 신청할 필요가 없습니다.</td>' +
      '</tr></tbody></table>' +
      '<div class="ls-h">[계약내용]</div>' +
      '<p class="ls-cl"><b>제1조(보증금과 차임 및 관리비)</b> 위 부동산의 임대차에 관하여 임대인과 임차인은 합의에 의하여 보증금과 차임 및 관리비를 아래와 같이 지불하기로 한다.</p>' +
      '<table class="ls-tbl ls-money"><colgroup><col class="ls-c1"><col></colgroup><tbody>' + rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody></table>' +
    '</div>';
  }
  function lsPage2(s, cfg) {
    var rp = s.lsRepair === 'yes', by = s.lsRepairBy || 'bal', fl = s.lsRepairFail || 'deduct';
    var llb = String(s.lsLlBurden || '').trim(), tnb = String(s.lsTnBurden || '').trim();
    var cl = function (h, t) { return '<p class="ls-cl"><b>' + h + '</b> ' + t + '</p>'; };
    return '<div class="lg-page ls-page">' +
      cl('제2조(임대차기간)', '임대인은 임차주택을 임대차 목적대로 사용‧수익할 수 있는 상태로 ' + lsDate(s.lsMoveIn) + '까지 임차인에게 인도하고, 임대차기간은 인도일로부터 ' + lsDate(s.lsEnd) + '까지로 한다.') +
      cl('제3조(입주 전 수리)', '임대인과 임차인은 임차주택의 수리가 필요한 시설물 및 비용부담에 관하여 다음과 같이 합의한다.') +
      '<table class="ls-tbl ls-rep"><colgroup><col class="ls-c-rep"><col></colgroup><tbody>' +
        '<tr><th>수리 필요 시설</th><td>' + lsCk(!rp) + ' 없음　' + lsCk(rp) + ' 있음(수리할 내용: ' + (rp && String(s.lsRepairWhat || '').trim() ? esc(s.lsRepairWhat) : '　　　　　　　　　　') + ')</td></tr>' +
        '<tr><th>수리 완료 시기</th><td>' + lsCk(rp && by === 'bal') + ' 잔금지급 기일인 ' + (rp && by === 'bal' ? lsDate(s.lsBalDate) : blankDate()) + '까지　' + lsCk(rp && by === 'etc') + ' 기타 (' + (rp && by === 'etc' && String(s.lsRepairByEtc || '').trim() ? esc(s.lsRepairByEtc) : '　　　　　　') + ')</td></tr>' +
        '<tr><th>약정한 수리 완료 시기까지 미 수리한 경우</th><td>' + lsCk(rp && fl === 'deduct') + ' 수리비를 임차인이 임대인에게 지급하여야 할 보증금 또는 차임에서 공제<br>' + lsCk(rp && fl === 'etc') + ' 기타(' + (rp && fl === 'etc' && String(s.lsRepairFailEtc || '').trim() ? esc(s.lsRepairFailEtc) : '　　　　　　　　　　') + ')</td></tr>' +
      '</tbody></table>' +
      cl('제4조(임차주택의 사용·관리·수선)', '① 임차인은 임대인의 동의 없이 임차주택의 구조변경 및 전대나 임차권 양도를 할 수 없으며, 임대차 목적인 주거 이외의 용도로 사용할 수 없다.<br>② 임대인은 계약 존속 중 임차주택을 사용·수익에 필요한 상태로 유지하여야 하고, 임차인은 임대인이 임차주택의 보존에 필요한 행위를 하는 때 이를 거절하지 못한다.<br>③ 임대인과 임차인은 계약 존속 중에 발생하는 임차주택의 수리 및 비용부담에 관하여 다음과 같이 합의한다. 다만, 합의되지 아니한 기타 수선비용에 관한 부담은 민법, 판례 기타 관습에 따른다.') +
      '<table class="ls-tbl ls-rep"><colgroup><col class="ls-c-rep"><col></colgroup><tbody>' +
        '<tr><th>임대인부담</th><td>' + (llb ? esc(llb) : '<span class="ls-ex">(예컨대, 난방, 상․하수도, 전기시설 등 임차주택의 주요설비에 대한 노후·불량으로 인한 수선은 민법 제623조, 판례상 임대인이 부담하는 것으로 해석됨)</span>') + '</td></tr>' +
        '<tr><th>임차인부담</th><td>' + (tnb ? esc(tnb) : '<span class="ls-ex">(예컨대, 임차인의 고의․과실에 기한 파손, 전구 등 통상의 간단한 수선, 소모품 교체 비용은 민법 제623조, 판례상 임차인이 부담하는 것으로 해석됨)</span>') + '</td></tr>' +
      '</tbody></table>' +
      '<p class="ls-cl">④ 임차인이 임대인의 부담에 속하는 수선비용을 지출한 때에는 임대인에게 그 상환을 청구할 수 있다.</p>' +
      cl('제5조(계약의 해제)', '임차인이 임대인에게 중도금(중도금이 없을 때는 잔금)을 지급하기 전까지, 임대인은 계약금의 배액을 상환하고, 임차인은 계약금을 포기하고 이 계약을 해제할 수 있다.') +
      cl('제6조(채무불이행과 손해배상)', '당사자 일방이 채무를 이행하지 아니하는 때에는 상대방은 상당한 기간을 정하여 그 이행을 최고하고 계약을 해제할 수 있으며, 그로 인한 손해배상을 청구할 수 있다. 다만, 채무자가 미리 이행하지 아니할 의사를 표시한 경우의 계약해제는 최고를 요하지 아니한다.') +
      cl('제7조(계약의 해지)', '① 임차인은 본인의 과실 없이 임차주택의 일부가 멸실 기타 사유로 인하여 임대차의 목적대로 사용할 수 없는 경우에는 계약을 해지할 수 있다.<br>② 임대인은 임차인이 2기의 차임액에 달하도록 연체하거나, 제4조 제1항을 위반한 경우 계약을 해지할 수 있다.') +
      cl('제8조(갱신요구와 거절)', '① 임차인은 임대차기간이 끝나기 6개월 전부터 2개월 전까지의 기간에 계약갱신을 요구할 수 있다. 다만, 임대인은 자신 또는 그 직계존속·직계비속의 실거주 등 주택임대차보호법 제6조의3 제1항 각 호의 사유가 있는 경우에 한하여 계약갱신의 요구를 거절할 수 있다. ※ 별지2) 계약갱신거절통지서 양식 사용 가능<br>② 임대인이 주택임대차보호법 제6조의3 제1항 제8호에 따른 실거주를 사유로 갱신을 거절하였음에도 불구하고 갱신요구가 거절되지 아니하였더라면 갱신되었을 기간이 만료되기 전에 정당한 사유 없이 제3자에게 주택을 임대한 경우, 임대인은 갱신거절로 인하여 임차인이 입은 손해를 배상하여야 한다.<br>③ 제2항에 따른 손해배상액은 주택임대차보호법 제6조의3 제6항에 의한다.') +
      cl('제9조(계약의 종료)', '임대차계약이 종료된 경우에 임차인은 임차주택을 원래의 상태로 복구하여 임대인에게 반환하고, 이와 동시에 임대인은 보증금을 임차인에게 반환하여야 한다. 다만, 시설물의 노후화나 통상 생길 수 있는 파손 등은 임차인의 원상복구의무에 포함되지 아니한다.') +
      cl('제10조(비용의 정산)', '① 임차인은 계약종료 시 공과금과 관리비를 정산하여야 한다.<br>② 임차인은 이미 납부한 관리비 중 장기수선충당금을 임대인(소유자인 경우)에게 반환 청구할 수 있다. 다만, 관리사무소 등 관리주체가 장기수선충당금을 정산하는 경우에는 그 관리주체에게 청구할 수 있다.') +
      cl('제11조(분쟁의 해결)', '임대인과 임차인은 본 임대차계약과 관련한 분쟁이 발생하는 경우, 당사자 간의 협의 또는 주택임대차분쟁조정위원회의 조정을 통해 호혜적으로 해결하기 위해 노력한다.') +
    '</div>';
  }
  function lsSignTable(s, bk, shop) {   // shop: 상가 표준계약서 서명란 칸 이름(주민등록번호(법인등록번호), 성명(회사명))
    var side = function (who, p) {
      var ag = s.lsAgSide === p;
      return '<tr><th rowspan="3" class="ls-who">' + who + '</th><th>주　　소</th><td colspan="5">' + vOr(s[p === 'll' ? 'lsLlAddr' : 'lsTnAddr']) + '</td><td rowspan="2" class="ls-sg">서명 또는<br>날인 ㊞</td></tr>' +
        '<tr><th>주민등록번호' + (shop ? '<br><span class="ls-ths">(법인등록번호)</span>' : '') + '</th><td>' + vOr(s[p === 'll' ? 'lsLlId' : 'lsTnId']) + '</td><th>전　화</th><td>' + vOr(s[p === 'll' ? 'lsLlTel' : 'lsTnTel']) + '</td><th>성　명' + (shop ? '<br><span class="ls-ths">(회사명)</span>' : '') + '</th><td>' + vOr(s[p === 'll' ? 'lsLlName' : 'lsTnName']) + '</td></tr>' +
        '<tr><th>대 리 인</th><td colspan="2">주소 ' + (ag ? vOr(s.lsAgAddr) : '') + '</td><td colspan="2">주민등록번호 ' + (ag ? vOr(s.lsAgId) : '') + '</td><td colspan="2">성명 ' + (ag ? vOr(s.lsAgName) : '') + '</td></tr>';
    };
    var h = '<table class="ls-tbl ls-sign"><colgroup><col class="ls-c-who"><col class="ls-c-k"><col><col class="ls-c-k2"><col><col class="ls-c-k2"><col><col class="ls-c-sg"></colgroup><tbody>' + side('임대인', 'll') + side('임차인', 'tn') + '</tbody></table>';
    if (bk) {
      var bc = '<td><div class="ls-bk"><span>사무소소재지</span><span>사무소명칭</span><span>대　　표　　　　　　서명 및 날인 ㊞</span><span>등 록 번 호　　　　　전화</span><span>소속공인중개사　　　서명 및 날인 ㊞</span></div></td>';
      h += '<table class="ls-tbl ls-bkt"><tbody><tr><th class="ls-who">개업<br>공인<br>중개사</th>' + bc + bc + '</tr></tbody></table>';
    }
    return h;
  }
  function lsPage3(s, cfg) {
    var bk = lsBroker(s), sp = [], cl = function (h, t) { return '<p class="ls-cl"><b>' + h + '</b> ' + t + '</p>'; };
    if (s.lsSp1 !== 'off') {
      sp.push('주택을 인도받은 임차인은 ' + lsDate(s.lsSp1Date) + '까지 주민등록(전입신고)과 주택임대차계약서상 확정일자를 받기로 하고, 임대인은 위 약정일자의 다음날까지 임차주택에 저당권 등 담보권을 설정할 수 없다.');
      sp.push('임대인이 위 특약에 위반하여 임차주택에 저당권 등 담보권을 설정한 경우에는 임차인은 임대차계약을 해제 또는 해지할 수 있다. 이 경우 임대인은 임차인에게 위 특약 위반으로 인한 손해를 배상하여야 한다.');
    }
    if (s.lsSp3 !== 'off') sp.push('임대차계약을 체결한 임차인은 임대차계약 체결 시를 기준으로 임대인이 사전에 고지하지 않은 선순위 임대차 정보(주택임대차보호법 제3조의6 제3항)가 있거나 미납 또는 체납한 국세･지방세가 ' + (String(s.lsSp3Amt == null ? '' : s.lsSp3Amt).trim() !== '' ? comma(lsN(s.lsSp3Amt)) : '＿＿＿＿＿') + '원을 초과하는 것을 확인한 경우 임대차기간이 시작하는 날까지 제5조에도 불구하고 계약금 등의 명목으로 임대인에게 교부한 금전 기타 물건을 포기하지 않고 임대차계약을 해제할 수 있다.');
    sp.push('주택임대차계약과 관련하여 분쟁이 있는 경우 임대인 또는 임차인은 법원에 소를 제기하기 전에 먼저 주택임대차분쟁조정위원회에 조정을 신청한다. <span class="ls-nw">( ' + lsCk(s.lsSp4 === 'agree') + ' 동의　' + lsCk(s.lsSp4 === 'disagree') + ' 미동의 )</span><div class="ls-sub">※ 주택임대차분쟁조정위원회 조정을 통할 경우 60일(최대 90일) 이내 신속하게 조정 결과를 받아볼 수 있습니다.</div>');
    var p5 = s.lsSp5 === 'yes';
    sp.push('주택의 철거 또는 재건축에 관한 구체적 계획 ( ' + lsCk(s.lsSp5 === 'none') + ' 없음　' + lsCk(p5) + ' 있음　※공사시기 : ' + (p5 && String(s.lsSp5When || '').trim() ? esc(s.lsSp5When) : '　　　　') + '　※ 소요기간 : ' + (p5 && String(s.lsSp5Dur || '').trim() ? esc(String(s.lsSp5Dur).replace(/개월$/, '')) : '　') + '개월)');
    sp.push('상세주소가 없는 경우 임차인의 상세주소부여 신청에 대한 소유자 동의여부 <span class="ls-nw">( ' + lsCk(s.lsSp6 === 'agree') + ' 동의　' + lsCk(s.lsSp6 === 'disagree') + ' 미동의 )</span>');
    lsSpecialLines(s).forEach(function (l) { sp.push(esc(l)); });
    return '<div class="lg-page ls-page">' +
      (bk ? cl('제12조(중개보수 등)', '중개보수는 거래 가액의　　　%인　　　　　　원(□ 부가가치세 포함　□ 불포함)으로 임대인과 임차인이 각각 부담한다. 다만, 개업공인중개사의 고의 또는 과실로 인하여 중개의뢰인간의 거래행위가 무효‧취소 또는 해제된 경우에는 그러하지 아니하다.') +
        cl('제13조(중개대상물확인․설명서 교부)', '개업공인중개사는 중개대상물 확인․설명서를 작성하고 업무보증관계증서(공제증서등) 사본을 첨부하여　　　　년　　월　　일 임대인과 임차인에게 각각 교부한다.') : '') +
      '<div class="ls-h">[특약사항]</div>' +
      '<ul class="ls-sp">' + sp.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
      '<p class="ls-close">본 계약을 증명하기 위하여 계약 당사자가 이의 없음을 확인하고 각각 서명․날인 후 ' + (bk ? '임대인, 임차인, 개업공인중개사는' : '임대인과 임차인은') + ' 매 장마다 간인하여, 각각 1통씩 보관한다.</p>' +
      '<div class="ls-date">' + lsDate(s.date) + '</div>' +
      lsSignTable(s, bk) +
      '<div class="ls-src">법무부 주택임대차표준계약서(2023. 10. 6. 개정)를 바탕으로 작성' + (bk ? '' : ' · 직거래로 중개 관련 조항(제12조·제13조)과 개업공인중개사 칸 생략') + '</div>' +
    '</div>';
  }
  function lsAnnex1() {
    var g = function (label, body) { return '<div class="ls-ax-g"><div class="ls-ax-l">' + label + '</div><div class="ls-ax-b">' + body + '</div></div>'; };
    var h = function (t) { return '<div class="ls-ax-h">【' + t + '】</div>'; };
    var p = function (t) { return '<p>' + t + '</p>'; };
    return '<div class="lg-page ls-page ls-annex">' +
      '<div class="ls-ax-t">별지1)　법의 보호를 받기 위한 중요사항! 반드시 확인하세요</div>' +
      g('계약 체결 시<br>꼭 확인하세요',
        h('대항력 및 우선변제권 확보') +
        p('① 임차인이 주택의 인도와 주민등록을 마친 때에는 그 다음날부터 제3자에게 임차권을 주장할 수 있고, 계약서에 확정일자까지 받으면 후순위권리자나 그 밖의 채권자에 우선하여 변제받을 수 있으며, 주택의 점유와 주민등록은 임대차 기간 중 계속 유지하고 있어야 합니다.') +
        p('② 등기사항증명서, 미납국세·지방세, 다가구주택 확정일자 현황 등을 반드시 확인하여 선순위 권리자 및 금액을 확인하고 계약 체결여부를 결정하여야 보증금을 지킬 수 있습니다.') +
        p('※ 임차인은 임대인의 동의를 받아 미납국세·지방세는 관할 세무서에서, 확정일자 현황은 관할 주민센터‧등기소에서 확인할 수 있습니다.') +
        h('임대차 신고의무 및 확정일자 부여 의제') +
        p('① 수도권 전역, 광역시, 세종시 및 도(道)의 시(市) 지역에서 보증금 6천만원 또는 월차임 30만원을 초과하여 주택임대차계약을 체결(금액의 변동이 있는 재계약･갱신계약 포함)한 경우, 임대인과 임차인은 계약체결일로부터 30일 이내에 시군구청에 해당 계약을 공동(계약서를 제출하는 경우 단독신고 가능)으로 신고하여야 합니다.') +
        p('② 주택임대차계약서를 제출하고 임대차 신고의 접수를 완료한 경우, 임대차 신고필증상 접수완료일에 확정일자가 부여된 것으로 간주되므로, 별도로 확정일자 부여를 신청할 필요가 없습니다.')) +
      g('계약기간 중<br>꼭 확인하세요',
        h('차임증액청구') +
        p('계약기간 중이나 임차인의 계약갱신요구권 행사로 인한 갱신 시 차임‧보증금을 증액하는 경우에는 기존 차임·보증금의 5%를 초과하여 증액하지 못하고, 계약체결 또는 약정한 차임 등의 증액이 있은 후 1년 이내에는 하지 못합니다.') +
        h('묵시적 갱신 등') +
        p('① 임대인은 임대차기간이 끝나기 6개월부터 2개월* 전까지, 임차인은 2개월 전까지 각 상대방에게 계약을 종료하겠다거나 조건을 변경하여 재계약을 하겠다는 취지의 통지를 하지 않으면 종전 임대차와 동일한 조건으로 자동 갱신됩니다.') +
        p('* 기존 규정은 1개월이고, ’20. 12. 10. 이후 최초로 체결되거나 갱신된 계약의 경우 2개월이 적용됩니다.') +
        p('② 제1항에 따라 갱신된 임대차의 존속기간은 2년입니다. 이 경우, 임차인은 언제든지 계약을 해지할 수 있지만 임대인은 계약서 제7조의 사유 또는 임차인과의 합의가 있어야 계약을 해지할 수 있습니다.') +
        h('계약갱신요구 등') +
        p('① 임차인이 임대차기간이 만료되기 6개월 전부터 2개월* 전까지 사이에 계약갱신을 요구할 경우 임대인은 정당한 사유 없이 거절하지 못하고, 갱신거절 시 별지 2에 게재된 계약갱신 거절통지서 양식을 활용할 수 있습니다.') +
        p('* 기존 규정은 1개월이고, ’20. 12. 10. 이후 최초로 체결되거나 갱신된 계약의 경우 2개월이 적용됩니다.') +
        p('② 임차인은 계약갱신요구권을 1회에 한하여 행사할 수 있고, 이 경우 갱신되는 임대차의 존속기간은 2년, 나머지 조건은 전 임대차와 동일한 조건으로 다시 계약된 것으로 봅니다. 다만, 차임과 보증금의 증액은 청구 당시의 차임 또는 보증금 액수의 100분의 5를 초과하지 아니하는 범위에서만 가능합니다.') +
        p('③ 묵시적 갱신이나 합의에 의한 재계약의 경우 임차인이 갱신요구권을 사용한 것으로 볼 수 없으므로, 임차인은 주택임대차보호법에 따라 임대기간 중 1회로 한정되어 인정되는 갱신요구권을 차후에 사용할 수 있습니다.')) +
      g('계약종료 시<br>꼭 확인하세요',
        h('보증금액 증액시 확정일자 날인') +
        p('계약기간 중 보증금을 증액하거나, 재계약 또는 계약갱신 과정에서 보증금을 증액한 경우에는 증액된 보증금액에 대한 우선변제권을 확보하기 위하여 반드시 다시 확정일자를 받아야 합니다.')) +
      '<div class="ls-ax-foot">주택임대차 관련 분쟁은 전문가로 구성된 대한법률구조공단, 한국부동산원, 한국토지주택공사, 지방자치단체에 설치된 주택임대차분쟁조정위원회에서 신속하고 효율적으로 해결할 수 있습니다.</div>' +
    '</div>';
  }
  // 별지2 계약갱신 거절통지서: 원본처럼 빈 양식. 당사자·목적물·기간만 계약서 값으로 채운다(거절 사유·날짜는 쓸 때 직접)
  function lsAnnex2(s) {
    var R = [
      '1. 임차인이 2기의 차임액에 해당하는 금액에 이르도록 차임을 연체한 사실이 있는 경우',
      '2. 임차인이 거짓이나 그 밖의 부정한 방법으로 임차한 경우',
      '3. 서로 합의하여 임대인이 임차인에게 상당한 보상을 제공한 경우<br>　(상당한 보상의 내용 :　　　　　　　　　　　　　　　　　　　　　)',
      '4. 임차인이 임대인의 동의 없이 목적 주택의 전부 또는 일부를 전대(轉貸)한 경우',
      '5. 임차인이 임차한 주택의 전부 또는 일부를 고의나 중대한 과실로 파손한 경우',
      '6. 임차한 주택의 전부 또는 일부가 멸실되어 임대차의 목적을 달성하지 못할 경우',
      '7. 주택의 전부 또는 대부분을 철거･재건축하기 위하여 점유를 회복할 필요가 있는 경우',
      '　7-1. 임대차계약 체결 당시 공사시기 및 소요기간 등을 포함한 철거 또는 재건축 계획을 임차인에게 구체적으로 고지하고 그 계획에 따르는 경우',
      '　7-2. 건물이 노후ㆍ훼손 또는 일부 멸실되는 등 안전사고의 우려가 있는 경우',
      '　7-3. 다른 법령에 따라 철거 또는 재건축이 이루어지는 경우',
      '8. 임대인 또는 임대인의 직계존비속이 목적 주택에 실제 거주하려는 경우<br>　(실거주자 성명:　　　　　　, 임대인과의 관계 : □ 본인 □ 직계존속 □ 직계비속)',
      '9. 그 밖에 임차인이 임차인으로서의 의무를 현저히 위반하거나 임대차를 계속하기 어려운 중대한 사유가 있는 경우',
    ];
    return '<div class="lg-page ls-page ls-annex">' +
      '<div class="ls-ax-t2">별지2)</div><div class="ls-title ls-t2">계약갱신 거절통지서</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-c-who"><col class="ls-c-k"><col><col class="ls-c-who"><col class="ls-c-k"><col></colgroup><tbody>' +
        '<tr><th rowspan="3" class="ls-who">임대인</th><th>성　　명</th><td>' + vOr(s.lsLlName) + '</td><th rowspan="3" class="ls-who">임차인</th><th>성　　명</th><td>' + vOr(s.lsTnName) + '</td></tr>' +
        '<tr><th>주　　소</th><td>' + vOr(s.lsLlAddr) + '</td><th>주　　소</th><td>' + vOr(s.lsTnAddr) + '</td></tr>' +
        '<tr><th>연 락 처</th><td>' + vOr(s.lsLlTel) + '</td><th>연 락 처</th><td>' + vOr(s.lsTnTel) + '</td></tr>' +
        '<tr><th colspan="2">임차목적물 주소</th><td colspan="4">' + vOr([s.lsAddr, s.lsPart].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' ')) + '</td></tr>' +
        '<tr><th colspan="2">임대차계약 기간</th><td colspan="4">' + lsDate(s.lsMoveIn) + ' ~ ' + lsDate(s.lsEnd) + '</td></tr>' +
      '</tbody></table>' +
      '<p class="ls-cl ls-a2lead">임대인(' + (esc(s.lsLlName) || '＿＿＿＿＿') + ')은 임차인(' + (esc(s.lsTnName) || '＿＿＿＿＿') + ')로부터 ＿＿＿＿년 ＿＿월 ＿＿일 주택임대차계약의 갱신을 요구받았으나, 아래와 같은 법률상 사유로 위 임차인에게 갱신요구를 거절한다는 의사를 통지합니다.</p>' +
      '<table class="ls-tbl ls-a2"><colgroup><col><col class="ls-a2c"></colgroup><thead><tr><th colspan="2">계약갱신거절 사유 (주택임대차보호법 제6조의3 제1항 각 호)</th></tr></thead><tbody>' +
        R.map(function (t, i) { return '<tr><td>' + t + '</td><td class="ls-a2c">' + (i === 6 ? '' : '□') + '</td></tr>'; }).join('') +
        '<tr><td colspan="2" class="ls-a2box">* 위 계약갱신거절 사유를 보충설명하기 위한 구체적 사정<div class="ls-a2blank"></div></td></tr>' +
      '</tbody></table>' +
      '<p class="ls-sub">※ 선택하신 사유를 소명할 수 있는 문서 등 별도의 자료가 있는 경우, 해당 자료들을 본 통지서에 첨부하여 임차인에게 전달해주시기 바랍니다.</p>' +
      '<div class="ls-a2sign">작성일자 :　　　　년　　월　　일<br>임대인 :　　　　　　　　(서명 또는 날인)</div>' +
      '<p class="ls-sub">* 거절통지의 효력은 위 계약갱신 거절통지서를 작성 및 발송한 후, 임차인에게 통지가 도달한 때에 발생합니다.</p>' +
    '</div>';
  }
  // 무상임대차(사용대차) 한 장: 민법 제609조~제617조
  // ===== 12/23 임대차 연장·갱신 계약서 (lsKind 'renew') =====
  // 한 장. 바뀌는 것(기간·보증금·차임)만 적고 나머지는 기존 계약을 따른다. 근거 ~/notes/formda-leaserenew/조사요약_1223.md
  function lsRnNext(iso) {   // 기존 종료일 다음 날(갱신 시작일을 비웠을 때)
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3] + 1), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  // 입력 화면 안내와 문서가 같은 값을 쓰도록 계산을 한곳에 둔다
  function lsRnCalc(s) {
    var od = lsN(s.lsRnOldDep), orr = lsN(s.lsRnOldRent), nd = lsN(s.lsRnDep), nr = lsN(s.lsRnRent);
    var from = s.lsRnFrom || lsRnNext(s.lsRnOldTo), shop = s.lsRnBld === 'shop', right = s.lsRnWay === 'right';
    return {
      od: od, orr: orr, nd: nd, nr: nr, dd: nd - od, dr: nr - orr, from: from, fromAuto: !s.lsRnFrom && !!from, to: s.lsRnTo || '',
      shop: shop, right: right, rentOn: orr > 0 || nr > 0,
      capD: Math.floor(od * 1.05), capR: Math.floor(orr * 1.05),
      overD: right && od > 0 && nd > Math.floor(od * 1.05), overR: right && orr > 0 && nr > Math.floor(orr * 1.05),
      conv: right && od > 0 && nd < od && nr > orr,   // 보증금 일부를 월세로 바꿈(주택 제7조의2, 상가 제12조)
    };
  }
  function lsRenew(s, cfg) {
    var c = lsRnCalc(s), cl = function (n, h, t) { return '<p class="ls-cl"><b>제' + n + '조(' + h + ')</b> ' + t + '</p>'; }, n = 0;
    var who = function (k) { return esc(s[k]) || '　　　　'; }, won = function (v) { return '금 ' + comma(v) + '원'; };
    var law = c.shop ? '「상가건물 임대차보호법」 제10조' : '「주택임대차보호법」 제6조의3';
    var title = s.lsRnTitle === 'ext' ? '임대차 연장 계약서' : s.lsRnTitle === 're' ? '재 계 약 서' : '임대차 갱신 계약서';
    var lines = lsSpecialLines(s);
    var depTxt = !c.od && !c.nd ? '' : c.dd === 0 ? '보증금은 기존과 같이 ' + won(c.nd) + '으로 한다.'
      : '보증금은 ' + won(c.od) + '에서 ' + won(c.nd) + '으로 ' + (c.dd > 0 ? '올린다(증액 ' : '내린다(감액 ') + won(Math.abs(c.dd)) + '). ' +
        (c.dd > 0 ? '임차인은 증액분을 ' + (s.lsRnPayDate ? lsDate(s.lsRnPayDate) + '까지' : '　　　　년　　월　　일까지') + ' 임대인에게 지급한다.'
          : '임대인은 감액분을 ' + (s.lsRnPayDate ? lsDate(s.lsRnPayDate) + '까지' : '　　　　년　　월　　일까지') + ' 임차인에게 돌려준다.');
    var day = String(s.lsRnRentDay || '').trim();
    var rentTxt = !c.rentOn ? '' : c.nr === 0 ? '월 차임은 갱신 뒤에는 없는 것으로 한다.'
      : (c.dr === 0 ? '월 차임은 기존과 같이 ' + won(c.nr) + '으로 한다.' : '월 차임은 ' + won(c.orr) + '에서 ' + won(c.nr) + '으로 한다.') +
        (day ? ' 임차인은 ' + esc(day) + '에 지급한다.' : '');
    var way = c.right
      ? '임차인은 ' + law + '에 따른 계약갱신요구권을 행사하였고, 임대인은 이에 따라 기존 임대차계약을 갱신한다.'
      : '이 계약은 임대인과 임차인의 합의에 따른 갱신(재계약)이다.' + (s.lsRnKeep === 'on' ? ' 임차인은 이 계약으로 ' + law + '에 따른 계약갱신요구권을 행사한 것이 아니다.' : '');
    var body =
      cl(++n, '갱신 방식', way) +
      cl(++n, '기간', '갱신된 임대차 기간은 ' + (c.from ? lsDate(c.from) : '　　　　년　　월　　일') + '부터 ' + (c.to ? lsDate(c.to) : '　　　　년　　월　　일') + '까지로 한다.') +
      ((depTxt || rentTxt) ? cl(++n, '보증금과 차임', depTxt + (depTxt && rentTxt ? '<br>' : '') + rentTxt) : '') +
      cl(++n, '나머지 조건', '이 계약에서 정하지 않은 사항은 ' + (s.lsRnOldDate ? lsDate(s.lsRnOldDate) + '에 맺은 ' : '') + '기존 임대차계약의 조건에 따른다.') +
      (lines.length ? cl(++n, '특약', lines.length === 1 ? esc(lines[0]) : lines.map(function (l, i) { return (i + 1) + '. ' + esc(l); }).join('<br>')) : '');
    var row = function (h, a, b) { return '<tr><th>' + h + '</th><td>' + a + '</td><td>' + b + '</td></tr>'; };
    var per = function (a, b) { return a || b ? (a ? lsDate(a) : '　　　') + ' ~ ' + (b ? lsDate(b) : '　　　') : '&nbsp;'; };
    var cmp =
      '<table class="ls-tbl ls-rn-cmp"><colgroup><col class="ls-c1"><col><col></colgroup><thead><tr><th>구　분</th><th>기존 계약</th><th>갱신 뒤</th></tr></thead><tbody>' +
        row('기　　간', per(s.lsRnOldFrom, s.lsRnOldTo), per(c.from, c.to)) +
        row('보 증 금', c.od ? comma(c.od) + '원' : '&nbsp;', c.nd ? comma(c.nd) + '원' : '&nbsp;') +
        (c.rentOn ? row('월 차 임', c.orr ? comma(c.orr) + '원' : '없음', c.nr ? comma(c.nr) + '원' : '없음') : '') +
      '</tbody></table>';
    return '<div class="lg-page ls-page ls-free ls-rn">' +
      '<div class="ls-title">' + title + '</div>' +
      '<div class="ls-sub ls-ctr">(' + (c.shop ? '상가건물' : '주택') + ' 임대차 갱신)</div>' +
      '<div class="ls-lead">임대인 ' + who('lsLlName') + '(이하 "임대인")과 임차인 ' + who('lsTnName') + '(이하 "임차인")은 아래 부동산에 관하여 ' + (s.lsRnOldDate ? lsDate(s.lsRnOldDate) + '에 ' : '') + '맺은 임대차계약을 다음과 같이 갱신한다.</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-c1"><col></colgroup><tbody>' +
        '<tr><th>소 재 지</th><td>' + vOr(s.lsAddr) + '</td></tr>' +
        '<tr><th>임차할부분</th><td>' + vOr(s.lsPart) + '</td></tr>' +
      '</tbody></table>' +
      cmp + body +
      '<p class="ls-close">이 계약을 증명하기 위하여 계약서 2통을 작성하여 임대인과 임차인이 서명 또는 날인한 후 각 1통씩 보관한다.</p>' +
      '<div class="ls-date">' + lsDate(s.date) + '</div>' +
      '<table class="ls-tbl ls-sign"><colgroup><col class="ls-c-who"><col class="ls-c-k"><col><col class="ls-c-k2"><col><col class="ls-c-sg"></colgroup><tbody>' +
        [['임 대 인', 'lsLlName', 'lsLlAddr', 'lsLlTel'], ['임 차 인', 'lsTnName', 'lsTnAddr', 'lsTnTel']].map(function (p) {
          return '<tr><th rowspan="2" class="ls-who">' + p[0] + '</th><th>주　　소</th><td colspan="3">' + vOr(s[p[2]]) + '</td><td rowspan="2" class="ls-sg">서명 또는<br>날인 ㊞</td></tr>' +
            '<tr><th>성　　명</th><td>' + vOr(s[p[1]]) + '</td><th>전　화</th><td>' + vOr(s[p[3]]) + '</td></tr>';
        }).join('') +
      '</tbody></table>' +
    '</div>';
  }
  function lsFree(s, cfg) {
    var biz = s.lsUse === 'biz', cl = function (n, h, t) { return '<p class="ls-cl"><b>제' + n + '조(' + h + ')</b> ' + t + '</p>'; }, n = 0;
    var useTxt = biz ? '사업장' : '주거', end = String(s.lsEnd || '').trim();
    var costWho = s.lsCost === 'll' ? '대주' : '차주';   // 관리비·사용료 부담자(통상의 필요비와 별도)
    var lines = lsSpecialLines(s), who = function (k) { return esc(s[k]) || '　　　　'; };
    var rel = String(s.lsRel || '').trim();
    var body = '' +
      cl(++n, '목적', '대주(빌려주는 사람)는 위 표시 부동산을 차주(빌려 쓰는 사람)에게 <b>무상으로</b> ' + useTxt + ' 용도로 사용·수익하게 하고, 차주는 보증금이나 차임을 지급하지 않고 이를 사용한 뒤 반환하기로 한다(민법 제609조 사용대차).') +
      cl(++n, '기간', end ? '사용 기간은 ' + lsDate(s.lsMoveIn) + '부터 ' + lsDate(end) + '까지로 하며, 차주는 그날까지 목적물을 반환한다.'
        : '사용은 ' + lsDate(s.lsMoveIn) + '부터 시작하며, 반환 시기는 정하지 않는다. 차주는 ' + useTxt + ' 용도의 사용이 끝나면 반환하고, 사용에 충분한 기간이 지나면 대주는 언제든지 계약을 해지할 수 있다(민법 제613조 제2항).') +
      cl(++n, '비용', '목적물의 통상의 필요비는 차주가 부담한다(민법 제611조 제1항). 이와 별도로 관리비와 수도·전기·가스 등 사용료는 ' + costWho + '가 부담한다.') +
      cl(++n, '사용 방법', '① 차주는 이 계약과 목적물의 성질에 따라 ' + useTxt + ' 용도로만 사용한다.<br>② 차주는 대주의 승낙 없이 제3자에게 목적물을 사용·수익하게 하지 못한다.<br>③ 차주가 제1항이나 제2항을 위반하면 대주는 계약을 해지할 수 있다(민법 제610조).') +
      cl(++n, '반환과 원상회복', '차주는 목적물을 반환할 때 원래 상태로 회복하여야 하며, 차주가 붙여 둔 물건은 철거할 수 있다(민법 제615조).') +
      cl(++n, '계약의 해지', '차주가 사망하거나 파산선고를 받은 때에는 대주는 계약을 해지할 수 있다(민법 제614조).') +
      cl(++n, '청구 기간', '계약 위반 사용으로 생긴 손해배상 청구와 차주가 쓴 비용의 상환 청구는 대주가 목적물을 반환받은 날부터 6개월 안에 하여야 한다(민법 제617조).') +
      cl(++n, '확인', '이 계약은 금전 대가가 없는 사용대차이며, 차주는 대주에게 보증금이나 차임을 지급한 사실이 없음을 확인한다.') +
      (lines.length ? cl(++n, '특약', lines.length === 1 ? esc(lines[0]) : lines.map(function (l, i) { return (i + 1) + '. ' + esc(l); }).join('<br>')) : '');
    return '<div class="lg-page ls-page ls-free">' +
      '<div class="ls-title">무상임대차 계약서</div>' +
      '<div class="ls-sub ls-ctr">(민법상 사용대차)</div>' +
      '<div class="ls-lead">대주 ' + who('lsLlName') + '(이하 "대주")와 차주 ' + who('lsTnName') + '(이하 "차주")' + (rel ? '(관계: ' + esc(rel) + ')' : '') + '는 아래 부동산에 관하여 다음과 같이 무상임대차(사용대차) 계약을 맺는다.</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-c1"><col><col class="ls-c3"><col class="ls-c4"></colgroup><tbody>' +
        '<tr><th>소 재 지</th><td colspan="3">' + vOr(s.lsAddr) + '</td></tr>' +
        '<tr><th>건　　물</th><td>구조‧용도 ' + vOr(s.lsBldg) + '</td><th>면적</th><td>' + lsArea(s.lsBldgArea) + '</td></tr>' +
        '<tr><th>' + (biz ? '사용할 부분' : '사용할부분') + '</th><td>' + vOr(s.lsPart) + '</td><th>면적</th><td>' + lsArea(s.lsPartArea) + '</td></tr>' +
        '<tr><th>사용 용도</th><td colspan="3">' + lsCk(!biz) + ' 주거　' + lsCk(biz) + ' 사업장</td></tr>' +
      '</tbody></table>' +
      body +
      '<p class="ls-close">이 계약을 증명하기 위하여 계약서 2통을 작성하여 대주와 차주가 서명 또는 날인한 후 각 1통씩 보관한다.</p>' +
      '<div class="ls-date">' + lsDate(s.date) + '</div>' +
      '<table class="ls-tbl ls-sign"><colgroup><col class="ls-c-who"><col class="ls-c-k"><col><col class="ls-c-k2"><col><col class="ls-c-sg"></colgroup><tbody>' +
        [['대　주', 'lsLlName', 'lsLlId', 'lsLlAddr', 'lsLlTel'], ['차　주', 'lsTnName', 'lsTnId', 'lsTnAddr', 'lsTnTel']].map(function (p) {
          return '<tr><th rowspan="2" class="ls-who">' + p[0] + '</th><th>주　　소</th><td colspan="3">' + vOr(s[p[3]]) + '</td><td rowspan="2" class="ls-sg">서명 또는<br>날인 ㊞</td></tr>' +
            '<tr><th>성　　명</th><td>' + vOr(s[p[1]]) + '</td><th>전　화</th><td>' + vOr(s[p[4]]) + '</td></tr>';
        }).join('') +
      '</tbody></table>' +
    '</div>';
  }
  // 12/11 농지 임대차: 농식품부 "농지 임대차 계약서 양식"(2022. 8. 10. 게시, 공공누리 출처표시, 원문 ~/notes/formda-lease2/mafra_farmland_lease_form.hwpx) 표·조항 그대로.
  // 바꾼 곳: 제2조 빈칸은 입력값(기간 "( )년"은 날짜로 계산, 년 단위가 아니면 "(2년 6개월)로"), 특약은 적었을 때만 제8조 아래, 직거래면 중개인 줄 생략, 맨 아래 출처 줄
  function lsFmTerm(a, b) {
    var re = /^(\d{4})-(\d{2})-(\d{2})$/, x = re.exec(String(a || '')), y = re.exec(String(b || ''));
    if (!x || !y || b <= a) return '';
    var iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
    for (var n = 1; n <= 1200; n++) {
      var d = new Date(+x[1], +x[2] - 1 + n, +x[3]);
      var cut = d.getDate() !== +x[3]; if (cut) d = new Date(+x[1], +x[2] + n, 0);   // 1월 31일 + 1개월 = 2월 말일
      var e = cut ? d : new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);   // 해당일이 없으면 말일이 끝나는 날이라 하루 전은 인정하지 않는다(민법 제160조 제3항)
      if (b === iso(d) || b === iso(e)) return n % 12 === 0 ? String(n / 12) : n > 12 ? Math.floor(n / 12) + '년 ' + (n % 12) + '개월' : n + '개월';
      if (iso(e) > b) return '';
    }
    return '';
  }
  function lsFarm(s, cfg) {
    var bk = s.lsBroker === 'broker', cash = s.lsFmPay !== 'goods', rent = lsN(s.lsFmRent), goods = String(s.lsFmGoods || '').trim();
    var cl = function (n, h, t) { return '<p class="ls-cl"><b>제' + n + '조(' + h + ')</b> ' + t + '</p>'; };
    var term = lsFmTerm(s.lsFmFrom, s.lsFmTo), lines = lsSpecialLines(s);
    var termTxt = !term ? '(　　)년으로' : /^\d+$/.test(term) ? '(' + term + ')년으로' : '(' + term + ')로';
    var rentCell = cash ? (rent ? comma(rent) + '원' : '&nbsp;') : vOr(goods);
    var how = lsCk(cash && rent > 0) + '현금 금 ' + (cash && rent ? calc.korAmount(rent) : '　　　　') + '원정<br>' + lsCk(!cash && !!goods) + '현물(' + (!cash && goods ? esc(goods) : '　　　　　　') + ')';
    return '<div class="lg-page ls-page ls-free ls-farm">' +
      '<div class="ls-title">농지임대차 계약서</div>' +
      '<div class="ls-h">[농지의 표시]</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-fm-k"><col><col class="ls-fm-k2"><col class="ls-fm-k"><col></colgroup><tbody>' +
        '<tr><th>소 재 지</th><td colspan="2">' + vOr(s.lsFmAddr) + '</td><th>지　　번</th><td>' + vOr(s.lsFmLot) + '</td></tr>' +
        '<tr><th>지　　목</th><td>' + vOr(s.lsFmJimok) + '</td><th>면　적</th><td colspan="2">' + lsArea(s.lsFmArea) + '</td></tr>' +
        '<tr><th>임대차할 부분</th><td>' + vOr(s.lsFmPart) + '</td><th>면　적</th><td colspan="2">' + lsArea(s.lsFmPartArea) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="ls-h">[부대물건의 표시]</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-fm-k2"><col><col class="ls-fm-k"><col><col class="ls-fm-k2"><col></colgroup><tbody>' +
        '<tr><th>과수</th><td>' + vOr(s.lsFmTree) + '</td><th>설비/시설</th><td>' + vOr(s.lsFmFac) + '</td><th>농막</th><td>' + vOr(s.lsFmHut) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="ls-h">[계약내용]</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-fm-k"><col><col class="ls-fm-k"><col><col class="ls-fm-k"><col class="ls-fm-how"></colgroup><tbody>' +
        '<tr><th>연간 임차료</th><td>' + rentCell + '</td><th>임차료 지급일</th><td>' + vOr(s.lsFmPayDay) + '</td><th>임차료 지급방법</th><td>' + how + '</td></tr>' +
      '</tbody></table>' +
      cl(1, '의무', '본 계약의 당사자는 농지법 제23조 내지 제27조을 준수하여야 한다.') +
      cl(2, '존속기간', '임대인은 위 농지를 임대차 목적대로 사용 수익할 수 있는 상태로 ' + lsDate(s.lsFmFrom) + '까지 임차인에게 인도하며, 임대차 기간은 인도일로부터 ' + lsDate(s.lsFmTo) + '까지 ' + termTxt + ' 한다.') +
      cl(3, '비용부담', '임차농지의 사용수익에 필요한 통상의 필요한 비용(공과금 등)은 임차인이 부담하되, 그 범위를 넘는 유익비는 임대인이 부담한다.') +
      cl(4, '임대차 농지의 사용․관리', '임차인은 임대인의 동의 없이 위 농지의 용도를 변경하거나 전대 및 임차권 양도를 할 수 없다.') +
      cl(5, '계약의 해제', '임대인 또는 임차인이 본 계약상의 내용에 대하여 불이행이 있을 경우 그 상대방은 불이행한 자에 대하여 서면으로 최고하고 계약을 해제할 수 있으며, 계약 당사자는 계약해제에 따른 손해배상을 각각 상대방에 대하여 청구할 수 있다.') +
      cl(6, '계약의 변경', '계약기간 중 계약사항의 변경은 당사자의 서면합의에 의해서만 변경될 수 있으며, 계약서상에 명시되지 않은 부분에 대하여는 농지법 및 민법, 판례, 기타 일반적인 상관례에 따르기로 한다.') +
      cl(7, '계약의 종료', '임대차 계약이 종료된 경우에 임차인은 농지를 원래의 상태로 복구하여 임대인에게 반환하여야 한다.') +
      cl(8, '계약의 갱신', '임차기간이 만료할 때에 임대차 계약을 갱신할 수 있다. 다만 임대인이 임대차 기간이 끝나기 3개월 전까지 임차인에게 임대차계약을 갱신하지 아니한다는 뜻이나, 임대차 계약 조건을 변경한다는 뜻을 통지하지 아니하면 그 임대차 기간이 끝난 때에 이전의 임대차 계약과 같은 조건으로 다시 임대차 계약을 한 것으로 본다.') +
      (lines.length ? '<p class="ls-cl"><b>특약사항</b> ' + (lines.length === 1 ? esc(lines[0]) : lines.map(function (l, i) { return (i + 1) + '. ' + esc(l); }).join('<br>')) + '</p>' : '') +
      '<p class="ls-close">본 계약을 증명하기 위하여 계약 당사자가 이의 없음을 확인하고, 각각 1통씩 보관한다.</p>' +
      '<div class="ls-date">' + lsDate(s.date) + '</div>' +
      '<table class="ls-tbl ls-sign"><colgroup><col class="ls-c-who"><col class="ls-fm-sk"><col><col class="ls-fm-sk2"><col class="ls-fm-sv"><col class="ls-fm-sk3"><col class="ls-fm-sv"></colgroup><tbody>' +
        [['임대인', 'lsLl'], ['임차인', 'lsTn']].map(function (p) {
          return '<tr><th rowspan="2" class="ls-who">' + p[0] + '</th><th>주　소</th><td colspan="5">' + vOr(s[p[1] + 'Addr']) + '</td></tr>' +
            '<tr><th>성　명</th><td>' + (esc(s[p[1] + 'Name']) || '　') + ' <span class="ls-sg">(서명 또는 인)</span></td><th>주민등록번호</th><td>' + vOr(s[p[1] + 'Id']) + '</td><th>전화번호</th><td>' + vOr(s[p[1] + 'Tel']) + '</td></tr>';
        }).join('') +
        (bk ? '<tr><th class="ls-who">중개인</th><td colspan="2" class="ls-sg ls-fm-r">(서명 또는 인)</td><th>사업자 등록번호</th><td>&nbsp;</td><th>사업장 주소(상호)</th><td>&nbsp;</td></tr>' : '') +
      '</tbody></table>' +
      '<div class="ls-src">농림축산식품부 농지 임대차 계약서 양식(2022. 8. 10. 게시)을 바탕으로 작성' + (bk ? '' : ' · 직거래로 중개인 칸 생략') + '</div>' +
    '</div>';
  }
  // ===== 12/16 전대차: 공공 표준서식 없음(법무부·국토부·서울시·생활법령·국세청 확인, ~/notes/formda-sublease/조사요약_1216.md). 민법 제629조~제631조·제640조,
  // 상가건물 임대차보호법 제13조(제10조의8 3기 연체 해지 적용), 주택 판례(대법원 2009다101275), 상가 판례(2005다64002)로 폼다가 구성.
  // 당사자 칸: 원임대인(소유자) = lsLl, 전대인(원래 임차인) = lsTn, 전차인 = lsSbSt. 전세·월세에서 오면 임대인→원임대인, 임차인→전대인으로 그대로 이어진다
  function lsSubBits(s) {
    var home = s.lsSbType !== 'shop', free = s.lsSbPay === 'free', cs = s.lsSbConsent || '';
    var biz = String(s.lsShBiz || '').trim();
    return { home: home, free: free, cs: cs, use: home ? '주거' : (biz ? esc(biz) + ' 영업' : '영업'), useCell: home ? '주거' : '업종: ' + vOr(biz) };
  }
  function lsSubProp(s, b) {
    var part = s.lsSbWhole === 'part';
    return '<table class="ls-tbl"><colgroup><col class="ls-c1"><col><col class="ls-c3"><col class="ls-c4"></colgroup><tbody>' +
      '<tr><th>소 재 지</th><td colspan="3">' + vOr(s.lsAddr) + '</td></tr>' +
      '<tr><th>건　　물</th><td>구조‧용도 ' + vOr(s.lsBldg) + '</td><th>면적</th><td>' + lsArea(s.lsBldgArea) + '</td></tr>' +
      '<tr><th>전대할 부분</th><td>' + vOr(s.lsPart) + '</td><th>면적</th><td>' + lsArea(s.lsPartArea) + '</td></tr>' +
      '<tr><th>전대 범위</th><td colspan="3">' + lsCk(s.lsSbWhole === 'all') + ' 임차한 부분 전부　' + lsCk(part) + ' 일부</td></tr>' +
      '<tr><th>사용 목적</th><td colspan="3">' + b.useCell + '</td></tr>' +
    '</tbody></table>';
  }
  function lsSubOrig(s, b) {
    var od = lsN(s.lsSbOrigDep), orr = lsN(s.lsSbOrigRent);
    return '<table class="ls-tbl"><colgroup><col class="ls-c1"><col><col class="ls-c1"><col></colgroup><tbody>' +
      '<tr><th>임 대 인</th><td>' + vOr(s.lsLlName) + ' (소유자)</td><th>임 차 인</th><td>' + vOr(s.lsTnName) + ' (전대인)</td></tr>' +
      '<tr><th>임대차기간</th><td colspan="3">' + lsDate(s.lsSbOrigFrom) + ' ~ ' + lsDate(s.lsSbOrigTo) + '</td></tr>' +
      '<tr><th>보 증 금</th><td>' + (od ? '금 ' + comma(od) + '원' : '　') + '</td><th>차　　임</th><td>' + (orr ? '월 ' + comma(orr) + '원' : '월　　　　원') + '</td></tr>' +
      '<tr><th>임대인 동의</th><td colspan="3">' + lsCk(b.cs === 'sign') + ' 이 계약서에 임대인이 동의 서명　' + lsCk(b.cs === 'paper') + ' 임대인의 전대차 동의서 첨부<br>' +
        lsCk(b.cs === 'clause') + ' 원임대차계약의 특약에 따라 임대인의 동의 없이 전대할 수 있음</td></tr>' +
    '</tbody></table>';
  }
  function lsSubPage1(s, cfg) {
    var b = lsSubBits(s), dep = lsN(s.lsDep), down = lsN(s.lsDown), mid = lsN(s.lsMid), bal = lsBal(s), rent = lsN(s.lsRent), mg = lsN(s.lsSbMg);
    var who = function (k) { return esc(s[k]) || '　　　　'; };
    var cost = (s.lsCost === 'll' ? '전대인' : '전차인') + '이 부담한다' + (mg ? '(관리비 월 ' + comma(mg) + '원)' : '') + '.';
    var rows = [];
    if (!b.free) {
      rows.push(['보 증 금', dep ? lsWon(dep) : '없음']);
      if (dep) {
        rows.push(['계 약 금', lsWon(down) + '은 계약시에 지불하고 영수함. 영수자 (　　　　　　인)']);
        if (mid) rows.push(['중 도 금', lsWon(mid) + '은 ' + lsDate(s.lsMidDate) + '에 지불하며']);
        if (down + mid === dep) rows.push(['잔　　금', '없음(보증금 전액을 계약금' + (mid ? '·중도금' : '') + '으로 지불)']);
        else if (down + mid > dep) rows.push(['잔　　금', '(계약금·중도금 합계가 보증금보다 큽니다. 금액을 확인하세요)']);
        else rows.push(['잔　　금', lsWon(bal) + '은 ' + lsDate(s.lsBalDate) + '에 지불한다']);
      }
      rows.push(['차　　임', (rent ? '월 금 ' + calc.korAmount(rent) + '원정(₩' + comma(rent) + ')' : '월 금　　　　　　원정') +
        (b.home ? '' : '<span class="ls-nw">(부가가치세 ' + lsCk(s.lsShVat === 'excl') + ' 불포함 ' + lsCk(s.lsShVat === 'incl') + ' 포함)</span>') +
        '은 매월 ' + (String(s.lsRentDay || '').trim() ? esc(String(s.lsRentDay).trim().replace(/^매\s*(월|달)\s*/, '').replace(/\s*일$/, '')) : '　') + '일에 지불한다' +
        '(입금계좌: ' + (String(s.lsAcct || '').trim() ? esc(s.lsAcct) : '　　　　　　　　　　') + ')']);
    }
    rows.push(['관리비·사용료', '관리비와 수도·전기·가스 등 사용료는 ' + cost]);
    var ok = b.cs === 'sign' || b.cs === 'paper' || b.cs === 'clause';   // 동의를 아직 못 받았거나 고르지 않았으면 받은 것처럼 쓰지 않는다(12/16 재검증)
    var src = b.cs === 'clause' ? '원임대차계약의 특약에 따라 ' : ok ? '임대인의 동의를 받아 ' : '';
    return '<div class="lg-page ls-page ls-free ls-sub">' +
      '<div class="ls-title">' + (b.free ? '무상 ' : '') + '전대차 계약서</div>' +
      '<div class="ls-sub ls-ctr">(임차인이 빌린 ' + (b.home ? '주택' : '상가건물') + '을 다시 빌려주는 계약)</div>' +
      '<div class="ls-lead">전대인 ' + who('lsTnName') + '(이하 "전대인")과 전차인 ' + who('lsSbStName') + '(이하 "전차인")은 전대인이 임대인 ' + who('lsLlName') + '(이하 "임대인")에게서 빌려 쓰고 있는 아래 부동산에 관하여 다음과 같이 ' + (b.free ? '무상 ' : '') + '전대차 계약을 맺는다.</div>' +
      '<div class="ls-h">[전대할 부동산의 표시]</div>' + lsSubProp(s, b) +
      '<div class="ls-h">[원임대차 계약의 표시]</div>' + lsSubOrig(s, b) +
      '<div class="ls-h">[계약내용]</div>' +
      '<p class="ls-cl"><b>제1조(목적)</b> 전대인은 ' + src + '위 전대할 부분을 전차인에게 ' + b.use + ' 용도로 사용·수익하게 하고, 전차인은 ' +
        (b.free ? '보증금이나 차임을 지급하지 않고 이를 사용한 뒤 반환하기로 한다.' : '그 대가로 아래 보증금과 차임을 지급하기로 한다.') + (ok ? '' : ' 전대인은 전차인에게 인도하기 전까지 임대인의 동의를 받아 전차인에게 알린다.') + '</p>' +
      '<p class="ls-cl"><b>제2조(' + (b.free ? '비용' : '보증금과 차임') + ')</b> ' + (b.free ? '이 계약은 무상 전대차로, 전차인은 전대인에게 보증금이나 차임을 지급하지 않는다.' : '전대인과 전차인은 합의에 의하여 보증금과 차임을 아래와 같이 지불하기로 한다.') + '</p>' +
      '<table class="ls-tbl ls-money"><colgroup><col class="ls-c1"><col></colgroup><tbody>' + rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody></table>' +
    '</div>';
  }
  function lsSubPage2(s, cfg) {
    var b = lsSubBits(s), n = 2, lines = lsSpecialLines(s), sign = b.cs === 'sign', ok = sign || b.cs === 'paper' || b.cs === 'clause', dep = lsN(s.lsDep);
    var cl = function (h, t) { return '<p class="ls-cl"><b>제' + (++n) + '조(' + h + ')</b> ' + t + '</p>'; };
    var body =
      cl('기간', '전대인은 위 전대할 부분을 사용·수익할 수 있는 상태로 ' + lsDate(s.lsMoveIn) + '까지 전차인에게 인도하고, 전대차기간은 인도일부터 ' + lsDate(s.lsEnd) + '까지로 한다. 원임대차가 기간 만료나 해지로 먼저 끝나면 임대인이 전차인에게 반환을 요구할 수 있으므로, 전대인은 원임대차가 끝나거나 해지될 사유가 생기면 즉시 전차인에게 알린다.') +
      cl('사용·관리', '① 전차인은 제1조의 용도로만 사용하고, 전대인과 임대인의 동의 없이 구조를 바꾸거나, 다시 전대하거나, 전차권을 양도하지 못한다.<br>② 전차인은 원임대차계약에서 정한 목적물의 사용·관리에 관한 사항을 지킨다.<br>③ 전대인은 원임대차의 차임을 연체하는 등 원임대차가 해지될 사유를 만들지 아니한다.') +
      cl('임대인과의 관계', (ok ? '' : '임대인의 동의를 받은 경우, ') + '전차인은 임대인에 대하여 직접 의무를 부담한다' + (b.free ? '' : '. 이 경우 전차인은 전대인에 대한 차임의 지급으로써 임대인에게 대항하지 못한다') + '(민법 제630조 제1항). 임대인과 전대인이 합의하여 원임대차를 끝내더라도 전차인의 권리는 소멸하지 아니하고(민법 제631조), 원임대차가 해지의 통고로 끝나는 경우 임대인은 전차인에게 그 사유를 통지하지 아니하면 해지로써 전차인에게 대항하지 못한다(민법 제638조).') +
      (b.free || !dep ? '' : cl('계약의 해제', '전차인이 전대인에게 중도금(중도금이 없을 때는 잔금)을 지급하기 전까지, 전대인은 계약금의 배액을 상환하고, 전차인은 계약금을 포기하고 이 계약을 해제할 수 있다.')) +
      cl('계약의 해지', '전대인은 전차인이 ' + (b.free ? '' : (b.home ? '2기' : '3기') + '의 차임액에 달하도록 차임을 연체하거나 ') + '제4조 제1항을 위반한 경우 이 계약을 해지할 수 있다.') +
      cl('계약의 종료', '전대차가 끝나면 전차인은 전대할 부분을 원래의 상태로 복구하여 전대인에게 반환' + (b.free ? '한다' : '하고, 이와 동시에 전대인은 보증금을 전차인에게 반환한다') + '. 다만, 시설물의 노후화나 통상 생길 수 있는 파손 등은 원상복구 의무에 포함되지 아니한다. 전차인은 관리비와 사용료를 정산한다.') +
      (b.home ? cl('전입신고', '전차인은 주택을 인도받은 날 주민등록(전입신고)을 마치고, 전대차기간 동안 유지한다.')
        : cl('사업자등록', '전차인은 상가건물을 인도받은 뒤 지체 없이 전차인 명의로 사업자등록을 신청한다. 전대인은 이에 필요한 전대차계약서 사본과 임대인의 동의 서류를 전차인에게 내어 준다.')) +
      (lines.length ? cl('특약', lines.length === 1 ? esc(lines[0]) : lines.map(function (l, i) { return (i + 1) + '. ' + esc(l); }).join('<br>')) : '');
    var row = function (lbl, p, note) {   // 전대인·전차인은 주민등록번호 줄도(입력 칸이 있음, 12/16 재검증). 원임대인(동의)은 입력 칸이 없어 뺀다
      var id = p !== 'lsLl';
      return '<tr><th rowspan="' + (id ? 3 : 2) + '" class="ls-who">' + lbl + '</th><th>주　　소</th><td colspan="3">' + vOr(s[p + 'Addr']) + '</td><td rowspan="' + (id ? 3 : 2) + '" class="ls-sg">서명 또는<br>날인 ㊞</td></tr>' +
        (id ? '<tr><th>주민등록번호</th><td colspan="3">' + vOr(s[p + 'Id']) + '</td></tr>' : '') +
        '<tr><th>성　　명</th><td>' + vOr(s[p + 'Name']) + (note || '') + '</td><th>전　화</th><td>' + vOr(s[p + 'Tel']) + '</td></tr>';
    };
    return '<div class="lg-page ls-page ls-free ls-sub">' + body +
      '<p class="ls-close">이 계약을 증명하기 위하여 계약서 ' + (sign ? '3통을 작성하여 전대인·전차인과 임대인(동의)이' : '2통을 작성하여 전대인과 전차인이') + ' 서명 또는 날인하고 장마다 간인한 후 각 1통씩 보관한다.</p>' +
      '<div class="ls-date">' + lsDate(s.date) + '</div>' +
      '<table class="ls-tbl ls-sign"><colgroup><col class="ls-c-who"><col class="ls-c-k"><col><col class="ls-c-k2"><col><col class="ls-c-sg"></colgroup><tbody>' +
        row('전대인', 'lsTn') + row('전차인', 'lsSbSt') +
        (sign ? row('임대인<br>(동의)', 'lsLl', '<div class="ls-ths">위 전대에 동의합니다.</div>') : '') +
      '</tbody></table>' +
      '<div class="ls-src">민법 제629조~제631조·제638조' + (b.home ? '' : '·상가건물 임대차보호법 제13조') + '를 바탕으로 폼다가 구성한 계약서(전대차 표준계약서는 정부가 정하지 않았습니다)</div>' +
    '</div>';
  }
  // 별지: 임대인의 전대차 동의서(상가 사업자등록 서류, 부가가치세법 시행령 제11조 제3항 표 제2호). 작성일은 임대인이 서명하는 날이라 비워 둔다
  function lsSubAnnex(s) {
    var b = lsSubBits(s), dep = lsN(s.lsDep), rent = lsN(s.lsRent);
    var cond = b.free ? '무상(보증금·차임 없음)' : '보증금 ' + (dep ? comma(dep) + '원' : '없음') + ', 차임 월 ' + (rent ? comma(rent) + '원' : '　　　　원');
    var nm = function (k) { return esc(s[k]) || '＿＿＿＿＿'; };
    return '<div class="lg-page ls-page ls-annex ls-sub">' +
      '<div class="ls-ax-t2">별지)</div><div class="ls-title ls-t2">전대차 동의서</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-sb-who"><col class="ls-c-k"><col></colgroup><tbody>' +
        '<tr><th rowspan="3" class="ls-who">임대인<br>(소유자)</th><th>성　　명</th><td>' + vOr(s.lsLlName) + '</td></tr>' +
        '<tr><th>주　　소</th><td>' + vOr(s.lsLlAddr) + '</td></tr>' +
        '<tr><th>연 락 처</th><td>' + vOr(s.lsLlTel) + '</td></tr>' +
        '<tr><th rowspan="2" class="ls-who">임차인<br>(전대인)</th><th>성　　명</th><td>' + vOr(s.lsTnName) + '</td></tr>' +
        '<tr><th>주　　소</th><td>' + vOr(s.lsTnAddr) + '</td></tr>' +
        '<tr><th rowspan="2" class="ls-who">전차인</th><th>성　　명</th><td>' + vOr(s.lsSbStName) + '</td></tr>' +
        '<tr><th>주　　소</th><td>' + vOr(s.lsSbStAddr) + '</td></tr>' +
        '<tr><th colspan="2">목적물 소재지</th><td>' + vOr(s.lsAddr) + '</td></tr>' +
        '<tr><th colspan="2">전대할 부분</th><td>' + vOr(s.lsPart) + (String(s.lsPartArea || '').trim() ? ' (' + lsArea(s.lsPartArea) + ')' : '') + '　' + lsCk(s.lsSbWhole === 'all') + ' 전부 ' + lsCk(s.lsSbWhole === 'part') + ' 일부</td></tr>' +
        '<tr><th colspan="2">사용 목적</th><td>' + b.useCell + '</td></tr>' +
        '<tr><th colspan="2">원임대차 기간</th><td>' + lsDate(s.lsSbOrigFrom) + ' ~ ' + lsDate(s.lsSbOrigTo) + '</td></tr>' +
        '<tr><th colspan="2">전대차 기간</th><td>' + lsDate(s.lsMoveIn) + ' ~ ' + lsDate(s.lsEnd) + '</td></tr>' +
        '<tr><th colspan="2">전대 조건</th><td>' + cond + '</td></tr>' +
      '</tbody></table>' +
      '<p class="ls-cl ls-a2lead">본인은 위 부동산의 임대인(소유자)으로서, 임차인 ' + nm('lsTnName') + '이(가) 위 부동산 중 전대할 부분을 전차인 ' + nm('lsSbStName') + '에게 위 기간과 조건으로 전대하는 것에 동의합니다.</p>' +
      '<div class="ls-a2sign">작성일자 :　　　　년　　월　　일<br>임대인(소유자) :　' + (esc(s.lsLlName) || '　　　　　　') + '　(서명 또는 날인)</div>' +
    '</div>';
  }
  // ===== 12/16 상가건물 임대차 표준계약서(법무부 2026. 5. 12. 개정, 공공누리 제1유형, 원본 ~/notes/formda-realestate/shop.pdf, 별지 ~/notes/formda-shoplease/web/shop_p4_byulji.txt) =====
  // 조항·특약·유의사항·별지 문구 그대로. 폼다가 바꾼 곳: ① 직거래면 제11조(중개보수)·제12조(확인설명서 교부)·개업공인중개사 칸을 빼고 맺음 문장에서 개업공인중개사를 뺌,
  // ② 입력값에 맞춰 칸을 줄임: 중도금 0이면 중도금 행, 보증금·월세 없으면 그 행을 "없음"으로, 관리비는 고른 방식(정액/정액 아님/없음)과 직접 납부 공과금(적은 경우)만,
  // ③ 환산보증금은 보증금 + 월 차임 × 100(시행령 제2조 제2항·제3항)으로 채움, ④ 원본 4쪽을 4쪽(본문 3 + 별지 1, 별지는 선택)으로, 사용자 특약은 표준 특약 뒤 "※ 기타 특약" 줄
  var LS_SH_MG = ['일반관리비', '청소비', '경비비', '소독비', '승강기유지비', '냉난방비‧급탕비', '수선유지비', '위탁관리수수료', '전기료', '수도료', '가스사용료', '정화조수수료', '폐기물수수료', '건물보험료'];
  // 지역별 [환산보증금 상한(시행령 제2조 제1항), 소액임차인 환산보증금(제6조), 최우선변제 일정액(제7조)]. 부산은 제2조에서 과밀억제권역과 같고 제6조·제7조에서는 광역시(군 제외)
  var LS_SH_REGION = { seoul: [900000000, 65000000, 22000000], dense: [690000000, 55000000, 19000000], busan: [690000000, 38000000, 13000000], gijang: [690000000, 30000000, 10000000], metro: [540000000, 38000000, 13000000], sejong: [540000000, 30000000, 10000000], ansan: [540000000, 38000000, 13000000], etc: [370000000, 30000000, 10000000] };
  function lsShConv(s) { return lsN(s.lsDep) + lsN(s.lsRent) * 100; }
  function lsShAg(v) { return v === 'agree' || v === 'disagree' ? '( ' + lsCk(v === 'agree') + '동의 / ' + lsCk(v === 'disagree') + '부동의 )' : '( □동의 / □부동의 )'; }
  function lsShPage1(s, cfg) {
    var dep = lsN(s.lsDep), down = lsN(s.lsDown), mid = lsN(s.lsMid), bal = lsBal(s), rent = lsN(s.lsRent), conv = lsShConv(s);
    var rk = dep && rent ? 'depwolse' : dep ? 'jeonse' : rent ? 'wolse' : '';
    var noDep = !dep && rent > 0, vat = s.lsShVat;
    var mg = '', mt = s.lsMgType || 'fixed';
    if (mt === 'none') mg = '없음';
    else if (mt === 'var') mg = '(정액이아닌경우) 관리비의 항목 및 산정방식: ' + (String(s.lsMgVar || '').trim() ? esc(s.lsMgVar) : '　　　　　　　　　　(예: 점포/호실별 사용량 비례, 점포/호실수 비례)');
    else {
      var tot = lsN(s.lsMgTotal);
      mg = '(정액인경우) 총액 ' + lsWon(tot);
      if (tot >= 100000) {
        mg += '<div class="ls-sub">월 10만원 이상인 경우 세부금액 기재</div><table class="ls-mg ls-sh-mg"><tbody>';
        for (var i = 0; i < 14; i += 2) mg += '<tr>' + [i, i + 1].map(function (j) {
          var n = lsN(s['lsShMg' + (j + 1)]);
          return '<td>' + (j + 1) + '. ' + LS_SH_MG[j] + '</td><td class="r">' + (n ? '금 ' + comma(n) + '원정' : '금　　　　원정') + '</td>';
        }).join('') + '</tr>';
        mg += '</tbody></table>';
      } else mg += '<div class="ls-sub">월 10만원 이상인 경우 세부금액 기재</div>';
    }
    if (mt !== 'none' && String(s.lsShMgDirect || '').trim()) mg += '<div class="ls-sub">(임차인이 직접 납부하는 공과금이 있는 경우) ' + esc(s.lsShMgDirect) + '</div>';
    var rows = [
      ['보 증 금', noDep ? '없음' : lsWon(dep)],
      ['계 약 금', noDep && !down ? '없음' : lsWon(down) + '은 계약시에 지급하고 수령함. 수령인 (　　　　　　인)'],
    ];
    if (mid) rows.push(['중 도 금', lsWon(mid) + '은 ' + lsDate(s.lsMidDate) + '에 지급하며']);
    if (noDep) rows.push(['잔　　금', '없음']);
    else if (dep && down + mid === dep) rows.push(['잔　　금', '없음(보증금 전액을 계약금' + (mid ? '·중도금' : '') + '으로 지급)']);
    else if (dep && down + mid > dep) rows.push(['잔　　금', '(계약금·중도금 합계가 보증금보다 큽니다. 금액을 확인하세요)']);
    else rows.push(['잔　　금', lsWon(bal) + '은 ' + lsDate(s.lsBalDate) + '에 지급한다']);
    if (rk === 'jeonse') rows.push(['차임(월세)', '없음']);
    else rows.push(['차임(월세)', (rent ? '금 ' + calc.korAmount(rent) + '원정(₩' + comma(rent) + ')' : '금　　　　　　원정(₩　　　　　)') + '은 매월 ' + (String(s.lsRentDay || '').trim() ? esc(String(s.lsRentDay).trim().replace(/^매\s*(월|달)\s*/, '').replace(/\s*일$/, '')) : '　') + '일에 지급한다. <span class="ls-nw">부가세 ' + lsCk(vat === 'excl') + ' 불포함　' + lsCk(vat === 'incl') + ' 포함</span>' +
      '<br>(입금계좌: ' + (String(s.lsAcct || '').trim() ? esc(s.lsAcct) : '　　　　　　　　　　') + ')']);
    rows.push(['환산보증금', conv ? lsWon(conv) : lsWon(0)]);
    rows.push(['관 리 비', mg]);
    return '<div class="lg-page ls-page">' +
      '<div class="ls-kinds">' + lsCk(rk === 'depwolse') + ' 보증금 있는 월세　' + lsCk(rk === 'jeonse') + ' 전세　' + lsCk(rk === 'wolse') + ' 월세</div>' +
      '<div class="ls-title ls-sh-title">상가건물 임대차 표준계약서</div>' +
      '<div class="ls-notice">이 계약서는 법무부에서 국토교통부‧ 서울시․ 중소벤처기업부･소상공인진흥공단 등 유관 기관 및 학계 전문가와 함께 민법, 상가건물 임대차보호법, 공인중개사법 등 관계법령에 근거하여 만들었습니다. 법의 보호를 받기 위해 【중요확인사항】(별지)을 꼭 확인하시기 바랍니다.</div>' +
      '<div class="ls-lead">임대인(' + (esc(s.lsLlName) || '　　　　') + ')과 임차인(' + (esc(s.lsTnName) || '　　　　') + ')은 아래와 같이 임대차 계약을 체결한다</div>' +
      '<div class="ls-h">[임차 상가건물의 표시]</div>' +
      '<table class="ls-tbl"><colgroup><col class="ls-c1"><col><col class="ls-c3"><col class="ls-c4"></colgroup><tbody>' +
        '<tr><th>소 재 지</th><td colspan="3">' + vOr(s.lsAddr) + '</td></tr>' +
        '<tr><th>토　　지</th><td>지목 ' + vOr(s.lsLandType) + '</td><th>면적</th><td>' + lsArea(s.lsLandArea) + '</td></tr>' +
        '<tr><th>건　　물</th><td>구조‧용도 ' + vOr(s.lsBldg) + '</td><th>면적</th><td>' + lsArea(s.lsBldgArea) + '</td></tr>' +
        '<tr><th>임차할부분</th><td>' + vOr(s.lsPart) + '</td><th>면적</th><td>' + lsArea(s.lsPartArea) + '</td></tr>' +
      '</tbody></table>' +
      '<div class="ls-sub">유의사항: 임차할 부분을 특정하기 위해서 도면을 첨부하는 것이 좋습니다.</div>' +
      '<div class="ls-h">[계약내용]</div>' +
      '<p class="ls-cl"><b>제1조(보증금과 차임 및 관리비)</b> 위 상가건물의 임대차에 관하여 임대인과 임차인은 합의에 의하여 보증금과 차임 및 관리비를 아래와 같이 지급하기로 한다.</p>' +
      '<table class="ls-tbl ls-money"><colgroup><col class="ls-c1"><col></colgroup><tbody>' + rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="ls-sub ls-sh-note">유의사항: ① 당해 계약이 환산보증금을 초과하는 임대차인 경우 확정일자를 부여받을 수 없고, 전세권 등을 설정할 수 있습니다 ② 보증금 보호를 위해 등기사항증명서, 미납국세, 상가건물 확정일자 현황 등을 확인하는 것이 좋습니다 ※ 미납국세‧선순위확정일자 현황 확인방법은 "별지" 참조</div>' +
    '</div>';
  }
  function lsShPage2(s, cfg) {
    var bk = lsBroker(s), cl = function (h, t) { return '<p class="ls-cl"><b>' + h + '</b> ' + t + '</p>'; };
    var biz = String(s.lsShBiz || '').trim();
    return '<div class="lg-page ls-page">' +
      cl('제2조(임대차기간)', '임대인은 임차 상가건물을 임대차 목적대로 사용‧수익할 수 있는 상태로 ' + lsDate(s.lsMoveIn) + '까지 임차인에게 인도하고, 임대차기간은 인도일로부터 ' + lsDate(s.lsEnd) + '까지로 한다.') +
      cl('제3조(임차목적)', '임차인은 임차 상가건물을 ' + (biz ? '<u>' + esc(biz) + '</u>' : '　　　　　　') + '(업종)을 위한 용도로 사용한다.') +
      cl('제4조(사용·관리·수선)', '① 임차인은 임대인의 동의 없이 임차 상가건물의 구조․용도 변경 및 전대나 임차권 양도를 할 수 없다.<br>② 임대인은 계약 존속 중 임차 상가건물을 사용·수익에 필요한 상태로 유지하여야 하고, 임차인은 임대인이 임차 상가건물의 보존에 필요한 행위를 하는 때 이를 거절하지 못한다.<br>③ 임차인이 임대인의 부담에 속하는 수선비용을 지출한 때에는 임대인에게 그 상환을 청구할 수 있다.') +
      cl('제5조(계약의 해제)', '임차인이 임대인에게 중도금(중도금이 없을 때는 잔금)을 지급하기 전까지, 임대인은 계약금의 배액을 상환하고, 임차인은 계약금을 포기하고 계약을 해제할 수 있다.') +
      cl('제6조(채무불이행과 손해배상)', '당사자 일방이 채무를 이행하지 아니하는 때에는 상대방은 상당한 기간을 정하여 그 이행을 최고하고 계약을 해제할 수 있으며, 그로 인한 손해배상을 청구할 수 있다. 다만, 채무자가 미리 이행하지 아니할 의사를 표시한 경우의 계약해제는 최고를 요하지 아니한다.') +
      cl('제7조(계약의 해지)', '① 임차인은 본인의 과실 없이 임차 상가건물의 일부가 멸실 기타 사유로 인하여 임대차의 목적대로 사용, 수익할 수 없는 때에는 임차인은 그 부분의 비율에 의한 차임의 감액을 청구할 수 있다. 이 경우에 그 잔존부분만으로 임차의 목적을 달성할 수 없는 때에는 임차인은 계약을 해지할 수 있다.<br>② 임대인은 임차인이 3기의 차임액에 달하도록 차임을 연체하거나, 제4조 제1항을 위반한 경우 계약을 해지할 수 있다.') +
      cl('제8조(계약의 종료와 권리금회수기회 보호)', '① 계약이 종료된 경우에 임차인은 임차 상가건물을 원상회복하여 임대인에게 반환하고, 이와 동시에 임대인은 보증금을 임차인에게 반환하여야 한다.<br>② 임대인은 임대차기간이 끝나기 6개월 전부터 임대차 종료 시까지 「상가건물임대차보호법」 제10조의4제1항 각 호의 어느 하나에 해당하는 행위를 함으로써 권리금 계약에 따라 임차인이 주선한 신규임차인이 되려는 자로부터 권리금을 지급받는 것을 방해하여서는 아니 된다. 다만, 「상가건물임대차보호법」 제10조제1항 각 호의 어느 하나에 해당하는 사유가 있는 경우에는 그러하지 아니하다.<br>③ 임대인이 제2항을 위반하여 임차인에게 손해를 발생하게 한 때에는 그 손해를 배상할 책임이 있다. 이 경우 그 손해배상액은 신규임차인이 임차인에게 지급하기로 한 권리금과 임대차 종료 당시의 권리금 중 낮은 금액을 넘지 못한다.<br>④ 임차인은 임대인에게 신규임차인이 되려는 자의 보증금 및 차임을 지급할 자력 또는 그 밖에 임차인으로서의 의무를 이행할 의사 및 능력에 관하여 자신이 알고 있는 정보를 제공하여야 한다.') +
      cl('제9조(재건축 등 계획과 갱신거절)', '임대인이 계약 체결 당시 공사시기 및 소요기간 등을 포함한 철거 또는 재건축 계획을 임차인에게 구체적으로 고지하고 그 계획에 따르는 경우, 임대인은 임차인이 상가건물임대차보호법 제10조 제1항 제7호에 따라 계약갱신을 요구하더라도 계약갱신의 요구를 거절할 수 있다.') +
      cl('제10조(비용의 정산)', '① 임차인은 계약이 종료된 경우 공과금과 관리비를 정산하여야 한다.<br>② 임차인이 장기수선충당금을 납부한 경우, 임차인은 이미 납부한 장기수선충당금을 소유자에게 반환 청구할 수 있다. 다만, 임차 상가건물에 관한 장기수선충당금을 정산하는 주체가 소유자가 아닌 경우에는 그 자에게 청구할 수 있다.') +
      (bk ? cl('제11조(중개보수 등)', '중개보수는 거래 가액의　　　% 인　　　　　　원(부가세 □ 불포함　□ 포함)으로 임대인과 임차인이 각각 부담한다. 다만, 개업공인중개사의 고의 또는 과실로 인하여 중개의뢰인간의 거래행위가 무효‧취소 또는 해제된 경우에는 그러하지 아니하다.') +
        cl('제12조(중개대상물 확인․설명서 교부)', '개업공인중개사는 중개대상물 확인․설명서를 작성하고 업무보증관계증서(공제증서 등) 사본을 첨부하여 임대인과 임차인에게 각각 교부한다.') : '') +
    '</div>';
  }
  function lsShPage3(s, cfg) {
    var bk = lsBroker(s), sp = lsSpecialLines(s);
    var g = function (h, items) { return '<div class="ls-sh-spg"><div class="ls-sh-sph">※ ' + h + '</div>' + items.map(function (t) { return '<p>' + t + '</p>'; }).join('') + '</div>'; };
    return '<div class="lg-page ls-page">' +
      '<div class="ls-h">[특약사항]</div>' +
      g('조정 관련 특약', [
        '① 상가 임대차 계약과 관련하여 분쟁이 있는 경우 임대인 또는 임차인은 법원에 소를 제기하기 전에 먼저 상가건물임대차분쟁조정위원회에 조정을 신청하여야 한다<span class="ls-nw">' + lsShAg(s.lsShSp1) + '</span>.',
        '② 임차인이 상가건물임대차분쟁조정위원회에 상가 임대차 계약과 관련한 조정을 신청한 경우, 임대인은 조정 절차에 성실하게 응해야 한다<span class="ls-nw">' + lsShAg(s.lsShSp2) + '</span>.',
        '<span class="ls-sub">○ 참고) 상가건물임대차분쟁조정위원회 조정을 통할 경우 60일(최대90일) 이내 신속하게 조정 결과를 받아볼 수 있습니다.</span>',
      ]) +
      g('해지권 특약', [
        '① 임차인은 「감염병의 예방 및 관리에 관한 법률」 제49조제1항제2호에 따른 집합 제한 또는 금지 조치를 3개월 이상 받음으로써 발생한 경제사정의 중대한 변동으로 인하여 폐업한 경우에는 임대차계약을 해지할 수 있다.',
        '② 제1항에 따른 해지는 임대인이 계약해지의 통고를 받은 날부터 3개월이 지나면 효력이 발생한다<span class="ls-nw">' + lsShAg(s.lsShSp3) + '</span>.',
      ]) +
      g('연체 관련 특약', [
        '① 코로나19 또는 그에 준하는 감염병으로 임차인이 집합금지조치 또는 집합제한조치를 받은 경우 그 기간 동안 연체한 차임액은 제10조제1항제1호, 제10조의4제1항 단서 및 제10조의8의 적용에 있어서는 차임연체액으로 보지 아니한다.',
        '② 전항에 따라 연체한 것으로 보지 아니하는 차임액은 6개월분을 초과할 수 없다<span class="ls-nw">' + lsShAg(s.lsShSp4) + '</span>.',
      ]) +
      (sp.length ? g('기타 특약', sp.map(function (l, i) { return (i + 1) + '. ' + esc(l); })) : '') +
      '<p class="ls-close">본 계약을 증명하기 위하여 계약 당사자가 이의 없음을 확인하고 각각 서명․날인 후 ' + (bk ? '임대인, 임차인, 개업공인중개사는' : '임대인과 임차인은') + ' 매 장마다 간인하여, 각각 1통씩 보관한다.</p>' +
      '<div class="ls-date">' + lsDate(s.date) + '</div>' +
      lsSignTable(s, bk, true) +
      '<div class="ls-src">법무부 상가건물 임대차 표준계약서(2026. 5. 12. 개정)를 바탕으로 작성' + (bk ? '' : ' · 직거래로 중개 관련 조항(제11조·제12조)과 개업공인중개사 칸 생략') + '</div>' +
    '</div>';
  }
  function lsShAnnex() {
    var g = function (label, body) { return '<div class="ls-ax-g"><div class="ls-ax-l">' + label + '</div><div class="ls-ax-b">' + body + '</div></div>'; };
    var h = function (t) { return '<div class="ls-ax-h">【' + t + '】</div>'; };
    var p = function (t) { return '<p>' + t + '</p>'; };
    return '<div class="lg-page ls-page ls-annex">' +
      '<div class="ls-ax-t">별지)　법의 보호를 받기 위한 중요사항! 반드시 확인하세요</div>' +
      g('계약 체결 시<br>꼭 확인하세요',
        h('대항력 및 우선변제권 확보') +
        p('임차인이 <b>상가건물의 인도와 사업자등록</b>을 마친 때에는 그 다음날부터 제3자에게 임차권을 주장할 수 있고, 환산보증금을 초과하지 않는 임대차의 경우 계약서에 <b>확정일자</b>까지 받으면, 후순위권리자나 그 밖의 채권자에 우선하여 변제받을 수 있습니다.') +
        p('※ 임차인은 최대한 신속히 ① 사업자등록과 ② 확정일자를 받아야 하고, 상가건물의 점유와 사업자등록은 임대차 기간 중 계속 유지하고 있어야 합니다.')) +
      g('계약기간 중<br>꼭 확인하세요',
        h('계약갱신요구') +
        p('① 임차인이 임대차기간이 만료되기 6개월 전부터 1개월 전까지 사이에 계약갱신을 요구할 경우 임대인은 정당한 사유(3기의 차임액 연체 등, 상가건물 임대차보호법 제10조제1항 참조) 없이 거절하지 못합니다.') +
        p('② 임차인의 계약갱신요구권은 최초의 임대차기간을 포함한 전체 임대차기간이 10년을 초과하지 아니하는 범위에서만 행사할 수 있습니다.') +
        p('③ 갱신되는 임대차는 전 임대차와 동일한 조건으로 다시 계약된 것으로 봅니다. 다만, 차임과 보증금은 청구 당시의 차임 또는 보증금의 100분의 5의 금액을 초과하지 아니하는 범위에서 증액할 수 있습니다.') +
        p('※ 환산보증금을 초과하는 임대차의 계약갱신의 경우 상가건물에 관한 조세, 공과금, 주변 상가건물의 차임 및 보증금, 그 밖의 부담이나 경제사정의 변동 등을 고려하여 차임과 보증금의 증감을 청구할 수 있습니다.') +
        h('차임 등의 증감청구권') +
        p('차임 또는 보증금이 임차건물에 관한 조세, 공과금, 그 밖의 부담의 증감이나 제1급감염병 등에 의한 경제사정의 변동으로 인하여 상당하지 아니하게 된 경우에는 당사자는 장래의 차임 또는 보증금에 대하여 증감을 청구할 수 있습니다. 그러나 증액의 경우에는 대통령령으로 정하는 기준에 따른 비율(5%)을 초과하지 못합니다.')) +
      g('계약종료 시<br>꼭 확인하세요',
        h('보증금액 변경시 확정일자 날인') +
        p('계약기간 중 보증금을 증액하거나, 재계약을 하면서 보증금을 증액한 경우에는 증액된 보증금액에 대한 우선변제권을 확보하기 위하여 반드시 <b>다시 확정일자</b>를 받아야 합니다.')) +
    '</div>';
  }
  function renderLease(state, cfg, opts) {
    if (cfg.lsKind === 'farm') return [lsFarm(state, cfg)];
    if (cfg.lsKind === 'shop') {
      if (opts && opts.single) return [lsShPage1(state, cfg)];
      var shp = [lsShPage1(state, cfg), lsShPage2(state, cfg), lsShPage3(state, cfg)];
      if (state.lsAnnex1 !== 'off') shp.push(lsShAnnex());
      return shp;
    }
    if (cfg.lsKind === 'sub') {
      if (opts && opts.single) return [lsSubPage1(state, cfg)];
      var sbp = [lsSubPage1(state, cfg), lsSubPage2(state, cfg)];
      if (state.lsSbAnnex !== 'off') sbp.push(lsSubAnnex(state));
      return sbp;
    }
    if (cfg.lsKind === 'renew') return [lsRenew(state, cfg)];   // 12/23 연장·갱신(한 장)
    if (cfg.lsKind === 'free') return [lsFree(state, cfg)];
    if (opts && opts.single) return [lsPage1(state, cfg)];
    var pages = [lsPage1(state, cfg), lsPage2(state, cfg), lsPage3(state, cfg)];
    if (state.lsAnnex1 !== 'off') pages.push(lsAnnex1());
    if (state.lsAnnex2 === 'on') pages.push(lsAnnex2(state));
    return pages;
  }
  // ===== 12/11 고소장 (legal variant 'complaint') =====
  // 구조 = 경찰민원24 [수사] 고소장 표준서식(1~8항 + 진실확약 + 별지 증거자료 세부 목록, 원문 ~/notes/formda-criminal/police_forms/고소장_pdf.txt).
  // 일부러 바꾼 곳: ① 7항 ①·②의 "검찰청(이나) 경찰서" → "다른 수사기관" (2026. 10. 2. 공소청은 고소를 받지 않음(공소청사건사무규칙 9조③), 중대범죄수사청 고소장 서식의 개정 표현 그대로, ~/notes/formda-complaint/web/중수청_고소장서식/)
  // ② 별지 증거 줄은 1~3줄 + 4·5번째는 입력(또는 제출 유무 선택)한 데까지, 순번은 입력 칸 번호 그대로 ③ 칸이 빠듯한 원문 4쪽을 3쪽(+별지)으로: 1쪽 1~3항, 2쪽 4~5항, 3쪽 6~8항·확약·서명
  // ④ 전화 "(휴대폰)(자택)(사무실)" 세 자리는 휴대폰 + 다른 전화 한 칸("자택·사무실", 비우면 생략), 별지 인적증거 주소 "자택 : / 직장 :"은 한 칸 ⑤ 출처 줄은 짧게(바꾼 사유는 입력 화면 7항 안내에)
  function cpCk(on) { return on ? '■' : '□'; }
  function cpAg(v) { return esc(String(v == null ? '' : v).trim()) || '　　　　'; }   // 대리인 칸: 비면 서식처럼 빈 칸 너비
  function cpV(v) { return esc(String(v == null ? '' : v).trim()) || '&nbsp;'; }
  function cpPerson(s, p, who) {
    return '<table class="ls-tbl cp-tbl"><colgroup><col class="cp-c1"><col><col class="cp-c3"><col></colgroup><tbody>' +
      '<tr><th>성　　명' + (who === 'cp' ? '<br><span class="cp-ths">(상호·대표자)</span>' : '') + '</th><td>' + cpV(s[p + 'Name']) + '</td><th>주민등록번호' + (who === 'cp' ? '<br><span class="cp-ths">(법인등록번호)</span>' : '') + '</th><td>' + cpV(s[p + 'Id']) + '</td></tr>' +
      '<tr><th>주　　소' + (who === 'cp' ? '<br><span class="cp-ths">(주사무소 소재지)</span>' : '') + '</th><td colspan="3">' + cpV(s[p + 'Addr']) + '<span class="cp-note">(현 거주지)</span></td></tr>' +
      '<tr><th>직　　업</th><td>' + cpV(s[p + 'Job']) + '</td><th>사무실 주소</th><td>' + cpV(s[p + 'Office']) + '</td></tr>' +
      '<tr><th>전　　화</th><td colspan="3">' + cpV(s[p + 'Tel']) + '<span class="cp-note">(휴대폰)</span>' + (String(s[p + 'Tel2'] || '').trim() ? '　' + esc(s[p + 'Tel2']) + '<span class="cp-note">(자택·사무실)</span>' : '') + '</td></tr>' +
      '<tr><th>이 메 일</th><td colspan="3">' + cpV(s[p + 'Email']) + '</td></tr>' +
      (who === 'cp'
        ? '<tr><th>대리인에 의한<br>고소</th><td colspan="3">' +
            cpCk(s.cpAgType === 'legal') + ' 법정대리인 (성명 : ' + (s.cpAgType === 'legal' ? cpAg(s.cpAgName) : '　　　　') + ', 연락처 ' + (s.cpAgType === 'legal' ? cpAg(s.cpAgTel) : '　　　　') + ')<br>' +
            cpCk(s.cpAgType === 'attorney') + ' 고소대리인 (성명 : 변호사 ' + (s.cpAgType === 'attorney' ? cpAg(String(s.cpAgName || '').replace(/^\s*변호사\s*/, '')) : '　　　　') + ', 연락처 ' + (s.cpAgType === 'attorney' ? cpAg(s.cpAgTel) : '　　　　') + ')</td></tr>'
        : '<tr><th>기타사항</th><td colspan="3" class="cp-etc">' + (String(s.cxEtc || '').trim() ? esc(s.cxEtc) : '&nbsp;') + '</td></tr>') +
      '</tbody></table>';
  }
  // 죄명: 쉼표·가운뎃점으로 여럿이면 각각. 이미 "죄"로 끝나거나 특별법 죄명("…법위반", "…위반(명예훼손)")이면 "죄"를 붙이지 않는다
  // "… 등"으로 끝나도 "죄"를 붙이지 않는다. 조사는 마지막 한글 글자 받침으로 "으로/로"(받침 ㄹ은 "로")
  function cpCrime(s) {
    var parts = String(s.cpCrime || '').split(/\s*[,，·ㆍ]\s*/).map(function (c) { c = c.trim(); var b = c.replace(/죄$/, '').trim(); return /(위반(\([^)]*\))?|\s등)$/.test(c) ? c : b ? b + '죄' : ''; }).filter(Boolean);
    var t = parts.length ? parts.join(', ') : '○○죄';
    var h = t.replace(/[^가-힣]+$/, '').slice(-1), jo = '로';
    if (h) { var jj = (h.charCodeAt(0) - 0xAC00) % 28; if (jj && jj !== 8) jo = '으로'; }
    return { t: esc(t), jo: jo };
  }
  function cpPage1(s) {
    return '<div class="lg-page ls-page cp-page">' +
      '<div class="ls-title cp-title">고　소　장</div>' +
      '<div class="ls-sub ls-ctr">(고소장 기재사항 중 * 표시된 항목은 반드시 기재하여야 합니다.)</div>' +
      '<div class="cp-h">1. 고소인*</div>' + cpPerson(s, 'cp', 'cp') +
      '<div class="cp-hn">※ 고소인이 법인 또는 단체인 경우에는 상호 또는 단체명, 대표자, 법인등록번호(또는 사업자등록번호), 주된 사무소의 소재지, 전화 등 연락처를 기재해야 하며, 법인의 경우에는 법인등기부 등본이 첨부되어야 합니다.<br>※ 미성년자의 친권자 등 법정대리인이 고소하는 경우 및 변호사에 의한 고소대리의 경우 법정대리인 관계, 변호사 선임을 증명할 수 있는 서류를 첨부하시기 바랍니다.</div>' +
      '<div class="cp-h">2. 피고소인*</div>' + cpPerson(s, 'cx', 'cx') +
      '<div class="cp-hn">※ 피고소인에 대해 알고 있는 사항을 기재하여 주시기 바랍니다. 피고소인 인적사항 중 모르는 사항은 기재하지 않으셔도 되며, 피고소인 이름도 알지 못하는 경우 기타사항에 피고소인의 성별, 특징적 외모, 인상착의 등을 구체적으로 기재하시기 바랍니다.</div>' +
      '<div class="cp-h">3. 고소취지* <span class="cp-hs">(죄명 및 피고소인에 대한 처벌의사 기재)</span></div>' +
      '<div class="cp-box cp-aim">고소인은 피고소인을 <b>' + cpCrime(s).t + '</b>' + cpCrime(s).jo + ' 고소하오니 처벌하여 주시기 바랍니다.*</div>' +
    '</div>';
  }
  function cpPage2(s) {
    var f = String(s.cpFacts || '').trim(), r = String(s.cpReason || '').trim();
    return '<div class="lg-page ls-page cp-page">' +
      '<div class="cp-h">4. 범죄사실*</div>' +
      '<div class="cp-box cp-facts">' + (f ? esc(f) : '&nbsp;') + '</div>' +
      '<div class="cp-hn">※ 범죄사실은 형법 등 처벌법규에 해당하는 사실에 대하여 일시, 장소, 범행방법, 결과 등을 구체적으로 특정하여 기재해야 하며, 고소인이 알고 있는 지식과 경험, 증거에 의해 사실로 인정되는 내용을 기재하여야 합니다.</div>' +
      '<div class="cp-h">5. 고소이유</div>' +
      '<div class="cp-box cp-reason">' + (r ? esc(r) : '&nbsp;') + '</div>' +
      '<div class="cp-hn">※ 고소이유에는 피고소인의 범행 경위 및 정황, 고소를 하게 된 동기와 사유 등 범죄사실을 뒷받침하는 내용을 간략, 명료하게 기재해야 합니다.</div>' +
    '</div>';
  }
  function cpYn(v, y, n) { return y + ' ' + cpCk(v === 'yes') + ' / ' + n + ' ' + cpCk(v === 'no'); }
  function cpPage3(s, cfg) {
    var ev = s.cpEv === 'yes', ag = s.cpAgType === 'legal' || s.cpAgType === 'attorney';
    var to = String(s.cpTo || '').trim();
    return '<div class="lg-page ls-page cp-page">' +
      '<div class="cp-h">6. 증거자료 <span class="cp-hs">(■ 해당란에 체크하여 주시기 바랍니다)</span></div>' +
      '<div class="cp-box cp-ev">' + cpCk(s.cpEv === 'none') + ' 고소인은 고소인의 진술 외에 제출할 증거가 없습니다.<br>' +
        cpCk(ev) + ' 고소인은 고소인의 진술 외에 제출할 증거가 있습니다.<br><span class="cp-ind">☞ 제출할 증거의 세부내역은 별지를 작성하여 첨부합니다.</span></div>' +
      '<div class="cp-h">7. 관련사건의 수사 및 재판 여부* <span class="cp-hs">(■ 해당란에 체크하여 주시기 바랍니다)</span></div>' +
      '<table class="ls-tbl cp-tbl cp-rel"><colgroup><col class="cp-c1"><col></colgroup><tbody>' +
        '<tr><th>① 중복 고소<br>여부</th><td>본 고소장과 같은 내용의 고소장을 다른 수사기관에 제출하거나 제출하였던 사실이 ' + cpYn(s.cpDup, '있습니다', '없습니다') + '</td></tr>' +
        '<tr><th>② 관련 형사사건<br>수사 유무</th><td>본 고소장에 기재된 범죄사실과 관련된 사건 또는 공범에 대하여 다른 수사기관에서 ' + cpYn(s.cpRel, '수사 중에 있습니다', '수사 중에 있지 않습니다') + '</td></tr>' +
        '<tr><th>③ 관련 민사소송<br>유무</th><td>본 고소장에 기재된 범죄사실과 관련된 사건에 대하여 법원에서 ' + cpYn(s.cpCivil, '민사소송 중에 있습니다', '민사소송 중에 있지 않습니다') + '</td></tr>' +
        '<tr><th>기타사항</th><td class="cp-relx">' + (String(s.cpRelEtc || '').trim() ? esc(s.cpRelEtc) : '&nbsp;') + '</td></tr>' +
      '</tbody></table>' +
      '<div class="cp-hn">※ ①, ②항은 반드시 표시하여야 하며, 만일 본 고소내용과 동일한 사건 또는 관련 형사사건이 수사·재판 중이라면 어느 수사기관에서 수사 중인지, 어느 법원에서 재판 중인지 아는 범위에서 기타사항 난에 기재하여야 합니다.</div>' +
      '<div class="cp-h">8. 기타</div>' +
      '<div class="cp-box cp-etc8">' + (String(s.cpEtc || '').trim() ? esc(s.cpEtc) : '&nbsp;') + '</div>' +
      '<div class="cp-oath"><div class="cp-oath-t">(고소내용에 대한 진실확약)</div>본 고소장에 기재한 내용은 고소인이 알고 있는 지식과 경험을 바탕으로 모두 사실대로 작성하였으며, 만일 허위사실을 고소하였을 때에는 형법 제156조 무고죄로 처벌받을 것임을 서약합니다.</div>' +
      '<div class="ls-date cp-date">' + (s.date ? korDate(s.date) : blankDate()) + '*</div>' +
      '<div class="cp-sign">고소인　<span class="lg-sign"><span class="cp-nm">' + cpV(s.cpName) + '</span>' + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="cp-in">(인)</span>') + '*</span></div>' +
      '<div class="cp-sign">제출인　<span class="lg-sign"><span class="cp-nm">' + (ag ? cpV(s.cpAgName) : '　　　　') + '</span><span class="cp-in">(인)</span></span></div>' +
      '<div class="cp-hn cp-hn-r">※ 고소장 제출일을 기재하여야 하며, 고소인 난에는 고소인이 직접 자필로 서명 날(무)인 해야 합니다. 또한 법정대리인이나 변호사에 의한 고소대리의 경우에는 제출인을 기재하여야 합니다.</div>' +
      '<div class="cp-recv">' + (to ? esc(to) : '○○경찰서') + ' 귀중</div>' +
      '<div class="cp-hn cp-hn-r">※ 고소장은 가까운 경찰서에 제출하셔도 됩니다.</div>' +
      '<div class="ls-src">경찰청 고소장 표준서식(경찰민원24)을 바탕으로 작성</div>' +
    '</div>';
  }
  function cpAnnex(s) {
    var row3 = function (pre, label2) {
      var out = '', last = 3;
      for (var j = 4; j <= 5; j++) if (String(s[pre + j + 'N'] || '').trim() || String(s[pre + j + 'W'] || '').trim() || s[pre + j + 'S']) last = j;
      for (var i = 1; i <= last; i++) {
        var nm = String(s[pre + i + 'N'] || '').trim(), w = String(s[pre + i + 'W'] || '').trim(), st = s[pre + i + 'S'];
        out += '<tr><td class="cp-ctr">' + i + '</td><td>' + (nm ? esc(nm) : '&nbsp;') + '</td><td>' + (w ? esc(w) : '&nbsp;') + '</td><td class="cp-sub2">' +
          cpCk(st === 'now') + ' 접수시 제출　' + cpCk(st === 'later') + ' 수사 중 제출</td></tr>';
      }
      return '<table class="ls-tbl cp-tbl"><colgroup><col class="cp-cn"><col><col class="cp-cw"><col class="cp-cs"></colgroup><tbody>' +
        '<tr><th>순번</th><th>증거</th><th>' + label2 + '</th><th>제출 유무</th></tr>' + out + '</tbody></table>';
    };
    return '<div class="lg-page ls-page cp-page cp-annex">' +
      '<div class="cp-ax-t">별지 : 증거자료 세부 목록</div>' +
      '<div class="ls-sub ls-ctr">(범죄사실 입증을 위해 제출하려는 증거에 대하여 아래 각 증거별로 해당 난을 구체적으로 작성해 주시기 바랍니다)</div>' +
      '<div class="cp-h">1. 인적증거 <span class="cp-hs">(목격자, 기타 참고인 등)</span></div>' +
      '<table class="ls-tbl cp-tbl"><colgroup><col class="cp-c1"><col><col class="cp-c3"><col></colgroup><tbody>' +
        '<tr><th>성　　명</th><td>' + cpV(s.cpWName) + '</td><th>주민등록번호</th><td>' + cpV(s.cpWId) + '</td></tr>' +
        '<tr><th>주　　소</th><td colspan="3">' + cpV(s.cpWAddr) + '</td></tr>' +
        '<tr><th>직　　업</th><td>' + cpV(s.cpWJob) + '</td><th>전　　화</th><td>' + cpV(s.cpWTel) + '</td></tr>' +
        '<tr><th>입증하려는<br>내용</th><td colspan="3" class="cp-wwhat">' + (String(s.cpWWhat || '').trim() ? esc(s.cpWWhat) : '&nbsp;') + '</td></tr>' +
      '</tbody></table>' +
      '<div class="cp-hn">※ 참고인의 인적사항과 연락처를 정확히 알 수 없으면 참고인을 특정할 수 있도록 성별, 외모 등을 \'입증하려는 내용\'란에 아는 대로 기재하시기 바랍니다.</div>' +
      '<div class="cp-h">2. 증거서류 <span class="cp-hs">(진술서, 차용증, 각서, 금융거래내역서, 진단서 등)</span></div>' + row3('cpD', '작성자') +
      '<div class="cp-hn">※ 증거란에 각 증거서류를 개별적으로 기재하고, 제출 유무란에는 고소장 접수시 제출하는지 또는 수사 중 제출할 예정인지 표시하시기 바랍니다.</div>' +
      '<div class="cp-h">3. 증거물</div>' + row3('cpO', '소유자') +
      '<div class="cp-hn">※ 증거란에 각 증거물을 개별적으로 기재하고, 소유자란에는 고소장 제출시 누가 소유하고 있는지, 제출 유무란에는 고소장 접수시 제출하는지 또는 수사 중 제출할 예정인지 표시하시기 바랍니다.</div>' +
      '<div class="cp-h">4. 기타 증거</div>' +
      '<div class="cp-box cp-evx">' + (String(s.cpEvEtc || '').trim() ? esc(s.cpEvEtc) : '&nbsp;') + '</div>' +
    '</div>';
  }
  function renderComplaint(state, cfg, opts) {
    var p = [cpPage1(state), cpPage2(state), cpPage3(state, cfg)];
    if (opts && opts.single) return [p[0]];
    if (state.cpEv === 'yes') p.push(cpAnnex(state));
    return p;
  }
  function legal(state, cfg, opts) {
    opts = opts || {};
    var inner;
    if (cfg.variant === 'mandate') inner = renderMandate(state, cfg);
    else if (cfg.variant === 'pledge') inner = renderPledge(state, cfg);
    else if (cfg.variant === 'agreement') {
      inner = renderAgreement(state, cfg);
      // 합의서 형사 종류: 처벌불원서 별지를 둘째 장으로(썸네일에는 첫 장만)
      if (cfg.agKind === 'criminal' && state.crNonPros === 'on' && !opts.single) {
        return '<div class="doc-pages">' + [inner, renderNonPros(crNonProsState(state, cfg), { npKind: 'waiver' })].map(function (h) { return pageEl(h); }).join('') + '</div>';
      }
    }
    else if (cfg.variant === 'lease') {
      // 12/09 임대차계약서: 본문 3쪽 + 별지(선택). 썸네일·무상은 한 장
      var lsp = renderLease(state, cfg, opts);
      if (lsp.length === 1) return wrap(lsp[0], opts);
      return '<div class="doc-pages">' + lsp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else if (cfg.variant === 'complaint') {
      // 12/11 고소장: 3쪽 + 별지 증거 목록(증거 있음일 때). 썸네일은 첫 장만
      var cpp = renderComplaint(state, cfg, opts);
      if (cpp.length === 1) return wrap(cpp[0], opts);
      return '<div class="doc-pages">' + cpp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else if (cfg.variant === 'trip') {
      // 12/14 체험학습: 신청서(+대리 인솔 위임장) / 보고서(+사진 별지). 썸네일은 첫 장만
      var tpp = renderTrip(state, cfg, opts);
      if (tpp.length === 1) return wrap(tpp[0], opts);
      return '<div class="doc-pages">' + tpp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else if (cfg.variant === 'minutes') inner = renderMinutes(state, cfg);
    else if (cfg.variant === 'reflection') inner = renderReflection(state, cfg);
    else if (cfg.variant === 'privacy') {
      // 12/21 개인정보 동의서: 보통 한 장, 칸을 많이 켜 넘치면 두 장(서명·귀하는 마지막 장). 썸네일은 첫 장만
      var pvp = renderPrivacy(state, cfg, opts);
      if (pvp.length === 1) return wrap(pvp[0], opts);
      return '<div class="doc-pages">' + pvp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else if (cfg.variant === 'contentproof' && cfg.nzKind) {
      // 12/14 층간소음: 기록이 많으면 붙임 둘째 장. 썸네일은 첫 장만
      var nzp = renderNoiseProof(state, cfg, opts);
      if (nzp.length === 1) return wrap(nzp[0], opts);
      return '<div class="doc-pages">' + nzp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else if (cfg.variant === 'contentproof' && cfg.lpKind) inner = renderLeaseProof(state, cfg);   // 12/21 임대차 내용증명
    else if (cfg.variant === 'contentproof') inner = renderContentProof(state, cfg);
    else if (cfg.variant === 'travelconsent') inner = renderTravelConsent(state, cfg);
    else if (cfg.variant === 'parentconsent') inner = renderParentConsent(state, cfg);
    else if (cfg.variant === 'incident' && cfg.ybKind) {
      // 12/22 연장보육 신청 사유서: [서식7호] 3쪽. 썸네일은 첫 장만
      var ybp = renderExtCare(state, cfg, opts);
      if (ybp.length === 1) return wrap(ybp[0], opts);
      return '<div class="doc-pages">' + ybp.map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else if (cfg.variant === 'incident') inner = renderIncident(state, cfg);
    else if (cfg.variant === 'nonpros') inner = renderNonPros(state, cfg);
    else if (cfg.variant === 'petition') {
      inner = renderPetition(state, cfg);
      // 연명부 별지를 둘째 장으로(썸네일에는 첫 장만)
      if (state.ptList === 'on' && !opts.single) return '<div class="doc-pages">' + [inner, renderPetitionList(state, cfg)].map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    else {
      inner = renderLoan(state, cfg);
      var sc = (opts.single || !schedAttached(state)) ? null : loanSchedule(state);
      if (sc) return '<div class="doc-pages">' + [inner].concat(loanSchedulePages(state, sc, !!cfg.lcKind)).map(function (h) { return pageEl(h); }).join('') + '</div>';
    }
    return wrap(inner, opts);
  }

  // ===== 급여명세서 (payslip) =====
  // 근로기준법 시행령 제27조의2 필수 항목: 성명·생년월일(또는 사번)·임금총액·항목별 지급액·항목별 공제액·계산방법
  function psSum(list) {
    return (list || []).reduce(function (a, it) { return a + (Number(it && it.amount) || 0); }, 0);
  }
  function psRows(list, minRows) {
    var n = Math.max((list || []).length, minRows);
    var h = '';
    for (var i = 0; i < n; i++) {
      var it = (list || [])[i];
      var nm = it ? esc(it.name) : '';
      var amt = (it && it.amount) ? comma(it.amount) : '';
      h += '<tr><td class="l">' + (nm || '&nbsp;') + '</td><td class="r">' + amt + '</td></tr>';
    }
    return h;
  }
  function renderPayslip(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var earnSum = psSum(s.earnings), dedSum = psSum(s.deductions);
    var net = earnSum - dedSum;
    var minRows = opts.single ? 5 : (cfg.maxRows || 8);
    var idLabel = s.empNo ? '사원번호' : '생년월일';
    var idValue = s.empNo || s.empBirth;
    var fl = cfg.psKind === 'freelance';   // 12/10 프리랜서: 용역비 지급명세서(사업소득 원천징수영수증 항목 구성)
    var info = fl ? '<table class="ps-info"><tbody>' +
      '<tr><td class="k">지 급 자</td><td class="v">' + vOr(s.company) + '</td><td class="k">성　　명</td><td class="v">' + vOr(s.empName) + '</td></tr>' +
      '<tr><td class="k">사업자번호</td><td class="v">' + vOr(s.bizNo) + '</td><td class="k">생년월일</td><td class="v">' + vOr(s.empBirth) + '</td></tr>' +
      '<tr><td class="k">대 표 자</td><td class="v">' + vOr(s.ceo) + '</td><td class="k">용역 내용</td><td class="v">' + vOr(s.psJob) + '</td></tr>' +
      '</tbody></table>' : '<table class="ps-info"><tbody>' +
      '<tr><td class="k">회 사 명</td><td class="v">' + vOr(s.company) + '</td><td class="k">성　　명</td><td class="v">' + vOr(s.empName) + '</td></tr>' +
      '<tr><td class="k">사업자번호</td><td class="v">' + vOr(s.bizNo) + '</td><td class="k">부　　서</td><td class="v">' + vOr(s.empDept) + '</td></tr>' +
      '<tr><td class="k">대 표 자</td><td class="v">' + vOr(s.ceo) + '</td><td class="k">직　　급</td><td class="v">' + vOr(s.empRank) + '</td></tr>' +
      '<tr><td class="k">' + (cfg.psKind === 'daily' ? '근무시작일' : '입 사 일') + '</td><td class="v">' + vOr(s.empHireDate) + '</td><td class="k">' + idLabel + '</td><td class="v">' + vOr(idValue) + '</td></tr>' +
      '</tbody></table>';
    var earnTable = '<table class="ps-tbl"><colgroup><col><col class="c-amt"></colgroup>' +
      '<thead><tr><th>' + (fl ? '지급 내역' : '지급 항목') + '</th><th>금액 (원)</th></tr></thead>' +
      '<tbody>' + psRows(s.earnings, minRows) + '</tbody>' +
      '<tfoot><tr class="sum"><td>' + (fl ? '지급 총액' : '지급 합계') + '</td><td class="r">' + comma(earnSum) + '</td></tr></tfoot></table>';
    var dedTable = '<table class="ps-tbl"><colgroup><col><col class="c-amt"></colgroup>' +
      '<thead><tr><th>' + (fl ? '원천징수 세액' : '공제 항목') + '</th><th>금액 (원)</th></tr></thead>' +
      '<tbody>' + psRows(s.deductions, minRows) + '</tbody>' +
      '<tfoot><tr class="sum"><td>' + (fl ? '원천징수 합계' : '공제 합계') + '</td><td class="r">' + comma(dedSum) + '</td></tr></tfoot></table>';
    var inner =
      '<div class="ps-page">' +
        '<div class="ps-title">' + esc(cfg.docTitle || '급 여 명 세 서') + '</div>' +
        '<div class="qt-meta"><span>' + (s.payMonth ? '귀속 : ' + esc(s.payMonth) : '') + '</span>' +
          '<span>' + (s.payDate ? '지급일 : ' + esc(s.payDate) : '') + '</span></div>' +
        info +
        (function () {
          var h = [];
          if (fl) return '';
          var wt = String(s.psWage || ''), wg = /-/.test(wt) ? 0 : Number(wt.replace(/[^\d.]/g, '')) || 0;   // 계산(psNum)과 같은 해석
          if (wg && (cfg.psKind === 'alba' || cfg.psKind === 'daily')) h.push((cfg.psKind === 'daily' ? '일급 ' : '시급 ') + wg.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '원');
          if (s.workDaysN) h.push((cfg.psKind === 'daily' ? '근무일수 ' : '근로일수 ') + esc(String(s.workDaysN).replace(/\s*일$/, '')) + '일');
          if (s.workHoursTotal && cfg.psKind !== 'daily') h.push((cfg.psKind === 'alba' ? '근로시간 ' : '총 근로시간 ') + esc(String(s.workHoursTotal).replace(/\s*시간$/, '')) + '시간');
          if (s.psWeekH && cfg.psKind === 'alba') h.push('주휴 ' + esc(String(s.psWeekH).replace(/\s*시간$/, '')) + '시간');
          if (s.hoursOT) h.push('연장 ' + esc(String(s.hoursOT).replace(/\s*시간$/, '')) + '시간');
          if (s.hoursNight && cfg.psKind !== 'daily') h.push('야간 ' + esc(String(s.hoursNight).replace(/\s*시간$/, '')) + '시간');
          if (s.hoursHoliday && cfg.psKind !== 'daily') h.push('휴일 ' + esc(String(s.hoursHoliday).replace(/\s*시간$/, '')) + '시간');
          return h.length ? '<div class="ps-hours">' + h.join('　·　') + '</div>' : '';
        })() +
        '<div class="ps-cols">' + earnTable + dedTable + '</div>' +
        '<div class="ps-net">' +
          '<span class="ps-net-l">실 지급액</span>' +
          '<span class="ps-net-kr">일금 ' + (net > 0 ? calc.korAmount(net) + '원정' : '') + '</span>' +
          '<span class="ps-net-v">₩ ' + comma(net) + '</span>' +
        '</div>' +
        (s.note ? '<div class="ps-sec">' + (fl ? '비고' : '계산 방법 · 비고') + '</div><div class="ps-note">' + esc(s.note) + '</div>' : '') +
        '<div class="ps-foot">' +
          '<div class="ps-decl">' + (fl ? '위와 같이 용역비를 지급하고 소득세법·지방세법에 따라 원천징수하였습니다.' : '위와 같이 급여를 지급합니다.') + '</div>' +
          '<div class="ps-date">' + korDate(s.payDate) + '</div>' +
          '<div class="ps-issuer">' + vOr(s.company) + sealHTML(s, cfg) + '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 근로계약서 (contract) - 고용노동부 표준근로계약서(2025.3. 개정판) 기반 =====
  // 12/03 2025판 문구로 갱신 + 종류: 알바(단시간근로자 표준근로계약서) / 일용직(건설일용근로자 표준근로계약서 틀).
  // 원문 ~/notes/formda-labor/moel/(정규직·기간제·단시간근로자·건설일용근로자.txt). 2025판은 사회보험 체크칸 대신 "4대 사회보험 적용(가입)을 원칙으로 함"+예외 기재.
  var EC_INS = [['insEmploy', '고용보험'], ['insInjury', '산재보험'], ['insPension', '국민연금'], ['insHealth', '건강보험']];
  function ecIns(s, kind) {
    var ex = EC_INS.filter(function (x) { return !s[x[0]]; }).map(function (x) { return x[1]; });
    return '<div>- 4대 사회보험(고용보험, 산재보험, 국민연금, 건강보험) 적용(가입)을 원칙으로 함</div>' +
      (ex.length ? '<div>- 적용(가입) 예외 : ' + ex.join(', ') + (String(s.insNote || '').trim() ? ' (사유: ' + esc(s.insNote) + ')' : '') + '</div>' : '');
  }
  function ecPayMethod(v) {
    v = String(v || '');
    if (/직접/.test(v)) return '근로자에게 직접(현금)지급';
    return '근로자 명의 계좌에 입금';
  }
  function ecWage(s, kind) {
    var pt = esc(s.payType) || (kind === 'part' ? '시급' : kind === 'daily' ? '일급' : '월급');
    var amt = (Number(s.payAmount) || 0) > 0 ? comma(s.payAmount) + ' 원' : '&nbsp;';
    var wd = String(s.wageDate || '').trim();
    return '<div class="ec-pay">' +
      '<div>- ' + pt + ' : ' + amt + '</div>' +
      '<div>- 상여금 : ' + (s.bonus ? '있음 (' + esc(s.bonus) + ')' : '없음') + '</div>' +
      '<div>- 그 밖의 수당(약정수당) : ' + (s.allowance ? '있음 (' + esc(s.allowance) + ')' : '없음') + '</div>' +
      (kind === 'part' ? '<div>- 초과근로에 대한 가산임금률 : ' + (String(s.pOtRate || '').trim() ? esc(String(s.pOtRate).replace(/\s*%\s*$/, '')) : '　') + ' %</div>' : '') +
      '<div>- 임금지급일 : ' + (wd ? esc(wd) : '　') + (wd && /휴일/.test(wd) ? '' : '(휴일의 경우는 전날 지급)') + '</div>' +
      '<div>- 지급방법 : ' + ecPayMethod(s.payMethod) + '</div>' +
    '</div>';
  }
  function ecSign(s, cfg) {
    return '<div class="ec-sign">' +
      '<div class="ec-party"><span class="ec-plabel">(사업주)</span>' +
        '<div class="ec-plines">' +
          '<div>사업체명 : ' + vOr(s.bizName) + (s.bizTel ? '　(전화 : ' + esc(s.bizTel) + ')' : '') + (s.bizRegNo ? '　　사업자등록번호 : ' + esc(s.bizRegNo) : '') + '</div>' +
          '<div>주　　소 : ' + vOr(s.bizAddr) + '</div>' +
          '<div>대 표 자 : ' + vOr(s.bizCeo) + (cfg.showSeal && s.sealImg ? sealHTML(s, cfg) : '<span class="ec-signhint">(서명)</span>') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ec-party"><span class="ec-plabel">(근로자)</span>' +
        '<div class="ec-plines">' +
          '<div>주　　소 : ' + vOr(s.wAddr) + '</div>' +
          '<div>연 락 처 : ' + vOr(s.wTel) + (s.wBirth ? '　　생년월일 : ' + lgDate(s.wBirth) : '') + '</div>' +
          '<div>성　　명 : ' + vOr(s.wName) + '<span class="ec-signhint">(서명)</span></div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  var EC_HOLI = '공휴일(대체공휴일 포함)은 근로기준법이 정하는 바에 따르며, 근로자의 날은 유급휴일로 함';
  function ecGive(kind, minor) {
    var q = function (w) { return kind ? '“' + w + '”' : w; };   // 2025판 단시간·건설일용 서식은 따옴표를 붙인다
    return q('사업주') + '는 근로계약을 체결함과 동시에 본 계약서를 사본하여 ' + q('근로자') + '의 교부요구와 관계없이 ' + q('근로자') + '에게 교부함(근로기준법 제17조' + (minor ? ', 제67조' : '') + ' 이행)';
  }
  var EC_FAITH = '사업주와 근로자는 각자가 근로계약, 취업규칙, 단체협약을 지키고 성실하게 이행하여야 함';
  // 알바 요일별 근로시간: 행 n의 근로시간(분) = 종료-시작(자정 넘김 허용) - 휴게
  function ecPartRows(s) {
    var rows = [];
    for (var n = 1; n <= 6; n++) {
      var d = String(s['pDay' + n] || '').trim(); if (!d) continue;
      var span = spanMin(s['pS' + n], s['pE' + n]), br = spanMin(s['pBs' + n], s['pBe' + n]), out = false;
      // 휴게는 "근로시간 도중"이어야 한다(근로기준법 제54조 제1항). 시작 시각 기준 상대 위치로 근무 구간 안인지 본다(자정 넘김 포함)
      if (br && span != null) {
        var rs = spanMin(s['pS' + n], s['pBs' + n]);
        if (rs == null || rs <= 0 || rs + br >= span) { out = true; br = 0; }
      }
      var work = span == null ? null : span - (br || 0);
      rows.push({ n: n, day: d, s: s['pS' + n], e: s['pE' + n], bs: s['pBs' + n], be: s['pBe' + n], work: work, br: br || 0, brOut: out });
    }
    return rows;
  }
  function ecHm(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? +m[1] + '시 ' + m[2] + '분' : '　시　분'; }
  function ecPartTable(rows) {
    var cols = rows.length ? rows : [{ day: '' }, { day: '' }, { day: '' }, { day: '' }, { day: '' }, { day: '' }];
    var td = function (f) { return cols.map(function (r) { return '<td>' + f(r) + '</td>'; }).join(''); };
    return '<table class="ec-ptbl"><tbody>' +
      '<tr><th></th>' + cols.map(function (r) { return '<th>' + (r.day ? esc(r.day) + '요일' : '(　)요일') + '</th>'; }).join('') + '</tr>' +
      '<tr><th>근로시간</th>' + td(function (r) { return r.work != null && r.work >= 0 ? hmText(r.work) : '시간'; }) + '</tr>' +
      '<tr><th>업무 시작</th>' + td(function (r) { return r.day ? ecHm(r.s) : '시 분'; }) + '</tr>' +
      '<tr><th>업무 종료</th>' + td(function (r) { return r.day ? ecHm(r.e) : '시 분'; }) + '</tr>' +
      '<tr><th>휴게 시간</th>' + td(function (r) { return r.day ? (r.br || r.brOut ? ecHm(r.bs) + '<br>~ ' + ecHm(r.be) : '-') : '시 분<br>~ 시 분'; }) + '</tr>' +
    '</tbody></table>';
  }
  function renderContract(state, cfg, opts) {
    opts = opts || {};
    var s = state, kind = cfg.ecKind || '';
    function cl(no, label, body) {
      return '<li><span class="ec-no">' + no + '. ' + label + '</span><span class="ec-val">' + body + '</span></li>';
    }
    var sd = s.startDate ? lgDate(s.startDate) : '　　년　　월　　일', ed = s.endDate ? lgDate(s.endDate) : '';
    var items = [], title = esc(cfg.docTitle) || '표준근로계약서', minor = ecMinor(s);
    // 일용직 중 건설 현장이 아닌 경우: 노동부 서식은 건설일용용뿐이라 "표준"을 붙이지 않은 제목으로
    if (kind === 'daily' && s.dSite === 'gen') title = '일용근로자 근로계약서';
    if (kind === 'part') {
      var rows = ecPartRows(s);
      items.push([ed ? '근로계약기간' : '근로개시일', ed ? sd + '부터 ' + ed + '까지' : sd + '부터']);
      items.push(['근 무 장 소', vOr(s.workplace)]);
      items.push(['업무의 내용', vOr(s.jobDesc)]);
      var hol = String(s.pHol || '').trim(), pInfo = ecPartInfo(s);
      items.push(['근로일 및 근로일별 근로시간', ecPartTable(rows) +
        (minor ? '<div class="ec-small">※ (참고) 18세 미만인 자의 근로시간은 1일 7시간, 1주에 35시간을 초과하지 못함</div>' : '') +
        '<div>ㅇ 주휴일 : ' + (hol === '없음' ? '해당 없음' : hol ? '매주 ' + esc(hol) + '요일' : '매주　　요일') + '</div>' +
        '<div>ㅇ ' + EC_HOLI + '</div>' +
        (s.pRestWaive === 'on' && rows.some(function (r) { return r.work === 240; }) ? '<div>ㅇ 휴게시간 : 근로자 본인은 1일 근로시간이 4시간인 경우 휴게시간 30분을 이용하지 않을 것을 요청합니다. 근로자는 필요시 본 요청을 철회할 수 있습니다.</div>' : '')]);
      items.push(['임　　금', ecWage(s, 'part')]);
      // 4주 평균 1주 15시간 미만은 연차 미적용(근로기준법 제18조 제3항): 요일표 합계가 15시간 미만이거나 주휴일을 "해당 없음"으로 고르면 그대로 적는다
      items.push(['연차유급휴가', (pInfo.rows.length && pInfo.week < 900) || hol === '없음'
        ? '해당 없음(4주 평균 1주 소정근로시간 15시간 미만, 근로기준법 제18조 제3항)' : '통상근로자의 근로시간에 비례하여 연차유급휴가 부여']);
    } else if (kind === 'daily') {
      items.push(['근로계약기간', sd + '부터 ' + (ed || '　　년　　월　　일') + '까지']);
      items.push(['근 무 장 소', vOr(s.workplace)]);
      items.push(['업무의 내용(직종)', vOr(s.jobDesc)]);
      var brs = ['dBr1', 'dBr2', 'dBr3'].map(function (k) { return String(s[k] || '').trim(); }).filter(Boolean).map(esc);
      items.push(['소정근로시간', (esc(s.workTime) || '　시　분 ~　시　분') + ' (1일 ' + (String(s.dDayH || '').trim() ? esc(s.dDayH) : '　') + '시간, 1주 ' + (String(s.dWeekH || '').trim() ? esc(s.dWeekH) : '　') + '시간)' +
        '<div>- 휴게시간 : ' + (brs.length ? brs.join(', ') : '　시　분 ~　시　분') + '</div>' +
        (minor ? '<div class="ec-small">※ (참고) 18세 미만인 자의 근로시간은 1일 7시간, 1주에 35시간을 초과하지 못함</div>' : '')]);
      var hol2 = String(s.holiday || '').trim();
      items.push(['근무일/휴일', (String(s.workDays || '').trim() ? esc(s.workDays) : '매주　일') + ' 근무' + (String(s.dNeedDays || '').trim() ? '(필요시, 근무요일 ' + esc(s.dNeedDays) + ')' : '') +
        ', 주휴일 ' + (hol2 ? esc(hol2) : '매주　요일') + '(해당자에 한정함)' +
        '<div>- ' + EC_HOLI + '</div><div class="ec-small">※ 주휴일은 1주간 소정근로일을 모두 근로한 경우에 주당 1일을 유급으로 부여</div>']);
      items.push(['임　　금', ecWage(s, 'daily')]);
      items.push(['연차유급휴가', '연차유급휴가는 근로기준법에서 정하는 바에 따라 부여함']);
    } else {
      items.push([ed ? '근로계약기간' : '근로개시일', ed ? sd + '부터 ' + ed + '까지' : sd + '부터']);
      items.push(['근 무 장 소', vOr(s.workplace)]);
      items.push(['업무의 내용', vOr(s.jobDesc)]);
      // 18세 미만이면 2025판 연소근로자 표준근로계약서 제목, 아니면 기간의 정함 유무
      title = minor ? '연소근로자 표준근로계약서<span class="ec-tsub">(18세 미만인 자)</span>' : title + '<span class="ec-tsub">(기간의 정함이 ' + (ed ? '있는' : '없는') + ' 경우)</span>';
      items.push(['소정근로시간', (esc(s.workTime) || '　시　분 ~　시　분') + ' (휴게 : ' + (s.breakTime ? esc(s.breakTime) : '　시　분 ~　시　분') + ')' +
        ' (1일 ' + (String(s.dDayH || '').trim() ? esc(s.dDayH) : '　') + '시간, 1주 ' + (String(s.dWeekH || '').trim() ? esc(s.dWeekH) : '　') + '시간)' +
        (minor ? '<div class="ec-small">※ (참고) 18세 미만인 자의 근로시간은 1일 7시간, 1주에 35시간을 초과하지 못함</div>' : '')]);
      items.push(['근무일/휴일', (esc(s.workDays) || '매주　일') + ' 근무' + (String(s.dNeedDays || '').trim() ? '(필요시, 근무요일 ' + esc(s.dNeedDays) + ')' : '') + ', 주휴일 ' + (s.holiday ? esc(s.holiday) : '매주　요일') + '<div>- ' + EC_HOLI + '</div>']);
      items.push(['임　　금', (minor ? '<div class="ec-small">※ (참고) 연소근로자의 경우에도 고용노동부장관이 매년 고시하는 최저임금을 준수하여야 함</div>' : '') + ecWage(s, '')]);
      items.push(['연차유급휴가', '연차유급휴가는 근로기준법에서 정하는 바에 따라 부여함']);
    }
    // 근로개시일(없으면 작성일) 기준 18세 미만이면 2025판 연소근로자 서식 "8. 가족관계증명서 및 동의서" 항목을 넣는다
    if (ecMinor(s)) items.push(['가족관계증명서 및 동의서', '- 가족관계기록사항에 관한 증명서 제출 여부 : 　　　<br>- 친권자 또는 후견인의 동의서 구비 여부 : 　　　']);
    items.push(['사회보험 적용여부', ecIns(s, kind)]);
    items.push(['근로계약서 교부', ecGive(kind, minor)]);
    items.push(['근로계약, 취업규칙 등의 성실한 이행의무', EC_FAITH]);
    items.push(['그 밖의 사항', (minor ? '13세 이상 15세 미만인 자에 대해서는 고용노동부장관으로부터 취직인허증을 교부받아야 하며, ' : '') + '이 계약에 정함이 없는 사항은 근로관계법령에 ' + (kind === 'daily' && !minor ? '의함' : '따름')]);
    var inner =
      '<div class="ec-page' + (kind ? ' ec-' + kind : '') + '">' +
        '<div class="ec-title">' + title + '</div>' +
        '<div class="ec-intro"><b>' + vOr(s.bizName) + '</b> (이하 "사업주"라 함)과(와) <b>' + vOr(s.wName) + '</b> (이하 "근로자"라 함)은 다음과 같이 근로계약을 체결한다.</div>' +
        '<ol class="ec-clauses">' + items.map(function (it, k) { return cl(k + 1, it[0], it[1]); }).join('') + '</ol>' +
        (s.note ? '<div class="ec-sec">특약사항</div><div class="ec-note">' + esc(s.note) + '</div>' : '') +
        '<div class="ec-date">' + (s.date ? korDate(s.date) : blankDate()) + '</div>' +
        ecSign(s, cfg) +
      '</div>';
    return wrap(inner, opts);
  }
  // 만 나이: 근로개시일(없으면 작성일, 그것도 없으면 오늘) 기준
  function ecAge(s, today) {
    var b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s.wBirth || '')); if (!b) return null;
    var ref = String(s.startDate || today || todayIso()).split('-');
    return +ref[0] - +b[1] - ((+ref[1] * 100 + +ref[2]) < (+b[2] * 100 + +b[3]) ? 1 : 0);
  }
  function ecMinor(s, today) { var a = ecAge(s, today); return a != null && a < 18; }
  // 알바 종류 입력 화면용: 요일별 근로시간·주 합계·휴게 판정(app.syncPick이 씀)
  // 4시간 휴게 생략 단서는 2026.12.10. 시행 → 근로개시일(없으면 오늘)이 그 전이면 면제하지 않는다
  function ecPartInfo(s, today) {
    var rows = ecPartRows(s), wk = 0, four = false, bad = [], outB = [], minorLong = [], night = [];
    var ref = String(s.startDate || today || todayIso()), waiveOk = ref >= '2026-12-10', minor = ecMinor(s, today);
    rows.forEach(function (r) {
      if (r.brOut) outB.push(r.day + '요일');
      if (r.work == null || r.work < 0) return;
      wk += r.work; if (r.work === 240) four = true;
      // 4시간 30분, 8시간 1시간. 8시간을 넘어 4시간을 더 일하면 그 도중 30분을 더(노동부 설명자료, 대법원 2020도15393)
      var need = r.work >= 720 ? 90 : r.work >= 480 ? 60 : r.work >= 240 ? 30 : 0;
      if (need && r.br < need && !(r.work === 240 && s.pRestWaive === 'on' && waiveOk)) bad.push(r.day + '요일(근로 ' + hmText(r.work) + ', 휴게 ' + (r.br ? hmText(r.br) : '없음') + ')');
      if (minor && r.work > 420) minorLong.push(r.day + '요일(' + hmText(r.work) + ')');
      // 18세 미만 야간(22:00~06:00) 근로 금지(근로기준법 제70조 제2항): 근무 구간이 그 시간대에 걸리는지
      if (minor) { var st0 = hmMin(r.s), sp0 = spanMin(r.s, r.e); if (st0 != null && sp0 != null) { for (var m = 0; m < sp0; m += 15) { var cl = (st0 + m) % 1440; if (cl >= 1320 || cl < 360) { night.push(r.day + '요일'); break; } } } }
    });
    return { rows: rows, week: wk, four: four, breakShort: bad, breakOut: outB, waiveOk: waiveOk, minor: minor, minorLong: minorLong, minorWeekLong: minor && wk > 2100, minorNight: night, noStart: !s.startDate };
  }

  // ===== 프리랜서 용역계약서 (contract, variant service) - 절 machinery(cl) 재사용 =====
  function renderServiceContract(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    function cl(no, label, body) {
      return '<li><span class="ec-no">' + no + '. ' + label + '</span><span class="ec-val">' + body + '</span></li>';
    }
    var term = s.endDate
      ? esc(s.startDate) + ' 부터 ' + esc(s.endDate) + ' 까지'
      : (s.startDate ? esc(s.startDate) + ' 부터 (용역 완료 시까지)' : '&nbsp;');
    var amount = Number(s.amount) || 0;
    var payInfo =
      '<div>· 용역대금 : ' + (amount > 0 ? '일금 ' + calc.korAmount(amount) + '원정 (₩' + comma(amount) + ')' : '&nbsp;') + '</div>' +
      '<div>· 지급 일정 : ' + (esc(s.paySchedule) || '&nbsp;') + '</div>' +
      '<div>· 원천징수 : ' + (s.withhold ? '사업소득세 3.3%(소득세 3% + 지방소득세 0.3%) 공제 후 지급' : '원천징수 없이 전액 지급') + '</div>';
    var inner =
      '<div class="ec-page">' +
        '<div class="ec-title">' + (esc(cfg.docTitle) || '프리랜서 용역계약서') + '</div>' +
        '<div class="ec-intro"><b>' + vOr(s.coName) + '</b> (이하 "갑")과(와) <b>' + vOr(s.frName) + '</b> (이하 "을")은(는) 다음과 같이 용역계약을 체결한다.</div>' +
        '<ol class="ec-clauses">' +
          cl(1, '용역의 내용', (esc(s.scope) || '&nbsp;')) +
          cl(2, '계약기간', term) +
          cl(3, '수행 장소', (esc(s.workplace) || '갑·을 협의에 따름')) +
          '<li><span class="ec-no">4. 용역대금·지급</span><span class="ec-val"><div class="ec-pay">' + payInfo + '</div></span></li>' +
          cl(5, '갑의 의무', '갑은 을이 용역을 수행하는 데 필요한 자료·정보를 제공하고, 제4조에서 정한 일정에 따라 용역대금을 지급한다.') +
          cl(6, '을의 의무', '을은 선량한 관리자의 주의로 용역을 성실히 수행하며, 갑의 사전 서면 동의 없이 제3자에게 용역의 전부 또는 일부를 재위탁하지 아니한다.') +
          cl(7, '결과물의 귀속', '을이 용역 수행 중 작성·제작한 결과물에 관한 저작권 등 지식재산권은 갑이 용역대금을 완제하는 것을 조건으로 갑에게 귀속한다.' + (s.ipNote ? ' ' + esc(s.ipNote) : '')) +
          cl(8, '하자보수', '을이 납품한 결과물에 하자(오류·누락 등)가 있는 경우, 을은 갑의 요청을 받은 날로부터 상당한 기간 내에 무상으로 보수하거나 다시 납품한다. 다만 갑의 요청사항 변경이나 갑이 제공한 자료의 오류로 인한 것은 그러하지 아니한다.') +
          cl(9, '비밀유지', '갑과 을은 본 계약과 관련하여 알게 된 상대방의 영업비밀 및 미공개 정보를 계약기간은 물론 계약 종료 후에도 제3자에게 누설하지 아니한다.') +
          cl(10, '계약의 해지', '갑 또는 을이 본 계약을 위반한 경우, 상대방은 상당한 기간을 정하여 서면으로 시정을 요구하고 그 기간 내에 시정되지 아니하면 계약을 해지할 수 있다.') +
          cl(11, '손해배상', '갑 또는 을이 본 계약을 위반하여 상대방에게 손해를 끼친 경우 그 손해를 배상한다.') +
          cl(12, '관할 및 기타', '본 계약과 관련한 분쟁은 갑과 을이 협의하여 해결하되, 협의가 이루어지지 아니하면 민사소송법에 따른 관할법원에 제기한다. 이 계약에 정함이 없는 사항은 관계 법령 및 상관례에 따른다.') +
        '</ol>' +
        (s.note ? '<div class="ec-sec">특약사항</div><div class="ec-note">' + esc(s.note) + '</div>' : '') +
        '<div class="ec-date">' + korDate(s.date) + '</div>' +
        '<div class="ec-sign">' +
          '<div class="ec-party"><span class="ec-plabel">(갑)</span>' +
            '<div class="ec-plines">' +
              '<div>상호(성명) : ' + vOr(s.coName) + (s.coRegNo ? '　　사업자등록번호 : ' + esc(s.coRegNo) : '') + '</div>' +
              '<div>주　　소 : ' + vOr(s.coAddr) + '</div>' +
              '<div>연 락 처 : ' + vOr(s.coTel) + '　　대표자 : ' + vOr(s.coCeo) + sealHTML(s, cfg) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="ec-party"><span class="ec-plabel">(을)</span>' +
            '<div class="ec-plines">' +
              '<div>상호(성명) : ' + vOr(s.frName) + (s.frRegNo ? '　　사업자등록번호 : ' + esc(s.frRegNo) : '') + '</div>' +
              '<div>주　　소 : ' + vOr(s.frAddr) + '</div>' +
              '<div>연 락 처 : ' + vOr(s.frTel) + '<span class="ec-signhint">(서명)</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }
  function contract(state, cfg, opts) {
    if (cfg.variant === 'service') return renderServiceContract(state, cfg, opts);
    return renderContract(state, cfg, opts);
  }

  // ===== 지출결의서 (expense) - 품목·합계 machinery 재사용 + 결재란 =====
  function renderExpense(state, cfg, opts) {
    if (cfg.pmKind) return renderPumui(state, cfg, opts);
    opts = opts || {};
    var s = state;
    var t = calc.totals(state.items, '0', false); // 부가세 분리 없음: 합계 = 금액 총합
    var minRows = opts.single ? 6 : (cfg.maxItems || 12);
    var n = Math.max(state.items.length, minRows);
    var rows = '';
    for (var k = 0; k < n; k++) {
      var it = state.items[k];
      if (!it) { rows += '<tr class="qt-er"><td></td><td></td><td></td><td></td></tr>'; continue; }
      var line = (it.qty || 0) * (it.price || 0);
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + (esc(it.name) || '') + '</td>' +
        '<td class="l">' + (esc(it.spec) || '') + '</td><td class="r">' + (line ? comma(line) : '') + '</td></tr>';
    }
    var approvers = String(s.approvers || '담당,팀장,대표').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!approvers.length) approvers = ['담당', '팀장', '대표'];
    var appHead = approvers.map(function (a) { return '<th>' + esc(a) + '</th>'; }).join('');
    var appBody = approvers.map(function () { return '<td></td>'; }).join('');
    var approval = '<table class="ex-approval"><tbody>' +
      '<tr><th class="ex-ap-side" rowspan="2">결<br>재</th>' + appHead + '</tr>' +
      '<tr>' + appBody + '</tr></tbody></table>';
    var inner =
      '<div class="ex-page">' +
        '<div class="ex-head"><div class="ex-title">' + (esc(cfg.docTitle) || '지 출 결 의 서') + '</div>' + approval + '</div>' +
        '<div class="qt-meta"><span>' + (s.date ? '작성일자 : ' + esc(s.date) : '') + '</span>' +
          '<span>' + (s.no ? '문서번호 : ' + esc(s.no) : '') + '</span></div>' +
        '<table class="ex-info"><tbody><tr>' +
          '<td class="k">부　서</td><td class="v">' + vOr(s.dept) + '</td>' +
          '<td class="k">작성자</td><td class="v"><span>' + vOr(s.writer) + '</span>' + sealHTML(s, cfg) + '</td>' +
        '</tr></tbody></table>' +
        '<table class="qt-items"><colgroup><col style="width:8%"><col style="width:34%"><col style="width:38%"><col style="width:20%"></colgroup>' +
          '<thead><tr><th>No</th><th>계정과목</th><th>적요</th><th>금액</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table>' +
        '<table class="qt-tot"><tbody><tr class="sum"><td class="k">합　계</td><td class="v">' + comma(t.total) + ' 원</td></tr></tbody></table>' +
        '<div class="ex-amount-kr">' + (t.total > 0 ? '一金 ' + calc.korAmount(t.total) + '원整' : '') + '</div>' +
        (s.note ? '<div class="qt-note">' + esc(s.note) + '</div>' : '') +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 12/09 품의서 (expense 도구 pmKind) =====
  // 서울교육청 공립학교회계 규칙 별지 8의2 지출품의서: 품의번호·제목·요구부서·품의 개요 / 예산내역 / 품목내역(내용·규격·수량·예상단가·예상금액)
  // / "위 사항을 ○년 ○월 ○일까지 완료하여 주시기 바랍니다." 날짜·요구자 (인)·○○ 귀하 / 결재·협조. 예산 칸은 선택(기본 끔)
  function renderPumui(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var t = calc.totals(state.items, '0', false);
    var minRows = opts.single ? 5 : (cfg.maxItems || 10);
    var n = Math.max(state.items.length, minRows);
    var rows = '';
    for (var k = 0; k < n; k++) {
      var it = state.items[k];
      if (!it) { rows += '<tr class="qt-er"><td></td><td></td><td></td><td></td><td></td><td></td></tr>'; continue; }
      var line = (it.qty || 0) * (it.price || 0);
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + (esc(it.name) || '') + '</td><td class="l">' + (esc(it.spec) || '') + '</td>' +
        '<td class="c">' + (it.qty ? comma(it.qty) : '') + '</td><td class="r">' + (it.price ? comma(it.price) : '') + '</td><td class="r">' + (line ? comma(line) : '') + '</td></tr>';
    }
    var list = function (v, dflt) { var a = String(v == null ? '' : v).split(',').map(function (x) { return x.trim(); }).filter(Boolean); return a.length ? a : (dflt || []); };
    var box = function (side, names) {
      return '<table class="ex-approval"><tbody><tr><th class="ex-ap-side" rowspan="2">' + side + '</th>' +
        names.map(function (a) { return '<th>' + esc(a) + '</th>'; }).join('') + '</tr><tr>' + names.map(function () { return '<td></td>'; }).join('') + '</tr></tbody></table>';
    };
    var coop = list(s.pmCoop);
    var title = /^(품의서|지출품의서|구매품의서)$/.test(s.pmType || '') ? s.pmType : '품의서';
    var titleTxt = title.length <= 3 ? title.split('').join(' ') : title;
    var bgt = '';
    if (s.pmBudget === 'on') {
      var has = s.pmBgtLeft !== '' && s.pmBgtLeft != null, left = Number(s.pmBgtLeft) || 0, after = left - t.total;
      bgt = '<div class="pm-sec">예산 내역</div>' +
        '<table class="pm-bgt"><thead><tr><th>예산 과목</th><th>현재 예산 잔액</th><th>품의 금액</th><th>품의 후 잔액</th></tr></thead><tbody><tr>' +
        '<td class="c">' + vOr(s.pmBgtItem) + '</td><td class="r">' + (has ? comma(left) : '&nbsp;') + '</td><td class="r">' + comma(t.total) + '</td>' +
        '<td class="r' + (has && after < 0 ? ' pm-neg' : '') + '">' + (has ? (after < 0 ? '-' + comma(-after) : comma(after)) : '&nbsp;') + '</td></tr></tbody></table>';
    }
    var closing = s.pmDue ? '위 사항을 ' + korDate(s.pmDue) + '까지 완료하여 주시기 바랍니다.' : '위와 같이 예산을 집행하고자 합니다.';
    var inner =
      '<div class="ex-page pm-page">' +
        '<div class="ex-head"><div class="ex-title">' + esc(titleTxt) + '</div>' +
          '<div class="pm-boxes">' + box('결<br>재', list(s.approvers, ['담당', '팀장', '대표'])) + (coop.length ? box('협<br>조', coop) : '') + '</div></div>' +
        '<div class="qt-meta"><span>' + (s.date ? '품의일자 : ' + esc(s.date) : '') + '</span>' +
          '<span>' + (s.no ? '품의번호 : ' + esc(s.no) : '') + '</span></div>' +
        '<table class="ex-info"><tbody>' +
          '<tr><td class="k">제　목</td><td class="v" colspan="3">' + vOr(s.pmSubject) + '</td></tr>' +
          '<tr><td class="k">요구부서</td><td class="v">' + vOr(s.dept) + '</td><td class="k">요구자</td><td class="v">' + vOr(s.writer) + '</td></tr>' +
          '<tr><td class="k">품의 개요</td><td class="v" colspan="3"><div class="pm-purpose">' + vOr(s.pmPurpose) + '</div></td></tr>' +
        '</tbody></table>' +
        bgt +
        '<div class="pm-sec">품목 내역</div>' +
        '<table class="qt-items"><colgroup><col style="width:7%"><col style="width:25%"><col style="width:22%"><col style="width:9%"><col style="width:17%"><col style="width:20%"></colgroup>' +
          '<thead><tr><th>No</th><th>내용</th><th>규격</th><th>수량</th><th>예상단가</th><th>예상금액</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table>' +
        '<table class="qt-tot"><tbody><tr class="sum"><td class="k">합　계</td><td class="v">' + comma(t.total) + ' 원</td></tr></tbody></table>' +
        '<div class="ex-amount-kr">' + (t.total > 0 ? '一金 ' + calc.korAmount(t.total) + '원整' : '') + '</div>' +
        (s.pmAttach ? '<div class="pm-line"><b>첨　부</b>' + esc(s.pmAttach) + '</div>' : '') +
        (s.note ? '<div class="qt-note">' + esc(s.note) + '</div>' : '') +
        '<div class="pm-foot">' +
          '<div class="pm-decl">' + closing + '</div>' +
          '<div class="pm-date">' + korDate(s.date) + '</div>' +
          '<div class="pm-sign">요구자　<b>' + vOr(s.writer) + '</b>' + sealHTML(s, cfg) + '</div>' +
          (s.pmTo ? '<div class="pm-to">' + esc(s.pmTo) + ' 귀하</div>' : '') +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // ===== 업무 인수인계서 (handover) - 항목 machinery 재사용 =====
  function renderHandover(state, cfg, opts) {
    opts = opts || {};
    var s = state;
    var minRows = opts.single ? 6 : (cfg.maxItems || 12);
    var n = Math.max(state.items.length, minRows);
    var rows = '';
    for (var k = 0; k < n; k++) {
      var it = state.items[k];
      if (!it) { rows += '<tr class="qt-er"><td></td><td></td><td></td></tr>'; continue; }
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + (esc(it.name) || '') + '</td>' +
        '<td class="l">' + (esc(it.spec) || '') + '</td></tr>';
    }
    var info = '<table class="ho-info"><tbody>' +
      '<tr><td class="k">인계자</td><td class="v">' + vOr(s.hoFrom) + '</td><td class="k">인수자</td><td class="v">' + vOr(s.hoTo) + '</td></tr>' +
      '<tr><td class="k">부　서</td><td class="v">' + vOr(s.hoFromDept) + '</td><td class="k">부　서</td><td class="v">' + vOr(s.hoToDept) + '</td></tr>' +
      '<tr><td class="k">직　위</td><td class="v">' + vOr(s.hoFromPos) + '</td><td class="k">직　위</td><td class="v">' + vOr(s.hoToPos) + '</td></tr>' +
      '</tbody></table>';
    var inner =
      '<div class="ho-page">' +
        '<div class="ho-title">' + (esc(cfg.docTitle) || '업무 인수인계서') + '</div>' +
        '<div class="qt-meta"><span>' + (s.hoDate ? '인수인계일 : ' + esc(s.hoDate) : '') +
          (s.hoPeriod ? '　·　기간 : ' + esc(s.hoPeriod) : '') + '</span>' +
          '<span>' + (s.no ? '문서번호 : ' + esc(s.no) : '') + '</span></div>' +
        info +
        '<table class="qt-items"><colgroup><col style="width:8%"><col style="width:32%"><col style="width:60%"></colgroup>' +
          '<thead><tr><th>No</th><th>업무 / 구분</th><th>인계 내용 · 진행 현황</th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table>' +
        (s.note ? '<div class="ho-sec">특이사항 · 비고</div><div class="ho-note">' + esc(s.note) + '</div>' : '') +
        '<div class="ho-foot">' +
          '<div class="ho-decl">위와 같이 담당 업무를 빠짐없이 인수인계하였음을 확인합니다.</div>' +
          '<div class="ho-date">' + korDate(s.hoDate) + '</div>' +
          '<div class="ho-signrow">' +
            '<span class="ho-signcell">인계자　<b>' + vOr(s.hoFrom) + '</b>' + sealHTML(s, cfg) + '</span>' +
            '<span class="ho-signcell">인수자　<b>' + vOr(s.hoTo) + '</b><span class="qt-seal">(인)</span></span>' +
            (s.hoConfirm ? '<span class="ho-signcell">확인　<b>' + esc(s.hoConfirm) + '</b><span class="qt-seal">(인)</span></span>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
    return wrap(inner, opts);
  }

  // 무료: 항상 1페이지 (품목은 app에서 14개로 캡). cfg.layout으로 문서별 레이아웃 분기
  // ===== 12/18 공사·인테리어 견적서 (견적서 도구 ciKind) =====
  // 근거: 공정위 실내건축·창호 공사 표준계약서(표준약관 제10079호) 제2·3·10조(시공 장소·공사 일정·계약금/중도금/잔금·공사 범위와 내역서·무상 수리기간)
  var CI_EXCL = { elev: '엘리베이터 사용료·보양', move: '가구·짐 이동', permit: '관리사무소 공사 신고·이웃 동의', hidden: '철거 뒤 드러난 누수·배관 보수', waste: '폐기물 처리' };
  var CI_EXCL_ORDER = ['waste', 'elev', 'move', 'permit', 'hidden'];
  function ciPct(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? Math.min(n, 100) : 0; }
  function ciLine(it, split) { var q = Number(it.qty) || 0; return Math.round(split ? q * ((Number(it.mat) || 0) + (Number(it.lab) || 0)) : q * (Number(it.price) || 0)); }
  // 직접공사비 → 공과잡비·기업이윤(직접공사비에 % ) → 공급가액 → 부가세 → 합계. 대금 지급은 합계를 비율로 나누고 마지막 회차에 나머지를 몬다
  function ciTotals(s) {
    var split = s.ciSplit === 'on', items = s.items || [];
    var direct = items.reduce(function (a, it) { return a + ciLine(it, split); }, 0);
    var mat = split ? items.reduce(function (a, it) { return a + Math.round((Number(it.qty) || 0) * (Number(it.mat) || 0)); }, 0) : 0;
    var lab = split ? direct - mat : 0;
    var op = ciPct(s.ciOver), pp = ciPct(s.ciProfit);
    var over = Math.floor(direct * op / 100), profit = Math.floor(direct * pp / 100);
    var base = direct + over + profit, supply, vat, total;
    if (s.vat === 'incl') { total = base; supply = calc.rnd(base / 1.1); vat = total - supply; }
    else if (s.vat === '0.1') { supply = base; vat = calc.rnd(base * 0.1); total = supply + vat; }
    else { supply = base; vat = 0; total = base; }
    // 비율 합이 정확히 100%일 때만 마지막 회차가 원 단위 나머지를 가져간다. 아니면 회차마다 합계 × 비율(버림)이라 찍힌 비율과 금액이 늘 맞는다
    var pays = [], used = 0, last = -1;
    var rateSum = Math.round([1, 2, 3].reduce(function (a, k) { return a + ciPct(s['ciPay' + k]); }, 0) * 100) / 100;
    [1, 2, 3].forEach(function (k) { if (ciPct(s['ciPay' + k]) > 0) last = k; });
    [1, 2, 3].forEach(function (k) {
      var r = ciPct(s['ciPay' + k]); if (!r) return;
      var amt = k === last && rateSum === 100 ? total - used : Math.floor(total * r / 100); used += amt;
      pays.push({ k: k, label: ['', '계약금', '중도금', '잔금'][k], rate: r, amt: amt, when: s['ciPay' + k + 'When'] || '' });
    });
    return { split: split, direct: direct, mat: mat, lab: lab, op: op, pp: pp, over: over, profit: profit, supply: supply, vat: vat, total: total, pays: pays, rateSum: rateSum };
  }
  function ciDays(a, b) {
    var m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a || ''), m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b || '');
    if (!m1 || !m2) return 0;
    var d = Math.round((Date.UTC(+m2[1], +m2[2] - 1, +m2[3]) - Date.UTC(+m1[1], +m1[2] - 1, +m1[3])) / 86400000) + 1;
    return d > 0 ? d : 0;
  }
  function ciPeriod(s) {
    var d = ciDays(s.ciStart, s.ciEnd);
    if (!s.ciStart && !s.ciEnd) return '';
    // 완료일이 착공일보다 빠르면 거꾸로 된 기간을 찍지 않고 완료일 자리를 빈칸으로 둔다(입력 화면에 안내가 뜬다)
    var bad = s.ciStart && s.ciEnd && !d && /^\d{4}-\d{2}-\d{2}$/.test(s.ciStart) && /^\d{4}-\d{2}-\d{2}$/.test(s.ciEnd);
    return (korDate(s.ciStart) || '　　년　월　일') + ' ~ ' + ((!bad && korDate(s.ciEnd)) || '　　년　월　일') + (d ? ' (' + d + '일간)' : '');
  }
  function ciWarrText(s) {
    var w = String(s.ciWarr || '').split('|');
    var a = w.indexOf('in') >= 0, b = w.indexOf('win') >= 0;
    if (!a && !b) return '';
    var per = a && b ? '실내건축 공사는 1년, 창호 공사는 2년(유리는 1년)' : a ? '1년' : '2년(유리는 1년)';
    return '공사 완료 후 ' + per + ' 안에 생긴 시공 하자(균열·누수·파손 등)는 무상으로 보수합니다. 방수·급배수 설비처럼 법정 하자담보책임기간이 더 긴 공종은 그 기간을 따릅니다. 사용상 부주의로 생긴 하자는 제외합니다.';
  }
  function renderConstruction(state, cfg, opts) {
    var s = state, t = ciTotals(s), split = t.split;
    // 금액 칸이 좁아 1억이 넘는 숫자는 글자를 줄여 한 줄에 둔다
    var cm = function (n) { var x = comma(n); return x.length >= 13 ? '<span class="ci-xs">' + x + '</span>' : x.length >= 11 ? '<span class="ci-sm">' + x + '</span>' : x; };
    var minRows = opts.single ? 8 : (cfg.maxItems || 12);
    var n = Math.max((s.items || []).length, minRows), rows = '';
    var cols = split ? 9 : 8;
    for (var k = 0; k < n; k++) {
      var it = (s.items || [])[k];
      if (!it) { var e = ''; for (var j = 0; j < cols; j++) e += '<td></td>'; rows += '<tr class="qt-er">' + e + '</tr>'; continue; }
      var line = ciLine(it, split), q = Number(it.qty) || 0;
      rows += '<tr><td class="c">' + (k + 1) + '</td><td class="c ci-grp">' + (esc(it.grp) || '') + '</td>' +
        '<td class="l">' + (esc(it.name) || '') + '</td><td class="l ci-spec">' + (esc(it.spec) || '') + '</td>' +
        '<td class="c">' + (q || '') + '</td><td class="c">' + (esc(it.unit) || '') + '</td>' +
        (split ? '<td class="r">' + (it.mat ? cm(it.mat) : '') + '</td><td class="r">' + (it.lab ? cm(it.lab) : '') + '</td>'
               : '<td class="r">' + (it.price ? cm(it.price) : '') + '</td>') +
        '<td class="r">' + (line ? cm(line) : '') + '</td></tr>';
    }
    var head = split
      ? '<colgroup><col class="ci-no"><col class="ci-g"><col class="ci-n"><col class="ci-s"><col class="ci-q"><col class="ci-u"><col class="ci-m"><col class="ci-m"><col class="ci-a"></colgroup>' +
        '<thead><tr><th rowspan="2">No</th><th rowspan="2">공정</th><th rowspan="2">품명</th><th rowspan="2">규격</th><th rowspan="2">수량</th><th rowspan="2">단위</th><th colspan="2">단가</th><th rowspan="2">금액</th></tr>' +
        '<tr><th>자재비</th><th>인건비</th></tr></thead>'
      : '<colgroup><col class="ci-no"><col class="ci-g"><col class="ci-n2"><col class="ci-s2"><col class="ci-q"><col class="ci-u"><col class="ci-m2"><col class="ci-a"></colgroup>' +
        '<thead><tr><th>No</th><th>공정</th><th>품명</th><th>규격</th><th>수량</th><th>단위</th><th>단가</th><th>금액</th></tr></thead>';
    var trow = function (k, v, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td class="k">' + k + '</td><td class="v">' + v + '</td></tr>'; };
    var tot = '<table class="qt-tot ci-tot"><tbody>' +
      trow('직접공사비' + (s.vat === 'incl' ? ' (부가세 포함)' : ''), comma(t.direct) + ' 원') +
      (t.op ? trow('공과잡비 (' + t.op + '%)', comma(t.over) + ' 원') : '') +
      (t.pp ? trow('기업이윤 (' + t.pp + '%)', comma(t.profit) + ' 원') : '') +
      // 부가세 포함: 위 금액을 더한 값이 곧 합계이고, 그 안의 공급가액·부가세를 아래에 나눠 보인다
      (s.vat === 'incl' ? trow('합　계 (부가세 포함)', comma(t.total) + ' 원', 'sum') + trow('합계 중 공급가액', comma(t.supply) + ' 원') + trow('합계 중 부가세', comma(t.vat) + ' 원')
        : (s.vat === '0' ? '' : trow('공급가액', comma(t.supply) + ' 원') + trow('부 가 세', comma(t.vat) + ' 원')) +
          trow('합　계' + (s.vat === '0' ? ' (부가세 없음)' : ''), comma(t.total) + ' 원', 'sum')) +
      '</tbody></table>';
    var excl = String(s.ciExcl || '').split('|').filter(function (x) { return CI_EXCL[x]; });
    excl = CI_EXCL_ORDER.filter(function (x) { return excl.indexOf(x) >= 0; }).map(function (x) { return CI_EXCL[x]; });
    var cond = [];
    if (t.pays.length) cond.push(['대금 지급', t.pays.map(function (p) { return '<span class="ci-pay"><b>' + p.label + '</b> ' + p.rate + '% ' + comma(p.amt) + '원' + (p.when ? ' (' + esc(p.when) + ')' : '') + '</span>'; }).join('')]);
    if (String(s.ciAcct || '').trim()) cond.push(['입금 계좌', esc(s.ciAcct)]);
    var wt = ciWarrText(s); if (wt) cond.push(['하자 보수', wt]);
    if (excl.length) cond.push(['견적에 포함되지<br>않은 것', excl.join(', ')]);
    var condHtml = cond.length ? '<table class="ci-cond"><tbody>' + cond.map(function (c) { return '<tr><td class="k">' + c[0] + '</td><td class="v">' + c[1] + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var lic = String(s.ciLic || '').trim();
    var inner =
      titleMeta(s, cfg) +
      '<div class="qt-head">' +
        '<div class="qt-recv"><div class="qt-recv-name">' + recvHTML(s.to, cfg.recipientSuffix, true) + '</div>' +
          '<div class="qt-recv-sub">' + esc(cfg.leadPhrase) + '</div>' +
          '<table class="ci-info"><tbody>' +
            '<tr><td class="k">공 사 명</td><td class="v">' + (esc(s.ciName) || '&nbsp;') + '</td></tr>' +
            '<tr><td class="k">시공 장소</td><td class="v">' + (esc(s.ciPlace) || '&nbsp;') + '</td></tr>' +
            '<tr><td class="k">공사 기간</td><td class="v">' + (ciPeriod(s) || '&nbsp;') + '</td></tr>' +
            '<tr><td class="k">유효기간</td><td class="v">' + (esc(s.validity) || '&nbsp;') + '</td></tr>' +
          '</tbody></table></div>' +
        '<table class="qt-supplier"><tbody>' +
          '<tr><th class="qt-side" rowspan="' + (lic ? 7 : 6) + '">공급자</th><td class="k">등록번호</td><td class="v">' + (esc(s.fromReg) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">상　호</td><td class="v">' + (esc(s.from) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">대표자</td><td class="v"><span>' + (esc(s.fromCeo) || '&nbsp;') + '</span>' + sealHTML(s, cfg) + '</td></tr>' +
          '<tr><td class="k">주　소</td><td class="v">' + (esc(s.fromAddr) || '&nbsp;') + '</td></tr>' +
          '<tr><td class="k">업태/종목</td><td class="v">' + (esc(s.fromBiz) || '&nbsp;') + '</td></tr>' +
          (lic ? '<tr><td class="k">건설업 등록</td><td class="v">' + esc(lic) + '</td></tr>' : '') +
          '<tr><td class="k">전　화</td><td class="v">' + (esc(s.fromTel) || '&nbsp;') + '</td></tr>' +
        '</tbody></table>' +
      '</div>' +
      amountBox(t, cfg) +
      '<table class="qt-items ci-items' + (split ? ' ci-split' : '') + '">' + head + '<tbody>' + rows + '</tbody>' +
        (split ? '<tfoot><tr class="ci-sum"><td colspan="6" class="c">직접공사비 계</td><td class="r">' + cm(t.mat) + '</td><td class="r">' + cm(t.lab) + '</td><td class="r">' + cm(t.direct) + '</td></tr></tfoot>' : '') +
      '</table>' +
      '<div class="ci-foot' + (condHtml ? '' : ' ci-foot1') + '">' + condHtml + tot + '</div>' +
      (s.note ? '<div class="qt-note">' + esc(s.note) + '</div>' : '');
    return wrap(inner, opts, 'ci-doc');
  }

  // ===== 12/23 비교견적서(견적 비교표) - 견적서 도구 cmKind. 근거 ~/notes/formda-bigyo/조사요약_1223.md =====
  // 업체 2~3곳 × 품목 8줄. 금액 = 수량(비우면 1) × 단가, 합계는 업체별 부가세 구분(별도·포함·면세)을 풀어 부가세 포함으로 맞춘다.
  // 품목이 있는 줄에 단가를 비운 업체는 최저가 비교에서 뺀다
  function cmNum(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? n : 0; }
  // 12/23 재검증: 단가 0원(무상)은 견적 있음, 빈칸만 견적 없음. 수량 빈칸·읽을 수 없는 값은 1, 0은 0.
  // 줄은 품목·규격이나 보이는 업체(N곳)의 단가가 하나라도 있으면 품목 줄로 본다(2곳이면 업체 3 단가만 있는 줄은 빠진다)
  function cmRowsOf(s, N) {
    var out = [];
    for (var i = 1; i <= 8; i++) {
      var qs = String(s['cmR' + i + 'q'] || '').trim(), qn = parseFloat(qs);
      var r = { n: String(s['cmR' + i + 'n'] || '').trim(), sp: String(s['cmR' + i + 's'] || '').trim(), u: String(s['cmR' + i + 'u'] || '').trim(), p: [], has: [] };
      r.qOk = qs !== '' && isFinite(qn); r.q = r.qOk ? qn : 1; r.qText = r.qOk ? String(qn) : '';
      var anyP = false;
      for (var v = 1; v <= 3; v++) { var raw = String(s['cmR' + i + 'p' + v] == null ? '' : s['cmR' + i + 'p' + v]).trim(); r.has[v] = raw !== '' && v <= N; r.p[v] = r.has[v] ? cmNum(raw) : 0; if (r.has[v]) anyP = true; }
      r.item = !!(r.n || r.sp || anyP);   // 수량·단위만 적은 줄은 문서에 보이되 업체 비교(견적 없음 판정)에는 넣지 않는다
      if (r.item || r.qOk || r.u) out.push(r);
    }
    return out;
  }
  function cmLine(q, p) { return Math.round(Number((q * p).toFixed(4))); }
  function cmCalc(s) {
    var N = s.cmN === '2' ? 2 : 3, rows = cmRowsOf(s, N), vs = [];
    for (var v = 1; v <= N; v++) {
      var sum = 0, miss = false, any = false;
      rows.forEach(function (r) {
        if (r.has[v]) { any = true; sum += cmLine(r.q, r.p[v]); }
        else if (r.item) miss = true;
      });
      var x = s['cmX' + v] || 'ex', supply, vat, total;
      if (x === 'in') { total = sum; supply = calc.rnd(sum / 1.1); vat = total - supply; }
      else if (x === 'free') { supply = sum; vat = 0; total = sum; }
      else { supply = sum; vat = calc.rnd(sum * 0.1); total = supply + vat; }
      vs.push({ v: v, name: String(s['cmV' + v] || '').trim(), x: x, any: any, miss: miss, supply: supply, vat: vat, total: total });
    }
    var ok = vs.filter(function (o) { return o.any && !o.miss; }), low = null;
    if (ok.length >= 2) ok.forEach(function (o) { if (!low || o.total < low.total) low = o; });
    if (low && ok.filter(function (o) { return o.total === low.total; }).length > 1) low = null;   // 합계가 같으면 최저를 표시하지 않는다
    return { N: N, rows: rows, vs: vs, low: low };
  }
  function renderCompare(state, cfg, opts) {
    var s = state, c = cmCalc(s), N = c.N;
    // 금액이 길면 글자를 줄여 숫자 중간에서 줄이 바뀌지 않게 한다
    var cmB = function (n) { var x = comma(n); return x.length >= 14 ? '<span class="cm-xs">' + x + '</span>' : x.length >= 11 ? '<span class="cm-sm">' + x + '</span>' : x; };
    var cm = function (n) { return n ? cmB(n) : ''; };
    var vn = function (o) { return esc(o.name) || '업체 ' + o.v; };
    var XL = { ex: '별도', 'in': '포함', free: '면세' };
    // 수량(다섯 자리·소수)·단위(두세 글자)가 잘리지 않는 폭: 2곳 5·22·15·8·8 + 21×2, 3곳 5·18·13·8·8 + 16×3
    var colV = N === 2 ? 21 : 16;
    var cols = '<colgroup><col style="width:5%"><col style="width:' + (N === 2 ? 22 : 18) + '%"><col style="width:' + (N === 2 ? 15 : 13) + '%"><col style="width:8%"><col style="width:8%">' +
      c.vs.map(function () { return '<col style="width:' + colV + '%">'; }).join('') + '</colgroup>';
    var vh = function (f) { return c.vs.map(f).join(''); };
    var head = '<thead><tr><th rowspan="3">No</th><th rowspan="3">품목</th><th rowspan="3">규격</th><th rowspan="3">수량</th><th rowspan="3">단위</th>' +
        vh(function (o) { return '<th class="cm-vn' + (c.low === o ? ' cm-low' : '') + '">' + vn(o) + '</th>'; }) + '</tr>' +
      '<tr>' + vh(function (o) { return '<th class="cm-sub">견적일 ' + (s['cmD' + o.v] ? esc(String(s['cmD' + o.v]).replace(/-/g, '.')) : '　　　.　　.　　') + '</th>'; }) + '</tr>' +
      '<tr>' + vh(function (o) { return '<th class="cm-sub">단가 · 금액 (부가세 ' + XL[o.x] + ')</th>'; }) + '</tr></thead>';
    var body = '', n = Math.max(c.rows.length, opts.single ? 5 : 8);
    for (var k = 0; k < n; k++) {
      var r = c.rows[k];
      if (!r) { var e = '<td></td><td></td><td></td><td></td><td></td>' + vh(function () { return '<td></td>'; }); body += '<tr class="qt-er">' + e + '</tr>'; continue; }
      body += '<tr><td class="c">' + (k + 1) + '</td><td class="l">' + esc(r.n) + '</td><td class="l cm-spec">' + esc(r.sp) + '</td><td class="c cm-qu">' + esc(r.qText) + '</td><td class="c cm-qu">' + esc(r.u) + '</td>' +
        vh(function (o) { return r.has[o.v] ? '<td class="r"><span class="cm-unit">@' + comma(r.p[o.v]) + '</span>' + cmB(cmLine(r.q, r.p[o.v])) + '</td>' : '<td class="r cm-none">-</td>'; }) + '</tr>';
    }
    var lab = function (t) { return '<td colspan="5" class="k">' + t + '</td>'; };
    var foot = '<tr class="cm-t">' + lab('공급가액') + vh(function (o) { return '<td class="r">' + (o.any ? cm(o.supply) || '0' : '') + '</td>'; }) + '</tr>' +
      '<tr class="cm-t">' + lab('부가세') + vh(function (o) { return '<td class="r">' + (o.any ? (o.x === 'free' ? '면세' : cm(o.vat) || '0') : '') + '</td>'; }) + '</tr>' +
      '<tr class="cm-t cm-sum">' + lab('합계 (부가세 포함)') + vh(function (o) {
        return '<td class="r' + (c.low === o ? ' cm-low' : '') + '">' + (o.any ? (c.low === o ? '<span class="cm-tag">최저</span>' : '') + (cm(o.total) || '0') : '') +
          (o.any && o.miss ? '<span class="cm-miss">견적 없는 품목 있음</span>' : '') + '</td>'; }) + '</tr>';
    [['K1', '납기'], ['K2', '결제 조건'], ['K3', '견적 유효기간'], ['K4', 'A/S·보증']].forEach(function (cd) {
      var vals = c.vs.map(function (o) { return String(s['cm' + cd[0] + o.v] || '').trim(); });
      if (!vals.some(Boolean)) return;
      foot += '<tr class="cm-cd">' + lab(cd[1]) + vals.map(function (t) { return '<td class="l">' + esc(t) + '</td>'; }).join('') + '</tr>';
    });
    var pk = c.vs.filter(function (o) { return String(o.v) === String(s.cmPick); })[0];
    var why = String(s.cmWhy || '').trim();
    var sign = s.cmSign === 'on' ? '<table class="cm-sign"><tbody><tr><th rowspan="2">결<br>재</th><td>담당</td><td>검토</td><td>승인</td></tr><tr class="cm-sb"><td></td><td></td><td></td></tr></tbody></table>' : '';
    var info = '<table class="ci-info cm-info"><tbody>' +
      '<tr><td class="k">건　　명</td><td class="v">' + (esc(s.cmTitle) || '&nbsp;') + '</td></tr>' +
      '<tr><td class="k">작 성 일</td><td class="v">' + (s.date ? korDate(s.date) : '&nbsp;') + '</td></tr>' +
      ((s.cmDept || s.cmBy) ? '<tr><td class="k">작 성 자</td><td class="v">' + [esc(String(s.cmDept || '').trim()), esc(String(s.cmBy || '').trim())].filter(Boolean).join(' ') + '</td></tr>' : '') +
      '</tbody></table>';
    var att = s.cmAtt === 'on' ? '<div class="cm-att">붙임　업체별 견적서 원본 ' + N + '부.　끝.</div>' : '';
    var inner = '<div class="qt-title">' + esc(cfg.docTitle) + '</div>' +
      '<div class="cm-head">' + info + sign + '</div>' +
      '<table class="qt-items cm-items cm-n' + N + '">' + cols + head + '<tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table>' +
      '<table class="cm-pick"><tbody>' +
        '<tr><td class="k">선정 업체</td><td class="v">' + (pk ? '<b>' + vn(pk) + '</b>' + (pk.any ? '　(' + (pk.miss ? '견적 있는 품목만 ' : '') + '합계 ' + comma(pk.total) + '원, ' + (pk.x === 'free' ? '면세' : '부가세 포함') + ')' : '') : '&nbsp;') + '</td></tr>' +
        '<tr><td class="k">선정 사유</td><td class="v cm-why">' + (why ? esc(why) : '&nbsp;') + '</td></tr>' +
      '</tbody></table>' + att;
    return wrap(inner, opts, 'cm-doc');
  }
  function cmSummary(s) { var c = cmCalc(s); return { low: c.low ? { v: c.low.v, name: c.low.name, total: c.low.total } : null, vs: c.vs.map(function (o) { return { v: o.v, name: o.name, any: o.any, miss: o.miss, total: o.total }; }) }; }

  function businessInvoice(state, cfg, opts) {
    opts = opts || {};
    if (cfg.kpKind) return renderKeep(state, cfg, opts);
    if (cfg.crKind) return renderCash(state, cfg, opts);   // 12/23 현금수령증
    if (cfg.tkKind) return renderTake(state, cfg, opts);
    if (cfg.dnKind) return renderDonation(state, cfg, opts);
    if (cfg.nbKind) return renderDelivery(state, cfg, opts);
    if (cfg.ciKind) return renderConstruction(state, cfg, opts);
    if (cfg.cmKind) return renderCompare(state, cfg, opts);   // 12/23 비교견적서
    if (cfg.depKind) return renderDeposit(state, cfg, opts);
    if (cfg.layout === 'receipt') return renderReceipt(state, cfg, opts);
    return renderDefault(state, cfg, opts);
  }

  root.Formda.docRender = {
    CR_WHY: CR_WHY, crCalc: crCalc,
    lsRnCalc: lsRnCalc,   // 12/23 임대차 연장·갱신 입력 안내
      // 12/23 현금수령증 입력칸 칩·안내
    cmSummary: cmSummary,   // 12/23 비교견적서 입력 화면 안내(최저가·견적 없는 품목)
    wageMonths: wageMonths,   // 고용·임금확인서 입력칸 달 이름
    birthIso: birthIso,   // 영문 재직증명서 생년월일 경고
    loanScheduleOf: loanSchedule,
    ciTotals: ciTotals, ciDays: ciDays, CI_EXCL: CI_EXCL,   // 12/18 공사·인테리어 견적서: 입력칸 안내(합계·대금 지급·공사 일수)
    ecPartInfo: ecPartInfo, hmText: hmText, ecMinor: ecMinor, ecAge: ecAge, albaNight: albaNight,   // 근로계약서 알바: 요일별 근로시간·주 합계   // 증여세 미리 보기에서 일정표 첫 1년 이자 합 계산용
    npGuide: npGuide, npTitle: npTitle,
    pcAge: pcAge,   // 부모 동의서: 만 나이(입력칸 안내와 같은 값)
    IV_ROUTE: IV_ROUTE, IV_PROOF: IV_PROOF,   // 12/21 면접확인서
    rtTitle: rtTitle,   // 12/22 퇴직확인서
    DN_LAWS: DN_LAWS, DN_CODES: DN_CODES, dnAmt: dnAmt,   // 12/22 기부금 영수증
    YB_ROWS: YB_ROWS, ybMonthEnd: ybMonthEnd,   // 12/22 연장보육 신청 사유서: 입력칸 칩·보장기간
    LP_WHAT: LP_WHAT, LP_SUBJ: LP_SUBJ, LP_ARR_MAX: LP_ARR_MAX, lpWho: lpWho, lpWhat: lpWhat, lpInfo: lpInfo, lpMonths: lpMonths,   // 12/21 임대차 내용증명
    NZ_TYPE: NZ_TYPE, NZ_DONE: NZ_DONE, NZ_ASK: NZ_ASK, NZ_ASK_SHORT: NZ_ASK_SHORT, NZ_BODY: NZ_BODY, nzDayNight: nzDayNight,   // 12/14 층간소음
    mnNum: mnNum,     mnQuorumNums: function (s) { return { T: mnNum(s.mnTotal), P: mnNum(s.mnPresent) }; }, mnVoteSum: mnVoteSum, mnPeople: mnPeople, mnSignList: mnSignList,   // 회의록: 입력칸 경고
    pvScan: pvScan,
    pvHasShare: function (s) { return pvRows(s, 'C').length > 0; },   // 12/21 개인정보 동의서: 입력 화면 경고
    rfAgKind: rfAgKind,   // 12/18 반성문: 기관 이름의 단계 판정(제출처 바꿀 때·경고)
    tpWeekdays: tpWeekdays,   // 체험학습: 평일 수(입력칸 안내)
    lsFmTerm: lsFmTerm,   // 농지 임대차: 기간 "( )년" 계산(입력칸 안내와 같은 값)
    LS_SH_REGION: LS_SH_REGION, lsShConv: lsShConv,   // 12/16 상가 임대차: 환산보증금·지역 기준(입력칸 안내와 같은 값)
    ptRecv: ptRecv,   // 탄원서: 받는 곳(시험용)   // 처벌불원서: 죄명 안내·파일 이름
    'business-invoice': businessInvoice,
    'resume': renderResume,
    'certificate': certificate,
    'notice': renderNotice,
    'card': renderCard,
    'cover-letter': renderCoverLetter,
    'career': renderCareer,
    'legal': legal,
    'payslip': renderPayslip,
    'contract': contract,
    'expense': renderExpense,
    'handover': renderHandover,
  };
})(typeof window !== 'undefined' ? window : this);
