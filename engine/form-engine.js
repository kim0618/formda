// 폼다 엔진 - 입력폼 렌더 (docConfig -> 입력 HTML)
// business-invoice 레이아웃: 메타행 / 공급자 / 공급받는자 / 품목 / 부가세 / 도장 / 비고
(function (root) {
  'use strict';
  root.Formda = root.Formda || {};

  function field(id, ph) {
    return '<div class="field"><input id="f-' + id + '" placeholder="' + phq(ph) + '" ' +
      'oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>';
  }

  function businessInvoiceForm(cfg) {
    if (cfg.kpKind) return keepForm(cfg);
    if (cfg.crKind) return cashForm(cfg);   // 12/23 현금수령증
    if (cfg.tkKind) return takeForm(cfg);
    if (cfg.dnKind) return donationForm(cfg);
    if (cfg.nbKind) return deliveryForm(cfg);
    if (cfg.ciKind) return constructionForm(cfg);
    if (cfg.cmKind) return compareForm(cfg);   // 12/23 비교견적서(견적 비교표)
    var dep = !!cfg.depKind;   // 12/09 입금표: 입금일·입금 방법, 내역·금액 행, 외상 잔액
    var depPick = function (val) { return '<button type="button" data-pick="depMethod" data-v="' + val + '" onclick="Formda.app.pickVal(\'depMethod\', \'' + val + '\')">' + val + '</button>'; };
    var vatBlock = cfg.showVat
      ? '<div class="field"><label>부가세</label>' +
          '<select id="f-vat" onchange="Formda.app.onField(\'vat\', this.value)">' +
            '<option value="0.1">10% 별도</option>' +
            '<option value="incl">10% 포함</option>' +
            '<option value="0">없음</option>' +
          '</select></div>'
      : '';

    var sealBlock = cfg.showSeal
      ? '<div class="field"><label>도장/서명 이미지</label>' +
          '<div class="seal-upload">' +
            '<label class="seal-btn" for="f-seal">이미지 업로드</label>' +
            '<input id="f-seal" type="file" accept="image/*" onchange="Formda.app.onSeal(this)" hidden>' +
            '<button class="seal-clear" type="button" onclick="Formda.app.clearSeal()">제거</button>' +
          '</div>' +
          '<div class="seal-name" id="sealName"></div>' +
          '<p class="field-help">업로드한 이미지는 서버에 저장되지 않고 미리보기에만 사용됩니다. 권장: PNG, 투명 배경</p>' +
        '</div>'
      : '';

    return '' +
      // 1. 기본 정보 (샘플/비우기는 패널 헤더로 이동)
      '<div class="form-sec"><h2>기본 정보</h2>' +
        '<div class="row2">' +
          '<div class="field"><label>' + cfg.dateLabel + '</label>' +
            '<input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '<div class="field"><label>' + cfg.numberLabel + '</label>' +
            '<input id="f-no" oninput="Formda.app.onField(\'no\', this.value)"></div>' +
        '</div>' +
        (cfg.validity
          ? '<div class="field"><label>유효기간</label>' +
            '<input id="f-validity" placeholder="예: 발행일로부터 30일" oninput="Formda.app.onField(\'validity\', this.value)"></div>'
          : '') +
      '</div>' +

      // 2. 거래 정보
      '<div class="form-sec"><h2>거래 정보</h2>' +
        '<div class="sub">' + cfg.supplierLabel + '</div>' +
        field('from', '상호') +
        '<div class="row2">' + field('fromReg', '사업자등록번호') + field('fromCeo', '대표자') + '</div>' +
        '<div class="row2">' + field('fromBiz', '업태 / 종목') + field('fromTel', '연락처') + '</div>' +
        field('fromAddr', '주소') +
        '<div class="profile-bar">' +
          '<button type="button" class="mini-btn" onclick="Formda.app.saveProfile()">＋ 내 회사 정보 저장</button>' +
          '<button type="button" class="mini-btn" id="profileLoadBtn" style="display:none" onclick="Formda.app.loadProfile()">불러오기</button>' +
          '<button type="button" class="profile-clear" id="profileClearBtn" style="display:none" onclick="Formda.app.clearProfile()">지우기</button>' +
          '<span class="profile-status" id="profileStatus"></span>' +
        '</div>' +
        '<p class="field-help">공급자 정보와 도장을 이 브라우저에 저장해 다음 방문 때 자동으로 채웁니다. 서버에는 저장되지 않습니다.</p>' +
        '<div class="sub mt">' + cfg.recipientLabel + '</div>' +
        field('to', '상호') +
        (cfg.twoParty
          ? '<div class="row2">' + field('toReg', '사업자등록번호') + field('toCeo', '대표자') + '</div>' +
            '<div class="row2">' + field('toTel', '연락처') + '<div class="field"></div></div>' +
            field('toAddr', '주소')
          : '') +
      '</div>' +

      // 3-0. 입금 정보 (입금표)
      (dep
        ? '<div class="form-sec"><h2>입금 정보</h2>' +
            '<div class="row2"><div class="field"><label>입금일</label><input id="f-depDate" type="date" oninput="Formda.app.onField(\'depDate\', this.value)"></div><div class="field"></div></div>' +
            '<div class="field"><label>입금 방법</label><div class="aw-chips small">' + depPick('현금') + depPick('계좌이체') + depPick('수표') + '</div></div>' +
          '</div>'
        : '') +

      // 3. 품목과 금액
      '<div class="form-sec"><h2>' + (dep ? '입금 내역' : '품목과 금액') + '</h2>' +
        (dep
          ? '<table class="items">' +
              '<colgroup><col style="width:36%"><col style="width:30%"><col style="width:29%"><col style="width:30px"></colgroup>' +
              '<thead><tr><th>내역</th><th>비고</th><th>금액</th><th></th></tr></thead>'
          : '<table class="items items-biz">' +
              '<colgroup><col style="width:32%"><col style="width:18%"><col style="width:13%"><col style="width:27%"><col style="width:10%"></colgroup>' +
              '<thead><tr><th>품목</th><th>규격</th><th>수량</th><th>단가</th><th></th></tr></thead>') +
          '<tbody id="rows"></tbody>' +
        '</table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ ' + (dep ? '내역' : '품목') + ' 추가</button>' +
        (dep
          ? '<div class="sub mt">외상 잔액 정산 (선택)</div>' +
            '<div class="row2"><div class="field"><label>입금 전 잔액 (원)</label><input id="f-prevBalance" inputmode="numeric" placeholder="비우면 정산 줄이 빠집니다" oninput="Formda.app.onMoney(\'prevBalance\', this)"></div><div class="field"></div></div>' +
            '<p class="field-help">거래처가 갚아야 할 외상 잔액을 적으면 "이번 입금액"과 "남은 잔액"이 자동으로 계산됩니다.</p>' +
            '<p class="field-help">입금표는 돈을 받았다는 확인용입니다. 사업자가 비용 증빙으로 받아 둬야 하는 세금계산서·현금영수증·신용카드 매출전표·계산서를 원칙적으로 대신하지 못합니다(법인세법 제116조, 소득세법 제160조의2).</p>'
          : '') +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요. ' + (dep ? '내역이 더 많으면 입금표를 한 장 더 만들어 주세요.' : '더 많은 품목·여러 페이지는 추후 지원할 예정입니다.') + '</p>' +
        (vatBlock ? '<div style="margin-top:14px">' + vatBlock + '</div>' : '') +
        (cfg.balance
          ? '<div class="sub mt">미수금 정산 (선택)</div>' +
            '<div class="row2">' +
              '<div class="field"><label>전잔액</label><input id="f-prevBalance" inputmode="numeric" placeholder="0" oninput="Formda.app.onMoney(\'prevBalance\', this)"></div>' +
              '<div class="field"><label>입금액</label><input id="f-paidAmount" inputmode="numeric" placeholder="0" oninput="Formda.app.onMoney(\'paidAmount\', this)"></div>' +
            '</div>'
          : '') +
      '</div>' +

      // 3-1. 납품 조건 (발주서)
      (cfg.deliveryTerms
        ? '<div class="form-sec"><h2>납품 조건</h2>' +
            '<div class="row2">' +
              '<div class="field"><label>납기일자</label>' +
                '<input id="f-deliveryDate" type="date" oninput="Formda.app.onField(\'deliveryDate\', this.value)"></div>' +
              '<div class="field"><label>납품장소</label>' +
                '<input id="f-deliveryPlace" placeholder="예: 발주처 본사 창고" oninput="Formda.app.onField(\'deliveryPlace\', this.value)"></div>' +
            '</div>' +
            '<div class="field"><label>결제조건</label>' +
              '<input id="f-paymentTerms" placeholder="예: 납품 검수 후 30일 이내 계좌이체" oninput="Formda.app.onField(\'paymentTerms\', this.value)"></div>' +
          '</div>'
        : '') +

      // 3-2. 결제 정보 (청구서)
      (cfg.payInfo
        ? '<div class="form-sec"><h2>결제 정보</h2>' +
            '<div class="row2">' +
              '<div class="field"><label>납부기한</label>' +
                '<input id="f-payDue" type="date" oninput="Formda.app.onField(\'payDue\', this.value)"></div>' +
              '<div class="field"><label>예금주</label>' +
                '<input id="f-payHolder" placeholder="예: 폼다상사" oninput="Formda.app.onField(\'payHolder\', this.value)"></div>' +
            '</div>' +
            '<div class="field"><label>입금계좌</label>' +
              '<input id="f-payAccount" placeholder="예: 폼다은행 123-456-7890" oninput="Formda.app.onField(\'payAccount\', this.value)"></div>' +
          '</div>'
        : '') +

      // 선택 항목 (접기)
      '<details class="form-opt"><summary>선택 항목 (도장·통화·비고)</summary>' +
        sealBlock +
        '<div class="field"><label for="f-currencyFixed">통화</label><input id="f-currencyFixed" value="원" disabled></div>' +
        '<div class="field"><label>비고</label>' +
          '<textarea id="f-note" rows="2" placeholder="유효기간, 입금계좌 등" ' +
          'oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
      '</details>';
  }

  // 12/09 입금표 내역 행: 내역(name)·비고(spec)·금액(price), 수량은 1
  function depositRows(items) {
    var calc = root.Formda.calc;
    return items.map(function (it, i) {
      var priceVal = it.price ? it.price.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td><input value="' + calc.esc(it.name) + '" placeholder="예: 물품대금" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
        '<td><input value="' + calc.esc(it.spec || '') + '" placeholder="비고" oninput="Formda.app.onSpec(' + i + ', this.value)"></td>' +
        '<td><input inputmode="numeric" value="' + priceVal + '" placeholder="0" oninput="Formda.app.onPrice(' + i + ', this)"></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }

  // 12/09 현금보관증(영수증 도구 종류): 맡긴 사람·보관인·금액·목적·돌려줄 날과 방법·약정. 사업자 칸 없음
  // ===== 12/23 현금수령증 (영수증 도구 crKind) =====
  // 근거 ~/notes/formda-cashrecv/조사요약_1223.md. 법정 서식 없음. 민법 제474조(변제자의 영수증청구권).
  // 돈을 받은 사람이 받은 날·금액·방법·명목을 적고 서명해 준 사람에게 주는 한 장. 급여면 임금명세서는 따로(근로기준법 제48조②)
  function cashForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var dateF = function (id, label) { return '<div class="field"><label for="f-' + id + '">' + label + '</label><input id="f-' + id + '" type="date" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var money = function (id, label) { return '<div class="field"><label for="f-' + id + '" id="' + id + 'L">' + label + '</label><input id="f-' + id + '" inputmode="numeric" placeholder="0" oninput="Formda.app.onMoney(\'' + id + '\', this)"></div>'; };
    var textF = function (id, label, ph) { return '<div class="field"><label for="f-' + id + '" id="' + id + 'L">' + label + '</label><input id="f-' + id + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var W = root.Formda.docRender.CR_WHY;
    return '' +
      '<div class="form-sec"><h2>문서</h2>' +
        '<div class="field"><label>제목</label><div class="aw-chips small">' + pick('crTitle', 'recv', '현금수령증') + pick('crTitle', 'conf', '현금 수령 확인서') + '</div>' +
          '<p class="field-help">어느 제목이든 효력은 같습니다. 명목을 급여로 고르면 제목 앞에 "급여"가 붙습니다.</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>받은 돈</h2>' +
        '<div class="row2">' + money('crAmt', '이번에 받은 금액 (원)') + dateF('crDate', '받은 날') + '</div>' +
        '<div class="field"><label>명목 (무슨 돈인가요)</label><div class="aw-chips small">' + W.map(function (w) { return pick('crWhy', w[0], w[1]); }).join('') + '</div></div>' +
        '<div id="crEtcBox">' + textF('crWhyEtc', '명목 직접 입력', '예: 행사 참가비') + '</div>' +
        '<div id="crItemBox">' + textF('crItem', '내용 (선택)', '') + '</div>' +
        '<div id="crWageBox">' +
          textF('crPeriod', '어느 기간의 돈인가요', '예: 2026년 12월분') +
          '<div class="row2">' + money('crGross', '지급 총액 (선택)') + money('crDed', '공제액 합계 (선택)') + '</div>' +
          '<p class="field-help" id="crWageCalc" aria-live="polite"></p>' +
        '</div>' +
        '<p class="field-help" id="crWhyHelp" style="margin-bottom:14px"></p>' +
        '<div class="field"><label>받은 방법</label><div class="aw-chips small">' + pick('crHow', 'cash', '현금') + pick('crHow', 'bank', '계좌이체') + pick('crHow', 'mix', '현금 + 계좌이체') + '</div></div>' +
        '<div id="crMixBox">' + money('crCash', '그중 현금으로 받은 금액 (원)') + '</div>' +
        '<p class="field-help" id="crHowHelp" aria-live="polite" style="margin-bottom:14px"></p>' +
        '<div class="field"><label>나눠 받는 돈</label><div class="aw-chips small">' + pick('crPart', 'on', '전체 금액·남은 금액 적기') + '</div></div>' +
        '<div id="crPartBox"><div class="row2">' + money('crTotal', '전체 금액 (원)') + money('crPrev', '전에 받은 금액 (원, 선택)') + '</div></div>' +
        '<p class="field-help" id="crPartHelp" aria-live="polite" style="margin-bottom:14px"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>돈을 준 사람</h2>' +
        '<div class="row2">' + textF('crPName', '성명', '예: 김민수') + textF('crPTel', '연락처 (선택)', '010-0000-0000') + '</div>' +
        textF('crPAddr', '주소 (선택)', '서울시 ○○구 ○○로 12') +
      '</div>' +
      '<div class="form-sec"><h2>돈을 받은 사람</h2>' +
        '<div class="row2">' + textF('crName', '성명', '예: 이영희') + dateF('crBirth', '생년월일 (선택)') + '</div>' +
        '<div class="row2">' + textF('crTel', '연락처 (선택)', '010-0000-0000') + '<div class="field"></div></div>' +
        textF('crAddr', '주소 (선택)', '서울시 ○○구 ○○로 45') +
        sealField(cfg, '받은 사람 도장·서명 이미지 (선택)') +
        '<div class="field"><label>대신 받은 사람</label><div class="aw-chips small">' + pick('crAgent', 'on', '대리인이 받음') + '</div></div>' +
        '<div id="crAgBox"><div class="row2">' + textF('crAgName', '대리인 성명', '예: 이철수') + textF('crAgRel', '받은 사람과의 관계', '예: 배우자') + '</div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>마무리</h2>' +
        dateF('date', '작성일') +
        '<div class="field"><label for="f-note">비고 (선택)</label><textarea id="f-note" rows="2" placeholder="예: 위 금액으로 매매대금 전액을 받았습니다." oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        '<p class="field-help" style="color:#b91c1c">돈을 실제로 받은 뒤에, 받은 날짜·금액·방법 그대로 적고 서명하세요. 받기 전에 미리 써 주거나, 계좌로 받은 돈을 현금으로 적거나, 덜 받은 돈을 다 받았다고 쓰면 나중에 못 받은 돈을 달라고 할 때 이 문서가 불리한 증거가 됩니다.</p>' +
        '<p class="field-help np-guide">사업자가 손님에게 물건·용역 값을 현금으로 받았다면 이 문서와 따로 현금영수증을 발급해야 할 수 있습니다. 현금영수증 의무발행업종은 건당 10만원 이상이면 손님이 요청하지 않아도 발급해야 하고, 발급하지 않으면 그 금액의 20%가 가산세로 붙습니다(소득세법 제162조의3 제4항, 제81조의9).</p>' +
      '</div>';
  }

  function keepForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var dateF = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="date" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var person = function (p, who) {
      return '<div class="row2">' + lf(p + 'Name', '성명', who) + dateF(p + 'Birth', '생년월일') + '</div>' +
        '<div class="row2">' + lf(p + 'Tel', '연락처', '010-0000-0000') + '<div class="field"></div></div>' +
        lf(p + 'Addr', '주소', '서울시 ○○구 ○○로 12');
    };
    return '' +
      '<div class="form-sec"><h2>맡긴 사람 (돈 주인)</h2>' + person('kpOwn', '김민수') + '</div>' +
      '<div class="form-sec"><h2>보관인 (돈을 맡는 사람)</h2>' + person('kp', '이영희') +
        sealField(cfg, '보관인 도장·서명 이미지 (선택)') + '</div>' +
      '<div class="form-sec"><h2>맡긴 돈</h2>' +
        '<div class="row2"><div class="field"><label>보관 금액 (원)</label><input id="f-kpAmt" inputmode="numeric" placeholder="0" oninput="Formda.app.onMoney(\'kpAmt\', this)"></div>' +
          '<div class="field"><label>작성일 (맡긴 날)</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div></div>' +
        lf('kpPurpose', '보관 목적 (선택)', '예: 해외 출장 기간 동안 맡겨 두는 돈') +
        '<p class="field-help">목적이나 용도를 정해 맡긴 돈을 맡은 사람이 그 취지에 반해 쓰면 횡령죄가 될 수 있습니다(대법원 94도2076). 무엇 때문에 맡기는지 적어 두면 나중에 다툼을 줄입니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>돌려줄 날·방법</h2>' +
        '<div class="field"><label>돌려줄 날</label><div class="aw-chips small">' + pick('kpRetType', 'date', '날짜를 정함') + pick('kpRetType', 'demand', '요구하면 바로') + '</div></div>' +
        '<div id="kpRetDateBox">' + dateF('kpRetDate', '반환 기일') +
          '<p class="field-help need-warn" id="kpRetWarn" style="display:none;color:#b91c1c">반환 기일이 작성일보다 앞입니다. 날짜를 확인하세요.</p></div>' +
        '<p class="field-help" id="kpRetHelp" style="margin-bottom:14px"></p>' +
        '<div class="field"><label>돌려줄 방법</label><div class="aw-chips small">' + pick('kpRetMethod', 'cash', '현금') + pick('kpRetMethod', 'account', '계좌이체') + '</div></div>' +
        '<div id="kpAcctBox">' + lf('kpRetAcct', '받을 계좌', '○○은행 123-456-789012 (예금주 김민수)') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>약속</h2>' +
        '<div class="field"><label>문서에 넣을 약속</label><div class="aw-chips small">' + multi('kpTerms', 'nouse', '동의 없이 쓰지 않음') + multi('kpTerms', 'return', '돌려줄 때 보관증 회수') + '</div>' +
          '<p class="field-help">맡은 사람은 맡긴 사람의 동의 없이 맡은 돈을 쓰지 못합니다(민법 제694조). 돈을 다 돌려준 보관인은 보관증을 돌려 달라고 할 수 있습니다(민법 제475조). 돌려받아 두면 같은 돈을 다시 달라는 다툼을 줄일 수 있습니다.</p></div>' +
        '<div class="field"><label>맡긴 사람 확인란</label><div class="aw-chips small">' + pick('kpOwnSign', 'on', '맡긴 사람 서명 칸 넣기') + '</div></div>' +
        '<div class="field"><label>특약 (선택)</label><textarea id="f-note" rows="2" placeholder="예: 보관 중 분실·도난은 보관인이 책임진다" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        '<p class="field-help np-guide">빌려주는 돈이라면 <a href="/tools/loan.html">차용증</a>을 쓰세요. 제목이 현금보관증인 문서에 "차용금액"이라고 적은 사건에서 법원이 빌려준 돈(소비대차)으로 본 예가 있습니다(인천지방법원 2020가합58426, 항소심 서울고등법원 2022나14934, 대법원 2024다254387로 확정). 공증을 받으려면 공증사무소에 어떤 방식이 되는지 먼저 확인하세요.</p>' +
      '</div>';
  }

  // 12/18 공사·인테리어 견적서(견적서 도구 종류): 공사 개요, 공정별 내역(자재비·인건비), 공과잡비·기업이윤, 대금 지급, 하자 보수, 견적에 포함되지 않은 것
  // 근거: 공정위 실내건축·창호 공사 표준계약서(표준약관 제10079호), 건설산업기본법 제9조·시행령 제8조, 시행령 별표 4
  var CI_GRPS = ['철거', '설비', '방수', '전기', '목공', '타일', '도장', '도배', '바닥', '욕실', '주방', '가구', '창호', '조명', '기타'];
  // ===== 12/23 비교견적서(견적 비교표) - 견적서 도구 cmKind =====
  // 근거 ~/notes/formda-bigyo/조사요약_1223.md. 받은 견적 2~3곳을 한 표에 옮겨 비교하는 내부 문서(법정 서식 없음).
  // 다른 업체 이름의 견적서를 만드는 기능·문구는 넣지 않는다(허위 견적 = 보조금법 제40조·사문서위조 위험)
  var CM_ROWS = 8, CM_COND = [['K1', '납기'], ['K2', '결제 조건'], ['K3', '견적 유효기간'], ['K4', 'A/S·보증']];
  function compareForm(cfg) {
    var pick = function (key, val, label, id) { return '<button type="button"' + (id ? ' id="' + id + '"' : '') + ' data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var num = function (id, label, ph, cls, im) {
      return '<div class="field' + (cls ? ' ' + cls : '') + '"><label for="f-' + id + '"' + (cls ? ' class="cm-vl" data-k="p"' : '') + '>' + label + '</label><input id="f-' + id + '" inputmode="' + (im || 'numeric') + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>';
    };
    var vend = function (v) {
      return '<div id="cmVBox' + v + '" class="cm-vbox"><div class="sub' + (v > 1 ? ' mt' : '') + '">업체 ' + v + '</div>' +
        '<div class="row3">' + lf('cmV' + v, '업체 이름', v === 1 ? '예: 가나전자' : '') +
          '<div class="field"><label for="f-cmD' + v + '">견적일</label><input id="f-cmD' + v + '" type="date" oninput="Formda.app.onField(\'cmD' + v + '\', this.value)"></div>' +
          '<div class="field"><label for="f-cmX' + v + '">부가세</label><select id="f-cmX' + v + '" onchange="Formda.app.onField(\'cmX' + v + '\', this.value)"><option value="ex">별도</option><option value="in">포함</option><option value="free">면세</option></select></div>' +
        '</div></div>';
    };
    var row = function (i) {
      var r = 'cmR' + i;
      return '<div class="cm-row" id="cmRow' + i + '">' +
        '<div class="cm-r1">' + lf(r + 'n', '품목 ' + i, i === 1 ? '예: 노트북' : '') + lf(r + 's', '규격', i === 1 ? '예: 15인치 16GB' : '') +
          num(r + 'q', '수량', '', '', 'decimal') + lf(r + 'u', '단위', i === 1 ? '예: 대' : '') + '</div>' +
        '<div class="cm-r2">' + [1, 2, 3].map(function (v) { return num(r + 'p' + v, '업체 ' + v + ' 단가', '원', 'cm-v' + v); }).join('') + '</div></div>';
    };
    var cond = function (c) {
      return '<div class="cm-cond" id="cmCond' + c[0] + '"><div class="sub mt">' + c[1] + '</div><div class="row3">' +
        [1, 2, 3].map(function (v) { var id = 'cm' + c[0] + v; return '<div class="field cm-v' + v + '"><label for="f-' + id + '" class="cm-vl" data-k="c">업체 ' + v + '</label><input id="f-' + id + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; }).join('') +
        '</div></div>';
    };
    var rows = ''; for (var i = 1; i <= CM_ROWS; i++) rows += row(i);
    return '' +
      '<div class="form-sec"><h2>무엇을 비교하나요</h2>' +
        '<p class="field-help np-guide">받은 견적서 2~3장을 한 표로 정리하는 문서입니다. 지원사업·보조금 정산이나 수의계약에 내는 "비교견적서"는 각 업체가 자기 이름으로 직접 발행한 견적서여야 하고, 이 표가 그 견적서를 대신하지 않습니다. 이 표는 그 견적서에 붙이는 비교·선정 문서로 씁니다.</p>' +
        lf('cmTitle', '건명', '예: 사무실 노트북·모니터 구매') +
        '<div class="row2">' +
          '<div class="field"><label for="f-date">작성일</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          lf('cmDept', '작성 부서 (선택)', '예: 경영지원팀') +
        '</div>' +
        lf('cmBy', '작성자 (선택)', '예: 김폼다') +
        '<div class="field"><div class="aw-chips small">' + pick('cmSign', 'on', '결재란 넣기 (담당·검토·승인)') + '</div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>견적 받은 업체</h2>' +
        '<div class="field"><label>몇 곳인가요?</label><div class="aw-chips small">' + pick('cmN', '2', '2곳') + pick('cmN', '3', '3곳') + '</div></div>' +
        vend(1) + vend(2) + vend(3) +
        '<p class="field-help">부가세를 따로 적은 업체(별도)와 포함해 적은 업체(포함)가 섞여 있어도 문서의 합계는 모두 부가세를 포함한 금액으로 맞춰 비교합니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>품목과 업체별 단가</h2>' +
        rows +
        '<button class="addrow" id="cmAddRow" type="button" onclick="Formda.app.cmAddRow()">+ 품목 추가</button>' +
        '<p class="field-help">단가는 각 업체 견적서에 적힌 값을 그대로 옮기세요. 금액은 수량 × 단가로 계산하고, 수량을 비우면 1로 봅니다. 견적에 없는 품목은 단가를 비워 두면 그 업체는 최저가 비교에서 빠집니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>조건 비교 (선택)</h2>' +
        CM_COND.map(cond).join('') +
        '<p class="field-help">비운 줄은 문서에서 빠집니다. 가격 말고 납기·결제 조건 때문에 업체를 고를 때는 이 줄이 선정 사유의 근거가 됩니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>선정</h2>' +
        '<div class="field"><label>선정 업체</label><div class="aw-chips small">' + pick('cmPick', '1', '업체 1', 'cmPickB1') + pick('cmPick', '2', '업체 2', 'cmPickB2') + pick('cmPick', '3', '업체 3', 'cmPickB3') + '</div>' +
          '<p class="field-help" id="cmPickHelp" aria-live="polite"></p></div>' +
        '<div class="field"><label for="f-cmWhy">선정 사유</label><textarea id="f-cmWhy" rows="3" placeholder="예: 부가세 포함 합계가 가장 낮고, 납기가 가장 빠름" oninput="Formda.app.onField(\'cmWhy\', this.value)"></textarea></div>' +
        '<div class="field"><div class="aw-chips small">' + pick('cmAtt', 'on', '붙임 줄 넣기 (업체별 견적서 원본)') + '</div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>내기 전에 꼭 확인하세요</h2><ul class="field-help pt-list">' +
        '<li>표에 옮긴 단가는 견적서 원본과 같아야 합니다. 예산에 맞추려고 표의 숫자만 고치지 말고, 금액이 바뀌면 업체에서 수정 견적서를 새로 받으세요.</li>' +
        '<li>견적은 같은 조건(품목·규격·수량·설치 포함 여부)으로, 비슷한 때에 받아야 비교가 됩니다. 유효기간이 지난 견적은 다시 받으세요.</li>' +
        '<li>다른 업체 이름으로 견적서를 꾸며 보조금을 받으면 받은 금액 환수와 최대 5배 제재부가금, 10년 이하 징역 또는 1억원 이하 벌금 대상이 되고(보조금법 제33조의2·제40조), 창업지원사업은 최대 5년 참여가 제한됩니다. 업체 허락 없이 이름을 쓰면 사문서위조(형법 제231조)도 될 수 있습니다.</li>' +
      '</ul></div>';
  }
  function constructionForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var pay = function (k, label, ph) {
      return '<div class="ci-payrow"><span class="ci-payk">' + label + '</span>' +
        '<input id="f-ciPay' + k + '" inputmode="decimal" placeholder="%" maxlength="5" oninput="Formda.app.onField(\'ciPay' + k + '\', this.value)">' +
        '<span class="ci-payp">%</span><input id="f-ciPay' + k + 'When" placeholder="' + ph + '" oninput="Formda.app.onField(\'ciPay' + k + 'When\', this.value)">' +
        '<span class="ci-paya" id="ciPayAmt' + k + '"></span></div>';
    };
    return '' +
      '<div class="form-sec"><h2>기본 정보</h2>' +
        '<div class="row2">' +
          '<div class="field"><label>' + cfg.dateLabel + '</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '<div class="field"><label>' + cfg.numberLabel + '</label><input id="f-no" oninput="Formda.app.onField(\'no\', this.value)"></div>' +
        '</div>' +
        '<div class="field"><label>유효기간</label><input id="f-validity" placeholder="예: 견적일로부터 30일" oninput="Formda.app.onField(\'validity\', this.value)"></div>' +
        '<p class="field-help">자재값이 자주 바뀌는 공사는 유효기간을 짧게 적어 두세요. 계약서에 적은 공사금액은 원자재 가격이 올랐다는 이유로 올릴 수 없다는 것이 공정위 표준계약서의 원칙입니다(실내건축·창호 공사 표준계약서 제3조 제4항).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>공사 개요</h2>' +
        lf('ciName', '공사명', '예: 아파트 욕실·주방 부분 리모델링') +
        lf('ciPlace', '시공 장소', '예: 서울시 마포구 ○○로 100, 101동 1001호') +
        '<div class="row2">' +
          '<div class="field"><label for="f-ciStart">착공 예정일</label><input id="f-ciStart" type="date" oninput="Formda.app.onField(\'ciStart\', this.value)"></div>' +
          '<div class="field"><label for="f-ciEnd">완료 예정일</label><input id="f-ciEnd" type="date" oninput="Formda.app.onField(\'ciEnd\', this.value)"></div>' +
        '</div>' +
        '<p class="field-help" id="ciDaysHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>거래 정보</h2>' +
        '<div class="sub">' + cfg.supplierLabel + '</div>' +
        field('from', '상호') +
        '<div class="row2">' + field('fromReg', '사업자등록번호') + field('fromCeo', '대표자') + '</div>' +
        '<div class="row2">' + field('fromBiz', '업태 / 종목') + field('fromTel', '연락처') + '</div>' +
        field('fromAddr', '주소') +
        lf('ciLic', '건설업 등록번호 (선택)', '예: 실내건축공사업 서울-○○-○○○○') +
        '<div class="profile-bar">' +
          '<button type="button" class="mini-btn" onclick="Formda.app.saveProfile()">＋ 내 회사 정보 저장</button>' +
          '<button type="button" class="mini-btn" id="profileLoadBtn" style="display:none" onclick="Formda.app.loadProfile()">불러오기</button>' +
          '<button type="button" class="profile-clear" id="profileClearBtn" style="display:none" onclick="Formda.app.clearProfile()">지우기</button>' +
          '<span class="profile-status" id="profileStatus"></span>' +
        '</div>' +
        '<p class="field-help">공급자 정보·건설업 등록번호와 도장을 이 브라우저에 저장해 다음 방문 때 자동으로 채웁니다. 서버에는 저장되지 않습니다.</p>' +
        '<div class="sub mt">' + cfg.recipientLabel + '</div>' +
        field('to', '고객 이름 또는 상호') +
        sealField(cfg, '도장·서명 이미지 (선택)') +
      '</div>' +
      '<div class="form-sec"><h2>공사 내역</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('ciSplit', 'on', '자재비·인건비 나눠 적기') + '</div>' +
          '<p class="field-help">끄면 단가 한 칸으로 적습니다. 공사 범위와 물량, 자재의 제품·규격을 구체적으로 적어 두면 고객이 견적을 비교하기 쉽고, 계약 때 내역서로 그대로 쓸 수 있습니다(표준계약서 제3조 제5항).</p></div>' +
        '<datalist id="ciGrpList">' + CI_GRPS.map(function (g) { return '<option value="' + g + '">'; }).join('') + '</datalist>' +
        '<table class="items items-ci" id="ciTable"><tbody id="rows"></tbody></table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 항목 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요. 항목이 더 많으면 공정을 묶어 "식" 단위로 적거나 한 장 더 만들어 주세요.</p>' +
        '<div class="row2" style="margin-top:14px">' + lf('ciOver', '공과잡비 (직접공사비의 %, 선택)', '예: 5') + lf('ciProfit', '기업이윤 (직접공사비의 %, 선택)', '예: 5') + '</div>' +
        '<p class="field-help">공과잡비는 현장 소모품·운반·보험 같은 부대 비용, 기업이윤은 업체 이윤입니다. 비우면 그 줄이 빠집니다.</p>' +
        '<div class="field"><label>부가세</label>' +
          '<select id="f-vat" onchange="Formda.app.onField(\'vat\', this.value)"><option value="0.1">10% 별도</option><option value="incl">10% 포함</option><option value="0">없음</option></select></div>' +
        '<p class="field-help" id="ciWarn"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>대금 지급</h2>' +
        pay(1, '계약금', '예: 계약 시') + pay(2, '중도금', '예: 목공 시작 전') + pay(3, '잔금', '예: 공사 완료 확인 후') +
        '<p class="field-help" id="ciPayHelp"></p>' +
        lf('ciAcct', '입금 계좌 (선택)', '예: 폼다은행 123-456-789012 (예금주 김폼다)') +
      '</div>' +
      '<div class="form-sec"><h2>조건</h2>' +
        '<div class="field"><label>하자 보수</label><div class="aw-chips small">' + multi('ciWarr', 'in', '실내건축 1년') + multi('ciWarr', 'win', '창호 2년 (유리 1년)') + '</div>' +
          '<p class="field-help">공정위 표준계약서의 무상 수리기간입니다(제10조). 건설산업기본법 시행령 별표 4의 하자담보책임기간은 실내건축·미장·타일·도장 1년, 급배수·냉난방 같은 설비 2년, 방수·지붕 3년입니다.</p></div>' +
        '<div class="field"><label>견적에 포함되지 않은 것</label><div class="aw-chips small">' +
          multi('ciExcl', 'waste', '폐기물 처리') + multi('ciExcl', 'elev', '엘리베이터 사용료·보양') + multi('ciExcl', 'move', '가구·짐 이동') +
          multi('ciExcl', 'permit', '관리사무소 공사 신고·이웃 동의') + multi('ciExcl', 'hidden', '철거 뒤 드러난 누수·배관 보수') + '</div>' +
          '<p class="field-help">견적에서 빠진 것을 미리 적어 두면 공사 중 "추가금" 다툼을 줄일 수 있습니다.</p></div>' +
        '<div class="field"><label>비고 (선택)</label><textarea id="f-note" rows="2" placeholder="예: 자재를 바꿀 때는 미리 알리고 협의한 뒤 같은 등급·같은 가격 제품으로 시공합니다." oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        '<p class="field-help np-guide">견적서는 가격을 제안하는 문서라 계약서를 대신하지 않습니다. 공사를 맡기기로 하면 공사금액·공사기간 등을 적은 계약서를 서로 서명해 나눠 가져야 합니다(건설산업기본법 제22조 제2항).</p>' +
      '</div>';
  }
  // 공사 내역 입력 표: 공정·품명·규격·수량·단위·(자재비·인건비 | 단가)
  function ciHead(st) {
    var sp = (st || {}).ciSplit === 'on';
    return '<colgroup><col style="width:14%"><col style="width:' + (sp ? 24 : 30) + '%"><col style="width:' + (sp ? 14 : 18) + '%"><col style="width:9%"><col style="width:9%">' +
      (sp ? '<col style="width:13%"><col style="width:13%">' : '<col style="width:16%">') + '<col style="width:30px"></colgroup>' +
      '<thead><tr><th>공정</th><th>품명</th><th>규격</th><th>수량</th><th>단위</th>' + (sp ? '<th>자재비 단가</th><th>인건비 단가</th>' : '<th>단가</th>') + '<th></th></tr></thead>';
  }
  function ciRows(items) {
    var calc = root.Formda.calc, sp = ((root.Formda.app && root.Formda.app.state) || {}).ciSplit === 'on';
    var money = function (i, f, v, ph) { return '<td data-label="' + ph + '"><input inputmode="numeric" value="' + (v ? Number(v).toLocaleString('ko-KR') : '') + '" placeholder="' + ph + '" oninput="Formda.app.onCiMoney(' + i + ', \'' + f + '\', this)"></td>'; };
    return items.map(function (it, i) {
      return '<tr>' +
        '<td data-label="공정"><input list="ciGrpList" value="' + calc.esc(it.grp || '') + '" placeholder="공정" maxlength="8" oninput="Formda.app.onItemF(' + i + ', \'grp\', this.value)"></td>' +
        '<td data-label="품명"><input value="' + calc.esc(it.name) + '" placeholder="품명" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
        '<td data-label="규격"><input value="' + calc.esc(it.spec || '') + '" placeholder="규격" oninput="Formda.app.onSpec(' + i + ', this.value)"></td>' +
        '<td data-label="수량"><input inputmode="decimal" value="' + (it.qty || '') + '" placeholder="수량" oninput="Formda.app.onCiQty(' + i + ', this)"></td>' +
        '<td data-label="단위"><input value="' + calc.esc(it.unit || '') + '" placeholder="식" maxlength="6" oninput="Formda.app.onItemF(' + i + ', \'unit\', this.value)"></td>' +
        (sp ? money(i, 'mat', it.mat, '자재비') + money(i, 'lab', it.lab, '인건비') : money(i, 'price', it.price, '단가')) +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }

  // 12/17 납품확인서(거래명세서 도구 종류): 공급자가 만들어 납품받은 쪽 확인 서명을 받는 문서. 납품서로 이름 바꾸기, 물품·용역, 검수 결과
  function deliveryForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    return '' +
      '<div class="form-sec"><h2>문서</h2>' +
        '<div class="field"><label>문서 이름</label><div class="aw-chips small">' + pick('nbTitle', 'confirm', '납품확인서') + pick('nbTitle', 'slip', '납품서') + '</div>' +
          '<p class="field-help" id="nbTitleHelp"></p></div>' +
        '<div class="row2"><div class="field"><label>번호 (선택)</label><input id="f-no" oninput="Formda.app.onField(\'no\', this.value)"></div><div class="field"></div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>납품한 쪽 (공급자)</h2>' +
        field('from', '상호') +
        '<div class="row2">' + field('fromReg', '사업자등록번호') + field('fromCeo', '대표자') + '</div>' +
        '<div class="row2">' + field('fromTel', '연락처') + '<div class="field"></div></div>' +
        field('fromAddr', '주소') +
        '<div class="profile-bar">' +
          '<button type="button" class="mini-btn" onclick="Formda.app.saveProfile()">＋ 내 회사 정보 저장</button>' +
          '<button type="button" class="mini-btn" id="profileLoadBtn" style="display:none" onclick="Formda.app.loadProfile()">불러오기</button>' +
          '<button type="button" class="profile-clear" id="profileClearBtn" style="display:none" onclick="Formda.app.clearProfile()">지우기</button>' +
          '<span class="profile-status" id="profileStatus"></span>' +
        '</div>' +
        sealField(cfg, '공급자 도장·서명 이미지 (선택)') +
      '</div>' +
      '<div class="form-sec"><h2>납품받은 쪽</h2>' +
        field('to', '상호 또는 성명') +
        '<div class="row2">' + field('toReg', '사업자등록번호 (선택)') + field('toTel', '연락처') + '</div>' +
        field('toAddr', '주소 (선택)') +
        lf('nbToWho', '확인하는 사람 (소속·직위·이름)', '예: 구매팀 과장 이검수') +
      '</div>' +
      '<div class="form-sec"><h2>언제·어디에</h2>' +
        '<div class="row2"><div class="field"><label>납품일</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          lf('nbPlace', '납품 장소', '예: 본사 2층 자재창고') + '</div>' +
        lf('nbRef', '관련 계약·발주 (선택)', '예: 발주서 2026-0315') +
        '<p class="field-help">국가기관에 납품했다면 기관은 계약 이행을 마쳤다는 통지를 받은 날부터 14일 안에 검사를 마쳐야 합니다(국가계약법 시행령 제55조). 지방자치단체·공기업은 따로 정한 규정을 따르니, 기관이 요구하는 서식이 있는지 먼저 확인하세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2 id="nbItemsH">납품한 물품</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('nbWhat', 'goods', '물품') + pick('nbWhat', 'service', '용역 결과물 (외주 작업 등)') + '</div>' +
          '<p class="field-help" id="nbWhatHelp"></p></div>' +
        '<table class="items items-tk" id="nbTable"><tbody id="rows"></tbody></table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 항목 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요. 항목이 더 많으면 한 장 더 만들어 주세요.</p>' +
        '<div class="field" style="margin-top:14px"><label>금액</label><div class="aw-chips small">' + pick('nbPrice', 'on', '단가·금액 칸 넣기') + '</div>' +
          '<div id="nbVatBox" style="margin-top:8px"><div class="aw-chips small">' + pick('nbVat', 'excl', '부가세 별도') + pick('nbVat', 'incl', '부가세 포함') + pick('nbVat', 'none', '부가세 없음') + '</div></div>' +
          '<p class="field-help">금액까지 맞춰 보려면 켭니다. 공급가액·세액을 나눠 적는 정산 문서가 필요하면 이 도구의 거래명세서를 쓰세요.</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>검수 결과</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('nbCheck', 'pass', '검수 합격') + pick('nbCheck', 'part', '일부 문제 있음') + pick('nbCheck', 'before', '검수 전 (받았다는 확인만)') + '</div></div>' +
        '<div class="row2"><div class="field"><label>확인한 날 (비우면 납품일)</label><input id="f-nbChkDate" type="date" oninput="Formda.app.onField(\'nbChkDate\', this.value)"></div><div class="field"></div></div>' +
        '<div class="field" id="nbIssueBox"><label>문제 내용</label><textarea id="f-nbIssue" rows="2" placeholder="예: 토너 2개 포장 파손, 교환 후 다시 검수" oninput="Formda.app.onField(\'nbIssue\', this.value)"></textarea></div>' +
        '<p class="field-help" id="nbCheckHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>비고</h2>' +
        '<div class="field"><textarea id="f-note" rows="2" placeholder="예: 남은 수량 20박스는 12월 24일 추가 납품" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        '<p class="field-help np-guide">받은 쪽이 직접 써서 주는 확인서가 필요하면 <a href="/tools/receipt.html?kind=take">인수증</a>을 쓰세요.</p>' +
      '</div>';
  }

  // 12/17 인수증(영수증 도구 종류): 넘긴 쪽·받은 쪽, 인수일·장소, 넘겨받은 것(물품·서류·차량), 검수 결과. 사업자 칸·문서번호 없음
  function takeForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    return '' +
      '<div class="form-sec"><h2>무엇을 넘겨받았나요</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('tkWhat', 'goods', '물품') + pick('tkWhat', 'docs', '서류') + pick('tkWhat', 'car', '차량') + '</div>' +
          '<p class="field-help" id="tkWhatHelp"></p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>넘긴 쪽 (인계자)</h2>' +
        lf('tkFromName', '상호 또는 성명', '예: 폼다상사 (배송 담당 박배송)') +
        '<div class="row2">' + lf('tkFromTel', '연락처', '02-0000-0000') + '<div class="field"></div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>받은 쪽 (인수자)</h2>' +
        lf('tkToName', '상호 또는 성명', '예: 폼다테크 주식회사') +
        '<div class="row2">' + lf('tkToDept', '소속·직위·이름 (선택)', '예: 총무팀 대리 김인수') + lf('tkToTel', '연락처', '010-0000-0000') + '</div>' +
        sealField(cfg, '인수자 도장·서명 이미지 (선택)') +
      '</div>' +
      '<div class="form-sec"><h2>언제·어디서</h2>' +
        '<div class="row2"><div class="field"><label>인수일</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          lf('tkPlace', '인수 장소', '예: 본사 3층 창고') + '</div>' +
        lf('tkRef', '관련 계약·주문 (선택)', '예: 사무용품 주문 (주문번호 2026-0042)') +
      '</div>' +
      '<div class="form-sec" id="tkCarBox"><h2>차량 정보</h2>' +
        '<div class="row2">' + lf('tkCarNo', '차량번호', '12가 3456') + lf('tkCarModel', '차종·연식', '예: 쏘나타 (2022년식)') + '</div>' +
        '<div class="row2">' + lf('tkCarKm', '주행거리', '예: 48,200 km') + lf('tkCarFuel', '연료 잔량', '예: 절반 정도') + '</div>' +
        '<p class="field-help">받을 때 긁힘·찍힘이 있으면 아래 검수 결과의 "확인한 문제"에 위치와 함께 적고, 사진을 찍어 두세요. 중고차를 사고팔 때 소유권을 옮기는 이전등록은 이 인수증과 별도로 해야 합니다(자동차관리법 제12조).</p>' +
      '</div>' +
      '<div class="form-sec"><h2 id="tkItemsH">넘겨받은 물품</h2>' +
        '<table class="items items-tk" id="tkTable"><tbody id="rows"></tbody></table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 항목 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요. 항목이 더 많으면 인수증을 한 장 더 만들어 주세요.</p>' +
        '<div class="field" style="margin-top:14px"><label>금액</label><div class="aw-chips small">' + pick('tkPrice', 'on', '단가·금액 칸 넣기') + '</div>' +
          '<p class="field-help">물건값을 따로 정산할 때만 켭니다. 인수증은 받았다는 확인이라 금액이 없어도 됩니다.</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>검수 결과</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('tkCheck', 'ok', '이상 없음') + pick('tkCheck', 'issue', '문제 있음 (부족·파손 등)') + '</div></div>' +
        '<div class="field" id="tkIssueBox"><label>확인한 문제</label><textarea id="f-tkIssue" rows="2" placeholder="예: 사무용 의자 1개 등받이 긁힘, 토너 1개 부족" oninput="Formda.app.onField(\'tkIssue\', this.value)"></textarea></div>' +
        '<div class="field" id="tkHiddenBox"><div class="aw-chips small">' + pick('tkHidden', 'on', '숨은 하자 유보 문구 넣기') + '</div></div>' +
        '<p class="field-help" id="tkCheckHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>서명·비고</h2>' +
        '<div class="field"><label>인계자 확인란</label><div class="aw-chips small">' + pick('tkFromSign', 'on', '넘긴 쪽 서명 칸도 넣기') + '</div>' +
          '<p class="field-help">받은 쪽만 서명해 넘긴 쪽에 주는 것이 보통입니다. 두 쪽이 한 장씩 나눠 가지려면 넘긴 쪽 서명 칸도 넣으세요.</p></div>' +
        '<div class="field"><label>비고 (선택)</label><textarea id="f-note" rows="2" placeholder="예: 남은 물품 2박스는 다음 주 화요일에 받기로 함" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        '<p class="field-help np-guide">물건을 넘겨준 쪽(공급자)이 만들어 받은 쪽 확인을 받는 문서라면 <a href="/tools/statement.html">거래명세서</a>를, 돈을 받았다는 확인이면 이 도구의 영수증을 쓰세요.</p>' +
      '</div>';
  }
  // 12/22 기부금 영수증(영수증 도구 dnKind): 소득세법 시행규칙 별지 제45호의2서식(개정 2026. 1. 2.) 칸 순서 그대로.
  // 기부자 → 기부금 단체(지점) → 기부금 모집처 → 기부내용(코드·구분·연월일·내용·금액) → 신청인·수령인
  function donationForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var dr = root.Formda.docRender || {};
    var laws = (dr.DN_LAWS || []).map(function (l) { return '<option value="' + l[0] + '">' + l[0] + ' · ' + l[2] + '</option>'; }).join('') + '<option value="etc">직접 입력</option>';
    var codes = (dr.DN_CODES || []).map(function (c) { return '<option value="' + c[0] + '">' + c[0] + ' · ' + c[1] + '</option>'; }).join('');
    return '' +
      '<div class="form-sec"><h2>기부금 단체 (발급하는 곳)</h2>' +
        lf('dnOrg', '단체명', '예: 폼다교회') +
        '<div class="row2">' + lf('dnOrgNo', '사업자등록번호 (고유번호)', '000-00-00000') + '<div class="field"></div></div>' +
        lf('dnOrgAddr', '소재지', '서울시 ○○구 ○○로 100') +
        '<div class="field"><label for="f-dnLaw">기부금공제대상 기부금단체 근거법령</label><select id="f-dnLaw" onchange="Formda.app.pickVal(\'dnLaw\', this.value)">' + laws + '</select>' +
          '<p class="field-help" id="dnLawHelp"></p></div>' +
        '<div id="dnLawEtcBox">' + lf('dnLawEtc', '근거법령 직접 입력', '예: 「법인세법 시행령」 제39조제1항제1호마목') + '</div>' +
        '<div class="field"><label>지점 (선택)</label><div class="aw-chips small">' + pick('dnBranch', 'on', '지점(분사무소)이 받은 기부금') + '</div></div>' +
        '<div id="dnBrBox">' +
          '<div class="row2">' + lf('dnBrName', '지점명', '예: 폼다교회 ○○지교회') + lf('dnBrNo', '지점 사업자등록번호 등', '000-00-00000') + '</div>' +
          lf('dnBrAddr', '지점 소재지', '서울시 ○○구 ○○로 200') +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>기부자</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('dnDonorType', 'person', '개인') + pick('dnDonorType', 'corp', '법인') + '</div>' +
          '<p class="field-help" id="dnDonorHelp"></p></div>' +
        '<div class="row2">' + lf('dnDonor', '<span id="dnDonorL">성명</span>', '예: 김기부') + lf('dnDonorId', '<span id="dnDonorIdL">주민등록번호</span>', '000000-0000000') + '</div>' +
        lf('dnDonorAddr', '<span id="dnDonorAddrL">주소</span>', '서울시 ○○구 ○○로 45') +
      '</div>' +
      '<div class="form-sec"><h2>기부금 모집처 (언론기관 등)</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('dnVia', 'on', '방송사·신문사 등을 거쳐 받은 기부금') + '</div>' +
          '<p class="field-help">기부금을 대신 받아 단체에 넘긴 방송사·신문사·통신회사 등을 적는 칸입니다. 단체에 직접 기부했으면 적지 않습니다(서식 작성방법 2).</p></div>' +
        '<div id="dnViaBox">' +
          '<div class="row2">' + lf('dnViaName', '단체명', '예: ○○방송') + lf('dnViaNo', '사업자등록번호', '000-00-00000') + '</div>' +
          lf('dnViaAddr', '소재지', '서울시 ○○구 ○○로 300') +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>기부내용</h2>' +
        '<div class="field"><label for="f-dnCode">코드 (기부금 구분)</label><select id="f-dnCode" onchange="Formda.app.pickVal(\'dnCode\', this.value)">' + codes + '</select></div>' +
        '<div class="field"><label>구분</label><div class="aw-chips small">' + pick('dnType', 'money', '금전 (돈)') + pick('dnType', 'goods', '현물 (물품)') + '</div>' +
          '<p class="field-help" id="dnTypeHelp"></p></div>' +
        '<div class="row2"><div class="field"><label for="f-dnYear">기부한 해</label><input id="f-dnYear" inputmode="numeric" maxlength="4" placeholder="예: 2026" oninput="Formda.app.onField(\'dnYear\', this.value)"></div><div class="field"></div></div>' +
        '<div class="field"><label>줄 채우기</label><div class="aw-chips small">' +
          '<button type="button" onclick="Formda.app.dnFill(\'month\')">1월~12월 월별 12줄</button>' +
          '<button type="button" onclick="Formda.app.dnFill(\'year\')">1년 합계 한 줄</button>' +
          '<button type="button" onclick="Formda.app.dnFill(\'clear\')">빈 줄 하나</button></div>' +
          '<p class="field-help">연월일 칸에는 기부한 날을 적습니다. 매주 낸 헌금처럼 여러 번 낸 기부금은 월별이나 1년 합계로 한 줄에 적기도 합니다. 버튼을 누르면 위 "기부한 해"로 줄이 다시 채워지고 금액은 비워집니다.</p></div>' +
        '<table class="items items-dn" id="dnTable"><tbody id="rows"></tbody></table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 줄 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">한 장에 12줄까지 넣을 수 있어요.</p>' +
        '<p class="field-help" id="dnSum"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>발급</h2>' +
        '<div class="row2"><div class="field"><label for="f-date">발급일</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          lf('no', '일련번호', '예: 2026-0001') + '</div>' +
        lf('dnRecv', '기부금 수령인', '예: 폼다교회 담임목사 김폼다') +
        sealField(cfg, '단체 직인·서명 이미지 (선택)') +
        '<div class="field"><label>신청인 칸</label><div class="aw-chips small">' + pick('dnApply', 'on', '신청인에 기부자 이름 넣기') + '</div>' +
          '<p class="field-help">서식 가운데의 신청인 칸은 기부자가 증명을 신청하는 자리입니다. 끄면 이름을 비워 두어 기부자가 직접 쓰게 합니다.</p></div>' +
        '<p class="field-help need-warn" style="color:#b91c1c">실제로 받은 기부금만 받은 날짜와 금액대로 적으세요. 금액을 사실과 다르게 적으면 실제와의 차액의 5%, 기부자 인적사항 등을 다르게 적으면 영수증에 적힌 금액의 5%가 발급한 단체에 가산세로 붙습니다(소득세법 제81조의7, 법인은 법인세법 제75조의4). 직전 연도(법인은 직전 사업연도) 발급 합계가 3억원을 넘은 단체는 전자기부금영수증 발급 대상입니다(소득세법 제160조의3 제4항, 법인은 법인세법 제112조의2 제4항). 전자기부금영수증을 발급한 기부금은 종이 영수증을 또 발급하지 마세요.</p>' +
      '</div>';
  }
  // 기부내용 표: 금전은 연월일·금액, 현물은 연월일·품명·수량·단가(금액은 수량×단가)
  function dnHead(st) {
    return (st && st.dnType === 'goods')
      ? '<colgroup><col style="width:26%"><col style="width:30%"><col style="width:12%"><col style="width:22%"><col style="width:30px"></colgroup><thead><tr><th>연월일</th><th>품명</th><th>수량</th><th>단가</th><th></th></tr></thead>'
      : '<colgroup><col style="width:46%"><col style="width:44%"><col style="width:30px"></colgroup><thead><tr><th>연월일</th><th>금액 (원)</th><th></th></tr></thead>';
  }
  function dnRows(items) {
    var calc = root.Formda.calc, st = (root.Formda.app && root.Formda.app.state) || {}, gd = st.dnType === 'goods';
    return items.map(function (it, i) {
      var pv = it.price ? it.price.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td data-label="연월일"><input value="' + calc.esc(it.d || '') + '" placeholder="예: 2026. 3. 2." maxlength="28" oninput="Formda.app.onItemF(' + i + ', \'d\', this.value)"></td>' +
        (gd ? '<td data-label="품명"><input value="' + calc.esc(it.name || '') + '" placeholder="품명" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
              '<td data-label="수량"><input inputmode="numeric" value="' + (it.qty || '') + '" placeholder="수량" oninput="Formda.app.onQty(' + i + ', this)"></td>' : '') +
        '<td data-label="' + (gd ? '단가' : '금액') + '"><input inputmode="numeric" value="' + pv + '" placeholder="' + (gd ? '단가' : '금액') + '" oninput="Formda.app.onPrice(' + i + ', this)"></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }
  // 인수증 품목 표 머리: 넘겨받은 것(물품·서류·차량)과 단가 칸 여부에 따라 바뀐다
  function takeLabels(st) {
    var w = st.tkWhat || 'goods';
    return { n: w === 'docs' ? '서류 이름' : w === 'car' ? '함께 받은 것' : '품명', s: w === 'docs' ? '원본·사본' : w === 'car' ? '비고' : '규격', priced: st.tkPrice === 'on' };
  }
  // 품명·규격·수량·단위(·단가) 표: 인수증(tk)·납품확인서(nb)가 같이 쓴다. L = { n: 품명 머리, s: 규격 머리, priced, u: 단위 예시 }
  function unitHead(L) {
    return L.priced
      ? '<colgroup><col style="width:28%"><col style="width:22%"><col style="width:11%"><col style="width:11%"><col style="width:18%"><col style="width:30px"></colgroup>' +
        '<thead><tr><th>' + L.n + '</th><th>' + L.s + '</th><th>수량</th><th>단위</th><th>단가</th><th></th></tr></thead>'
      : '<colgroup><col style="width:38%"><col style="width:28%"><col style="width:13%"><col style="width:13%"><col style="width:30px"></colgroup>' +
        '<thead><tr><th>' + L.n + '</th><th>' + L.s + '</th><th>수량</th><th>단위</th><th></th></tr></thead>';
  }
  function unitRows(items, L) {
    var calc = root.Formda.calc;
    return items.map(function (it, i) {
      var priceVal = it.price ? it.price.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td data-label="' + L.n + '"><input value="' + calc.esc(it.name) + '" placeholder="' + L.n + '" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
        '<td data-label="' + L.s + '"><input value="' + calc.esc(it.spec || '') + '" placeholder="' + L.s + '" oninput="Formda.app.onSpec(' + i + ', this.value)"></td>' +
        '<td data-label="수량"><input inputmode="numeric" value="' + (it.qty || '') + '" placeholder="수량" oninput="Formda.app.onQty(' + i + ', this)"></td>' +
        '<td data-label="단위"><input value="' + calc.esc(it.unit || '') + '" placeholder="' + (L.u || '개') + '" maxlength="6" oninput="Formda.app.onItemF(' + i + ', \'unit\', this.value)"></td>' +
        (L.priced ? '<td data-label="단가"><input inputmode="numeric" value="' + priceVal + '" placeholder="단가" oninput="Formda.app.onPrice(' + i + ', this)"></td>' : '') +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }
  function takeHead(st) { return unitHead(takeLabels(st || {})); }
  function takeRows(items) { return unitRows(items, takeLabels((root.Formda.app && root.Formda.app.state) || {})); }
  // 12/17 납품확인서 품목 표 머리: 물품·용역, 단가 칸
  function nbLabels(st) {
    var sv = st.nbWhat === 'service';
    return { n: sv ? '과업·결과물' : '품명', s: sv ? '내용·검수 기준' : '규격', priced: st.nbPrice === 'on', u: sv ? '건' : '개' };
  }
  function nbHead(st) { return unitHead(nbLabels(st || {})); }
  function nbRows(items) { return unitRows(items, nbLabels((root.Formda.app && root.Formda.app.state) || {})); }

  // 품목 입력행 (수량/단가 콤마·자릿수 제한은 app 핸들러에서)
  function itemRows(items) {
    var calc = root.Formda.calc;
    var retQty = !!(root.Formda.app && root.Formda.app.cfg && root.Formda.app.cfg.taxColumns);
    var pm = !!(root.Formda.app && root.Formda.app.cfg && root.Formda.app.cfg.pmKind);   // 품의서: 내용·예상단가
    return items.map(function (it, i) {
      var priceVal = it.price ? it.price.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td data-label="' + (pm ? '내용' : '품목') + '"><input value="' + calc.esc(it.name) + '" placeholder="' + (pm ? '내용(품명)' : '품목명') + '" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
        '<td data-label="규격"><input value="' + calc.esc(it.spec || '') + '" placeholder="규격" oninput="Formda.app.onSpec(' + i + ', this.value)"></td>' +
        // 거래명세서는 반품 마이너스 수량을 받으므로 숫자 전용 키패드(마이너스 키 없음)를 쓰지 않는다
        '<td data-label="수량"><input inputmode="' + (retQty ? 'text' : 'numeric') + '" value="' + (it.qty || '') + '"' + (retQty ? ' placeholder="수량(반품 -2)"' : ' placeholder="수량"') + ' oninput="Formda.app.onQty(' + i + ', this)"></td>' +
        '<td data-label="' + (pm ? '예상단가' : '단가') + '"><input inputmode="numeric" value="' + priceVal + '" placeholder="' + (pm ? '예상단가' : '단가') + '" oninput="Formda.app.onPrice(' + i + ', this)"></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }

  // ===== 증명·증서 (certificate) 가족 =====
  // placeholder 속성값 안의 큰따옴표가 속성을 끊지 않게(12/17 경위서 원인 칸 '"확인 중"' 잘림)
  function phq(t) { return String(t == null ? '' : t).replace(/"/g, '&quot;'); }
  function lf(id, label, ph, type) {
    return '<div class="field"><label for="f-' + id + '">' + label + '</label><input id="f-' + id + '"' +
      (type ? ' type="' + type + '"' : '') + (ph ? ' placeholder="' + phq(ph) + '"' : '') +
      ' oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>';
  }
  // 상장 테두리 썸네일 줄: 종류 선택 바로 아래(입력 칸 위)에 한 줄. 편집 화면이 창 높이 고정이라 미리보기 아래에 두면 미리보기가 1/3 줄어듦(11/26 측정)
  var AW_THUMBS = [['gold', '금장'], ['classic', '클래식'], ['geo', '기하학'], ['phoenix', '봉황'], ['cloud', '전통 구름'], ['flower', '꽃 넝쿨'], ['double', '심플'], ['none', '없음·상장용지']];
  function awardThumbs() {
    return '<div class="kind-h">테두리</div><div class="aw-thumbs">' + AW_THUMBS.map(function (x) {
      return '<button type="button" class="aw-thumb" data-aw="awStyle" data-v="' + x[0] + '" onclick="Formda.app.onAw(\'awStyle\', \'' + x[0] + '\')" title="' + x[1] + '">' +
        '<img src="/assets/award/thumb-' + x[0] + '.jpg" alt="" width="36" height="51"><span>' + x[1] + '</span></button>';
    }).join('') + '</div>';
  }
  // 서체·방향·상장용지 위치: 자주 안 바꾸는 설정이라 입력 칸 맨 아래
  function awardOptions() {
    var chip = function (key, val, label) {
      return '<button type="button" data-aw="' + key + '" data-v="' + val + '" onclick="Formda.app.onAw(\'' + key + '\', \'' + val + '\')">' + label + '</button>';
    };
    var num = function (key, label, ph) {
      return '<div class="field"><label>' + label + '</label><input id="f-' + key + '" type="number" step="0.5" inputmode="decimal" placeholder="' + phq(ph) + '" oninput="Formda.app.onAwNum(\'' + key + '\', this.value)"></div>';
    };
    return '<div class="form-sec"><h2>모양 설정</h2>' +
      '<div class="aw-paper" id="awPaper" style="display:none">' +
        '<p class="field-help" style="margin:0 0 8px">금박 테두리가 이미 찍힌 <b>상장용지</b>에 글자만 인쇄합니다. 먼저 <b>일반 종이에 시험 인쇄</b>해 상장용지와 겹쳐 보고, 글자가 테두리에 걸리면 아래 값을 조정하세요. 인쇄할 때 배율은 <b>실제 크기(100%)</b>로 두세요.</p>' +
        '<div class="row3">' + num('awOffY', '위아래 (mm)', '0, 아래로 +') + num('awOffX', '좌우 (mm)', '0, 오른쪽 +') + num('awInset', '안쪽 여백 (mm)', '0') + '</div>' +
      '</div>' +
      '<div class="row2"><div class="field"><label>서체</label><div class="aw-chips small">' + chip('awFont', 'myeongjo', '명조') + chip('awFont', 'gungseo', '궁서') + chip('awFont', 'gothic', '고딕') + '</div></div>' +
      '<div class="field"><label>방향</label><div class="aw-chips small">' + chip('awOrient', 'port', '세로') + chip('awOrient', 'land', '가로') + '</div><p class="field-help">그림 테두리는 세로 전용이라 가로로 하면 심플 이중선이 됩니다.</p></div></div>' +
    '</div>';
  }
  // 12/02 근무 요일·시간(알바 재직증명서, 어린이집 고용(근로)확인서). 주 소정근로시간 = (끝-시작-휴게) × 요일 수
  function workTimeFields(cfg) {
    var multi = function (key, val) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + val + '</button>'; };
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var time = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="time" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var dc = cfg.empKind === 'daycare';
    return '<div class="field"><label>근무 요일</label><div class="aw-chips small">' + ['월', '화', '수', '목', '금', '토', '일'].map(function (d) { return multi('wkDays', d); }).join('') + '</div></div>' +
      '<div class="row2">' + time('wkStart', '출근 시각') + time('wkEnd', '퇴근 시각') + '</div>' +
      (dc ? '<p class="field-help" style="margin-top:-6px">어린이집 연장보육(16:00~19:30)을 신청한다면 퇴근 시각이 실제와 맞는지 확인하세요. 주 15시간 미만이어도 연장보육시간에 일하면 연장보육 대상으로 인정됩니다. 거짓으로 적어 보육료를 받으면 처벌받습니다(문서 아래 경고문).</p>'
        : '<div class="field"><label>휴게시간</label><div class="aw-chips small" style="margin-bottom:8px">' + pick('breakMin', '0', '없음') + pick('breakMin', '30', '30분') + pick('breakMin', '60', '1시간') + '</div>' +
          '<input id="f-breakMin" type="number" min="0" max="600" placeholder="분 단위로 직접 입력" oninput="Formda.app.onField(\'breakMin\', this.value)">' +
          '<p class="field-help">주 소정근로시간은 출근부터 퇴근까지에서 휴게시간을 빼고 요일 수를 곱해 자동으로 적힙니다(주휴시간은 넣지 않습니다). 어린이집 보육사업안내는 "주 15시간 또는 월 60시간 이상" 일하는 사람을 취업자로 봅니다.</p></div>' +
          lf('wkNote', '요일마다 시간이 다르면 (선택)', '예: 월·수 10:00~15:00, 토 12:00~20:00') +
          '<p class="field-help" style="margin-top:-6px">여기에 적으면 위 시간 대신 이 내용이 근무시간으로 들어가고, 주 소정근로시간 줄은 빠집니다.</p>');
  }
  // 12/02 공식 서식 종류: 어린이집 [서식8호] 고용(근로) 확인서(2026 보육사업안내 부록), 고용·임금확인서(2026 사회보장급여 공통업무 안내 [사업별 서식 제8호]), 영문 재직증명서
  function empOfficialForm(cfg, sealBlock, pick, dateF) {
    var k = cfg.empKind;
    var time = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="time" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var multi = function (key, val) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + val + '</button>'; };
    var org = '<div class="form-sec"><h2>사업장 (사업주)</h2>' +
        lf('orgName', '사업장명') +
        '<div class="row2">' + lf('orgCeo', '사업주명 (대표자)') + lf('orgReg', '사업자등록번호 (영업허가번호)') + '</div>' +
        '<div class="row2">' + lf('orgTel', '전화번호') + lf('orgAddr', '사업장 주소') + '</div>' +
        '<div class="row2">' + dateF('date', '작성일자') + '<div class="field"></div></div>' +
        sealBlock +
      '</div>';
    if (k === 'en') {
      return '' +
        '<div class="form-sec"><h2>Employee (영문)</h2>' +
          '<div class="field"><button type="button" class="seal-btn" onclick="Formda.app.empRomanize()">한글 이름·주소로 영문 칸 채우기</button>' +
            '<p class="field-help" id="enFillHelp">재직증명서 종류에서 적은 한글 이름·대표자·회사 주소를 로마자로 바꿔 넣습니다. 이름은 반드시 <b>여권 영문 이름과 똑같이</b> 고치세요.</p></div>' +
          '<div class="row2">' + lf('nameEn', 'Full Name (여권과 동일)', 'HONG GILDONG') + lf('birth', 'Date of Birth (생년월일)', '1990-05-20') + '</div>' +
          '<div class="row2">' + lf('passNo', 'Passport No. (선택)', 'M12345678') + lf('posEn', 'Position (직위)', 'Manager') + '</div>' +
          '<div class="row2">' + lf('deptEn', 'Department (부서)', 'Management Support Team') + dateF('hireDate', 'Date of Joining (입사일)') + '</div>' +
          '<div class="field"><label>Employment Type (고용 형태)</label><div class="aw-chips small">' + pick('empTypeEn', 'Full-time, permanent', '정규직') + pick('empTypeEn', 'Full-time, fixed-term contract', '계약직') + pick('empTypeEn', 'Part-time', '단시간') + '</div></div>' +
          '<p class="field-help need-text" id="empWarn" style="display:none"></p>' +
          lf('salaryEn', 'Salary (선택)', 'KRW 48,000,000 per year (gross)') +
          '<p class="field-help">미국 비자 안내는 직위·급여·근무 기간·승인된 휴가를 적은 회사 편지를 예로 듭니다. 급여는 본인이 요청한 경우에만 넣으세요.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>Approved Leave (휴가, 선택)</h2>' +
          '<div class="row2">' + dateF('leaveFrom', '휴가 시작일') + dateF('leaveTo', '휴가 종료일') + '</div>' +
          '<div class="row2">' + lf('leaveDest', '방문 국가 (선택)', 'Germany') + dateF('returnDate', '복귀일 (선택)') + '</div>' +
          '<p class="field-help">비자를 받아야 하는 경우 독일·벨기에 대사관은 회사의 휴가 승인 증명을 요구합니다. 휴가 날짜를 비우면 문단이 빠집니다.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>Purpose (용도)</h2>' +
          '<div class="field"><div class="aw-chips small" style="margin-bottom:8px">' + pick('purposeEn', 'a visa application', '비자 신청') + pick('purposeEn', 'an overseas school enrollment', '해외 학교 입학') + pick('purposeEn', 'a bank account opening', '해외 계좌 개설') + '</div>' +
          '<input id="f-purposeEn" placeholder="직접 입력 (예: a visa application to the Embassy of Japan)" oninput="Formda.app.onField(\'purposeEn\', this.value)">' +
          '<p class="field-help">독일·벨기에 대사관은 1개월 이내에 발급한 회사 편지를 요구합니다. 발급일을 신청일에 맞추세요.</p></div>' +
          '<div class="row2">' + dateF('date', 'Date of Issue (발급일)') + lf('docNo', 'Ref. No. (선택)', '2026-001') + '</div>' +
        '</div>' +
        '<div class="form-sec"><h2>Company (영문)</h2>' +
          lf('orgNameEn', 'Company Name', 'Formda Co., Ltd.') +
          lf('orgAddrEn', 'Company Address', '1 Teheran-ro, Gangnam-gu, Seoul, Republic of Korea') +
          '<div class="row2">' + lf('orgTel', 'Phone', '+82-2-1234-5678') + lf('orgEmail', 'Email (선택)', 'hr@formda.kr') + '</div>' +
          '<div class="row2">' + lf('signName', 'Signatory Name (서명자)', 'Formda Kim') + lf('signTitle', 'Title (직함)', 'CEO') + '</div>' +
          '<p class="field-help">회사 레터헤드 용지에 인쇄해 서명·날인하면 가장 좋습니다. 제출처가 연락해 확인할 수 있게 전화·이메일을 적으세요.</p>' +
          sealBlock +
        '</div>';
    }
    var who = '<div class="form-sec"><h2>피고용자</h2>' +
        '<div class="row2">' + lf('name', '성명') + lf('birth', '생년월일', '1990-05-20') + '</div>' +
        lf('addr', '주소') +
        '<div class="field"><label>고용성격</label><textarea id="f-duty" rows="2" placeholder="하는 일을 구체적으로: 예) 사무 보조(서류 정리·전화 응대)" oninput="Formda.app.onField(\'duty\', this.value)"></textarea></div>' +
        '<div class="row2">' + dateF('hireDate', '고용 시작일') + dateF('endDate', '고용 종료일 (선택)') + '</div>' +
        '<p class="field-help" style="margin-top:-6px">계약 기간이 정해져 있지 않으면 종료일을 비우세요. "현재"로 적힙니다.</p>' +
        '<p class="field-help need-text" id="empWarn" style="display:none"></p>';
    if (k === 'daycare') {
      return who + workTimeFields(cfg) + '</div>' + org;
    }
    // 고용·임금확인서: 오전·오후 근로시간, 주당 근로일수, 임금지급형태(일당제/월급제 3개월), 건강보험 가입여부
    var mon = function (n) {
      return '<div class="field"><label id="wMonLabel' + n + '">' + n + '번째 달</label><div class="row3">' +
        '<input id="f-wb' + n + '" inputmode="numeric" placeholder="기본급" oninput="Formda.app.onField(\'wb' + n + '\', this.value)">' +
        '<input id="f-wa' + n + '" inputmode="numeric" placeholder="각종수당" oninput="Formda.app.onField(\'wa' + n + '\', this.value)">' +
        '<input id="f-we' + n + '" inputmode="numeric" placeholder="기타금액" oninput="Formda.app.onField(\'we' + n + '\', this.value)">' +
      '</div></div>';
    };
    return who +
        '<div class="row2">' + time('amStart', '오전 근로 시작') + time('amEnd', '오전 근로 끝') + '</div>' +
        '<div class="row2">' + time('pmStart', '오후 근로 시작') + time('pmEnd', '오후 근로 끝') + '</div>' +
        '<p class="field-help" style="margin-top:-6px">점심 휴게시간을 사이에 두고 오전·오후로 나눠 적습니다(원본 서식 그대로). 오후만 일하면 오전 칸은 비우세요. 하루·주 근로시간은 자동 계산됩니다.</p>' +
        '<div class="field"><label>근무 요일 (주당 근로일수)</label><div class="aw-chips small">' + ['월', '화', '수', '목', '금', '토', '일'].map(function (d) { return multi('wkDays', d); }).join('') + '</div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>임금 지급 형태</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('payType', '월급제') + pick('payType', '일당제') + '</div></div>' +
        '<div id="wageMonthly">' +
          '<div class="row2">' + lf('wMonth', '마지막 달', '', 'month') + '<div class="field"></div></div>' +
          '<p class="field-help" style="margin-top:-6px">마지막 달까지 최근 3개월이 문서에 적힙니다. 금액은 원 단위 숫자로, 기타금액은 여비·자동차유지비 등입니다.</p>' +
          mon(1) + mon(2) + mon(3) +
        '</div>' +
        '<div id="wageDaily" class="row2">' + lf('dayWage', '1일 임금 (원)', '예: 90,000') + lf('monthDays', '월평균 고용일수', '예: 20') + '</div>' +
        '<div class="field"><label>국민건강보험 가입여부</label><div class="aw-chips small">' + pick('nhis', '가입') + pick('nhis', '미가입') + '</div></div>' +
      '</div>' + org;
  }
  // 12/21 면접확인서(고용24 2026 서식) / 면접 대체서약서. 근거 ~/notes/formda-interview/조사요약_1221.md
  function empInterviewForm(cfg, sealBlock, pick, dateF) {
    var D = DRN();
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    return '' +
      '<div class="form-sec"><h2>어떤 문서인가요?</h2>' +
        '<div class="field"><label>문서</label><div class="aw-chips small">' + pick('ivDoc', 'confirm', '면접사실 확인서 (회사가 작성)') + pick('ivDoc', 'pledge', '면접 대체서약서 (확인서를 못 받았을 때)') + '</div>' +
          '<p class="field-help" id="ivDocHelp"></p></div>' +
        '<div class="field"><label>제출처</label><div class="aw-chips small">' + pick('ivUse', 'ei', '실업급여 (고용센터)') + pick('ivUse', 'etc', '그 밖의 제출처') + '</div>' +
          '<p class="field-help" id="ivUseHelp"></p></div>' +
        '<div id="ivPurposeBox">' + lf('ivPurpose', '용도', '예: 학교 출석 인정 / 청년 면접수당 신청') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2 id="ivOrgH">사업장 (면접 본 회사)</h2>' +
        '<div class="row2">' + lf('orgName', '사업장명') + '<div id="ivRegBox">' + lf('orgReg', '사업자등록번호', '123-45-67890') + '</div></div>' +
        lf('orgAddr', '주소') +
        '<div class="row2">' + lf('orgTel', '사업장 전화번호') + '<div id="ivFaxBox">' + lf('orgFax', '사업장 팩스 (선택)') + '</div></div>' +
        lf('ivField', '모집분야 (구체적 업무 내용)', '예: 사무 보조(서류 정리·전화 응대)') +
        '<div class="field"><label>면접 경로</label><div class="aw-chips small">' + D.IV_ROUTE.map(function (r) { return pick('ivRoute', r[0], r[1]); }).join('') + '</div>' +
          '<p class="field-help" id="ivRouteHelp"></p></div>' +
      '</div>' +
      '<div class="form-sec"><h2 id="ivWhoH">지원자 (구직자)</h2>' +
        '<div class="row2">' + lf('name', '성명') + lf('birth', '생년월일', '1990-05-20') + '</div>' +
        '<div id="ivTelBox">' + lf('ivTel', '연락처', '010-1234-5678') + '</div>' +
        '<div class="row2">' + dateF('ivDate', '면접일') + '<div class="field"><label for="f-ivTime">면접 시각</label><input id="f-ivTime" type="time" oninput="Formda.app.onField(\'ivTime\', this.value)"></div></div>' +
        lf('ivPlace', '면접 장소', '예: 본사 3층 회의실 / 화상 면접(Zoom)') +
        '<p class="field-help need-text" id="ivWarn" style="display:none"></p>' +
      '</div>' +
      '<div class="form-sec" id="ivProofSec"><h2>첨부 증빙자료</h2>' +
        '<div class="field"><div class="aw-chips small">' + D.IV_PROOF.map(function (r) { return multi('ivProof', r[0], r[1]); }).join('') + '</div></div>' +
        lf('ivProofEtc', '그 밖의 증빙 (선택)', '예: 면접 일정 안내 카카오톡 캡처') +
        '<p class="field-help" id="ivProofHelp">고른 자료를 출력하거나 캡처해 서약서와 함께 내세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2 id="ivSignH">확인</h2>' +
        '<div class="row2">' + dateF('date', '작성일') + '<div id="ivCeoBox">' + lf('orgCeo', '대표자') + '</div></div>' +
        '<div id="ivWhoBox">' + lf('ivWho', '면접관 또는 인사담당자 성명') + '</div>' +
        '<p class="field-help" id="ivSignHelp"></p>' +
        sealBlock +
      '</div>';
  }
  // 11/30 재직증명서·위촉증명서(종류) 입력: 재직기간 한 칸 대신 입사일(위촉 시작일), 담당·위촉 업무, 급여(선택), 용도 버튼.
  // 경력·퇴직증명서는 같은 variant지만 empV2가 없어 기존 폼을 그대로 쓴다.
  // 12/24 큐넷 제출용 경력증명서: 국가기술자격법 시행규칙 [별지 제7호서식] 칸 순서(제출인 → 증명사항 9줄 → 제출 → 기관 증명 → 뒤쪽 동의)
  function qnetForm(cfg) {
    var dateF = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="date" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var rows = '';
    for (var i = 1; i <= 9; i++) {
      rows += '<div class="qn-row" id="qnRow' + i + '"' + (i > 1 ? ' style="display:none"' : '') + '><div class="ac-pp-h">경력 ' + i + ' <span class="qn-span" id="qnSpan' + i + '"></span></div>' +
        '<div class="row2">' + dateF('qnF' + i, '재직 시작일') + dateF('qnT' + i, '재직 종료일') + '</div>' +
        lf('qnD' + i, '소속 및 직위', i === 1 ? '예: 설비팀 / 대리' : '') +
        '<div class="field"><label for="f-qnW' + i + '">담당 업무 내용</label><textarea id="f-qnW' + i + '" rows="2" placeholder="' + (i === 1 ? '예: 건물 공조 설비 유지보수, 냉동기 정기 점검 및 고장 수리' : '') + '" oninput="Formda.app.onField(\'qnW' + i + '\', this.value)"></textarea></div></div>';
    }
    return '' +
      '<div class="form-sec"><h2>제출인 (본인)</h2>' +
        '<div class="row2">' + lf('name', '성명', '홍길동') + lf('qnId', '주민등록번호', '900520-1234567') + '</div>' +
        '<p class="field-help ec-gap">서식 작성방법대로 성명은 한글로, 주민등록번호는 정확하게 적습니다. 화면에 적기 꺼려지면 비워 두고 출력한 뒤 손으로 적어도 됩니다.</p>' +
        '<div class="row2">' + lf('qnTel', '전화번호', '010-0000-0000') + lf('addr', '주소', '주민등록표에 따른 주소') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>증명사항 (경력)</h2>' +
        rows +
        '<div class="qn-btns"><button class="addrow" id="qnAdd" type="button" onclick="Formda.app.qnRows(1)">+ 경력 줄 추가</button><button class="addrow" id="qnDel" type="button" onclick="Formda.app.qnRows(-1)">마지막 줄 빼기</button></div>' +
        '<p class="field-help need-warn" id="qnWarn" style="display:none;color:#b91c1c"></p>' +
        '<p class="field-help">서식에는 9줄이 있고, 적은 줄만 채워집니다. 부서나 직위가 바뀌었으면 줄을 나눠 적으세요. 오른쪽 "년 개월"은 시작일과 종료일로 자동 계산됩니다(첫날 포함). <b>담당 업무는 실무 경력을 바탕으로 구체적으로</b> 적어야 합니다(서식 작성방법 ⑦). "사무", "관리"처럼만 적으면 응시하려는 종목과 같은 분야인지 판단하기 어렵습니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>증명하는 회사</h2>' +
        lf('orgName', '기관명 (회사명)', '폼다 주식회사') +
        '<div class="row2">' + lf('orgCeo', '대표자', '김폼다') + lf('orgReg', '사업자등록번호', '123-45-67890') + '</div>' +
        '<div class="row2">' + lf('orgTel', '전화번호', '02-0000-0000') + lf('orgAddr', '주소', '서울특별시 ...') + '</div>' +
        '<p class="field-help need-warn" style="color:#b91c1c">큐넷은 <b>원본</b>만 받습니다(이메일·팩스 불가). 출력한 뒤 대표자 칸에 <b>회사 직인을 직접 찍어</b> 받으세요. 그래서 이 종류에는 도장 이미지 칸이 없습니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>제출·증명 날짜</h2>' +
        '<div class="row2">' + dateF('date', '증명일 (회사가 확인한 날)') + dateF('qnSubDate', '제출일 (선택)') + '</div>' +
        '<p class="field-help">제출일을 비우면 증명일과 같은 날로 들어갑니다. 응시자격 서류는 필기시험일(필기가 없으면 실기·면접 원서 접수 마감일)을 기준으로 심사합니다(국가기술자격법 시행규칙 제14조 제4항). 지금 다니는 회사라면 재직 종료일을 증명일과 같은 날로 적으세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>행정정보 공동이용 동의 (뒤쪽)</h2>' +
        '<div class="field"><div class="aw-chips small">' + multi('qnAgree', 'pension', '국민연금가입자가입증명') + multi('qnAgree', 'nhis', '건강보험자격득실확인서') + '</div>' +
          '<p class="field-help">동의한 항목에 [√]가 찍힙니다. 동의하면 담당 직원이 국민연금가입자가입증명이나 건강보험자격득실확인서를 전산으로 확인하고, 동의하지 않으면 그 서류를 직접 떼어 내야 합니다(같은 규칙 제14조 제3항). 동의서 아래 "본인" 칸에는 출력한 뒤 서명합니다.</p></div>' +
        '<p class="field-help"><b>함께 낼 서류</b>(큐넷 응시자격 인정범위): 4대보험 가입자는 4대보험 가입증명서(동의하면 생략), 4대보험에 가입하지 않았으면 업체 사업자등록증명원 등, 자영업자는 사업자등록증명원 또는 폐업사실증명원, 회사가 폐업해 확인해 줄 사람이 없으면 본인이 쓴 경력증명서와 공단 양식 사실확인서·입증자 본인서명사실확인서를 냅니다. 한국건설기술인협회 등 큐넷이 정한 협회가 발급한 경력증명서로도 증명할 수 있고, 이때는 4대보험 가입증명서를 내지 않습니다.</p>' +
        '<p class="field-help">재직기간·소속·직위·담당업무가 모두 구체적으로 적힌 회사 경력증명서(근로기준법 제39조 사용증명서)도 이 서식을 낸 것으로 봅니다(같은 규칙 제14조 제2항 단서). 회사 양식으로 받으려면 위 종류에서 <b>경력증명서</b>를 고르세요.</p>' +
      '</div>';
  }
  function employmentForm(cfg, sealBlock) {
    var en = !!cfg.entrust;
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + (label || val) + '</button>'; };
    var dateF = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="date" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    if (cfg.empKind === 'daycare' || cfg.empKind === 'wage' || cfg.empKind === 'en') return empOfficialForm(cfg, sealBlock, pick, dateF);
    if (cfg.empKind === 'interview') return empInterviewForm(cfg, sealBlock, pick, dateF);   // 12/21 면접확인서
    var hc = !!cfg.haechok;
    // 12/1 해촉증명서(새 도구): 위촉증명서 칸 + 해촉일(필수)·해촉 사유·마지막 보수 지급일·"이후 보수 없음" 문구
    var who = hc
      ? lf('duty', '위촉 업무', '예: 보험 모집 / 학원 강의') +
        '<div class="row2">' + dateF('hireDate', '위촉 시작일') + dateF('endDate', '해촉일 (계약이 끝난 날)') + '</div>' +
        '<p class="field-help" style="margin-top:-6px">해촉일은 위촉 계약이 끝난 날입니다. 위촉 기간 옆의 "○년 ○개월"은 시작일부터 해촉일까지(첫날 포함)로 자동 계산됩니다.</p>' +
        '<p class="field-help need-text" id="empWarn" style="display:none"></p>' +
        '<div class="field"><label>해촉 사유 (선택)</label><div class="aw-chips small">' + pick('hcReason', '계약 기간 만료') + pick('hcReason', '본인 요청') + pick('hcReason', '합의 해지') + pick('hcReason', '회사 사정') + '</div>' +
          '<p class="field-help">다시 누르면 빠집니다. 제출처가 사유를 묻지 않으면 넣지 않아도 됩니다.</p></div>' +
        '<div class="field"><label>계약 형태</label><div class="aw-chips small">' + pick('contractType', '위촉') + pick('contractType', '용역') + pick('contractType', '도급') + '</div></div>' +
        '<div class="row2">' + lf('income', '소득 구분 (선택)', '사업소득(3.3% 원천징수)') + lf('position', '위촉 직함 (선택)', '예: 보험설계사') + '</div>' +
        '<div class="row2">' + dateF('lastPay', '마지막 보수 지급일 (선택)') +
          '<div class="field"><label>해촉 뒤 보수</label><div class="aw-chips small">' + pick('noPayAfter', 'on', '"이후 지급할 보수 없음" 넣기') + '</div></div></div>' +
        '<p class="field-help">해촉 뒤에도 수수료·잔여 보수가 나올 예정이면 "이후 지급할 보수 없음"은 넣지 마세요. 건강보험료를 조정받아도 나중에 실제 소득이 확인되면 정산해 덜 낸 보험료를 다시 냅니다(국민건강보험법 시행령 제41조의2).</p>'
      : en
      ? lf('duty', '위촉 업무', '예: 온라인 강의 콘텐츠 제작') +
        '<div class="row2">' + dateF('hireDate', '위촉 시작일') + dateF('endDate', '위촉 종료일 (선택)') + '</div>' +
        '<p class="field-help" style="margin-top:-6px">실제로 업무를 시작한 날을 넣으세요. 종료일을 비우거나 발급일 뒤 날짜(계약 만료 예정일)를 넣으면 "현재"까지 위촉 중으로 적히고, 이미 끝난 날짜를 넣으면 지난 위촉으로 적힙니다. 계약이 끝난 사실 자체를 증명할 때는 해촉증명서를 쓰세요.</p>' +
        '<p class="field-help need-text" id="empWarn" style="display:none"></p>' +
        '<div class="field"><label>계약 형태</label><div class="aw-chips small">' + pick('contractType', '위촉') + pick('contractType', '용역') + pick('contractType', '도급') + '</div></div>' +
        '<div class="row2">' + lf('income', '소득 구분 (선택)', '사업소득(3.3% 원천징수)') + lf('position', '위촉 직함 (선택)', '예: 전속 강사') + '</div>' +
        lf('pay', '보수 (선택)', '예: 월 300만원(세전) / 건당 50만원') +
        '<p class="field-help">위촉·용역 계약을 맺은 프리랜서는 계약상 근로자가 아니어서 보통 재직증명서 대신 이 위촉증명서를 씁니다(실제로 회사의 지휘·감독을 받으며 일했다면 근로자로 인정될 수도 있습니다). 소득까지 증명해야 하면 홈택스의 소득금액증명원 등을 함께 내세요.</p>'
      : cfg.empKind === 'alba'
      ? '<div class="row2">' + lf('dept', '매장·부서', '예: 폼다카페 합정점') + lf('position', '구분·직위 (선택)', '예: 아르바이트') + '</div>' +
        '<div class="row2">' + dateF('hireDate', '입사일 (근무 시작일)') + lf('duty', '담당업무 (선택)', '예: 홀 서빙·음료 제조') + '</div>' +
        '<p class="field-help need-text" id="empWarn" style="display:none"></p>' +
        workTimeFields(cfg) +
        lf('pay', '급여 (선택)', '예: 시급 10,320원') +
        '<p class="field-help">근로기준법 제39조에 따라 계속 30일 이상 일한 알바가 청구하면 사업주는 사실대로 적은 증명서를 내줘야 합니다. 증명서에는 근로자가 요구한 사항만 적으니, 급여는 본인이 요청한 경우에만 넣으세요.</p>'
      : '<div class="row2">' + lf('dept', '소속·부서') + lf('position', '직위') + '</div>' +
        '<div class="row2">' + dateF('hireDate', '입사일') + lf('duty', '담당업무 (선택)', '예: 회계·급여 관리') + '</div>' +
        '<p class="field-help" style="margin-top:-6px">재직기간은 입사일부터 발급일까지 "현재"로 자동으로 적힙니다(입사일을 포함해 셉니다). 은행 대출은 입사일을 확인하므로 정확히 넣으세요.</p>' +
        '<p class="field-help need-text" id="empWarn" style="display:none"></p>' +
        lf('pay', '급여 (선택)', '예: 연 3,600만원') +
        '<p class="field-help">근로기준법 제39조에 따라 증명서에는 근로자가 요구한 사항만 적습니다. 급여는 본인이 요청한 경우에만 넣으세요.</p>';
    return '' +
      '<div class="form-sec"><h2>' + (hc ? '해촉된 사람' : en ? '위촉받은 사람' : '대상자 정보') + '</h2>' +
        '<div class="row2">' + lf('name', '성명') + lf('birth', '생년월일 또는 주민등록번호', '1990-05-20') + '</div>' +
        '<p class="field-help" style="margin-top:-6px">보통은 생년월일이면 됩니다. 제출처가 주민등록번호를 요구하면 900520-1234567처럼 넣으세요. 문서의 줄 이름이 자동으로 주민등록번호로 바뀝니다.</p>' +
        lf('addr', '주소') + who +
      '</div>' +
      '<div class="form-sec"><h2>증명 내용</h2>' +
        '<div class="field"><label>증명 문구</label>' +
          '<textarea id="f-body" rows="3" placeholder="비워 두면 기본 문구가 들어갑니다." oninput="Formda.app.onField(\'body\', this.value)"></textarea></div>' +
        '<div class="field"><label>용도</label>' +
          '<div class="aw-chips small" style="margin-bottom:8px">' + (hc
            ? pick('purpose', '건강보험료 조정 신청용', '건강보험료 조정') + pick('purpose', '관공서 제출용', '관공서') + pick('purpose', '금융기관 제출용', '금융기관') + pick('purpose', '경력 증빙용', '경력 증빙')
            : pick('purpose', '대출 제출용', '대출') + pick('purpose', '전세자금대출 제출용', '전세대출') + pick('purpose', '관공서 제출용', '관공서') + pick('purpose', '어린이집 제출용', '어린이집') + pick('purpose', '비자 신청용', '비자')) + '</div>' +
          '<input id="f-purpose" placeholder="직접 입력해도 됩니다" oninput="Formda.app.onField(\'purpose\', this.value)">' +
          '<p class="field-help" id="ppHint" style="display:none">전세자금대출은 사업자등록증 사본을 함께 내라고 하는 곳이 많고(버팀목 전세자금대출 등), 1개월 이내 발급분을 요구하기도 합니다. 제출처에 먼저 확인하세요.</p></div>' +
        '<div class="row2">' + dateF('date', '발급일자') + lf('docNo', '발급번호 (선택)', '예: 2026-001') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>발급기관</h2>' +
        lf('orgName', '회사명') +
        '<div class="row2">' + lf('orgCeo', '대표자') + lf('orgReg', '사업자등록번호') + '</div>' +
        '<div class="row2">' + lf('orgTel', '연락처') + lf('orgAddr', '주소') + '</div>' +
        sealBlock +
      '</div>';
  }
  // 12/01 위임장 종류: 일반(공식 서식 업무 안내) / 부동산(계약·등기) / 가족관계증명서(예규 서식 제12호 그대로) / 자동차, 법인 위임인 옵션.
  // 근거: 인감증명법 시행령 13조, 주민등록법 시행규칙 별지 9호·시행령 별지 15호의2, 의료법 시행규칙 13조의3,
  // 가족관계등록예규(문서 양식) 별지 12호, 부동산등기규칙 60·62·67조·인터넷등기소 위임장 양식, 자동차등록규칙 33조
  function mandateForm(cfg) {
    var st = cfg._st || {}, mk = cfg.mdKind || 'general';
    var corp = st.prCorp === 'on' && mk !== 'fam' && mk !== 'inh', reg = mk === 're' && st.reMode === 'reg';
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + (label || val) + '</button>'; };
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + (label || val) + '</button>'; };
    var ta = function (id, label, ph, rows, help) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + (rows || 2) + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea>' + (help ? '<p class="field-help">' + help + '</p>' : '') + '</div>'; };
    if (mk === 'fam') {
      return '' +
        '<div class="form-sec"><h2>누가 떼러 가나요?</h2>' +
          '<div class="field"><label>증명서 주인과 떼러 갈 사람의 관계</label><div class="aw-chips small">' +
            pick('famRel', 'self', '배우자·부모·자녀 등 직계혈족') + pick('famRel', 'other', '형제자매·그 밖의 사람') + '</div>' +
            '<p class="field-help" id="famRelHelp"></p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>위임받은 사람 (대리인)</h2>' +
          '<div class="row2">' + lf('agName', '성명', '김대리') + lf('agId', '주민등록번호', '900101-1******') + '</div>' +
          lf('agAddr', '주소', '서울시 강남구 ...') +
        '</div>' +
        '<div class="form-sec"><h2>위임인 (증명서의 주인)</h2>' +
          '<div class="row2">' + lf('prName', '성명', '홍길동') + lf('prId', '주민등록번호', '600101-1******') + '</div>' +
          lf('prAddr', '주소', '서울시 ...') +
          '<div class="row2">' + lf('prTel', '전화번호', '010-0000-0000') + lf('date', '작성일자', '', 'date') + '</div>' +
          sealField(cfg, '위임인 도장·서명 (선택)') +
          '<p class="field-help">대법원 예규가 정한 <b>위임장 서식(제12호)</b> 그대로 만들어집니다. 위임인이 서명하거나 도장을 찍은 <b>원본</b>과 <b>위임인의 신분증 사본</b>을 함께 내야 합니다. 서식 맨 위 "접수공무원의 수임인 신분확인" 칸은 비워 두세요(창구 공무원이 날인합니다).</p>' +
        '</div>';
    }
    var prSec = '<div class="form-sec"><h2>' + (mk === 'inh' ? '위임인 (오지 못하는 상속인)' : '위임인 (맡기는 사람)') + '</h2>' +
      (mk === 'fam' || mk === 'inh' ? '' : '<div class="aw-chips small" style="margin-bottom:10px">' + pick('prCorp', 'on', '위임인이 법인') + '</div>') +
      (corp
        ? '<div class="row2">' + lf('prName', '상호(법인명)', '폼다 주식회사') + lf('prCeo', '대표자', '김폼다') + '</div>' +
          (reg ? '' : '<div class="row2">' + lf('prId', '법인등록번호', '110111-1234567') + lf('prTel', '연락처', '02-0000-0000') + '</div>') +
          lf('prAddr', '본점 소재지', '서울시 ...') +
          (reg ? lf('prCeoAddr', '대표자 주소', '서울시 ...') : '') +
          '<p class="field-help">법인이 맡길 때는 <b>법인인감</b>을 찍고 <b>법인인감증명서</b>를 함께 냅니다(등기는 등기소가 증명한 대표자 인감).</p>'
        : (reg ? lf('prName', '성명', '홍길동') : '<div class="row2">' + lf('prName', '성명', '홍길동') + lf('prId', '주민등록번호', '600101-1******') + '</div>') +
          lf('prAddr', '주소', '서울시 ...') + (reg ? '' : lf('prTel', '연락처', '010-0000-0000'))) +
      '</div>';
    var agSec = '<div class="form-sec"><h2>' + (corp ? '수임인 (맡을 직원·대리인)' : '수임인 (대리인)') + '</h2>' +
      (reg ? lf('agName', '성명', '김대리') : '<div class="row2">' + lf('agName', '성명', '김대리') + lf('agId', '주민등록번호', '900101-1******') + '</div>') +
      lf('agAddr', '주소', '서울시 강남구 ...') +
      (reg ? '' : '<div class="row2">' + lf('agTel', '연락처', '010-0000-0000') + lf('relation', corp ? '소속·직위' : '위임인과의 관계', corp ? '총무팀 과장' : '본인의 자녀') + '</div>') +
      '</div>';
    var body = '';
    if (mk === 'general') {
      body = '<div class="form-sec"><h2>위임 내용</h2>' +
        ta('content', '위임할 사항', '예) ○○은행 ○○지점에서 위임인 명의 예금계좌(123-456-7890)의 해지 및 잔액 수령에 관한 권한', 5, '어디에서 어떤 업무를 맡기는지 구체적으로 적을수록 처리 기관에서 인정받기 쉽습니다.') +
        '<div class="row2">' + lf('period', '위임 기간 (선택)', '2026-07-01 ~ 2026-07-31') + lf('attach', '첨부서류 (선택)', '인감증명서 1부') + '</div>' +
        '</div>';
    } else if (mk === 're') {
      body = '<div class="form-sec"><h2>부동산 위임 내용</h2>' +
        '<div class="field"><label>무엇을 맡기나요?</label><div class="aw-chips small">' + pick('reMode', 'contract', '계약 (매매·임대차)') + pick('reMode', 'reg', '등기 신청') + '</div></div>' +
        (reg
          ? ta('reAddr', '부동산의 표시', '예) 서울특별시 마포구 월드컵로 100, 101동 1001호 (○○아파트)', 3, '등기사항증명서(등기부등본)에 적힌 대로 쓰세요.') +
            '<div class="row2">' + lf('regCause', '등기원인과 그 연월일', '2026년 12월 15일 매매') + lf('regShare', '이전할 지분 (선택)', '예: 2분의 1') + '</div>' +
            '<div class="field"><label>등기의 목적</label><div class="aw-chips small" style="margin-bottom:8px">' + pick('regPurpose', '소유권이전') + pick('regPurpose', '근저당권설정') + pick('regPurpose', '근저당권말소') + pick('regPurpose', '전세권설정') + '</div>' +
              '<input id="f-regPurpose" placeholder="직접 입력해도 됩니다" oninput="Formda.app.onField(\'regPurpose\', this.value)"></div>' +
            '<div class="aw-chips small">' + pick('regSub', 'on', '복대리인 선임 허락') + '</div>' +
            '<p class="field-help">인터넷등기소 위임장 양식대로 만들어집니다. 매도인처럼 인감증명서를 내야 하는 등기는 위임장에 <b>인감도장</b>을 찍고 인감증명서를 내거나, 서명하고 본인서명사실확인서를 냅니다(부동산등기규칙 제60조·제60조의2). 이런 첨부서류는 <b>발행 3개월 이내</b>여야 합니다(제62조). 변호사나 법무사가 아닌 사람은 반복해서 대리할 수 없고(법무사법 제3조), 전자신청은 대리할 수 없어 등기소에 직접 가서 신청합니다. 인터넷등기소 양식은 한 장에 매도인·매수인처럼 위임인 여러 명을 적을 수 있는데, 폼다는 위임인을 한 명만 넣으므로 여러 명이 함께 맡길 때는 인터넷등기소 양식을 쓰세요.</p>'
          : '<div class="field"><label>위임인은</label><div class="aw-chips small">' + pick('reType', '매도인') + pick('reType', '매수인') + pick('reType', '임대인') + pick('reType', '임차인') + '</div></div>' +
            ta('reAddr', '부동산 소재지', '예) 서울특별시 마포구 월드컵로 100, 101동 1001호', 2) +
            '<div class="row2">' + lf('reAmount', '금액', '예: 매매대금 5억원 / 보증금 3억원') + lf('reCounter', '계약 상대방 (선택)', '예: 김철수') + '</div>' +
            '<div class="field"><label>맡길 권한</label><div class="aw-chips small">' +
              multi('reRights', 'sign', '계약 체결·서명날인') + multi('reRights', 'money', '대금 주고받기') + multi('reRights', 'special', '특약 협의') + multi('reRights', 'change', '계약 변경·해제 협의') + '</div></div>' +
            lf('reAccount', '대금 받을 위임인 계좌 (선택)', '예: 국민은행 123-45-6789 홍길동') +
            '<p class="field-help">부동산을 파는 일이면 매수인의 성명·주소·주민등록번호가 적힌 <b>부동산 매도용 인감증명서</b>가 필요합니다(인감증명법 시행령 제13조). 위임장에는 인감도장을 찍고, 인감증명서와 위임인 신분증 사본을 함께 주세요. 대금은 위임인 명의 계좌로 받도록 적어 두는 것이 안전합니다.</p>' +
            ta('content', '추가로 적을 내용 (선택)', '비워 두면 위 칸으로 위임 내용을 만듭니다.', 2)) +
        '</div>';
    } else if (mk === 'inh') {
      // 12/01 상속예금 위임장: 오지 못하는 상속인이 대표상속인 등에게 상속예금 처리를 맡김(KB·IBK·농협·신한 안내)
      body = '<div class="form-sec"><h2>상속예금 위임 내용</h2>' +
        '<div class="row2">' + lf('decName', '돌아가신 분(피상속인) 성명', '홍판서') + lf('decBirth', '피상속인 생년월일 (선택)', '1940-03-15') + '</div>' +
        '<div class="field"><label>사망일</label><input id="f-decDate" type="date" oninput="Formda.app.onField(\'decDate\', this.value)"></div>' +
        '<div class="row2">' + lf('bankName', '금융기관·지점', '○○은행 ○○지점') + lf('bankAcct', '계좌번호 (선택)', '예: 123-456-789012') + '</div>' +
        '<div class="field"><label>맡길 업무</label><div class="aw-chips small">' +
          multi('inhTasks', 'pay', '지급·해지') + multi('inhTasks', 'docs', '청구서·약정서 서명') + multi('inhTasks', 'rename', '명의변경') + multi('inhTasks', 'cont', '계속거래') + multi('inhTasks', 'cert', '잔액증명·거래내역 발급') + '</div></div>' +
        '<p class="field-help need-text" id="mdWarn" style="display:none"></p>' +
        '<p class="field-help">은행은 보통 위임장에 <b>인감증명서와 일치하는 인감</b>을 찍고 인감증명서를 첨부하거나, 본인서명사실확인서와 같은 서명을 하게 합니다. 이 서류는 <b>3개월 이내 발급분</b>을 요구하는 은행이 많고, <b>사망일 이후에 작성·발급</b>한 것을 요구하는 곳도 있습니다(지역농협·우리은행 안내). 본인서명사실확인서는 발급받을 때 용도(상속예금 지급 위임)와 위임받는 사람 정보를 적어 달라고 하세요. 금융기관에 낼 인감증명서는 온라인으로 발급받을 수 없습니다(인감증명법 시행령 제13조).</p>' +
        '<p class="field-help">은행이 지급청구서·손해담보약정서에 상속인 서명을 받기도 하니 그 권한도 맡기려면 "청구서·약정서 서명"을 켜세요. 오지 못하는 상속인이 여럿이면 각자 한 장씩 만드세요(은행 양식은 한 장에 여러 명이 적기도 합니다). 은행마다 자체 양식·전자위임장이 있으니 미리 지점에 확인하세요. 소액(예: 300만원 이하)은 상속인 한 명이 찾을 수 있게 하는 은행도 있지만, 대리인 신청은 받지 않는 은행도 있습니다.</p>' +
        ta('content', '추가로 적을 내용 (선택)', '비워 두면 위 칸으로 위임 내용을 만듭니다.', 2) +
        '</div>';
    } else if (mk === 'car') {
      body = '<div class="form-sec"><h2>자동차 위임 내용</h2>' +
        '<div class="row2">' + lf('carNo', '자동차등록번호', '12가 3456') + lf('carModel', '차명 (선택)', '쏘나타') + '</div>' +
        lf('carVin', '차대번호 (선택, 신규 등록이면 필수)', 'KMHxxxxxxxxxxxxxx') +
        '<div class="field"><label>맡길 업무</label><div class="aw-chips small">' +
          ['이전등록', '신규등록', '변경등록', '말소등록', '등록증 재발급', '번호판 발급', '저당권 설정·말소'].map(function (t) { return multi('carTasks', t); }).join('') + '</div></div>' +
        '<div class="row2">' + lf('carFrom', '양도인 (이전등록이면)', '홍길동') + lf('carTo', '양수인 (이전등록이면)', '김철수') + '</div>' +
        lf('office', '제출할 등록관청', '예: 서울특별시 차량등록사업소장 / ○○구청장') +
        '<p class="field-help">대리인이 신청할 때는 위임장과 <b>위임한 사람의 신분증 사본</b>을 냅니다(법인은 법인인감증명서, 자동차등록규칙 제33조 등). 매매 이전이면 양도인의 자동차 매도용 인감증명서나 본인서명사실확인서(양수인 인적사항 기재)가 필요합니다. 위임장에 인감도장을 요구하는지는 등록관청마다 다르니 미리 확인하세요.</p>' +
        ta('content', '추가로 적을 내용 (선택)', '비워 두면 위 칸으로 위임 내용을 만듭니다.', 2) +
        '</div>';
    }
    var tail = '<div class="form-sec"><h2>작성·서명</h2>' +
      lf('date', '작성일자', '', 'date') +
      (mk === 're' && !reg ? '<div class="row2">' + lf('period', '위임 기간 (선택)', '2026-12-01 ~ 2026-12-31') + lf('attach', '첨부서류 (선택)', '인감증명서 1부') + '</div>' : '') +
      (mk === 'car' || mk === 'inh' ? lf('attach', '첨부서류 (선택)', mk === 'inh' ? '위임인 인감증명서 1부' : '위임자 신분증 사본 1부') : '') +
      sealField(cfg, corp ? '법인인감 (선택)' : '위임인 인감·도장 (선택)') +
      '</div>';
    var off = mk === 'general'
      ? '<div class="form-sec md-off"><h2>공식 서식이 따로 있는 업무</h2>' +
          '<p class="field-help" style="margin-top:0">아래 업무는 법령이 정한 서식만 받아 폼다 위임장으로는 처리되지 않습니다. 누르면 써야 할 서식을 알려 드립니다.</p>' +
          '<div class="aw-chips small">' + pick('mdOff', 'ingam', '인감증명서 발급') + pick('mdOff', 'jumin', '주민등록 등·초본') + pick('mdOff', 'jeonip', '전입신고') + pick('mdOff', 'med', '병원 진료기록') + '</div>' +
          '<div class="md-off-box" id="mdOffBox" style="display:none"></div>' +
          '<p class="field-help">가족관계증명서·부동산·상속예금·자동차는 위 종류 버튼에서 고르면 그 용도에 맞는 위임장이 만들어집니다.</p>' +
        '</div>'
      : '';
    return off + prSec + agSec + body + tail;
  }
  function certificateForm(cfg) {
    var sealBlock = cfg.showSeal
      ? '<div class="field"><label>도장·서명 이미지 (선택)</label><div class="seal-upload">' +
          '<label class="seal-btn" for="f-seal">이미지 업로드</label>' +
          '<input id="f-seal" type="file" accept="image/*" onchange="Formda.app.onSeal(this)" hidden>' +
          '<button class="seal-clear" type="button" onclick="Formda.app.clearSeal()">제거</button></div>' +
          '<div class="seal-name" id="sealName"></div></div>'
      : '';
    if (cfg.variant === 'award') {
      // 상장 계열: 종류(cfg)마다 라벨·예시·추가 칸이 바뀐다. 디자인은 단순 테두리 3종 + 없음(상장용지 인쇄)
      var L = cfg.labels || {};
      var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
      var titleWord = String(cfg.docTitle || '상장').replace(/\s+/g, '');
      var extra = (cfg.extraRows || []).map(function (r) { return lf(r.k, esc(r.label), esc(root.Formda.calc.sampleText(r.ph || '', new Date())), r.type); }).join('');
      var chip = function (key, val, label) {
        return '<button type="button" data-aw="' + key + '" data-v="' + val + '" onclick="Formda.app.onAw(\'' + key + '\', \'' + val + '\')">' + label + '</button>';
      };
      var num = function (key, label, ph) {
        return '<div class="field"><label>' + label + '</label><input id="f-' + key + '" type="number" step="0.5" inputmode="decimal" placeholder="' + phq(ph) + '" oninput="Formda.app.onAwNum(\'' + key + '\', this.value)"></div>';
      };
      var gradeChips = (cfg.grades || []).map(function (g) { return '<button type="button" onclick="Formda.app.awGrade(\'' + g + '\')">' + g + '</button>'; }).join('');
      var phrases = (cfg.phrases || []).map(function (ph, k) { return '<button type="button" onclick="Formda.app.awPhrase(' + k + ')">' + esc(ph.label) + '</button>'; }).join('');
      return '' +
        '<div class="form-sec"><h2>' + (L.who || '받는 사람') + '</h2>' +
          (cfg.showGrade === false ? '' :
            '<div class="field"><label>등급·상 이름 (선택)</label><input id="f-grade" placeholder="예: 우수상" oninput="Formda.app.onField(\'grade\', this.value)">' +
            (gradeChips ? '<div class="aw-chips small" style="margin-top:8px">' + gradeChips + '</div>' : '') +
            '<p class="field-help">넣으면 실제 상장처럼 <b>왼쪽에 등급, 오른쪽에 소속·성명</b>이 놓입니다. 비우면 이름이 가운데로 갑니다.</p></div>') +
          lf('recipientSub', '소속 (선택)', esc(cfg.subPh || '예: 경영지원팀 과장 / 6학년 3반')) +
          lf('name', '성명', '홍길동') +
          extra +
          '<div class="field"><label>여러 명 한 번에 (선택)</label>' +
            (cfg.showGrade === false
              ? '<textarea id="f-batch" rows="3" placeholder="한 줄에 한 명씩\n홍길동\n김영희 / ' + esc(cfg.batchSubEg || '영업2팀 대리') + '" oninput="Formda.app.onField(\'batch\', this.value)"></textarea>' +
                '<p class="field-help">한 줄에 한 명씩 <b>이름 / 소속</b> 순서로 적습니다(소속은 생략 가능, 생략하면 위 칸 값). 적은 사람 수만큼 한 장씩 만들어져 <b>PDF 한 파일</b>로 저장됩니다. 최대 60명.</p></div>'
              : '<textarea id="f-batch" rows="3" placeholder="한 줄에 한 명씩\n홍길동\n김영희 / 6학년 2반 / 최우수상" oninput="Formda.app.onField(\'batch\', this.value)"></textarea>' +
                '<p class="field-help">한 줄에 한 명씩 <b>이름 / 소속 / 등급</b> 순서로 적습니다(소속·등급은 생략 가능, 생략하면 위 칸 값). 적은 사람 수만큼 한 장씩 만들어져 <b>PDF 한 파일</b>로 저장됩니다. 최대 60명.</p></div>') +
        '</div>' +
        '<div class="form-sec"><h2>' + (L.what || '내용') + '</h2>' +
          '<div class="field"><label>제목</label>' +
            '<input id="f-docTitle" placeholder="' + esc(titleWord) + '" oninput="Formda.app.onField(\'docTitle\', this.value)">' +
            '<p class="field-help">' + (cfg.titleHelp || ('비우면 "' + esc(titleWord) + '"으로 표시됩니다.')) + '</p></div>' +
          '<div class="field"><label>' + (L.body || '본문 문구') + '</label>' +
            (phrases ? '<div class="aw-chips small" style="margin-bottom:8px">' + phrases + '</div>' : '') +
            '<textarea id="f-body" rows="5" placeholder="' + esc(cfg.bodyPh || '위 사람은 ~하여 그 공이 크므로 이 상장을 수여합니다.') + '" oninput="Formda.app.onField(\'body\', this.value)"></textarea>' +
            (cfg.bodyHelp ? '<p class="field-help">' + cfg.bodyHelp + '</p>' : '<p class="field-help">위 버튼을 누르면 예시 문구가 들어갑니다. ○○ 부분을 실제 내용으로 바꾸세요.</p>') + '</div>' +
          '<div class="row2">' + lf('docNo', (L.no || '번호') + ' (선택)', '2026-001') + lf('date', L.date || '날짜', '', 'date') + '</div>' +
        '</div>' +
        '<div class="form-sec"><h2>' + (L.org || '주는 곳') + '</h2>' +
          lf('orgName', '기관·단체명', '폼다 주식회사 / ○○초등학교') +
          '<div class="row2">' + lf('orgTitle', '직위', '대표이사 / 교장') + lf('orgCeo', '성명', '김폼다') + '</div>' +
          sealBlock +
        '</div>' +
        awardOptions();
    }
    if (cfg.variant === 'resignation') {
      // 11/30 종류: 사직서(문장 형식·제목·접수 확인란) / 권고사직서(권고일·권고자·사유·합의 조건·회사 확인)
      var rec = !!cfg.rsRec;
      var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + (label || val) + '</button>'; };
      var REASONS = ['경영 악화', '사업 양도·인수·합병', '사업 일부 폐지·업종 전환', '직제 개편(조직 폐지·축소)', '신기술 도입 등 작업 형태 변화', '인사 적체'];
      var recSec = rec
        ? '<div class="form-sec"><h2>권고 내용</h2>' +
            '<div class="row2">' + lf('recDate', '권고받은 날', '예: 2026년 11월 20일') + lf('recBy', '권고한 사람 (직위·성명)', '예: 인사팀장 김폼다') + '</div>' +
            '<div class="field"><label>권고 사유</label><div class="aw-chips small" style="margin-bottom:8px">' + REASONS.map(function (r) { return pick('recReason', r); }).join('') + '</div>' +
              '<input id="f-recReason" placeholder="직접 입력해도 됩니다" oninput="Formda.app.onField(\'recReason\', this.value)">' +
              '<p class="field-help">회사 사정(경영 악화, 조직 축소, 사업 양도 등)으로 권고받은 퇴직은 실업급여를 받을 수 있는 정당한 이직 사유입니다(고용보험법 시행규칙 별표 2 제5호). 다만 본인의 중대한 잘못 때문에 해고 대신 권고로 그만두면 받지 못합니다(법 제58조).</p></div>' +
            '<div class="field"><label>합의 조건 (선택)</label><textarea id="f-rsTerms" rows="3" placeholder="예: 위로금으로 통상임금 3개월분을 퇴직일에 지급한다. 퇴직금과 남은 연차휴가 수당은 별도로 정산한다." oninput="Formda.app.onField(\'rsTerms\', this.value)"></textarea>' +
              '<p class="field-help">위로금 등을 약속받았다면 금액과 지급일을 적어 두세요. 퇴직금은 법에 따라 따로 받는 돈이라 위로금에 포함시키지 않도록 "별도 정산"을 적어 두는 것이 안전합니다. 회사 확인란을 넣으면 회사가 "위 합의 사항을 이행하겠습니다"에 서명하게 됩니다.</p></div>' +
            '<p class="field-help"><b>실업급여는 회사가 신고한 이직 사유를 바탕으로 고용센터가 판단합니다.</b> 권고사직(경영상 이유)은 상실 사유 코드 23, 개인 사정 자진퇴사는 11입니다. 퇴사 전에 회사가 어떤 사유로 신고하는지 확인하고, 사실과 다르면 고용센터에 확인을 요청하세요. 사실과 다르게 신고하면 부정수급이 됩니다.</p>' +
            '<p class="field-help"><b>이 문서는 회사의 권고를 받아들인다는 문서입니다.</b> 제출하면 합의로 퇴직하는 것이 되어 나중에 해고로 다투기 어려울 수 있으니, 위로금 등 조건에 동의하기 전에는 서명하지 마세요.</p>' +
          '</div>'
        : '';
      var styleSec = rec ? ''
        : '<div class="field"><label>문장 형식</label><div class="aw-chips small">' + pick('rsStyle', 'request', '수리 요청 (기본)') + pick('rsStyle', 'notice', '퇴직 통보') + '</div>' +
            '<p class="field-help">수리 요청형은 회사의 승낙이 전달되기 전에 철회할 여지가 있고, 퇴직 통보형은 회사에 전달되면 회사 동의 없이 철회할 수 없습니다. 다만 법원은 사직서를 원칙적으로 일방적인 퇴직 통고로 보고 문구와 제출 경위를 함께 따지므로, 수리 요청형이라도 철회가 보장되지는 않습니다(대법원 99두8657).</p>' +
            '<p class="field-help" id="rsStyleNote" style="display:none">아래 사직 문구 칸에 직접 쓴 글이 있으면 그 글이 그대로 들어가고 문장 형식은 적용되지 않습니다.</p></div>' +
          '<div class="field"><label>문서 제목</label><div class="aw-chips small">' + pick('rsTitle', '사직서') + pick('rsTitle', '사직원') + pick('rsTitle', '퇴직원') + '</div></div>';
      return '' +
        '<div class="form-sec"><h2>작성자 정보</h2>' +
          '<div class="row2">' + lf('dept', '소속·부서') + lf('position', '직위') + '</div>' +
          '<div class="row2">' + lf('name', '성명') + lf('birth', '생년월일', '1990-05-20') + '</div>' +
          '<div class="row2">' + lf('hireDate', '입사일자', '2018년 3월 1일') + lf('lastDay', rec ? '퇴직일' : '퇴직 희망일', '2026년 7월 31일') + '</div>' +
          '<p class="field-help need-text" id="rsWarn" style="display:none"></p>' +
        '</div>' +
        recSec +
        '<div class="form-sec"><h2>사직 내용</h2>' +
          styleSec +
          '<div class="field"><label>' + (rec ? '사직 문구' : '사직 사유·문구') + '</label>' +
            '<textarea id="f-body" rows="4" placeholder="비워 두면 위 칸 값으로 기본 문장을 만들어 넣습니다. 직접 쓰려면 여기에 적으세요." oninput="Formda.app.onField(\'body\', this.value)"></textarea>' +
            (cfg.bodyHelp ? '<p class="field-help">' + cfg.bodyHelp + '</p>' : '') + '</div>' +
          '<div class="field"><label>인수인계 사항 (선택)</label>' +
            '<textarea id="f-handover" rows="3" placeholder="담당 업무, 후임자, 인수인계 기간 등. 비워 두면 문서에서 이 항목을 뺍니다." oninput="Formda.app.onField(\'handover\', this.value)"></textarea>' +
            (rec ? '<p class="field-help">권고사직서는 합의 사항·회사 확인란과 함께 한 장에 들어가야 해서 인수인계는 두세 줄만 들어갑니다. 길면 인수인계서를 따로 쓰세요.</p>' : '') + '</div>' +
          '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
        '</div>' +
        '<div class="form-sec"><h2>수신·서명</h2>' +
          lf('recipient', '수신', '예: 폼다 주식회사 대표이사') +
          '<div class="field"><label>' + (rec ? '회사 확인란' : '회사 접수 확인란') + '</label><div class="aw-chips small">' + pick('rsAck', 'on', rec ? '회사 확인 서명란 넣기' : '접수 확인란 넣기') + '</div>' +
            '<p class="field-help">' + (rec ? '회사가 퇴직을 권고한 사실을 확인하고 서명하는 칸입니다. 권고사직이었다는 증거가 되므로 받아 두는 것이 좋습니다.' : '회사가 사직서를 받은 날과 확인자를 적는 칸입니다. 제출한 날짜를 남겨 두면 퇴직 효력이 생기는 시점을 두고 다툼을 줄입니다.') + '</p></div>' +
          sealBlock +
        '</div>';
    }
    if (cfg.qnKind) return qnetForm(cfg);   // 12/24 큐넷 제출용 경력증명서(별지 제7호)
    if (cfg.empV2) return employmentForm(cfg, sealBlock);
    // 12/22 퇴직확인서: 제출처가 부르는 이름으로 제목을 고른다
    var rtPick = function (v) { return '<button type="button" data-pick="rtTitle" data-v="' + v + '" onclick="Formda.app.pickVal(\'rtTitle\', \'' + v + '\')">' + v + '</button>'; };
    return '' +
      (cfg.rtKind ? '<div class="form-sec"><h2>문서 제목</h2><div class="field"><div class="aw-chips small">' + rtPick('퇴직확인서') + rtPick('퇴사확인서') + rtPick('퇴사증명서') + '</div>' +
        '<p class="field-help">셋 다 근로기준법 제39조의 사용증명서(퇴직증명서)에 해당하는 같은 서류입니다. 제출처가 부르는 이름에 맞춰 고르세요.</p></div></div>' : '') +
      '<div class="form-sec"><h2>대상자 정보</h2>' +
        '<div class="row2">' + lf('name', '성명') + lf('birth', '생년월일', '1990-05-20') + '</div>' +
        lf('addr', '주소') +
        '<div class="row2">' + lf('dept', '소속·부서') + lf('position', '직위') + '</div>' +
        lf('period', '재직기간', '2018년 3월 1일 ~ 현재') +
        (cfg.extraRows || []).map(function (r) { return lf(r.k, r.label, root.Formda.calc.sampleText(r.ph || '', new Date())) + (r.help ? '<p class="field-help">' + r.help + '</p>' : ''); }).join('') +
      '</div>' +
      '<div class="form-sec"><h2>' + (cfg.rtKind ? '확인 내용' : '증명 내용') + '</h2>' +
        '<div class="field"><label>' + (cfg.rtKind ? '확인 문구' : '증명 문구') + '</label>' +
          '<textarea id="f-body" rows="4" oninput="Formda.app.onField(\'body\', this.value)"></textarea>' +
          (cfg.bodyHelp ? '<p class="field-help">' + cfg.bodyHelp + '</p>' : '') + '</div>' +
        '<div class="row2">' + lf('purpose', '용도', '관공서 제출용') + lf('date', '발급일자', '', 'date') + '</div>' +
        lf('docNo', '발급번호 (선택)', '예: 2026-001') +
      '</div>' +
      '<div class="form-sec"><h2>발급기관</h2>' +
        lf('orgName', '회사명') +
        '<div class="row2">' + lf('orgCeo', '대표자') + lf('orgReg', '사업자등록번호') + '</div>' +
        '<div class="row2">' + lf('orgTel', '연락처') + lf('orgAddr', '주소') + '</div>' +
        sealBlock +
      '</div>';
  }

  // ===== 자기소개서 (cover-letter) =====
  function coverLetterForm(cfg) {
    return '' +
      '<div class="form-sec"><h2>기본 정보</h2>' +
        '<div class="row2">' + lf('name', '이름', '홍길동') + lf('applyTo', '지원 회사·분야 (선택)', '○○회사 마케팅') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>문항</h2>' +
        '<div id="qRows"></div>' +
        '<button class="addrow" id="addQBtn" type="button" onclick="Formda.app.addQ()">+ 문항 추가</button>' +
        '<p class="field-help">문항(예: 성장과정, 지원 동기)과 답변을 입력하면 길이에 따라 자동으로 여러 장에 나눠 담깁니다.</p>' +
      '</div>';
  }
  function qcLabel(b) {
    b = b || '';
    // 코드포인트 기준(글자수 세기 도구와 동일). UTF-16 length는 이모지·일부 한자를 2로 세므로 사용하지 않음.
    var withSpace = Array.from(b).length;
    var noSpace = Array.from(b.replace(/\s/g, '')).length;
    return '공백 포함 ' + withSpace.toLocaleString('ko-KR') + '자 · 제외 ' + noSpace.toLocaleString('ko-KR') + '자';
  }
  function qRows(items) {
    var calc = root.Formda.calc;
    return items.map(function (it, i) {
      return '<div class="q-block">' +
        '<div class="q-row"><input class="q-head" value="' + calc.esc(it.heading || '') + '" placeholder="문항 (예: 지원 동기)" oninput="Formda.app.onQHead(' + i + ', this.value)">' +
        '<button class="del" type="button" onclick="Formda.app.delQ(' + i + ')">×</button></div>' +
        '<textarea class="q-body" rows="5" placeholder="답변을 입력하세요." oninput="Formda.app.onQBody(' + i + ', this.value)">' + calc.esc(it.body || '') + '</textarea>' +
        '<div class="q-count" id="qc-' + i + '">' + qcLabel(it.body) + '</div>' +
        '</div>';
    }).join('');
  }

  // ===== 경력기술서 (career) =====
  function careerForm(cfg) {
    return '' +
      '<div class="form-sec"><h2>기본 정보</h2>' +
        '<div class="row2">' + lf('name', '성명', '홍길동') + lf('contact', '연락처·이메일 (선택)', '010-0000-0000') + '</div>' +
        '<div class="field"><label>경력 요약 (선택)</label>' +
          '<textarea id="f-summary" rows="3" placeholder="경력과 강점을 2~3줄로 요약" oninput="Formda.app.onField(\'summary\', this.value)"></textarea></div>' +
        '<div class="field"><label>핵심 역량 (선택)</label>' +
          '<textarea id="f-skills" rows="4" placeholder="줄마다 하나씩. 예)\n퍼포먼스 마케팅 (검색·디스플레이·SNS 광고)\n데이터 분석 (GA4, SQL, Excel)\n브랜드 캠페인 기획·실행" oninput="Formda.app.onField(\'skills\', this.value)"></textarea>' +
          '<p class="field-help">이직 시 채용 담당자가 가장 먼저 보는 항목입니다. 보유 기술·강점을 줄 단위로 적으세요.</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>경력 사항</h2>' +
        '<div id="expRows"></div>' +
        '<button class="addrow" id="addExpBtn" type="button" onclick="Formda.app.addExp()">+ 경력 추가</button>' +
        '<p class="field-help">회사·기간·직위와 담당 업무·성과를 적으면 길이에 따라 자동으로 여러 장에 나눠 담깁니다.</p>' +
      '</div>';
  }
  // 12/14 내용증명 층간소음 종류. 근거 ~/notes/formda-noise/설계안_1214.txt
  // 소음 종류 = 한국환경공단 「층간소음 발생일지」 예시 7종 + 서울시 공동주택관리규약 준칙 제98조(악기·운동기구·반려동물)
  var DRN = function () { return root.Formda.docRender; };
  var NZ_MAX = 12;   // 기록은 12줄까지(붙임 한 장). 몇 줄부터 붙임인지는 docRender.NZ_BODY
  function nzSection(cfg) {
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var D = DRN(), NZ_TYPE = D.NZ_TYPE, NZ_DONE = D.NZ_DONE, NZ_ASK = D.NZ_ASK, NZ_ASK_SHORT = D.NZ_ASK_SHORT, NZ_BODY = D.NZ_BODY;
    var chips = function (key, list, short) { return '<div class="aw-chips small">' + list.map(function (x) { return multi(key, x[0], short ? short[x[0]] : x[1]); }).join('') + '</div>'; };
    return '' +
      '<div class="form-sec"><h2>층간소음 내용</h2>' +
        lf('subject', '제목', '층간소음 중단 요청') +
        '<div class="field"><label>사실관계</label>' +
          '<textarea id="f-content" rows="6" placeholder="예)\n발신인은 위 주소 802호에 살고 있으며, 수신인 세대는 바로 위층인 902호입니다. 최근 한 달 넘게 밤 10시 이후에도 발걸음 소리가 이어지고 있습니다." oninput="Formda.app.onField(\'content\', this.value)"></textarea>' +
          '<p class="field-help">어디에 사는지, 언제부터 어떤 소리가 나는지, 생활에 어떤 어려움이 있는지를 적습니다. 상대를 탓하는 말보다 <b>사실과 요청</b>을 적는 편이 나중에 조정을 신청할 때도 도움이 됩니다.</p></div>' +
        '<div class="field"><label>소음 종류 (여러 개 고르기)</label>' + chips('nzType', NZ_TYPE) +
          '<p class="field-help">욕실·화장실·다용도실의 급수·배수 소음은 층간소음에서 빠집니다(공동주택 층간소음의 범위와 기준에 관한 규칙 제2조).</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>소음 발생 기록</h2>' +
        '<div id="nzRows"></div>' +
        '<button class="addrow" id="nzAddBtn" type="button" onclick="Formda.app.addNz()">+ 기록 추가</button>' +
        '<p class="field-help">한국환경공단 「층간소음 발생일지」처럼 날짜·시간·소음 종류·지속시간이나 횟수를 적습니다. 적은 시각에 맞춰 주간(06~22시)·야간(22~06시)이 표시됩니다. ' + NZ_MAX + '줄까지 적을 수 있고, ' + (NZ_BODY + 1) + '줄부터는 둘째 장 「붙임」으로 따로 붙습니다. 휴대폰 앱으로 잰 데시벨로 "법적 기준 초과"라고 단정하지 마세요. 기준에 맞는 측정은 층간소음 이웃사이센터(1661-2642) 같은 전문기관이 합니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>그동안 한 조치와 요청</h2>' +
        '<div class="field"><label>그동안 한 조치 (선택, 여러 개)</label>' + chips('nzDone', NZ_DONE) + '</div>' +
        '<div class="field"><label>조치 내용 (선택)</label><textarea id="f-nzDoneNote" rows="2" placeholder="예) 관리사무소에 두 차례 알렸고, 관리사무소가 안내 방송을 했습니다." oninput="Formda.app.onField(\'nzDoneNote\', this.value)"></textarea>' +
          '<p class="field-help">공동주택관리법 제20조는 피해를 입으면 관리주체(관리사무소)에 알리고 소음을 낸 세대에 권고하도록 요청할 수 있다고 정합니다. 언제 누구에게 알렸는지 적어 두면 나중에 공동주택관리 분쟁조정을 신청할 때 내는 교섭경위서의 자료가 됩니다.</p></div>' +
        '<div class="field"><label>요청 사항 (여러 개)</label>' + chips('nzAsk', NZ_ASK, NZ_ASK_SHORT) + '</div>' +
        '<div class="field"><label>그 밖의 요청 (선택, 한 줄에 하나)</label><textarea id="f-nzAskEtc" rows="2" placeholder="예) 아이들이 뛰는 시간에는 놀이 매트 위에서 놀게 해 주시기 바랍니다." oninput="Formda.app.onField(\'nzAskEtc\', this.value)"></textarea></div>' +
        lf('deadline', '회신 기한 (선택)', '', 'date') +
        '<div class="field"><label>유의사항 (선택)</label>' +
          '<textarea id="f-special" rows="3" placeholder="비우면 유의사항 항목이 문서에서 빠집니다." oninput="Formda.app.onField(\'special\', this.value)"></textarea>' +
          '<p class="field-help">예시 문구는 앞으로 이용할 수 있는 절차(층간소음관리위원회·분쟁조정위원회 조정 신청, 이웃사이센터 상담)만 알리고 위협하는 말은 넣지 않았습니다. 협박으로 읽힐 말, 상대 가족·직업 이야기, 욕설은 넣지 마세요. 우체국은 공공의 질서나 선량한 풍속에 반하는 문서를 받지 않습니다(우편법 시행규칙 제46조).</p></div>' +
        '<div class="field"><label>맺음 문구 (선택)</label>' +
          '<input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
        '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
        '<p class="field-help">내용증명은 <b>동일한 내용 3부</b>(발신인 보관용·수신인 발송용·우체국 보관용)를 만들어 우체국 창구에서 등기로 발송합니다. 상대가 원하지 않는데 정당한 이유 없이 반복해서 연락하거나 현관문에 쪽지를 남겨 불안감이나 공포심을 일으키면 스토킹범죄가 될 수 있습니다(스토킹처벌법 제2조, 생활법령정보).</p>' +
      '</div>';
  }
  // 12/21 임대차 내용증명(보증금 반환·월세 미납). 근거 ~/notes/formda-leaseproof/조사요약_1221.md
  function lpTopSection(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var W = DRN().LP_WHAT;
    return '<div class="form-sec"><h2>어떤 통지인가요?</h2>' +
      '<div class="field"><label>보내는 사람</label><div class="aw-chips small">' + pick('lpWho', 'tenant', '세입자(임차인)가 집주인에게') + pick('lpWho', 'landlord', '집주인(임대인)이 세입자에게') + '</div></div>' +
      '<div class="field"><label>무슨 일인가요?</label>' +
        '<div class="aw-chips small" id="lpWhatT">' + W.tenant.map(function (x) { return pick('lpWhat', x[0], x[1]); }).join('') + '</div>' +
        '<div class="aw-chips small" id="lpWhatL">' + W.landlord.map(function (x) { return pick('lpWhat', x[0], x[1]); }).join('') + '</div>' +
        '<p class="field-help" id="lpWhatHelp"></p></div>' +
      '<div class="field"><label>건물</label><div class="aw-chips small">' + pick('lpType', 'home', '주택 (집)') + pick('lpType', 'shop', '상가 (점포)') + '</div>' +
        '<p class="field-help" id="lpTypeHelp"></p></div>' +
    '</div>';
  }
  function lpSection(cfg) {
    var money = function (id, label, ph, help) { return '<div class="field"><label for="f-' + id + '">' + label + '</label><input id="f-' + id + '" inputmode="numeric" placeholder="' + ph + '" oninput="Formda.app.onMoney(\'' + id + '\', this)">' + (help ? '<p class="field-help">' + help + '</p>' : '') + '</div>'; };
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    return '' +
      '<div class="form-sec"><h2>임대차 계약</h2>' +
        lf('lpAddr', '임대한 집(점포) 주소', '예: 서울시 마포구 ○○로 100, 302호') +
        '<div class="row2">' + lf('lpStart', '계약 시작일', '', 'date') + lf('lpEnd', '계약 만료일', '', 'date') + '</div>' +
        '<p class="field-help" id="lpWhen"></p>' +
        '<div class="row2">' + money('lpDep', '보증금 (원)', '50,000,000') + money('lpRent', '월세 (원, 전세면 비움)', '800,000') + '</div>' +
        '<div class="field"><label for="f-lpPayDay">월세 내는 날 (매월 며칠, 선택)</label><input id="f-lpPayDay" inputmode="numeric" maxlength="2" placeholder="25" oninput="Formda.app.onField(\'lpPayDay\', this.value.replace(/[^0-9]/g, \'\'))"></div>' +
      '</div>' +
      '<div class="form-sec" id="lpArrSec"><h2>밀린 월세</h2>' +
        '<div id="lpArrRows"></div>' +
        '<button class="addrow" id="lpArrAdd" type="button" onclick="Formda.app.addLpArr()">+ 밀린 달 추가</button>' +
        '<p class="field-help" id="lpArrHelp"></p>' +
      '</div>' +
      '<div class="form-sec" id="lpDenySec"><h2>갱신 거절 사유</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('lpDenyWhy', 'none', '적지 않음') + '<span id="lpDenyLive">' + pick('lpDenyWhy', 'live', '집주인·가족이 직접 살 예정') + '</span>' + pick('lpDenyWhy', 'arrear', '월세를 크게 밀린 적이 있음') + '</div>' +
        '<p class="field-help" id="lpDenyHelp"></p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>통고 내용</h2>' +
        lf('subject', '제목', '') +
        '<div id="lpMoveBox">' + lf('lpMove', '이사 예정일 (선택)', '', 'date') + '</div>' +
        '<div id="lpDlBox">' + lf('deadline', '기한', '', 'date') + '</div>' +
        '<div id="lpBankBox">' + lf('lpBank', '돌려받을 계좌', '예: 폼다은행 123-456-789012 (예금주 홍길동)') + '</div>' +
        '<p class="field-help" id="lpWarn"></p>' +
        '<div class="field"><label>더 적을 내용 (선택)</label>' +
          '<textarea id="f-content" rows="3" placeholder="예) 새 세입자를 구할 수 있도록 집을 보여 드리는 데 협조하겠습니다." oninput="Formda.app.onField(\'content\', this.value)"></textarea>' +
          '<p class="field-help">계약 내용·요구 사항·근거 조항은 위에서 고른 대로 문서에 자동으로 들어갑니다. 여기에는 덧붙일 사정만 적으세요.</p></div>' +
        '<div class="field"><label>유의사항 (선택)</label>' +
          '<textarea id="f-special" rows="3" placeholder="비우면 유의사항 항목이 문서에서 빠집니다." oninput="Formda.app.onField(\'special\', this.value)"></textarea>' +
          '<p class="field-help">앞으로 밟을 수 있는 절차만 알리고, 협박으로 읽힐 말·욕설은 넣지 마세요. 우체국은 공공의 질서나 선량한 풍속에 반하는 문서를 받지 않습니다(우편법 시행규칙 제46조).</p></div>' +
        '<div class="field"><label>맺음 문구 (선택)</label>' +
          '<input id="f-lead" placeholder="비우면 고른 통지에 맞는 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
        '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
        '<p class="field-help">해지·갱신 거절 통지는 상대에게 <b>도달해야</b> 효력이 생깁니다(민법 제111조). 우체국 창구에서 같은 내용 3부로 내용증명을 보내고 <b>배달증명</b>을 함께 신청하면 받은 날까지 증명됩니다.</p>' +
      '</div>';
  }
  function lpArrRows(items) {
    var calc = root.Formda.calc;
    return items.map(function (it, i) {
      return '<div class="q-row lp-arr-row">' +
        '<input class="q-head" type="month" value="' + calc.esc(it.m || '') + '" aria-label="밀린 달" oninput="Formda.app.onLpArr(' + i + ', \'m\', this)">' +
        '<input class="q-head" inputmode="numeric" value="' + (Number(it.a) ? Number(it.a).toLocaleString('ko-KR') : '') + '" placeholder="미납 금액" aria-label="미납 금액" oninput="Formda.app.onLpArr(' + i + ', \'a\', this)">' +
        '<button class="del" type="button" aria-label="이 달 지우기" onclick="Formda.app.delLpArr(' + i + ')">×</button>' +
      '</div>';
    }).join('');
  }
  function nzLogRows(items) {
    var calc = root.Formda.calc;
    var inp = function (i, f, v, ph, type, cls) { return '<input class="q-head' + (cls ? ' ' + cls : '') + '"' + (type ? ' type="' + type + '"' : '') + ' value="' + calc.esc(v || '') + '" placeholder="' + phq(ph) + '" aria-label="' + phq(ph) + '" oninput="Formda.app.onNz(' + i + ', \'' + f + '\', this.value)">'; };
    return items.map(function (it, i) {
      return '<div class="q-block nz-row">' +
        '<div class="q-row">' + inp(i, 'd', it.d, '날짜', 'date') + inp(i, 't1', it.t1, '시작', 'time', 'nz-t') + inp(i, 't2', it.t2, '끝', 'time', 'nz-t') + '</div>' +
        '<div class="q-row">' + inp(i, 'w', it.w, '소음 종류 (예: 발걸음 소리)') + inp(i, 'n', it.n, '지속시간·횟수 (예: 30분, 5회)') +
          '<button class="del" type="button" aria-label="기록 지우기" onclick="Formda.app.delNz(' + i + ')">×</button></div>' +
        '</div>';
    }).join('');
  }

  function careerExpRows(items) {
    var calc = root.Formda.calc;
    return items.map(function (it, i) {
      return '<div class="q-block">' +
        '<div class="q-row"><input class="q-head" value="' + calc.esc(it.company || '') + '" placeholder="회사명" oninput="Formda.app.onExp(' + i + ', \'company\', this.value)">' +
          '<input class="q-head" value="' + calc.esc(it.period || '') + '" placeholder="근무기간 (예: 2020.03 ~ 2023.02)" oninput="Formda.app.onExp(' + i + ', \'period\', this.value)"></div>' +
        '<div class="q-row"><input class="q-head" value="' + calc.esc(it.role || '') + '" placeholder="직위·담당 (예: 마케팅팀 과장)" oninput="Formda.app.onExp(' + i + ', \'role\', this.value)">' +
          '<button class="del" type="button" onclick="Formda.app.delExp(' + i + ')">×</button></div>' +
        '<textarea class="q-body" rows="5" placeholder="담당 업무와 성과를 구체적으로 적습니다." oninput="Formda.app.onExp(' + i + ', \'body\', this.value)">' + calc.esc(it.body || '') + '</textarea>' +
        '<div class="q-count" id="qc-' + i + '">' + qcLabel(it.body) + '</div>' +
        '</div>';
    }).join('');
  }

  // ===== 명함 (card) =====
  function cardForm(cfg) {
    var colors = ['#1e3a8a', '#4f46e5', '#0d9488', '#b45309', '#e11d48', '#16a34a', '#334155'];
    var swatches = colors.map(function (c) {
      return '<button type="button" class="cd-sw" data-color="' + c + '" style="background:' + c + '" onclick="Formda.app.setCardColor(\'' + c + '\')" aria-label="' + c + '"></button>';
    }).join('');
    return '' +
      '<div class="form-sec"><h2>회사 정보</h2>' +
        lf('company', '회사명', '폼다 주식회사') +
        lf('slogan', '슬로건 (선택)', '입력하면 바로 완성되는 문서') +
        '<div class="field"><label>로고 이미지 (선택)</label><div class="seal-upload">' +
          '<label class="seal-btn" for="f-logo">이미지 업로드</label>' +
          '<input id="f-logo" type="file" accept="image/*" onchange="Formda.app.onLogo(this)" hidden>' +
          '<button class="seal-clear" type="button" onclick="Formda.app.clearLogo()">제거</button></div>' +
          '<div class="seal-name" id="logoName"></div></div>' +
        '<div class="field"><label>카드 색상</label><div class="cd-colors">' + swatches + '</div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>이름·직함</h2>' +
        lf('name', '이름', '홍길동') +
        '<div class="row2">' + lf('position', '직함', '팀장') + lf('dept', '부서 (선택)', '마케팅팀') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>연락처</h2>' +
        '<div class="row2 row2-m1">' + lf('tel', '휴대폰·연락처', '010-1234-5678') + lf('email', '이메일', 'hong@example.com') + '</div>' +
        lf('website', '웹사이트 (선택)', 'www.formda.kr') +
        lf('addr', '주소 (선택)', '서울특별시 강남구 테헤란로 1') +
      '</div>';
  }

  // ===== 가정통신문·안내문 (notice) =====
  function noticeForm(cfg) {
    var sealBlock = cfg.showSeal
      ? '<div class="field"><label>직인 이미지 (선택)</label><div class="seal-upload">' +
          '<label class="seal-btn" for="f-seal">이미지 업로드</label>' +
          '<input id="f-seal" type="file" accept="image/*" onchange="Formda.app.onSeal(this)" hidden>' +
          '<button class="seal-clear" type="button" onclick="Formda.app.clearSeal()">제거</button></div>' +
          '<div class="seal-name" id="sealName"></div></div>'
      : '';
    return '' +
      '<div class="form-sec"><h2>기관 정보</h2>' +
        lf('orgName', '학교·기관명', '○○초등학교') +
        '<div class="row2">' + lf('docNo', '통신문 번호 (선택)', '2026-15') + lf('date', '발행일자', '', 'date') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>안내 내용</h2>' +
        lf('title', '제목', '현장체험학습 안내') +
        '<div class="field"><label>본문</label>' +
          '<textarea id="f-body" rows="9" placeholder="안녕하십니까. ...\n\n1. 일시 :\n2. 장소 :\n3. 대상 :" oninput="Formda.app.onField(\'body\', this.value)"></textarea></div>' +
      '</div>' +
      '<div class="form-sec"><h2>발신·회신</h2>' +
        lf('sender', '발신 (예: ○○초등학교장)', '○○초등학교장') +
        '<div class="field"><label>회신 확인 문구</label>' +
          '<input id="f-reply" placeholder="위 가정통신문 내용을 확인하였습니다." oninput="Formda.app.onField(\'reply\', this.value)"></div>' +
        sealBlock +
      '</div>';
  }

  // ===== 이력서 (resume) 가족 =====
  function resumeForm(cfg) {
    if (cfg.variant === 'alba') return albaResumeForm(cfg);
    if (cfg.enKind) return enResumeForm(cfg);
    return '' +
      '<div class="form-sec"><h2>인적사항</h2>' +
        '<div class="row2">' +
          '<div class="field"><label>성명</label><input id="f-name" oninput="Formda.app.onField(\'name\', this.value)"></div>' +
          '<div class="field"><label>생년월일</label><input id="f-birth" placeholder="1995-03-12" oninput="Formda.app.onField(\'birth\', this.value)"></div>' +
        '</div>' +
        '<div class="row2">' +
          '<div class="field"><label>연락처</label><input id="f-tel" placeholder="010-0000-0000" oninput="Formda.app.onField(\'tel\', this.value)"></div>' +
          '<div class="field"><label>이메일</label><input id="f-email" oninput="Formda.app.onField(\'email\', this.value)"></div>' +
        '</div>' +
        '<div class="field"><label>주소</label><input id="f-addr" oninput="Formda.app.onField(\'addr\', this.value)"></div>' +
        '<div class="field"><label>증명사진 (선택)</label>' +
          '<div class="seal-upload"><label class="seal-btn" for="f-photo">이미지 업로드</label>' +
            '<input id="f-photo" type="file" accept="image/*" onchange="Formda.app.onPhoto(this)" hidden>' +
            '<button class="seal-clear" type="button" onclick="Formda.app.clearPhoto()">제거</button></div>' +
          '<div class="seal-name" id="photoName"></div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>학력사항</h2>' +
        '<table class="items"><colgroup><col style="width:30%"><col style="width:28%"><col style="width:24%"><col style="width:13%"><col style="width:30px"></colgroup>' +
          '<thead><tr><th>재학기간</th><th>학교명</th><th>전공·학위</th><th>졸업</th><th></th></tr></thead><tbody id="eduRows"></tbody></table>' +
        '<button class="addrow" id="addEduBtn" type="button" onclick="Formda.app.addEdu()">+ 학력 추가</button></div>' +
      '<div class="form-sec"><h2>경력사항</h2>' +
        '<table class="items"><colgroup><col style="width:26%"><col style="width:24%"><col style="width:22%"><col style="width:23%"><col style="width:30px"></colgroup>' +
          '<thead><tr><th>근무기간</th><th>회사명</th><th>직위·부서</th><th>담당업무</th><th></th></tr></thead><tbody id="careerRows"></tbody></table>' +
        '<button class="addrow" id="addCareerBtn" type="button" onclick="Formda.app.addCareer()">+ 경력 추가</button></div>' +
      '<div class="form-sec"><h2>자격·기타</h2>' +
        '<div class="field"><textarea id="f-etc" rows="3" placeholder="자격증, 어학, 수상 경력 등" oninput="Formda.app.onField(\'etc\', this.value)"></textarea></div>' +
        '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
      '</div>';
  }

  // 12/10 영문 이력서(resume 종류 en). 근거 ~/notes/formda-enresume/(설계안_1210.txt, SOURCES.txt)
  // 사진·생년월일 칸 없음(EEOC·영국 NCS·호주 ASIC), 이름이 맨 위, 경력은 회사·도시·직위·기간·업무 줄(동사로 시작)
  function enResumeForm(cfg) {
    function ef(id, label, ph, type) {
      return '<div class="field"><label for="f-' + id + '">' + label + '</label><input id="f-' + id + '"' + (type ? ' type="' + type + '"' : '') + ' placeholder="' + (ph || '') +
        '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>';
    }
    return '' +
      '<p class="field-help need-text" id="enHangul" style="display:none"></p>' +
      '<div class="form-sec"><h2>이름·연락처</h2>' +
        ef('enName', '영문 이름 (여권과 같게)', 'Gildong Hong') +
        '<p class="field-help">여권이 있으면 여권에 적힌 표기 그대로 씁니다. 여권이 없다면 <a href="/tools/name-roman.html" target="_blank" rel="noopener">영문이름 변환</a>에서 표기를 확인하세요.</p>' +
        '<div class="row2 row2-m1">' + ef('enLoc', '사는 곳 (도시, 나라)', 'Seoul, South Korea') + ef('enTel', '전화', '+82 10-1234-5678') + '</div>' +
        '<div class="row2 row2-m1">' + ef('email', '이메일', 'gildong.hong@example.com') + ef('enLink', 'LinkedIn·포트폴리오 주소 (선택)', 'linkedin.com/in/gildonghong') + '</div>' +
        '<p class="field-help">해외 회사에는 국가번호를 붙여 <b>+82 10-1234-5678</b>처럼 적습니다. 주소는 도시와 나라만 적어도 됩니다. 전체 주소가 필요하면 <a href="/tools/address-roman.html" target="_blank" rel="noopener">주소 영문 변환</a>을 쓰세요. 사진·생년월일·성별·결혼 여부는 회사가 요구하지 않으면 넣지 않습니다(아래 설명 참고).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>요약 (선택)</h2>' +
        '<div class="field"><textarea id="f-enSummary" rows="3" placeholder="예) Marketing analyst with 5 years of experience in performance advertising and data analysis." oninput="Formda.app.onField(\'enSummary\', this.value)"></textarea></div>' +
        '<p class="field-help">경력이 있으면 2~3줄로 강점을 요약합니다. 신입이면 비워 두어도 됩니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>경력 (Experience)</h2>' +
        '<div id="enExpRows"></div>' +
        '<button class="addrow" id="addEnExpBtn" type="button" onclick="Formda.app.addEnExp()">+ 경력 추가</button>' +
        '<p class="field-help"><b>최근 경력부터</b> 적습니다. 업무는 한 줄에 하나씩, <b>동사로 시작</b>해 숫자로 성과를 적습니다(예: Increased sales by 20%). 지난 직장은 과거형, 지금 다니는 곳은 현재형으로 씁니다. 기간은 연·월을 고르면 "Mar 2022 – Present"처럼 바뀝니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>학력 (Education)</h2>' +
        '<div id="enEduRows"></div>' +
        '<button class="addrow" id="addEnEduBtn" type="button" onclick="Formda.app.addEnEdu()">+ 학력 추가</button>' +
        '<label class="ec-chk en-chk"><input type="checkbox" id="f-enEduFirst" onchange="Formda.app.onCheck(\'enEduFirst\', this.checked)"><span>학력을 경력보다 먼저 (학생·신입)</span></label>' +
      '</div>' +
      '<div class="form-sec"><h2>기술·자격 (Skills)</h2>' +
        ef('enLang', '언어', 'Korean (Native), English (Fluent)') +
        ef('enCert', '자격·시험 (선택)', 'TOEIC 900 (2025), Google Analytics Certification (2024)') +
        ef('enComp', '컴퓨터·도구 (선택)', 'Excel, SQL, Google Analytics 4, Figma') +
        '<label class="ec-chk en-chk"><input type="checkbox" id="f-enRef" onchange="Formda.app.onCheck(\'enRef\', this.checked)"><span>맨 아래에 "References available upon request" 넣기 (영국식)</span></label>' +
        '<p class="field-help" id="enPages"></p>' +
      '</div>';
  }
  function enExpRows(items) {
    var calc = root.Formda.calc;
    var inp = function (i, f, v, ph, type) { return '<input class="q-head"' + (type ? ' type="' + type + '"' : '') + ' value="' + calc.esc(v || '') + '" placeholder="' + phq(ph) + '" aria-label="' + phq(ph) + '" oninput="Formda.app.onEnRow(\'enExp\', ' + i + ', \'' + f + '\', this.value)">'; };
    return items.map(function (it, i) {
      return '<div class="q-block">' +
        '<div class="q-row">' + inp(i, 'company', it.company, '회사 (예: Formda Inc.)') + inp(i, 'loc', it.loc, '도시, 나라 (예: Seoul, South Korea)') + '</div>' +
        '<div class="q-row">' + inp(i, 'title', it.title, '직위 (예: Marketing Analyst)') + '<button class="del" type="button" onclick="Formda.app.delEnRow(\'enExp\', ' + i + ')" aria-label="경력 지우기">×</button></div>' +
        '<div class="q-row en-dates">' + inp(i, 'start', it.start, '시작 연·월 (2022-03)', 'month') + '<span>~</span>' + inp(i, 'end', it.cur ? '' : it.end, it.cur ? 'Present' : '끝 연·월 (2024-06)', 'month').replace('<input', it.cur ? '<input disabled' : '<input') +
          '<label class="ec-chk"><input type="checkbox"' + (it.cur ? ' checked' : '') + ' onchange="Formda.app.onEnRow(\'enExp\', ' + i + ', \'cur\', this.checked)"><span>지금 다님</span></label></div>' +
        '<textarea class="q-body" rows="4" placeholder="한 줄에 하나씩, 동사로 시작. 예)\nManaged search ads with a monthly budget of $50,000\nIncreased conversion rate by 18% through A/B testing" aria-label="업무·성과" oninput="Formda.app.onEnRow(\'enExp\', ' + i + ', \'bullets\', this.value)">' + calc.esc(it.bullets || '') + '</textarea>' +
        '</div>';
    }).join('');
  }
  function enEduRows(items) {
    var calc = root.Formda.calc;
    var inp = function (i, f, v, ph, type) { return '<input class="q-head"' + (type ? ' type="' + type + '"' : '') + ' value="' + calc.esc(v || '') + '" placeholder="' + phq(ph) + '" aria-label="' + phq(ph) + '" oninput="Formda.app.onEnRow(\'enEdu\', ' + i + ', \'' + f + '\', this.value)">'; };
    return items.map(function (it, i) {
      return '<div class="q-block">' +
        '<div class="q-row">' + inp(i, 'school', it.school, '학교 (예: Formda University)') + inp(i, 'loc', it.loc, '도시, 나라') + '</div>' +
        '<div class="q-row">' + inp(i, 'degree', it.degree, '학위·전공 (예: B.A. in Business Administration)') + '<button class="del" type="button" onclick="Formda.app.delEnRow(\'enEdu\', ' + i + ')" aria-label="학력 지우기">×</button></div>' +
        '<div class="q-row en-dates">' + inp(i, 'end', it.end, '졸업(예정) 연·월 (2018-02)', 'month') + inp(i, 'note', it.note, '선택: GPA·수상 (예: GPA 3.8/4.5)') + '</div>' +
        '</div>';
    }).join('');
  }

  // 알바 이력서 (resume 가족 variant 'alba') - 희망 근무 조건·자기소개 칸이 추가되고 경력은 아르바이트 경력 기준
  function albaResumeForm(cfg) {
    var first = !!cfg.firstKind;
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    function af(id, label, ph) {
      return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" placeholder="' + (ph || '') +
        '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>';
    }
    return '' +
      '<div class="form-sec"><h2>인적사항</h2>' +
        '<div class="row2">' + af('name', '성명') + af('birth', '생년월일', '2004-05-21') + '</div>' +
        '<p class="field-help" id="albaAgeHelp" style="display:none;margin:-4px 0 14px"></p>' +
        '<div class="row2 row2-m1">' + af('tel', '연락처', '010-0000-0000') + af('email', '이메일 (선택)') + '</div>' +
        af('addr', '거주지', '예: 서울 마포구 합정동 (동까지만 적어도 됩니다)') +
        '<div class="field"><label>사진 (선택)</label>' +
          '<div class="seal-upload"><label class="seal-btn" for="f-photo">이미지 업로드</label>' +
            '<input id="f-photo" type="file" accept="image/*" onchange="Formda.app.onPhoto(this)" hidden>' +
            '<button class="seal-clear" type="button" onclick="Formda.app.clearPhoto()">제거</button></div>' +
          '<div class="seal-name" id="photoName"></div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>희망 근무 조건</h2>' +
        af('applyPart', '지원 업무·매장', '예: 카페 홀·음료 제조 / 합정점') +
        '<div class="row2 row2-m1">' + af('availDays', '근무 가능 요일', '예: 월·수·금, 주말 가능') + af('availTime', '근무 가능 시간', '예: 평일 18:00~22:00') + '</div>' +
        '<div class="row2 row2-m1">' + af('availStart', '근무 시작 가능일', '예: 즉시 가능 / 12월 1일부터') + af('availPeriod', '희망 근무 기간', '예: 6개월 이상') + '</div>' +
        '<p class="field-help">사장님이 가장 먼저 보는 칸입니다. "협의 가능"보다 <b>요일과 시간을 숫자로</b> 적으면 연락 받을 확률이 높아집니다.</p>' +
        '<p class="field-help need-warn" id="albaNightWarn" style="display:none;color:#b91c1c"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>학력사항</h2>' +
        '<table class="items"><colgroup><col style="width:30%"><col style="width:28%"><col style="width:24%"><col style="width:13%"><col style="width:30px"></colgroup>' +
          '<thead><tr><th>기간</th><th>학교명</th><th>전공·학년</th><th>상태</th><th></th></tr></thead><tbody id="eduRows"></tbody></table>' +
        '<button class="addrow" id="addEduBtn" type="button" onclick="Formda.app.addEdu()">+ 학력 추가</button>' +
        '<p class="field-help">상태 칸에는 재학·휴학·졸업 중 하나를 적습니다.</p></div>' +
      (first
        // 첫 알바(경력 없음, 12/09 사용자 요청): 경력 표 대신 학교·봉사 등 경험 칸(선택), 자기소개는 세 칸으로 크게
        ? '<div class="form-sec"><h2>경험·활동 (선택)</h2>' +
            '<table class="items"><colgroup><col style="width:28%"><col style="width:30%"><col style="width:37%"><col style="width:30px"></colgroup>' +
              '<thead><tr><th>기간</th><th>활동</th><th>맡은 일</th><th></th></tr></thead><tbody id="actRows"></tbody></table>' +
            '<button class="addrow" id="addActBtn" type="button" onclick="Formda.app.addAct()">+ 활동 추가</button>' +
            '<p class="field-help">알바 경력이 없으면 문서에는 "첫 아르바이트"로 한 줄만 들어갑니다. 동아리·학급 임원·봉사·가게 일 돕기처럼 <b>사람을 대하거나 정리·계산을 해 본 일</b>을 적으면 좋습니다. 없으면 비워 두세요.</p></div>'
        : '<div class="form-sec"><h2>아르바이트 경력</h2>' +
            '<table class="items"><colgroup><col style="width:26%"><col style="width:24%"><col style="width:22%"><col style="width:23%"><col style="width:30px"></colgroup>' +
              '<thead><tr><th>근무기간</th><th>근무지</th><th>담당업무</th><th>근무형태</th><th></th></tr></thead><tbody id="careerRows"></tbody></table>' +
            '<button class="addrow" id="addCareerBtn" type="button" onclick="Formda.app.addCareer()">+ 경력 추가</button>' +
            '<p class="field-help">근무형태에는 "주 3일 · 4시간"처럼 일한 요일·시간을 적습니다. 경력이 없으면 위 <b>첫 알바 (경력 없음)</b>을 고르세요.</p></div>') +
      '<div class="form-sec"><h2>보건증·자격</h2>' +
        '<div class="field"><textarea id="f-etc" rows="2" placeholder="예: 보건증 있음 (2026.10 발급) / 바리스타 2급 (줄을 바꾸면 · 로 이어 한 줄에 표시됩니다)" oninput="Formda.app.onField(\'etc\', this.value)"></textarea></div>' +
        (first ? '<div class="field"><label>부모님 동의 (18세 미만이면)</label><div class="aw-chips small">' + pick('fiParent', 'on', '부모님 동의서·가족관계증명서 준비됨') + '</div></div>' : '') +
      '</div>' +
      (first
        ? '<div class="form-sec"><h2>자기소개</h2>' +
            '<p class="field-help" style="margin-top:0">경력이 없으면 이 칸으로 나를 보여 줘야 합니다. 칸마다 한두 줄이면 충분하고, "열심히"보다 거리·기간·출결처럼 확인할 수 있는 사실을 적으세요.</p>' +
            '<div class="field"><label>지원 동기</label><textarea id="f-fiMotive" rows="3" placeholder="예: 대학 입학 전까지 일할 곳을 찾고 있고, 집에서 걸어서 5분 거리입니다." oninput="Formda.app.onField(\'fiMotive\', this.value)"></textarea></div>' +
            '<div class="field"><label>나의 장점</label><textarea id="f-fiStrength" rows="3" placeholder="예: 3년 동안 지각·결석이 없습니다. 도서부에서 대출·반납 정리를 맡았습니다." oninput="Formda.app.onField(\'fiStrength\', this.value)"></textarea></div>' +
            '<div class="field"><label>근무 약속</label><textarea id="f-fiPromise" rows="3" placeholder="예: 처음 하는 일이라 메모하며 배우고, 정한 기간까지 빠지지 않고 일하겠습니다." oninput="Formda.app.onField(\'fiPromise\', this.value)"></textarea></div>' +
            '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '</div>'
        : '<div class="form-sec"><h2>자기소개</h2>' +
            '<div class="field"><textarea id="f-selfIntro" rows="4" placeholder="3~5줄이면 충분합니다. 성실함을 보여 줄 경험, 출퇴근 거리, 오래 일할 수 있는 이유를 적어 보세요." oninput="Formda.app.onField(\'selfIntro\', this.value)"></textarea></div>' +
            '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '</div>');
  }

  function rowsBuilder(list, fields, handler) {
    var calc = root.Formda.calc;
    return list.map(function (it, i) {
      var tds = fields.map(function (f) {
        return '<td><input value="' + calc.esc(it[f] || '') + '" oninput="Formda.app.' + handler + '(' + i + ', \'' + f + '\', this.value, this)"></td>';
      }).join('');
      return '<tr>' + tds + '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.' +
        (handler === 'onEdu' ? 'delEdu' : handler === 'onAct' ? 'delAct' : 'delCareer') + '(' + i + ')">×</button></td></tr>';
    }).join('');
  }
  function eduRows(list) { return rowsBuilder(list, ['period', 'school', 'major', 'status'], 'onEdu'); }
  function careerRows(list) { return rowsBuilder(list, ['period', 'company', 'role', 'task'], 'onCareer'); }
  function actRows(list) { return rowsBuilder(list, ['period', 'act', 'role'], 'onAct'); }

  function sealField(cfg, label) {
    if (!cfg.showSeal) return '';
    return '<div class="field"><label>' + (label || '도장·서명 이미지 (선택)') + '</label><div class="seal-upload">' +
      '<label class="seal-btn" for="f-seal">이미지 업로드</label>' +
      '<input id="f-seal" type="file" accept="image/*" onchange="Formda.app.onSeal(this)" hidden>' +
      '<button class="seal-clear" type="button" onclick="Formda.app.clearSeal()">제거</button></div>' +
      '<div class="seal-name" id="sealName"></div></div>';
  }
  // 12/02 합의서 종류: 협의이혼 재산분할·위자료. 조항은 공증서식규칙 별지 제30호(협의이혼 계약공정증서) 순서.
  // 당사자 = 서식 제1조 "부(갑)·처(을)", 주민번호는 선택(공정증서 기재사항은 주소·직업·성명·나이, 공증인법 35조)
  function divorceForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var party = function (p, title, ex) {
      return '<div class="form-sec"><h2>' + title + '</h2>' +
        '<div class="row2">' + lf(p + 'Name', '성명', ex[0]) + lf(p + 'Birth', '생년월일', ex[1], 'date') + '</div>' +
        lf(p + 'Addr', '주소', '서울시 ...') +
        '<div class="row2">' + lf(p + 'Tel', '연락처', '010-0000-0000') + lf(p + 'Id', '주민등록번호 (선택)', ex[2]) + '</div>' +
        (p === 'ag' ? sealField(cfg, '을 인감·도장 (선택)') : '') +
      '</div>';
    };
    var row = function (n) {
      return '<tr><td><input id="f-dvP' + n + '" placeholder="' + (n === 1 ? '예: ○○시 ○○로 12 아파트' : '') + '" oninput="Formda.app.onField(\'dvP' + n + '\', this.value)"></td>' +
        '<td><select id="f-dvP' + n + 'To" onchange="Formda.app.onField(\'dvP' + n + 'To\', this.value)"><option value="A">갑</option><option value="B">을</option></select></td>' +
        '<td><input id="f-dvP' + n + 'Due" type="date" oninput="Formda.app.onField(\'dvP' + n + 'Due\', this.value)"></td></tr>';
    };
    var money = function (id, label, ph) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" inputmode="numeric" placeholder="' + phq(ph) + '" oninput="Formda.app.onMoney(\'' + id + '\', this)"></div>'; };
    var who = function (key) { return '<div class="aw-chips small">' + pick(key, 'A', '갑(남편)이 줌') + pick(key, 'B', '을(아내)이 줌') + '</div>'; };
    return '' +
      party('pr', '남편 (갑)', ['김민수', '1984-03-15', '840315-1******']) +
      party('ag', '아내 (을)', ['이지은', '1986-07-22', '860722-2******']) +
      '<p class="field-help dv-idhelp">주민등록번호는 비워 두어도 됩니다. 넣으면 문서에 생년월일 대신 들어갑니다. 공증(공정증서)에는 주소·직업·성명·나이가 적히고, 부동산 이전등기 신청서에는 주민등록번호를 따로 적습니다.</p>' +
      '<div class="form-sec"><h2>자녀</h2>' +
        '<div class="aw-chips small">' + pick('dvChild', 'on', '미성년 자녀 있음 (임신 중 포함)') + '</div>' +
        '<p class="field-help">자녀가 있으면 친권자·양육자·양육비·면접교섭은 이 합의서가 아니라 가정법원에 내는 <b>「자의 양육과 친권자결정에 관한 협의서」</b>로 정합니다(민법 제836조의2). 이 칸을 켜면 그 협의서를 따른다는 조항만 들어갑니다. 양육비는 법원 협의서로 정해야 양육비부담조서가 만들어져 바로 강제집행할 수 있습니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>재산분할</h2>' +
        '<div class="field"><label>나누는 재산 (받는 사람·넘겨줄 기한)</label>' +
          '<table class="items dv-props"><colgroup><col style="width:52%"><col style="width:20%"><col style="width:28%"></colgroup><thead><tr><th>재산 (주소·계좌·차량번호)</th><th>받는 사람</th><th>넘겨줄 기한</th></tr></thead><tbody>' +
            row(1) + row(2) + row(3) + row(4) + row(5) +
          '</tbody></table>' +
          '<p class="field-help">부동산은 등기부의 주소대로, 예금은 은행·명의, 차량은 차량번호로 적어 어떤 재산인지 분명하게 하세요. 빈 줄은 문서에 나오지 않습니다. 합의가 안 되어 가정법원에 재산분할을 청구할 때는 <b>이혼한 날부터 2년</b> 안에 해야 합니다(민법 제839조의2 제3항).</p></div>' +
        '<div class="row2">' + money('dvSplitAmt', '재산분할금 (원, 선택)', '예: 50,000,000') + lf('dvSplitDue', '재산분할금 지급 기한', '', 'date') + '</div>' +
        '<div class="field"><label>재산분할금 주는 사람</label>' + who('dvSplitPayer') + '</div>' +
        '<p class="field-help">재산을 넘기는 대신 돈으로 정산할 때 씁니다. 대출이 남은 재산은 누가 갚을지 특약에 적으세요. 은행이 승낙하지 않으면 대출 채무자를 바꾼 것을 은행에 주장할 수 없습니다(민법 제454조).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>위자료</h2>' +
        '<div class="row2">' + money('dvAliAmt', '위자료 (원, 선택)', '예: 30,000,000') + '<div class="field"><label>위자료 주는 사람</label>' + who('dvAliPayer') + '</div></div>' +
        '<div class="field"><label>주는 방식</label><div class="aw-chips small">' + pick('dvAliPay', 'lump', '한 번에') + pick('dvAliPay', 'install', '매달 나눠서') + '</div></div>' +
        '<div class="row2">' + lf('dvAliDue', '지급 기한 (나눠 주면 첫 지급일)', '', 'date') + '<div class="field" id="dvAliCntBox"><label>나눠 주는 횟수</label><input id="f-dvAliCnt" type="number" min="2" max="120" inputmode="numeric" placeholder="2~120" oninput="Formda.app.onField(\'dvAliCnt\', this.value)"></div></div>' +
        '<p class="field-help" id="dvAliCntHelp">나눠 주는 횟수는 2~120회로 적으세요. 2회 이상 연속해서 밀리면 남은 돈을 한꺼번에 청구할 수 있다는 조항이 함께 들어갑니다.</p>' +
        '<p class="field-help">위자료 금액이 없으면 위자료 조항은 빠집니다. 부동산을 위자료로 넘기면 넘기는 사람에게 <b>양도소득세</b>가 붙을 수 있습니다. 재산분할로 넘기는 것과 세금이 다르니 명목을 정확히 적으세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>연금 분할</h2>' +
        '<div class="aw-chips small">' + pick('dvPen', 'split', '분할 비율 정하기') + pick('dvPen', 'none', '서로 나누지 않기') + '</div>' +
        '<div id="dvPenBox" class="dv-gap">' +
          '<div class="field"><label>연금 종류</label><div class="aw-chips small">' + pick('dvPenType', 'nps', '국민연금') + pick('dvPenType', 'gep', '공무원연금') + pick('dvPenType', 'tp', '사학연금') + pick('dvPenType', 'mil', '군인연금') + '</div></div>' +
          '<div class="row2" id="dvPenSplit"><div class="field"><label>누구의 연금을 나누나요</label><div class="aw-chips small">' + pick('dvPenHolder', 'A', '갑') + pick('dvPenHolder', 'B', '을') + pick('dvPenHolder', 'both', '둘 다') + '</div></div>' +
            lf('dvPenRate', '상대방에게 나눠 줄 비율 (%)', '예: 40') + '</div>' +
        '</div>' +
        '<p class="field-help">고르지 않으면 연금 조항은 빠지고, 혼인기간이 5년 이상이고 상대가 연금을 받는 등 요건을 갖추면 법에서 정한 대로 혼인기간 몫을 <b>반씩</b> 나눕니다. 비율을 따로 정하면 공단이 알아보도록 "국민연금·노령연금·분할연금"처럼 연금 이름을 분명히 적어야 합니다(국민연금공단 안내). 국민연금은 <b>분할연금을 청구한 날부터 90일 안에</b>(청구한 뒤에 합의했다면 합의한 날부터 90일 안에) 공단에 한 번만 신고할 수 있고, 상대방 인감증명서나 공증 서류를 함께 냅니다. 공단은 이혼 과정에서 미리 신고해 두기를 권합니다. 분할연금 청구 기한은 국민·군인연금 5년, 공무원·사학연금 3년입니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>지급 방법과 추가 조항</h2>' +
        '<div class="row2">' + lf('dvPayMethod', '돈 주는 방법', '받을 사람 명의 계좌로 이체') + lf('dvDelay', '지연손해금 (연 %, 선택)', '예: 12') + '</div>' +
        '<p class="field-help">지연손해금을 정하지 않으면 늦어진 돈에는 민법에서 정한 <b>연 5%</b>가 붙습니다. 너무 높게 정하면 법원이 줄일 수 있습니다(민법 제398조).</p>' +
        '<div class="field dv-gap"><label>추가 조항</label><div class="aw-chips small">' + pick('dvExec', 'on', '강제집행 승낙 조항') + pick('dvNoInterf', 'on', '서로 간섭하지 않기 조항') + '</div>' +
          '<p class="field-help"><b>강제집행 승낙</b>: 공증사무소에서 공정증서로 만들면 돈을 안 줄 때 소송 없이 강제집행할 수 있습니다(민사집행법 제56조). 사인끼리 쓴 합의서만으로는 강제집행이 되지 않고, 공정증서로도 <b>소유권이전등기는 강제할 수 없습니다</b>. <b>서로 간섭하지 않기</b>를 넣어도 자녀 양육비·면접교섭과 이 합의서에 적은 돈은 청구할 수 있다는 단서가 함께 붙습니다.</p></div>' +
        '<div class="field"><label>특약사항 (선택)</label>' +
          '<textarea id="f-special" rows="3" placeholder="예) 재산분할로 을이 받는 아파트의 대출금은 을이 갚는다." oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
        '<div class="field"><label>맺음 문구 (선택)</label>' +
          '<input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
        '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
        '<p class="field-help">이 합의는 <b>협의이혼이 이루어질 때만</b> 효력이 있다는 조항이 자동으로 들어갑니다. 협의이혼이 안 되고 재판(조정·화해 포함)으로 이혼하면 재산분할 합의는 효력이 생기지 않는다는 판례가 있습니다(대법원 2001다14061). 넘겨줄 기한과 지급 기한은 이혼 신고 예정일 뒤로 잡으세요. 부동산 이전등기에는 이 합의서에 <b>검인</b>을 받아 혼인관계증명서·인감증명서와 함께 냅니다.</p>' +
      '</div>';
  }
  // 12/03 처벌불원서·고소취하서(고소취소장). 칸 구성 = 경찰 고소취소장·법원 고소취하서 + 미성년 법정대리인 확인·대리 제출
  function nonprosForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var ta = function (id, label, rows, ph, help) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + rows + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea>' + (help ? '<p class="field-help">' + help + '</p>' : '') + '</div>'; };
    var wd = cfg.npKind === 'withdraw', vcT = wd ? '고소인 (작성자)' : '피해자 (작성자)';
    var crimes = ['폭행', '협박', '명예훼손', '모욕', '교통사고', '임금체불', '상해', '사기'];
    return '' +
      '<div class="form-sec"><h2>어디에 내나요</h2>' +
        '<div class="aw-chips small">' + pick('npTo', 'police', '경찰서 (수사 중)') + pick('npTo', 'spo', '공소청 (송치 후)') + pick('npTo', 'court', '법원 (재판 중)') + '</div>' +
        '<p class="field-help" id="npToHelp"></p>' +
        '<div class="row2">' + lf('npAgency', '기관 이름', '서울○○경찰서') + '<div class="field"><label id="npDeptLabel">담당 부서·수사관 (선택)</label><input id="f-npDept" placeholder="수사과 ○○팀 / 수사관 ○○○" oninput="Formda.app.onField(\'npDept\', this.value)"></div></div>' +
        '<div class="field"><label id="npCaseLabel">접수번호 (선택)</label><input id="f-npCaseNo" placeholder="2026-012345" oninput="Formda.app.onField(\'npCaseNo\', this.value)"><p class="field-help" id="npCaseHelp"></p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>사건</h2>' +
        '<div class="field"><label>죄명</label><input id="f-npCrime" placeholder="예: 폭행" oninput="Formda.app.onField(\'npCrime\', this.value)">' +
          '<div class="aw-chips small" style="margin-top:8px">' + crimes.map(function (c) { return pick('npCrime', c, c); }).join('') + '</div>' +
          '<div class="np-guide" id="npGuideBox" style="display:none"></div></div>' +
        lf('npIncident', '사건 개요 (선택)', '2026. 11. 2. 23:00경 ○○구 ○○로 앞 노상') +
      '</div>' +
      '<div class="form-sec"><h2>' + vcT + '</h2>' +
        '<div class="row2">' + lf('vcName', '성명', '김민지') + lf('vcBirth', '생년월일', '', 'date') + '</div>' +
        lf('vcAddr', '주소', '서울시 ...') +
        lf('vcTel', '연락처', '010-0000-0000') +
        sealField(cfg, '도장·서명 이미지 (선택)') +
        '<div class="aw-chips small">' + pick('npMinor', 'on', '피해자가 미성년자예요') + '</div>' +
        '<div id="npMinorBox" style="display:none">' +
          '<div class="row2">' + lf('mrName', '법정대리인 성명', '김정수') + lf('mrRel', '피해자와의 관계', '부 / 모') + '</div>' +
          lf('mrTel', '법정대리인 연락처 (선택)', '010-0000-0000') +
        '</div>' +
        '<p class="field-help">반의사불벌죄(폭행 등)에서 처벌을 원하지 않는다는 결정은 <b>피해자 본인</b>이 해야 하고, 법정대리인이 한 의사표시를 피해자 본인의 뜻으로 볼 수는 없습니다(대법원 2021도11126 전원합의체). 뜻을 이해할 수 있는 미성년자는 법정대리인 동의 없이 직접 쓸 수 있으니(대법원 2009도6058) 아이가 직접 서명하고, 법정대리인 확인란은 함께 확인했다는 표시로 씁니다. 친고죄(모욕 등)의 고소 취소는 대리인이 할 수 있습니다(형사소송법 제236조).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>상대방 (피의자·피고인)</h2>' +
        lf('ofName', '성명', '이준호') +
        '<div class="row2">' + lf('ofBirth', '생년월일 (선택)', '', 'date') + lf('ofAddr', '주소 (선택)', '모르면 비워 두세요') + '</div>' +
        '<p class="field-help">상대가 여러 명이면 처벌을 원하지 않는 사람의 이름을 모두 적으세요. 반의사불벌죄(폭행 등)는 처벌을 원하지 않는다고 밝힌 사람에게만 효력이 있고(대법원 93도1689), 친고죄(모욕 등)의 고소 취소는 다른 공범에게도 효력이 미칩니다(형사소송법 제233조).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>' + (wd ? '고소를 취소하는 이유' : '처벌을 원하지 않는 이유') + '</h2>' +
        '<div class="aw-chips small np-chips">' + pick('npReason', 'agree', '원만히 합의함') + pick('npReason', 'paid', '피해를 모두 배상받음') + pick('npReason', 'apology', '사과를 받음') + pick('npReason', 'none', '이유는 안 적음') + '</div>' +
        ta('npBody', '본문 직접 쓰기 (선택)', 3, '비우면 고른 이유로 서식 문장이 들어갑니다.', '본문을 직접 쓰더라도 <b>"처벌을 원하지 않습니다"</b>나 <b>"고소를 취소합니다"</b>는 분명하게 적으세요. 민사상 이의를 제기하지 않겠다는 말만으로는 처벌불원으로 보지 않을 수 있습니다.') +
        ta('npDetail', wd ? '취소 사유 (참고, 선택)' : '합의 내용 (참고, 선택)', 2, '예: 합의금 300만원을 2026. 11. 20. 계좌로 받았습니다.', '합의금을 받기로만 하고 아직 못 받았다면 받은 뒤에 내는 것이 안전합니다. 한 번 내면 되돌릴 수 없습니다.') +
      '</div>' +
      '<div class="form-sec"><h2>제출</h2>' +
        '<div class="aw-chips small np-chips">' + pick('npSub', 'self', '본인이 직접 냄') + pick('npSub', 'agent', '다른 사람이 대신 냄') + '</div>' +
        '<div id="npSubBox" style="display:none">' +
          '<div class="row2">' + lf('sbName', '제출하는 사람 성명', '김정수') + lf('sbRel', '작성자와의 관계', '부 / 배우자 / 변호인') + '</div>' +
          lf('sbBirth', '제출하는 사람 생년월일', '', 'date') +
        '</div>' +
        '<p class="field-help" id="npSubHelp"></p>' +
        lf('npAttach', '그 밖의 첨부 (선택)', '예: 합의서 사본 1부') +
        lf('date', '작성일자', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>내기 전에 꼭 확인하세요</h2><ul class="np-warn">' +
        '<li><b>1심 판결 선고 전까지만</b> 효력이 있습니다. 선고 뒤에 내면 사건을 끝내지 못합니다(형사소송법 제232조 제1항·제3항).</li>' +
        '<li>한 번 내면 <b>철회할 수 없고</b> 같은 일로 다시 고소할 수 없습니다(같은 조 제2항·제3항).</li>' +
        '<li>상대에게 <b>써 주기만 하면 효력이 없습니다</b>. 수사기관이나 법원에 제출되어야 합니다(대법원 83도516).</li>' +
        '<li>반의사불벌죄·친고죄가 아니면 사건은 계속되고, 형을 정할 때 <b>참작</b>되는 자료가 됩니다.</li>' +
        '<li>스토킹, 특수폭행, 폭행치상, 상해, 성범죄는 처벌불원서를 내도 <b>사건이 끝나지 않습니다</b>.</li>' +
      '</ul></div>';
  }
  // 12/18 반성문(reflection-letter): 종류 court(수사·재판 제출용, 탄원서 틀) / general(학교·가정용).
  // 근거 ~/notes/formda-reflection/법령조사_1218.md, 서식조사_1218.md. 완성 예문 없음(질문형 안내만), 본문을 비우면 손으로 쓸 줄 칸이 나온다
  var RF_PARAS = {
    court: [
      ['rfP1', '무엇을 잘못했나요?', '언제, 어디서, 무엇을 했는지 사실대로 적어 보세요. 변명처럼 들리는 이유는 빼는 것이 좋습니다.'],
      ['rfP2', '피해자에게 드리는 사과 (피해자가 없으면 비워 두세요)', '누구에게 어떤 피해를 주었는지 알고 있다는 것을 담아 사과해 보세요.'],
      ['rfP3', '피해를 회복하려고 한 일', '합의, 변상, 공탁처럼 실제로 한 일만 언제 했는지와 함께 적어 보세요. 아직 한 일이 없으면 비워 두세요.'],
      ['rfP4', '다시 하지 않으려고 실제로 한 일', '차량 처분, 상담·치료, 생활 습관을 바꾼 일처럼 이미 한 일을 언제 했는지와 함께 적어 보세요.'],
      ['rfP5', '앞으로의 생활과 다짐', '가족·일·생활에서 무엇을 어떻게 바꿀지 구체적으로 적어 보세요.'],
    ],
    general: [
      ['rfG1', '무엇을 잘못했나요?', '언제, 무엇을 했는지 있었던 그대로 적어 보세요.'],
      ['rfG2', '그때 왜 그랬는지 돌아보기', '핑계가 아니라, 그때 내 마음이나 행동에서 무엇이 문제였는지 적어 보세요.'],
      ['rfG3', '상대는 어떤 마음이었을까요?', '내 행동 때문에 누가 어떤 마음이 들었을지 생각해 보세요.'],
      ['rfG4', '앞으로 이렇게 하겠습니다', '"다시는 안 그러겠습니다"보다 무엇을 어떻게 바꿀지 하나씩 적어 보세요.'],
    ],
  };
  function reflectionForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var gen = cfg.rfKind === 'general', paras = RF_PARAS[gen ? 'general' : 'court'];
    var body = '<div class="form-sec"><h2>반성하는 내용</h2>' +
      '<p class="field-help pt-gap">질문에 답하듯 <b>직접 겪고 생각한 것</b>을 적으세요. 빈 칸은 문서에서 빠지고, 모두 비우면 손으로 쓸 줄 칸이 나옵니다. 인터넷 예문을 옮긴 글은 진심으로 읽히기 어려워 폼다는 예문을 넣지 않습니다. 본문은 한 장에 들어가도록 되어 있습니다.</p>' +
      paras.map(function (p) {
        return '<div class="field"><label id="' + p[0] + 'Label" for="f-' + p[0] + '">' + p[1] + '</label><textarea id="f-' + p[0] + '" rows="3" placeholder="' + phq(p[2]) + '" oninput="Formda.app.onField(\'' + p[0] + '\', this.value)"></textarea></div>';
      }).join('') +
      (gen
        ? '<div class="field"><label for="f-rfGClose">맺음 문장 (선택)</label><input id="f-rfGClose" placeholder="비우면 맺음 문장 없이 끝납니다." oninput="Formda.app.onField(\'rfGClose\', this.value)"></div>'
        : '<div class="field"><label for="f-rfClose">맺음 문장 (선택)</label><input id="f-rfClose" placeholder="비우면 표준 문장이 들어갑니다." oninput="Formda.app.onField(\'rfClose\', this.value)"></div>') +
      '</div>';
    if (gen) {
      return '' +
        '<div class="form-sec"><h2>누구에게 쓰나요</h2>' +
          lf('rfDear', '받는 사람', '예: 담임 선생님께 / 엄마에게') +
          '<p class="field-help">문서 맨 위 첫 줄에 그대로 들어갑니다. 회사에 내는 반성문이라면 <a href="/tools/apology-letter.html">시말서</a>로 만드는 것이 맞습니다.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>쓰는 사람</h2>' +
          '<div class="row2">' + lf('rfWho', '소속 (선택)', '예: 3학년 2반 15번') + lf('rfName', '이름', '김하늘') + '</div>' +
          sealField(cfg, '서명 이미지 (선택)') +
        '</div>' +
        body +
        '<div class="form-sec"><h2>날짜와 확인란</h2>' +
          lf('date', '작성일자', '', 'date') +
          '<div class="aw-chips small np-chips">' + pick('rfParent', 'on', '보호자 확인란 넣기') + '</div>' +
          '<p class="field-help">학교에서 보호자 확인을 받아 오라고 했을 때 넣습니다. 학교에서는 교육부 「교원의 학생생활지도에 관한 고시」에 따라 "성찰하는 글쓰기"라는 이름으로 쓰게 하기도 합니다.</p>' +
        '</div>';
    }
    return '' +
      '<div class="form-sec"><h2>어디에 내나요</h2>' +
        '<div class="aw-chips small">' + pick('rfTo', 'police', '경찰서 (수사 중)') + pick('rfTo', 'spo', '공소청 (송치 후)') + pick('rfTo', 'court', '법원 (재판 중)') + '</div>' +
        '<p class="field-help" id="rfToHelp"></p>' +
        '<div class="row2">' + lf('rfAgency', '기관 이름', '서울○○지방법원') + '<div class="field"><label id="rfDeptLabel" for="f-rfDept">재판부 (선택)</label><input id="f-rfDept" placeholder="제○형사단독" oninput="Formda.app.onField(\'rfDept\', this.value)"></div></div>' +
        '<p class="field-help np-warnline" id="rfAgWarn" style="display:none"></p>' +
        '<div class="row2"><div class="field"><label id="rfCaseLabel" for="f-rfCaseNo">사건번호</label><input id="f-rfCaseNo" placeholder="2026고단1234" oninput="Formda.app.onField(\'rfCaseNo\', this.value)"></div>' + lf('rfCrime', '죄명 (선택)', '예: 도로교통법위반(음주운전)') + '</div>' +
        '<p class="field-help" id="rfCaseHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2 id="rfWhoH">피고인 (쓰는 사람)</h2>' +
        '<div class="row2">' + lf('rfName', '성명', '이준호') + lf('rfBirth', '생년월일', '', 'date') + '</div>' +
        lf('rfAddr', '주소 (선택)', '서울시 ...') +
        lf('rfTel', '연락처 (선택)', '010-0000-0000') +
        sealField(cfg, '도장·서명 이미지 (선택)') +
      '</div>' +
      '<div class="form-sec"><h2>혐의를 인정하나요</h2>' +
        '<div class="aw-chips small np-chips">' + pick('rfAdmit', 'yes', '모두 인정해요') + pick('rfAdmit', 'part', '다투는 부분이 있어요') + '</div>' +
        '<p class="field-help" id="rfAdmitHelp"></p>' +
      '</div>' +
      body +
      '<div class="form-sec"><h2>함께 낼 자료 (선택)</h2>' +
        '<div class="aw-chips small">' + multi('rfAtt', 'agr', '합의서') + multi('rfAtt', 'npl', '처벌불원서') + multi('rfAtt', 'dep', '공탁서 사본') + multi('rfAtt', 'car', '차량 처분 서류 사본') +
          multi('rfAtt', 'trt', '상담·치료 확인서') + multi('rfAtt', 'drv', '대리운전·대중교통 이용 내역') + multi('rfAtt', 'edu', '특별교통안전 의무교육 이수증') + multi('rfAtt', 'edu2', '특별교통안전 권장교육 이수증 (대상자만)') + '</div>' +
        '<p class="field-help pt-gap">고른 것은 문서 아래 첨부 목록에 들어갑니다. 실제로 갖고 있는 자료만 고르세요. 음주운전으로 면허가 정지된 기간 중이거나 취소처분 뒤 면허를 다시 받으려는 사람은 특별교통안전 <b>의무교육</b>을 받아야 합니다(도로교통법 제73조 제2항). <b>권장교육</b>(같은 조 제3항)은 정지처분으로 의무교육을 마친 사람처럼 법에 정한 대상이 1년 안에 받은 적이 없을 때 신청할 수 있고, 면허 취소로 의무교육을 받는 경우는 대상이 아닙니다. 본문에서도 둘을 구분해 적으세요.</p>' +
        lf('rfAttEtc', '그 밖의 첨부 (선택)', '예: 금주 모임 참석 확인서 1부') +
        lf('date', '작성일자', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>내기 전에 꼭 확인하세요</h2><ul class="np-warn">' +
        '<li>반성문은 수사기관과 법원이 처분이나 형을 정할 때 참고하는 자료입니다(법원은 형법 제51조의 "범행 후의 정황" 등을 참작). <b>결과를 보장하지 않습니다</b>. 양형기준은 "진지한 반성"을 범행을 인정한 구체적 경위, 피해 회복이나 재범 방지를 위한 자발적 노력 등을 따져 판단하므로, 같은 글을 여러 번 내기보다 실제로 한 일을 적는 것이 중요합니다.</li>' +
        '<li>반성문도 증거로 쓰일 수 있는 서류입니다. <b>다투는 부분이 있으면</b> 내기 전에 변호인과 상의하세요.</li>' +
        '<li>손으로 써야 한다는 규정은 없습니다. 출력해서 내도 되고, 종이로 낼 때는 이름 옆에 <b>직접 서명하거나 날인</b>하세요. 서명 이미지를 넣어 출력한 것이 서명으로 인정되는지는 확인된 근거가 없습니다.</li>' +
        '<li>사과하거나 합의하려는 연락도 피해자가 원하지 않으면 멈추세요. 괴롭힘이나 압박이 되면 형이 무거워질 수 있습니다.</li>' +
      '</ul></div>';
  }
  // 12/21 개인정보 동의서(privacy-consent). 종류 general / job / child / photo. 근거 ~/notes/formda-privacy/조사요약_1221.md 끝 절.
  // 행 칸 이름: pv{묶음}{번호}{p 목적·i 항목·t 기간·to 제공받는 자}. K 동의 없이 처리(3) · A 필수(3) · B 선택(2) · D 민감·고유식별(2) · C 제3자 제공(2)
  function privacyForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var kind = cfg.pvKind || 'general';
    var rows = function (g, cnt, ph) {
      var h = '';
      for (var i = 1; i <= cnt; i++) {
        var p = ph[i - 1] || ['', '', ''];
        h += '<div class="row3 pv-row">' + lf('pv' + g + i + 'p', '목적 ' + i, p[0]) + lf('pv' + g + i + 'i', '항목 ' + i, p[1]) + lf('pv' + g + i + 't', '보유 기간 ' + i, p[2]) + '</div>';
      }
      return h;
    };
    var warn = function (id) { return '<p class="field-help np-warnline" id="' + id + '" style="display:none"></p>'; };
    var h = '<div class="form-sec"><h2>누가, 무엇 때문에 받나요</h2>' +
      lf('pvOrg', '받는 곳 (단체·회사·학원 이름)', '○○문화센터') +
      lf('pvPurpose', kind === 'photo' ? '어디에 쓸 사진·영상인가요' : '무엇에 필요한가요', kind === 'photo' ? '예: 2027 봄 발표회 기록과 홍보' : '예: 2027 봄 문화강좌 수강 신청과 운영') +
      '<p class="field-help">문서 첫 문장에 "' + (kind === 'photo' ? '○○에서 (적은 내용)에 쓸 사진·영상을…' : '○○에서 (적은 내용)에 필요한 개인정보를…') + '"으로 들어가고, 맨 아래 "○○ 귀하"에도 쓰입니다.</p>' +
      (kind === 'general' ? '<div class="field"><label>예시로 채우기</label><div class="aw-chips small">' + pick('pvEx', 'event', '행사·이벤트 신청') + pick('pvEx', 'survey', '설문·경품') + pick('pvEx', 'class', '강좌·교실 수강') + pick('pvEx', 'club', '동호회·모임') + '</div></div><p class="field-help" id="pvExHelp">누르면 목적·항목·기간 칸이 그 상황의 예시로 바뀝니다. 실제로 받는 것에 맞게 고쳐 쓰세요.</p>' : '') +
      '</div>';
    if (kind === 'photo') {
      h += '<div class="form-sec"><h2>사진·영상을 어떻게 쓰나요</h2>' +
        lf('pvPhWhat', '촬영 대상', '예: 발표회 무대·단체 사진과 영상') +
        lf('pvPhWhere', '쓰는 곳 (공개 범위)', '예: 홈페이지, 블로그, 인스타그램, 안내 책자') +
        lf('pvPhEdit', '편집 범위', '예: 크기 조절, 자르기, 자막 넣기') +
        '<div class="row2">' + lf('pvPhPay', '대가', '예: 없음') + lf('pvPhT', '보유·이용 기간', '예: 게시일부터 2년') + '</div>' +
        lf('pvPhDeny', '동의하지 않으면 어떻게 되나요 (선택)', '비우면 "동의하지 않아도 불이익은 없습니다"') +
        lf('pvPhOff', '철회하면 게시물을 어떻게 하나요 (선택)', '예: 요청을 받으면 지체 없이(5일 안에) 내립니다') +
        '<p class="field-help">보유·이용 기간은 법에서 알리도록 정한 사항입니다(개인정보 보호법 제15조 제2항). 쓰는 곳·편집 범위·대가는 법정 항목은 아니지만, 사진을 동의한 범위 안에서 썼는지는 쓴 쪽이 증명해야 한다는 판례가 있어(대법원 2010다103185) 적어 두는 것이 좋습니다.</p>' +
        '</div>';
    }
    h += '<div class="form-sec"><h2>동의 없이 처리하는 항목</h2>' +
      '<div class="aw-chips small np-chips">' + pick('pvNotice', 'on', '이 칸 넣기') + '</div>' +
      '<p class="field-help">' + (kind === 'job' ? '지원서를 받고 전형을 진행하는 데 꼭 필요한 정보는 동의 대신 이렇게 알리는 방식을 개인정보보호위원회 안내서가 권합니다. 필수 동의로 받는 것도 위법은 아니지만, 동의하지 않으면 지원할 수 없게 만드는 셈이 되기 때문입니다.' : '계약이나 신청을 처리하는 데 꼭 필요한 정보는 동의를 받지 않고 알리기만 해도 됩니다(개인정보 보호법 제15조 제1항 제4호). 개인정보보호위원회 안내서는 이런 정보를 필수 동의로 묶지 말고 이렇게 따로 알리라고 권합니다.') + '</p>' +
      '<div id="pvNoticeBox">' + lf('pvKBasis', '무엇에 꼭 필요한가요', kind === 'job' ? '채용 지원자의 요청에 따른 채용 전형 진행' : '수강 계약 체결과 이행') +
        rows('K', 3, [kind === 'job' ? ['채용 전형 진행·합격 여부 안내', '이름, 생년월일, 휴대전화번호, 이메일, 학력, 경력', '채용 여부 확정 후 30일'] : ['예: 수강 등록·수업 안내', '예: 이름, 휴대전화번호', '예: 수강 종료 후 1년']]) + '</div>' +
      '</div>';
    h += '<div class="form-sec"><h2>필수 동의 항목</h2>' +
      '<p class="field-help">' + (kind === 'child' ? '만 14세 미만 아동의 정보는 동의가 필요할 때 법정대리인의 동의를 받습니다(개인정보 보호법 제22조의2). ' : '') + '목적·항목·보유 기간을 적습니다. 빈 줄은 문서에서 빠지고, 세 줄을 모두 비우면 이 표가 빠집니다.</p>' +
      rows('A', 3, [['예: 신청 확인·참가 안내', '예: 이름, 휴대전화번호', '예: 행사 종료 후 6개월']]) +
      lf('pvADeny', '동의하지 않으면 어떻게 되나요', '예: 수강 신청을 처리할 수 없습니다') +
      '<p class="field-help">동의를 거부할 권리와 거부할 때의 불이익은 꼭 알려야 하는 사항입니다(개인정보 보호법 제15조 제2항 제4호).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>선택 동의 항목</h2>' +
      '<p class="field-help">없어도 되는 정보입니다. 선택 항목에 동의하지 않았다는 이유로 신청이나 서비스를 거절하면 안 됩니다(개인정보 보호법 제16조 제3항·제22조 제5항). 문서에 "동의하지 않아도 불이익이 없다"는 문장이 들어갑니다.</p>' +
      rows('B', 2, [['예: 만족도 조사', '예: 이메일', '예: 조사 종료 후 3개월']]) +
      '</div>';
    h += '<div class="form-sec"><h2>더 넣을 칸</h2>' +
      '<div class="aw-chips small">' + pick('pvSens', 'on', '민감정보·고유식별정보') + pick('pvShare', 'on', '제3자 제공') + pick('pvAd', 'on', '홍보·광고 연락') + (kind === 'child' || kind === 'job' ? '' : pick('pvChild', 'on', '만 14세 미만 (법정대리인)')) + '</div>' +
      '<div id="pvSensBox"><p class="field-help pt-gap">건강·병력·장애·종교 같은 <b>민감정보</b>와 여권·운전면허·외국인등록번호 같은 <b>고유식별정보</b>는 다른 정보와 따로 동의를 받습니다(제23조·제24조). <b>주민등록번호는 동의를 받아도 처리할 수 없고</b>, 법령에 근거가 있을 때만 처리합니다(제24조의2).</p>' +
        rows('D', 2, [['예: 응급 상황 대처와 간식 관리', '예: 알레르기, 복용하는 약', '예: 수강 종료 시까지']]) +
        lf('pvDDeny', '동의하지 않으면 어떻게 되나요 (선택)', '비우면 "이 정보를 처리하지 않습니다"') + '</div>' +
      '<div id="pvShareBox"><p class="field-help pt-gap">다른 회사·기관에 넘길 때 받는 동의입니다. 제공받는 자·목적·항목·기간과 거부할 권리를 알려야 합니다(제17조 제2항). 우리 일을 맡겨 처리하는 업체(인쇄·발송·전산 등)는 제3자 제공이 아니라 처리 위탁이라 이 표에 넣지 않습니다.</p>';
    for (var ci = 1; ci <= 2; ci++) h += '<div class="row2 pv-row">' + lf('pvC' + ci + 'to', '제공받는 자 ' + ci, ci === 1 ? '예: ○○보험(주)' : '') + lf('pvC' + ci + 'p', '제공 목적 ' + ci, ci === 1 ? '예: 행사 상해보험 가입' : '') + '</div><div class="row2 pv-row">' + lf('pvC' + ci + 'i', '제공 항목 ' + ci, ci === 1 ? '예: 이름, 생년월일' : '') + lf('pvC' + ci + 't', '보유 기간 ' + ci, ci === 1 ? '예: 보험 기간 종료 시까지' : '') + '</div>';
    h += lf('pvCDeny', '동의하지 않으면 어떻게 되나요 (선택)', '비우면 "거부해도 불이익은 없습니다"') + '</div>' +
      '<div id="pvAdBox"><p class="field-help pt-gap">홍보·판매 권유에 개인정보를 쓰려면 따로 동의를 받고, 거부해도 서비스를 거절할 수 없습니다(제22조 제1항 제7호·제5항). 문자·이메일로 광고를 보내려면 정보통신망법 제50조의 수신 동의도 받아야 합니다. 문자를 밤 9시부터 아침 8시 사이에 보내려면 별도 동의가 더 필요하고(이메일은 제외), 동의한 사람에게는 2년마다 수신 동의 여부를 확인해야 합니다.</p>' +
        '<div class="row2">' + lf('pvAdI', '홍보에 쓸 항목', '이름, 휴대전화번호') + lf('pvAdT', '보유·이용 기간', '동의를 철회할 때까지') + '</div></div>' +
      '</div>';
    if (kind === 'job') h += '<div class="form-sec"><h2>채용 서류 반환</h2>' + lf('pvJobRet', '반환을 청구할 수 있는 기간 (선택)', '예: 30일') +
      '<p class="field-help">상시 30명 이상 사업장은 채용 여부가 확정된 뒤 지원자가 채용 서류의 반환을 청구할 수 있게 하고, 그 기간을 14일~180일 안에서 정해 미리 알려야 합니다(채용절차의 공정화에 관한 법률 제11조, 시행령 제4조). 홈페이지·이메일로 받은 서류와 스스로 낸 서류는 반환 대상이 아니고, 반환 비용은 원칙적으로 회사가 부담하되 회사가 정해 알리면 지원자에게 부담시킬 수 있습니다(같은 조 제5항·제6항). 비우면 문서에서 빠집니다.</p></div>';
    h += '<div class="form-sec"><h2>마무리</h2>' + lf('pvContact', '문의·동의 철회 연락처 (선택)', '예: 운영팀 02-000-0000') +
      lf('date', '날짜 (선택)', '', 'date') + '<p class="field-help">날짜를 비우면 "　년　월　일" 빈칸으로 나와, 받는 사람이 서명할 때 직접 적습니다. 서명란에는 이름과 서명만 둡니다(생년월일처럼 동의서에서 받지 않는 정보를 증빙용으로 더 적게 하지 않는 것이 안내서 권고입니다).</p></div>';
    h += '<div class="form-sec"><h2>내기 전에 꼭 확인하세요</h2>' + warn('pvWarnRrn') + warn('pvWarnForever') + warn('pvWarnSens') + warn('pvWarnJob') + '<ul class="np-warn">' +
      '<li>동의 칸은 <b>빈칸으로 둔 채</b> 나눠 주세요. 받는 사람이 직접 표시해야 하며, 개인정보보호위원회 안내서는 "동의함"을 미리 체크해 두지 말라고 합니다.</li>' +
      '<li>보유 기간은 "영구"처럼 끝이 없게 쓰지 말고 날짜나 기준(행사 종료 후 1년, 퇴원 시 등)으로 적으세요. 목적을 이루면 지체 없이 파기해야 합니다(개인정보 보호법 제21조). 다른 법령이 보관을 요구하는 서류만 그 기간 따로 보관합니다.</li>' +
      '<li>받은 목적 밖으로 쓰거나 남에게 주면 안 됩니다(제18조). 새 목적이 생기면 다시 동의를 받으세요.</li>' +
      '<li>친목 동호회·동창회가 회원 명부를 만드는 데에는 수집·이용 동의 규정이 적용되지 않습니다(제58조 제3항). 명부를 다른 곳에 넘기거나 민감정보를 받을 때는 동의가 필요하고, 그 회원이 만 14세 미만이면 그 동의를 법정대리인에게 받습니다.</li>' +
      '</ul></div>';
    return h;
  }
  // 12/09 탄원서(선처·엄벌). 틀 = 법원 [형사] 탄원서(사건·피고인·탄원인·날짜·서명·받는 곳). 본문은 단락별 질문형 안내만(완성 예문 없음)
  var PT_PARAS = {
    lenient: [
      ['ptP1', '어떤 사이인가요?', '언제부터, 얼마나 자주, 어떤 자리에서 알고 지냈나요?'],
      ['ptP2', '직접 본 평소 모습', '성품을 꾸미는 말보다, 직접 보고 겪은 일 한두 가지를 적어 보세요.'],
      ['ptP3', '사건 뒤 스스로 한 일', '사과, 치료, 교육 이수, 차량 처분처럼 실제로 한 일만 적어 보세요.'],
      ['ptP4', '피해 회복 노력', '피해자에게 사과하거나 합의·배상을 했나요? 아직이라면 어떤 노력을 하고 있나요?'],
      ['ptP5', '가족·생활 사정', '구금되거나 일을 못 하게 되면 가족 가운데 누가 어떻게 곤란해지나요?'],
      ['ptP6', '앞으로 곁에서 할 일', '다시 그런 일이 없도록 탄원인이 맡을 몫은 무엇인가요?'],
    ],
    strict: [
      ['ptP1', '사건과 어떤 관계인가요?', '피해자 본인인지, 가족인지, 사건을 아는 사람인지와 사건을 어떻게 겪었는지 적어 보세요.'],
      ['ptP2', '피해와 지금 겪는 어려움', '어떤 피해를 입었고, 몸·마음·생활·경제적으로 지금 어떤 어려움이 있나요?'],
      ['ptP3', '사건 뒤 가해자의 태도', '사과나 피해 회복 시도가 있었나요? 합의를 강요하거나 연락으로 괴롭힌 일이 있었나요?'],
      ['ptP4', '바라는 점', '수사기관이나 재판부에 무엇을 바라나요?'],
    ],
  };
  function petitionForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var strict = cfg.ptKind === 'strict';
    var paras = PT_PARAS[strict ? 'strict' : 'lenient'];
    var roles = strict
      ? pick('ptRole', 'victim', '피해자 본인') + pick('ptRole', 'family', '피해자 가족') + pick('ptRole', 'third', '그 밖의 사람')
      : pick('ptRole', 'family', '가족') + pick('ptRole', 'friend', '친구·지인·동료') + pick('ptRole', 'victim', '피해자');
    return '' +
      '<div class="form-sec"><h2>어디에 내나요</h2>' +
        '<div class="aw-chips small">' + pick('ptTo', 'police', '경찰서 (수사 중)') + pick('ptTo', 'spo', '공소청 (송치 후)') + pick('ptTo', 'court', '법원 (재판 중)') + '</div>' +
        '<p class="field-help" id="ptToHelp"></p>' +
        '<div class="row2">' + lf('ptAgency', '기관 이름', '서울○○지방법원') + '<div class="field"><label id="ptDeptLabel">재판부 (선택)</label><input id="f-ptDept" placeholder="제○형사단독" oninput="Formda.app.onField(\'ptDept\', this.value)"></div></div>' +
        '<div class="row2"><div class="field"><label id="ptCaseLabel">사건번호</label><input id="f-ptCaseNo" placeholder="2026고단1234" oninput="Formda.app.onField(\'ptCaseNo\', this.value)"></div>' + lf('ptCrime', '죄명 (선택)', '예: 도로교통법위반(음주운전)') + '</div>' +
        '<p class="field-help" id="ptCaseHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2 id="ptOfH">피고인</h2>' +
        '<div class="row2">' + lf('ptOf', '성명', '이준호') + lf('ptOfBirth', '생년월일 (선택)', '', 'date') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>탄원인 (작성자)</h2>' +
        '<div class="aw-chips small np-chips">' + roles + '</div>' +
        '<p class="field-help" id="ptRoleHelp"></p>' +
        '<div class="row2">' + lf('ptName', '성명', '김정숙') + lf('ptBirth', '생년월일', '', 'date') + '</div>' +
        lf('ptAddr', '주소', '서울시 ...') +
        '<div class="row2">' + lf('ptTel', '연락처', '010-0000-0000') + lf('ptJob', '직업 (선택)', '예: 자영업, 회사원') + '</div>' +
        '<p class="field-help pt-gap">공무원이 탄원서를 쓰는 것을 직접 금지한 법령은 확인되지 않지만, 직위를 내세우면 공무원 행동강령(국가공무원 기준, 지방공무원은 소속 기관 행동강령)의 직위 사적 이용 문제가 될 수 있습니다. 직업 칸은 비우거나 "공무원"처럼만 적어도 됩니다. 걱정되면 소속 기관 행동강령책임관에게 확인하세요.</p>' +
        '<div class="field"><label id="ptRelLabel">' + (strict ? '관계 (선택)' : '피고인과의 관계') + '</label><input id="f-ptRel" placeholder="' + (strict ? '예: 피해자 본인 / 피해자의 어머니' : '예: 피고인의 이모 / 직장 동료') + '" oninput="Formda.app.onField(\'ptRel\', this.value)"></div>' +
        sealField(cfg, '도장·서명 이미지 (선택)') +
      '</div>' +
      '<div class="form-sec"><h2>탄원 내용</h2>' +
        '<p class="field-help pt-gap">질문에 답하듯 탄원인이 <b>직접 보고 겪은 일</b>을 적으세요. 빈 칸은 문서에서 빠집니다. 인터넷 예문을 옮긴 글은 진정성을 인정받기 어려워 폼다는 예문을 넣지 않습니다. 본문은 한 장(약 1,000자)에 들어가도록 되어 있습니다.</p>' +
        paras.map(function (p) {
          return '<div class="field"><label>' + p[1] + '</label><textarea id="f-' + p[0] + '" rows="3" placeholder="' + phq(p[2]) + '" oninput="Formda.app.onField(\'' + p[0] + '\', this.value)"></textarea>' +
            (p[0] === 'ptP4' && !strict ? '<p class="field-help">2026년 7월 1일 이후 기소된 사건부터 양형기준은 <b>공탁</b>을 피해자 의견과 공탁금 회수 가능성 등을 따져 실질적인 피해 회복일 때만 감경 인자로 봅니다. 공탁만 했다면 그렇다고 사실대로 적으세요.</p>' : '') +
            (p[0] === 'ptP2' && strict ? '<p class="field-help" id="ptVictimHelp"></p>' : '') +
          '</div>';
        }).join('') +
        '<div class="field"><label>맺음 문장 (선택)</label><input id="f-ptClose" placeholder="비우면 표준 문장이 들어갑니다." oninput="Formda.app.onField(\'ptClose\', this.value)"></div>' +
      '</div>' +
      '<div class="form-sec"><h2>첨부와 연명부</h2>' +
        '<div class="field"><label>함께 낼 서류 (선택)</label><div class="aw-chips small">' + multi('ptAtt', 'idc', '신분증 사본') + multi('ptAtt', 'emp', '재직증명서') + multi('ptAtt', 'fam', '가족관계증명서') + '</div>' +
          '<p class="field-help">법원·경찰이 첨부를 요구하는 규정은 찾을 수 없고, 탄원인이 실제 있는 사람이고 관계가 맞는다는 것을 보여 주려고 붙이는 관행입니다. 신분증 사본은 주민등록번호 뒷자리를 가리세요.</p></div>' +
        lf('ptAttEtc', '그 밖의 첨부 (선택)', '예: 교육 수료증 사본 1부') +
        '<div class="aw-chips small np-chips">' + pick('ptList', 'on', '연명부를 둘째 장으로 붙이기') + '</div>' +
        '<div id="ptListBox" style="display:none">' +
          '<div class="field"><label>연명부에 미리 적을 이름 (선택)</label><textarea id="f-ptListN" rows="3" placeholder="한 줄에 한 명. 예) 홍길동, 직장 동료" oninput="Formda.app.onField(\'ptListN\', this.value)"></textarea><p class="field-help np-warnline" id="ptListWarn" style="display:none"></p></div>' +
        '</div>' +
        '<p class="field-help pt-gap">연명부에는 동의하는 사람이 이름과 관계를 적고 <b>각자 직접 서명</b>합니다. 주민등록번호는 받지 않습니다. 다른 사람 이름을 대신 적고 서명하면 사문서위조가 될 수 있습니다. 비우면 빈 줄 15칸이 나옵니다.</p>' +
        lf('date', '작성일자', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>내기 전에 꼭 확인하세요</h2><ul class="np-warn">' +
        '<li>탄원서는 수사기관과 법원이 처분이나 형을 정할 때 참고하는 자료입니다(법원은 형법 제51조의 사정을 참작). <b>결과를 보장하지 않습니다</b>.</li>' +
        (strict
          ? '<li>서명을 받으려고 돌리거나 인터넷에 올리며 거짓 사실을 퍼뜨리면 명예훼손(형법 제307조 제2항), 처벌받게 할 목적으로 없는 일을 꾸며 신고하면 무고(제156조)가 될 수 있습니다.</li>' +
            '<li>성범죄 사건은 피해자를 알아볼 수 있는 정보를 피해자 동의 없이 인터넷·인쇄물 등에 공개하면 안 됩니다(성폭력처벌법 제24조 제2항). 실명이 없어도 누구인지 알 수 있으면 처벌될 수 있으니, 온라인으로 서명을 모을 때 특히 조심하세요.</li>'
          : '<li><b>피해자를 탓하거나 오해라고 몰아가는 문장</b>, 무죄를 주장하는 내용은 오히려 불리하게 읽힐 수 있습니다. 피고인 쪽이 피해자를 모욕하거나 인적사항을 드러내면 성범죄 양형기준상 가중 요소(2차 피해 야기)가 될 수 있습니다.</li>' +
            '<li>피고인 쪽이 합의하려고 피해자를 계속 괴롭히거나 부당하게 압박하면 양형기준상 가중 요소(합의 시도 중 피해 야기)가 됩니다.</li>') +
        '<li>수사 단계에 낸 탄원서도 기소되면 재판 기록에 들어가, 피고인·변호인과 위임장을 낸 피고인 가족이 열람·복사할 수 있습니다(형사소송법 제35조). 주소·연락처가 상대에게 보일 수 있습니다.</li>' +
        '<li>다른 사람 이름으로 쓰거나 대신 서명하면 사문서위조가 될 수 있습니다.</li>' +
      '</ul></div>';
  }
  // 12/03 합의서 형사·폭행·교통사고 종류. 경찰 합의서 서식 문장 + 처벌불원서 별지(선택)
  function crimAgreeForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var traffic = cfg.crType === 'traffic';
    var party = function (p, title, ex) {
      return '<div class="form-sec"><h2>' + title + '</h2>' +
        '<div class="row2">' + lf(p + 'Name', '성명', ex[0]) + lf(p + 'Birth', '생년월일', '', 'date') + '</div>' +
        lf(p + 'Addr', '주소', '서울시 ...') + lf(p + 'Tel', '연락처', '010-0000-0000') +
        (p === 'ag' ? sealField(cfg, '도장·서명 이미지 (선택)') : '') +
      '</div>';
    };
    return '' +
      party('pr', '피해자 (갑)', ['김민지']) +
      party('ag', '가해자 (을)', ['이준호']) +
      '<div class="form-sec"><h2>' + (traffic ? '사고' : '사건') + '</h2>' +
        '<div class="row2">' + lf('crIncDate', '일시', cfg.crWhenPh || '2026. 11. 13. 23:00경') + lf('crPlace', '장소', cfg.crPlacePh || '서울 ○○구 ○○로 앞') + '</div>' +
        (cfg.crType === 'criminal' ? lf('crCrime', '죄명 (처벌불원서 별지에 들어감)', '예: 협박, 명예훼손') : '') +
        '<div class="field"><label>' + (traffic ? '사고 내용' : '사건 내용') + '</label><textarea id="f-crDesc" rows="2" placeholder="' + (cfg.crDescPh || '') + '" oninput="Formda.app.onField(\'crDesc\', this.value)"></textarea>' +
          '<p class="field-help">어떤 일을 합의하는지 알 수 있게 짧게 적습니다. 다친 정도는 진단서에 적힌 대로(예: 전치 2주) 적으세요.</p></div>' +
        (traffic
          ? '<div class="row2">' + lf('crCarNo', '가해 차량번호 (선택)', '12가 3456') + lf('crInsurer', '가해 차량 보험사 (선택)', '○○손해보험') + '</div>' + lf('crInsNo', '보험 사고접수번호 (선택)', '') +
            '<p class="field-help">' + (cfg.crTrafficHelp || '') + '</p>'
          : '<p class="field-help">' + (cfg.crCaseHelp || '') + '</p>') +
      '</div>' +
      '<div class="form-sec"><h2>합의금</h2>' +
        '<div class="field"><label>합의금 (원)</label><input id="f-crAmt" inputmode="numeric" placeholder="3,000,000" oninput="Formda.app.onMoney(\'crAmt\', this)"></div>' +
        '<div class="aw-chips small np-chips">' + pick('crPaid', 'done', '이미 받음') + pick('crPaid', 'due', '받기로 함 (지급 예정)') + '</div>' +
        '<div class="row2"><div class="field"><label id="crPayDateLabel">받은 날</label><input id="f-crPayDate" type="date" oninput="Formda.app.onField(\'crPayDate\', this.value)"></div>' +
          '<div class="field" id="crPayMethodBox"><label>지급 방법</label><input id="f-crPayMethod" placeholder="갑 명의 계좌로 이체" oninput="Formda.app.onField(\'crPayMethod\', this.value)"></div></div>' +
        '<p class="field-help">처벌불원은 한 번 밝히면 철회할 수 없습니다(형사소송법 제232조). 합의금을 나중에 받기로 했다면 "<b>모두 받은 날</b> 처벌불원서를 작성해 이 합의서와 함께 제출한다"는 문장으로 바뀌고, 별지 처벌불원서의 작성일은 비워 둡니다. 다 받기 전에는 처벌불원서를 상대에게 건네지 마세요. 보험사에 낼 서류 요건이 따로 있는지도 확인하세요.</p>' +
        (traffic
          ? '<div class="field dv-gap"><label>보험 보상과의 관계</label><div class="aw-chips small">' + pick('crInsRel', 'separate', '위자료로 명시') + pick('crInsRel', 'include', '손해배상금의 일부') + '</div>' +
              '<p class="field-help">위자료라고 밝히지 않은 형사합의금은 재산상 손해배상금의 일부로 본다는 판례가 있어(대법원 95다53942), 나중에 치료비 등 배상금에서 빠질 수 있습니다. 위자료로 정해 두면 재산상 손해 배상금에서는 공제되지 않지만, 위자료에서 공제되거나 위자료를 정할 때 참작될 수 있습니다. 고르지 않으면 조항이 빠집니다.</p></div>' +
            '<div class="aw-chips small">' + pick('crInsDirect', 'on', '보험사가 합의금을 피해자에게 직접 지급') + '</div>' +
            '<p class="field-help">합의금을 <b>받기로 함</b>일 때만 조항이 들어갑니다. 2017년 3월 1일 이후 가입한 자동차·운전자보험의 형사합의금 특약은 특약의 지급사유(상품마다 다르며, 중상해, 자동차손해배상 보장법상 상해급수 1~3급, 12개 예외 항목 사고로 일정 기간 이상 치료가 필요한 경우 등)에 해당하면 가해자가 피해자에게 보험금 수령 권한을 위임해 보험사가 피해자에게 직접 지급하게 할 수 있습니다. 가벼운 일반 사고는 특약 보험금이 나오지 않을 수 있고, 보험금이 모자라는 부분은 가해자가 내도록 조항에 들어갑니다. 피해자와 가해자 <b>모두의 서면 동의</b>가 필요하고, 보험사는 합의 과정에 끼어들 수 없습니다(금융감독원 2017.1.5. 안내). 보험사가 따로 요구하는 서류 양식이 있는지 확인하세요.</p>'
          : '') +
      '</div>' +
      '<div class="form-sec"><h2>합의 조항</h2>' +
        '<div class="aw-chips small np-chips">' + pick('crNoPunish', 'on', '처벌을 원하지 않는다') + pick('crCivil', 'on', '이 사건 민사 청구 안 함') + pick('crReserve', 'on', '예상 못 한 후유장해는 예외') + '</div>' +
        '<p class="field-help"><b>처벌을 원하지 않는다</b>는 문장이 있어야 형사 절차에 반영됩니다. 민사 청구를 하지 않겠다는 말만으로는 처벌불원으로 보지 않을 수 있습니다. <b>민사 청구</b>는 "이 사건으로 인한" 손해로 범위를 좁혀 적습니다. 손해 범위를 확인하기 어려운 상황에서 합의했고 그때 예상할 수 없었던 중대한 후유장해가 생기면 다시 청구할 수 있다는 것이 판례 법리지만(대법원 99다63176·99다42797), 합의 때 이미 생겼거나 예상할 수 있었던 장해는 합의에 포함된 것으로 봅니다. 다쳤다면 <b>후유장해 예외</b>를 켜 두는 것이 안전합니다.</p><div class="dv-gap"></div>' +
        '<div class="field"><label>특약 (선택)</label><textarea id="f-special" rows="2" placeholder="예) 을은 앞으로 갑에게 연락하거나 찾아가지 않는다." oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
        '<div class="field"><label>맺음 문구 (선택)</label><input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
        lf('date', '작성일자', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>처벌불원서 별지</h2>' +
        '<div class="aw-chips small np-chips">' + pick('crNonPros', 'on', '처벌불원서를 둘째 장으로 붙이기') + '</div>' +
        '<div id="crNpBox" style="display:none">' +
          '<div class="aw-chips small np-chips">' + pick('npTo', 'police', '경찰서') + pick('npTo', 'spo', '공소청') + pick('npTo', 'court', '법원') + '</div>' +
          '<div class="row2">' + lf('npAgency', '기관 이름', '서울○○경찰서') + lf('npCaseNo', '접수번호·사건번호 (선택)', '') + '</div>' +
        '</div>' +
        '<p class="field-help">합의서든 처벌불원서든 <b>수사기관이나 법원에 제출되어야</b> 효력이 생깁니다. 상대에게 써 주기만 해서는 고소를 취소한 것으로 보지 않습니다(대법원 83도516). 합의가 안 되면 가해자 쪽이 공탁을 할 수도 있습니다. 피해자 인적사항을 모를 때 하는 형사공탁은 공소가 제기된 뒤 피고인이 할 수 있고(공탁법 제5조의2), 형사사건 피해자를 위해 맡긴 공탁금은 피해자가 회수에 동의하거나 수령을 거절한다고 공탁소에 알린 경우, 또는 무죄판결 확정·불기소(기소유예 제외)가 된 경우가 아니면 공탁자가 되찾을 수 없습니다(제9조의2). 수령을 거절하면 가해자가 공탁금을 되찾을 수 있습니다. <a href="/tools/non-punishment.html">처벌불원서만 따로 만들기</a></p>' +
      '</div>';
  }
  // 차용증 / 위임장 (legal) - cfg.variant로 분기
  // 12/09 임대차계약서(전세·월세·무상). 표준계약서 칸 순서대로 입력, 문서 아래쪽(특약·별지)은 뒤 섹션
  // 12/11 농지 임대차: 농식품부 농지 임대차 계약서 양식(2022. 8. 10. 게시) 칸 순서. 맨 위에서 농지법 제23조 허용 사유부터 고른다
  function lsFarmForm(pick, money, ta) {
    return '<div class="form-sec"><h2>농지를 빌려줄 수 있는 사유</h2>' +
        '<p class="field-help">농지는 농지법 제23조가 정한 경우에만 빌려주거나 무상으로 쓰게 할 수 있습니다. 해당하는 것을 고르세요. 고른 사유는 계약서에 들어가지 않습니다. 이 양식은 임차료를 받는 임대차용입니다. 무상으로 쓰게 할 때(사용대차)도 같은 허용 사유가 필요하며, 계약서는 따로 써야 합니다.</p>' +
        '<div class="aw-chips small np-chips">' +
          pick('lsFmWhy', 'temp', '질병·징집·취학·공직취임 등으로 잠시 농사를 못 지음') +
          pick('lsFmWhy', 'old', '60세 이상, 5년 넘게 직접 농사지은 농지') +
          pick('lsFmWhy', 'inherit', '상속받은 농지 · 8년 이상 농사짓고 이농한 농지') +
          pick('lsFmWhy', 'weekend', '주말·체험영농을 할 사람에게') +
          pick('lsFmWhy', 'double', '이모작으로 8개월 이내') +
          pick('lsFmWhy', 'etc', '그 밖의 허용 사유') +
          pick('lsFmWhy', 'bank', '농지은행에 맡겨 빌려줌') +
          pick('lsFmWhy', 'none', '해당하는 사유가 없음') +
        '</div>' +
        '<p class="field-help" id="lsFmWhyHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>어떻게 계약하나요</h2>' +
        '<div class="aw-chips small">' + pick('lsBroker', 'direct', '직거래 (중개인 없음)') + pick('lsBroker', 'broker', '중개인을 통해') + '</div>' +
        '<p class="field-help" id="lsBrokerHelp"></p>' +
      '</div>' +
      [['lsLl', '임대인 (농지 소유자)', ['최들녘', '전라남도 ○○군 ○○면 들녘길 12']], ['lsTn', '임차인 (농사지을 사람)', ['이새봄', '전라남도 ○○군 ○○면 새봄길 7']]].map(function (p) {
        return '<div class="form-sec"><h2>' + p[1] + '</h2>' +
          '<div class="row2">' + lf(p[0] + 'Name', '성명 (법인은 법인명)', p[2][0]) + lf(p[0] + 'Tel', '전화번호', '010-0000-0000') + '</div>' +
          lf(p[0] + 'Addr', '주소', p[2][1]) +
          lf(p[0] + 'Id', '주민등록번호 (선택)', '예: 600101-1******') +
        '</div>';
      }).join('') +
      '<div class="form-sec"><h2>농지의 표시</h2>' +
        '<div class="row2">' + lf('lsFmAddr', '소재지', '예: 전라남도 ○○군 ○○면 ○○리') + lf('lsFmLot', '지번', '예: 123-4') + '</div>' +
        '<div class="row2">' + lf('lsFmJimok', '지목', '예: 답') + lf('lsFmArea', '면적 (㎡)', '예: 1,650') + '</div>' +
        '<div class="aw-chips small np-chips">' + pick('lsFmJimok', '전', '전') + pick('lsFmJimok', '답', '답') + pick('lsFmJimok', '과수원', '과수원') + '</div>' +
        '<div class="row2">' + lf('lsFmPart', '임대차할 부분', '예: 전체') + lf('lsFmPartArea', '그 부분 면적 (㎡)', '예: 1,650') + '</div>' +
        '<p class="field-help">토지대장이나 농지대장에 적힌 대로 적으세요. 일부만 빌려주면 어느 부분인지(예: 동쪽 1,000㎡) 적습니다. 필지가 둘 이상이면 필지마다 계약서를 쓰거나 나머지 필지를 특약에 적으세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>부대물건 (있으면)</h2>' +
        '<div class="row2">' + lf('lsFmTree', '과수', '예: 사과나무 120주') + lf('lsFmFac', '설비/시설', '예: 비닐하우스 1동') + '</div>' +
        lf('lsFmHut', '농막', '예: 농막 1동') +
        '<div class="aw-chips small">' + pick('lsFmLong', 'on', '임차인이 다년생 작물(과수 등)을 기르거나 고정식 온실·비닐하우스를 설치함') + '</div>' +
        '<p class="field-help">이런 농지는 임대차 기간을 5년 이상으로 해야 합니다(농지법 제24조의2 제1항, 시행령 제24조의2 제1항).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>임차료</h2>' +
        '<div class="field"><label>지급방법</label><div class="aw-chips small">' + pick('lsFmPay', 'cash', '현금') + pick('lsFmPay', 'goods', '현물 (쌀 등)') + '</div></div>' +
        '<div id="lsFmCashBox">' + money('lsFmRent', '연간 임차료 (원)', '예: 1,000,000') + '</div>' +
        '<div id="lsFmGoodsBox" style="display:none">' + lf('lsFmGoods', '현물 (품목·수량)', '예: 쌀 80kg') + '</div>' +
        lf('lsFmPayDay', '임차료 지급일', '예: 매년 12월 31일') +
      '</div>' +
      '<div class="form-sec"><h2>기간</h2>' +
        '<div class="row2">' + lf('lsFmFrom', '인도일 (임대차 시작)', '', 'date') + lf('lsFmTo', '임대차 끝나는 날', '', 'date') + '</div>' +
        '<p class="field-help np-warnline" id="lsPeriodWarn" style="display:none"></p>' +
        '<p class="field-help" id="lsFmTermHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>특약·작성일</h2>' +
        ta('lsSpecial', '특약 (선택)', '한 줄에 하나씩. 예) 퇴비는 임차인이 넣는다.', 3) +
        '<p class="field-help">양식에는 특약 칸이 없어서, 적은 경우에만 제8조 아래에 특약사항으로 넣습니다. 농지법에 어긋나는 약정으로 임차인에게 불리한 것은 효력이 없습니다(농지법 제26조의2).</p>' +
        lf('date', '계약일', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>계약한 뒤 할 일</h2><ul class="np-warn">' +
        '<li><b>농지대장 변경 신청 (60일 안)</b>: 계약을 맺은 날부터 60일 안에 농지 소재지 시·구·읍·면사무소에 농지대장 변경을 신청해야 합니다(농지법 제49조의2). 계약서를 첨부하고(시행규칙 제57조의2), 허용 사유를 증명하는 서류도 요구받을 수 있습니다(농식품부 안내). 신청하지 않으면 과태료가 1차 100만원, 2차 200만원, 3차 이상 300만원입니다(시행령 별표 5).</li>' +
        '<li><b>임대차 확인</b>: 임차인이 계약서를 가지고 시·구·읍·면사무소에서 확인을 받고 농지를 넘겨받으면, 그 다음 날부터 농지를 새로 산 사람 등 제3자에게도 임차권을 주장할 수 있습니다(농지법 제24조 제2항).</li>' +
        '<li><b>계약을 끝내거나 조건을 바꾸려면</b>: 임대인이 기간이 끝나기 3개월 전까지 임차인에게 알려야 합니다. 알리지 않으면 같은 조건으로 다시 계약한 것으로 봅니다(농지법 제25조, 계약서 제8조).</li>' +
        '<li><b>공익직불금</b>: 실제로 농사짓는 임차인이 지급 요건(농업인, 경작면적 1천㎡ 이상 등)을 갖추면 이 계약서로 경작 권리를 증명해 신청합니다. 농사짓지 않는 임대인이 받으면 지급 요건을 갖추지 못한 것이라 환수되고, 거짓으로 받았으면 1년 이하 징역 또는 1천만원 이하 벌금 대상입니다(공익직불법 제9조·제19조·제20조·제43조).</li>' +
        '<li>오래 이어 온 관행 임대차를 정리하는 「특정농지등의 정비에 관한 특별조치법안」(위원회 대안)이 2026. 12. 21. 국회 법제사법위원회를 통과했고 본회의가 남아 있습니다(2026. 12. 23. 기준). 시행되기 전까지는 지금의 농지법 기준으로 판단합니다.</li>' +
      '</ul></div>';
  }
  // 12/16 상가 임대차: 법무부 상가건물 임대차 표준계약서(2026. 5. 12. 개정) 칸 순서. 환산보증금 지역 판정은 화면 안내만(계약서에는 금액만)
  var LS_SH_MG = ['일반관리비', '청소비', '경비비', '소독비', '승강기유지비', '냉난방비‧급탕비', '수선유지비', '위탁관리수수료', '전기료', '수도료', '가스사용료', '정화조수수료', '폐기물수수료', '건물보험료'];
  function lsShopForm(pick, money, ta) {
    var party = function (p, h, eg) {
      return '<div class="form-sec"><h2>' + h + '</h2>' +
        '<div class="row2">' + lf(p + 'Name', '성명 (법인은 법인명·회사명)', eg[0]) + lf(p + 'Tel', '전화', '010-0000-0000') + '</div>' +
        lf(p + 'Addr', '주소', eg[1]) +
        lf(p + 'Id', '주민등록번호 (법인은 법인등록번호, 선택)', '예: 800101-1******') +
      '</div>';
    };
    var mgRows = '';
    for (var i = 0; i < 14; i += 2) mgRows += '<div class="row2">' + money('lsShMg' + (i + 1), (i + 1) + '. ' + LS_SH_MG[i]) + money('lsShMg' + (i + 2), (i + 2) + '. ' + LS_SH_MG[i + 1]) + '</div>';
    return '<div class="form-sec"><h2>어떻게 계약하나요</h2>' +
        '<div class="aw-chips small">' + pick('lsBroker', 'direct', '직거래 (중개사 없음)') + pick('lsBroker', 'broker', '공인중개사 통해') + '</div>' +
        '<p class="field-help" id="lsBrokerHelp"></p>' +
      '</div>' +
      party('lsLl', '임대인 (건물주)', ['박건물', '서울특별시 ○○구 하늘로 12']) +
      party('lsTn', '임차인 (영업하는 사람)', ['이창업', '경기도 ○○시 새봄로 7']) +
      '<div class="form-sec"><h2>대리인 (선택)</h2>' +
        '<div class="aw-chips small">' + pick('lsAgSide', 'none', '없음') + pick('lsAgSide', 'll', '임대인 대리') + pick('lsAgSide', 'tn', '임차인 대리') + '</div>' +
        '<div id="lsAgBox" style="display:none">' +
          '<div class="row2">' + lf('lsAgName', '대리인 성명', '홍길동') + lf('lsAgId', '대리인 주민등록번호 (선택)', '예: 750101-1******') + '</div>' +
          lf('lsAgAddr', '대리인 주소', '서울특별시 ...') +
          '<p class="field-help">소유자의 대리인과 계약할 때는 소유자 인감이 찍힌 위임장과 인감증명서, 대리인 신분증을 확인하고(법제처 찾기쉬운 생활법령정보 안내), 보증금은 소유자 본인 계좌로 보내는 것이 안전합니다.</p>' +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>임차 상가건물의 표시</h2>' +
        lf('lsAddr', '소재지', '예: 서울특별시 ○○구 새봄로 45') +
        '<div class="row2">' + lf('lsLandType', '토지 지목', '예: 대') + lf('lsLandArea', '토지 면적 (㎡)', '예: 450.2') + '</div>' +
        '<div class="row2">' + lf('lsBldg', '건물 구조·용도', '예: 철근콘크리트조 / 제1종 근린생활시설') + lf('lsBldgArea', '건물 면적 (㎡)', '예: 1,240.5') + '</div>' +
        '<div class="row2">' + lf('lsPart', '임차할 부분 (층·호)', '예: 1층 102호 전체') + lf('lsPartArea', '그 부분 면적 (㎡)', '예: 66.1') + '</div>' +
        '<p class="field-help">등기사항증명서와 건축물대장에 적힌 대로 적으세요. 한 층의 일부만 빌리면 표준계약서 안내대로 임차할 부분을 표시한 도면을 붙이는 것이 좋습니다.</p>' +
        lf('lsShBiz', '임차목적 (업종)', '예: 카페(휴게음식점), 사무실') +
        '<p class="field-help">제3조에 "( 업종)을 위한 용도로 사용한다"로 들어갑니다. 업종에 따라 건축물 용도가 맞아야 영업신고가 됩니다(예: 일반음식점은 제2종 근린생활시설). 계약 전에 건축물대장(정부24)으로 용도를 보고 시·군·구청에 영업할 수 있는지 물어보세요. 용도를 바꾸려면 허가나 신고가 필요합니다(건축법 제19조).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>보증금·월세</h2>' +
        money('lsDep', '보증금 (원, 없으면 비움)', '50,000,000') +
        '<div class="row2">' + money('lsDown', '계약금 (원)', '') + money('lsMid', '중도금 (원, 없으면 비움)', '') + '</div>' +
        '<div class="row2">' + lf('lsMidDate', '중도금 지급일', '', 'date') + lf('lsBalDate', '잔금 지급일', '', 'date') + '</div>' +
        '<p class="field-help" id="lsBalHelp"></p>' +
        '<div class="row2">' + money('lsRent', '월 차임 (원, 전세면 비움)', '2,500,000') + lf('lsRentDay', '매월 지급일', '예: 10') + '</div>' +
        '<div class="field"><label>월세의 부가가치세</label><div class="aw-chips small">' + pick('lsShVat', 'excl', '불포함 (부가세 별도)') + pick('lsShVat', 'incl', '포함') + '</div></div>' +
        '<p class="field-help" id="lsShVatHelp"></p>' +
        lf('lsAcct', '입금계좌', '예: 폼다은행 123-456-789012 (예금주 박건물)') +
      '</div>' +
      '<div class="form-sec"><h2>환산보증금 (법 보호 범위)</h2>' +
        '<p class="field-help">보증금에 월 차임의 100배를 더한 금액입니다(상가건물 임대차보호법 제2조 제2항, 시행령 제2조). 계약서 제1조 표에 금액이 들어가고, 지역 기준을 넘는지에 따라 법의 보호 범위가 달라집니다. 상가건물이 있는 지역을 고르세요.</p>' +
        '<div class="aw-chips small np-chips">' +
          pick('lsShRegion', 'seoul', '서울') + pick('lsShRegion', 'dense', '과밀억제권역 (서울 제외)') + pick('lsShRegion', 'busan', '부산 (기장군 제외)') + pick('lsShRegion', 'gijang', '부산 기장군') +
          pick('lsShRegion', 'metro', '그 밖의 광역시') + pick('lsShRegion', 'sejong', '세종·파주·화성') + pick('lsShRegion', 'ansan', '안산·용인·김포·경기 광주') + pick('lsShRegion', 'etc', '그 밖의 지역') +
        '</div>' +
        '<p class="field-help" id="lsShConvHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>관리비</h2>' +
        '<div class="aw-chips small">' + pick('lsMgType', 'fixed', '정액') + pick('lsMgType', 'var', '정액 아님 (사용량 등)') + pick('lsMgType', 'none', '없음') + '</div>' +
        '<div id="lsMgFixed">' + money('lsMgTotal', '관리비 월 총액 (원)', '300,000') +
          '<div id="lsMgItems" style="display:none"><p class="field-help">2026년 5월 개정 표준계약서는 정액 관리비가 <b>월 10만원 이상</b>이면 14개 항목별 금액을 적게 합니다. 해당 없는 항목은 비워 두세요.</p>' +
            mgRows +
            '<p class="field-help np-warnline" id="lsMgWarn" style="display:none"></p>' +
          '</div></div>' +
        '<div id="lsMgVarBox" style="display:none">' + lf('lsMgVar', '관리비 항목과 산정방식', '예: 점포별 사용량 비례, 점포 수 비례') + '</div>' +
        '<div id="lsShMgDirectBox">' + lf('lsShMgDirect', '임차인이 직접 내는 공과금 (선택)', '예: 전기료, 수도료는 임차인이 별도로 직접 납부한다.') + '</div>' +
        '<p class="field-help">환산보증금이 지역 기준 이하이고 2026. 5. 12. 이후 체결하거나 갱신한 계약에서 관리비를 내는 임차인은 임대인에게 부과된 관리비 내역을 달라고 요청할 수 있고, 임대인은 위 14개 항목별 금액을 적어 주어야 합니다. 월 관리비가 10만원 미만이면 항목별 금액은 빼고 포함된 항목만 적어 줄 수 있습니다(상가건물 임대차보호법 제19조의2, 시행령 제8조).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>기간</h2>' +
        '<div class="row2">' + lf('lsMoveIn', '상가를 넘겨받는 날 (인도일)', '', 'date') + lf('lsEnd', '임대차 끝나는 날', '', 'date') + '</div>' +
        '<p class="field-help np-warnline" id="lsPeriodWarn" style="display:none"></p>' +
        '<p class="field-help">임차인은 기간이 끝나기 6개월 전부터 1개월 전까지 갱신을 요구할 수 있고, 처음 계약을 포함해 전체 기간 10년까지 쓸 수 있습니다(제10조). 표준계약서 별지에 같은 내용이 들어갑니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>특약사항</h2>' +
        '<p class="field-help">표준계약서에 들어 있는 특약입니다. 항목마다 동의·부동의를 고릅니다. 고르지 않으면 계약서에 빈 네모로 남아 직접 체크할 수 있습니다.</p>' +
        '<div class="field"><label>분쟁이 생기면 소송 전에 상가건물임대차분쟁조정위원회에 먼저 조정 신청</label><div class="aw-chips small">' + pick('lsShSp1', 'agree', '동의') + pick('lsShSp1', 'disagree', '부동의') + '</div></div>' +
        '<div class="field"><label>임차인이 조정을 신청하면 임대인은 조정 절차에 성실하게 응함</label><div class="aw-chips small">' + pick('lsShSp2', 'agree', '동의') + pick('lsShSp2', 'disagree', '부동의') + '</div></div>' +
        '<div class="field"><label>감염병 집합 제한·금지 3개월 이상으로 폐업하면 임차인 해지 (통고 3개월 뒤 효력)</label><div class="aw-chips small">' + pick('lsShSp3', 'agree', '동의') + pick('lsShSp3', 'disagree', '부동의') + '</div></div>' +
        '<div class="field"><label>감염병 집합 제한·금지 기간에 밀린 월세(6개월분까지)는 연체로 보지 않음</label><div class="aw-chips small">' + pick('lsShSp4', 'agree', '동의') + pick('lsShSp4', 'disagree', '부동의') + '</div></div>' +
        '<p class="field-help">폐업 해지권은 특약과 상관없이 법에도 있습니다(상가건물 임대차보호법 제11조의2). 감염병 기간 연체 특례를 정한 제10조의9는 2020. 9. 29.부터 6개월 동안 생긴 연체에만 적용되었습니다.</p>' +
        ta('lsSpecial', '그 밖의 특약 (선택)', '한 줄에 하나씩. 예) 2027. 1. 31.까지 인테리어 공사 기간은 월 차임을 받지 않는다(관리비는 임차인 부담).', 3) +
        '<p class="field-help">상가 계약에서 따로 정해 두는 일이 많은 것: 월세 세금계산서 발급, 원상복구 범위(입주 당시 사진·이전 임차인 시설 철거 여부), 인테리어 공사 기간 월세 면제(렌트프리), 간판 설치, 수선비 분담(표준계약서에는 제4조 말고 따로 칸이 없습니다). 권리금을 주고받으면 국토교통부가 정한 표준권리금계약서를 따로 씁니다(상가건물 임대차보호법 제10조의6).</p>' +
      '</div>' +
      '<div class="form-sec"><h2>별지·작성일</h2>' +
        '<div class="field"><label>별지 법의 보호를 받기 위한 중요사항 (넷째 장)</label><div class="aw-chips small">' + pick('lsAnnex1', 'on', '붙이기') + pick('lsAnnex1', 'off', '빼기') + '</div></div>' +
        lf('date', '계약일', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>계약 전후에 꼭 하세요</h2><ul class="np-warn">' +
        '<li><b>계약 전</b>: 등기사항증명서로 소유자·근저당을 확인하고, 계약하는 사람이 소유자 본인인지 신분증으로 확인하세요. 보증금은 소유자 명의 계좌로 보내세요.</li>' +
        '<li><b>계약 전</b>: 임대인 동의를 받아 미납 국세를 세무서에서 열람할 수 있습니다. 계약한 뒤에는 보증금이 1천만원을 넘으면 임대차 시작일까지 임대인 동의 없이도 열람할 수 있습니다(국세징수법 제109조, 시행령 제97조). 그 상가의 다른 임차인 보증금·확정일자 현황도 임대인 동의를 받아 관할 세무서에 요청할 수 있습니다(상가건물 임대차보호법 제4조 제4항). 표준계약서 1쪽 유의사항은 확인방법을 "별지" 참조라고 하지만 별지에는 이 내용이 없어 여기에 적었습니다.</li>' +
        '<li><b>인도받은 뒤 바로</b>: 사업자등록을 신청하세요. 건물을 넘겨받고 사업자등록을 신청하면 그 다음 날부터 새 건물주 등 제3자에게도 임차권을 주장할 수 있습니다(제3조 제1항). 사업자등록 신청에 임대차계약서 사본이 필요합니다(부가가치세법 시행령 제11조 제3항).</li>' +
        '<li><b>확정일자</b>: 상가는 주민센터가 아니라 <b>관할 세무서</b>에서 받습니다(제4조 제1항). 환산보증금이 지역 기준 이하면 확정일자를 받아야 경매·공매에서 후순위 권리자보다 먼저 보증금을 돌려받습니다(제5조 제2항). 기준을 넘으면 표준계약서 유의사항대로 확정일자를 받을 수 없어 전세권 설정 등을 검토합니다.</li>' +
        '<li><b>임대차 신고</b>: 30일 안에 하는 임대차 신고는 주택만 대상이라 상가는 하지 않습니다(부동산 거래신고 등에 관한 법률 제6조의2).</li>' +
        '<li>계약서가 두 장 이상이므로 출력한 뒤 <b>장마다 간인</b>하세요(표준계약서 맺음 문구).</li>' +
      '</ul></div>';
  }
  // 12/16 전대차: 공공 표준서식이 없어 민법·상가법 조문으로 구성(doc-render lsSub*). 원래 임대인 = lsLl, 전대인(원래 임차인) = lsTn, 전차인 = lsSbSt
  function lsSubForm(pick, money, ta) {
    var party = function (p, h, eg, help) {
      return '<div class="form-sec"><h2>' + h + '</h2>' +
        '<div class="row2">' + lf(p + 'Name', '성명 (법인은 법인명)', eg[0]) + lf(p + 'Tel', '전화', '010-0000-0000') + '</div>' +
        lf(p + 'Addr', '주소', eg[1]) +
        (p === 'lsLl' ? '' : lf(p + 'Id', '주민등록번호 (선택)', '예: 800101-1******')) +
        (help ? '<p class="field-help">' + help + '</p>' : '') +
      '</div>';
    };
    return '<div class="form-sec"><h2>무엇을 다시 빌려주나요</h2>' +
        '<div class="aw-chips small">' + pick('lsSbType', 'home', '주택 (집·방)') + pick('lsSbType', 'shop', '상가·사무실') + '</div>' +
        '<div class="aw-chips small">' + pick('lsSbPay', 'paid', '보증금·월세 받음') + pick('lsSbPay', 'free', '무상 (돈 안 받음)') + '</div>' +
        '<p class="field-help" id="lsSbTypeHelp"></p>' +
        '<div id="lsSbPublicBox"><div class="aw-chips small">' + pick('lsSbPublic', 'on', '공공임대주택·전세임대 (LH·SH 등)') + '</div>' +
          '<p class="field-help" id="lsSbPublicHelp"></p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>임대인(소유자)의 동의</h2>' +
        '<div class="aw-chips small np-chips">' + pick('lsSbConsent', 'sign', '이 계약서에 임대인이 함께 서명') + pick('lsSbConsent', 'paper', '전대차 동의서(별지)에 서명받음') +
          pick('lsSbConsent', 'clause', '원래 계약에 "동의 없이 전대 가능" 특약 있음') + pick('lsSbConsent', 'none', '아직 동의받지 못함') + '</div>' +
        '<p class="field-help" id="lsSbConsentHelp"></p>' +
      '</div>' +
      party('lsTn', '전대인 (지금 빌려 쓰는 임차인)', ['이창업', '경기도 ○○시 새봄로 7']) +
      party('lsSbSt', '전차인 (새로 빌려 쓸 사람)', ['정나눔', '서울특별시 ○○구 나눔로 3']) +
      party('lsLl', '원래 임대인 (소유자)', ['박건물', '서울특별시 ○○구 하늘로 12'], '등기사항증명서의 소유자와 같은지 확인하세요. 공동 소유이면 동의를 누가 해야 하는지도 확인하세요(공유물의 관리는 지분의 과반수로 정합니다, 민법 제265조).') +
      '<div class="form-sec"><h2>원래 임대차 계약</h2>' +
        '<div class="row2">' + lf('lsSbOrigFrom', '원래 계약 시작일', '', 'date') + lf('lsSbOrigTo', '원래 계약 끝나는 날', '', 'date') + '</div>' +
        '<div class="row2">' + money('lsSbOrigDep', '원래 보증금 (원)', '50,000,000') + money('lsSbOrigRent', '원래 월 차임 (원)', '2,500,000') + '</div>' +
        '<p class="field-help">전대인이 임대인과 맺은 계약입니다. 원래 계약서를 보고 적으세요. 전대차는 이 계약 위에 서 있어서, 원래 계약이 끝나거나 해지되면 임대인이 전차인에게 비워 달라고 할 수 있습니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>전대할 부동산</h2>' +
        lf('lsAddr', '소재지', '예: 서울특별시 ○○구 새봄로 45') +
        '<div class="row2">' + lf('lsBldg', '건물 구조·용도', '예: 철근콘크리트조 / 제2종 근린생활시설') + lf('lsBldgArea', '건물 면적 (㎡)', '예: 1,240.5') + '</div>' +
        '<div class="field"><label>전대 범위</label><div class="aw-chips small">' + pick('lsSbWhole', 'all', '빌린 부분 전부') + pick('lsSbWhole', 'part', '일부 (방·공간 하나 등)') + '</div></div>' +
        '<div class="row2">' + lf('lsPart', '전대할 부분', '예: 5층 501호 중 창가 쪽 사무실 1실') + lf('lsPartArea', '그 부분 면적 (㎡)', '예: 18.5') + '</div>' +
        '<p class="field-help" id="lsSbWholeHelp"></p>' +
        '<div id="lsSbBizBox">' + lf('lsShBiz', '전차인의 업종', '예: 디자인 사무실, 카페(휴게음식점)') + '</div>' +
      '</div>' +
      '<div class="form-sec" id="lsSbMoneyBox"><h2>보증금·월세</h2>' +
        money('lsDep', '보증금 (원, 없으면 비움)', '10,000,000') +
        '<div class="row2">' + money('lsDown', '계약금 (원)', '') + money('lsMid', '중도금 (원, 없으면 비움)', '') + '</div>' +
        '<div class="row2">' + lf('lsMidDate', '중도금 지급일', '', 'date') + lf('lsBalDate', '잔금 지급일', '', 'date') + '</div>' +
        '<p class="field-help" id="lsBalHelp"></p>' +
        '<div class="row2">' + money('lsRent', '월 차임 (원)', '700,000') + lf('lsRentDay', '매월 지급일', '예: 10') + '</div>' +
        '<div id="lsSbVatBox"><div class="field"><label>월세의 부가가치세</label><div class="aw-chips small">' + pick('lsShVat', 'excl', '불포함 (부가세 별도)') + pick('lsShVat', 'incl', '포함') + '</div></div>' +
          '<p class="field-help">상가 월세는 부가가치세 과세 대상이라, 포함인지 별도인지 정해 두어야 나중에 다툼이 없습니다. 고르지 않으면 계약서의 두 칸을 모두 비워 둡니다. 세금계산서를 발급할 수 있는지는 전대인의 사업자등록 여부와 유형에 따라 다르니 세무서에 확인하세요.</p></div>' +
        lf('lsAcct', '입금계좌 (전대인 명의)', '예: 폼다은행 123-456-789012 (예금주 이창업)') +
      '</div>' +
      '<div class="form-sec"><h2>관리비·사용료</h2>' +
        '<div class="field"><label>관리비와 수도·전기·가스 사용료는 누가 내나요</label><div class="aw-chips small">' + pick('lsCost', 'tn', '전차인') + pick('lsCost', 'll', '전대인') + '</div></div>' +
        money('lsSbMg', '관리비 월 금액 (원, 선택)', '100,000') +
        '<p class="field-help">일부만 전대하면 관리비를 면적이나 사람 수로 나누는 경우가 많습니다. 나누는 방법은 특약에 적으세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>기간</h2>' +
        '<div class="row2">' + lf('lsMoveIn', '넘겨받는 날 (인도일)', '', 'date') + lf('lsEnd', '전대차 끝나는 날', '', 'date') + '</div>' +
        '<p class="field-help np-warnline" id="lsPeriodWarn" style="display:none"></p>' +
        '<p class="field-help">전대차 기간은 원래 임대차가 끝나는 날을 넘기지 않게 정하세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>특약·별지·작성일</h2>' +
        ta('lsSpecial', '특약 (선택)', '한 줄에 하나씩. 예) 관리비는 면적 비율대로 전차인이 30%를 낸다.', 3) +
        '<div class="field"><label>별지 전대차 동의서 (임대인 서명용 셋째 장)</label><div class="aw-chips small">' + pick('lsSbAnnex', 'on', '붙이기') + pick('lsSbAnnex', 'off', '빼기') + '</div></div>' +
        '<p class="field-help" id="lsSbAnnexHelp"></p>' +
        lf('date', '계약일', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>계약 전후에 꼭 하세요</h2><ul class="np-warn" id="lsSbAfter"></ul></div>';
  }
  // ===== 12/23 임대차 연장·갱신 계약서 (lsKind 'renew') =====
  // 근거 ~/notes/formda-leaserenew/조사요약_1223.md. 법정 서식 없음. 주택임대차보호법 제6조·제6조의3·제7조, 시행령 제8조, 상가건물 임대차보호법 제10조·제11조, 시행령 제4조,
  // 국토부 2020 해석(합의로 5% 초과 갱신 가능, 갱신요구권은 남음), 대법원 2002다23482, 부동산 거래신고법 시행령 제4조의3(기간만 연장은 신고 제외)
  function lsRenewForm(pick, money, ta) {
    var party = function (p, h, eg) {
      return '<div class="form-sec"><h2>' + h + '</h2>' +
        '<div class="row2">' + lf(p + 'Name', '성명 (법인은 법인명)', eg[0]) + lf(p + 'Tel', '전화', '010-0000-0000') + '</div>' +
        lf(p + 'Addr', '주소', eg[1]) +
      '</div>';
    };
    return '' +
      '<div class="form-sec"><h2>문서</h2>' +
        '<div class="field"><label>제목</label><div class="aw-chips small">' + pick('lsRnTitle', 'renew', '임대차 갱신 계약서') + pick('lsRnTitle', 'ext', '임대차 연장 계약서') + pick('lsRnTitle', 're', '재계약서') + '</div>' +
          '<p class="field-help">어느 제목이든 효력은 같습니다. 이 문서는 보증금·월세·기간처럼 바뀌는 것만 적고, 나머지 조건은 기존 계약서를 따르는 한 장짜리 계약서입니다.</p></div>' +
        '<div class="field"><label>건물</label><div class="aw-chips small">' + pick('lsRnBld', 'home', '주택 (전세·월세)') + pick('lsRnBld', 'shop', '상가·사무실') + '</div></div>' +
      '</div>' +
      party('lsLl', '임대인 (집주인)', ['예: 박집주', '서울특별시 ○○구 하늘로 12']) +
      party('lsTn', '임차인 (세입자)', ['예: 이세입', '서울특별시 ○○구 새봄로 45']) +
      '<div class="form-sec"><h2>빌린 곳</h2>' +
        lf('lsAddr', '소재지', '예: 서울특별시 ○○구 새봄로 45') +
        lf('lsPart', '임차할 부분', '예: 101동 1203호 전체') +
      '</div>' +
      '<div class="form-sec"><h2>기존 계약</h2>' +
        lf('lsRnOldDate', '기존 계약일', '', 'date') +
        '<div class="row2">' + lf('lsRnOldFrom', '기존 계약 시작일', '', 'date') + lf('lsRnOldTo', '기존 계약 종료일', '', 'date') + '</div>' +
        '<div class="row2">' + money('lsRnOldDep', '기존 보증금 (원)', '300,000,000') + money('lsRnOldRent', '기존 월 차임 (원, 없으면 비움)', '0') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>어떻게 갱신하나요</h2>' +
        '<div class="aw-chips small">' + pick('lsRnWay', 'agree', '합의 갱신 (재계약)') + pick('lsRnWay', 'right', '계약갱신요구권 행사') + '</div>' +
        '<p class="field-help" id="lsRnWayHelp"></p>' +
        '<div id="lsRnKeepBox" class="field"><div class="aw-chips small">' + pick('lsRnKeep', 'on', '"갱신요구권을 쓴 것이 아니다" 문구 넣기') + '</div>' +
          '<p class="field-help">합의로 갱신했는데 나중에 "그때 갱신요구권을 쓴 것"이라고 다투는 일이 많습니다. 문구를 넣어 두면 임차인이 다음 만기에 갱신요구권을 쓸 수 있다는 점이 분명해집니다.</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>갱신 뒤 조건</h2>' +
        '<div class="row2">' + lf('lsRnFrom', '갱신 시작일 (비우면 기존 종료일 다음 날)', '', 'date') + lf('lsRnTo', '갱신 종료일', '', 'date') + '</div>' +
        '<div class="row2">' + money('lsRnDep', '갱신 뒤 보증금 (원)', '315,000,000') + money('lsRnRent', '갱신 뒤 월 차임 (원, 없으면 비움)', '0') + '</div>' +
        '<div id="lsRnDayBox">' + lf('lsRnRentDay', '월세 내는 날', '예: 매월 25일') + '</div>' +
        '<div id="lsRnPayBox">' + lf('lsRnPayDate', '', '', 'date') + '</div>' +
        '<p class="field-help" id="lsRnCalc" aria-live="polite"></p>' +
        '<p class="field-help np-warnline" id="lsRnWarn" style="display:none"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>특약·작성일</h2>' +
        ta('lsSpecial', '특약 (선택)', '한 줄에 하나씩. 예) 관리비는 기존과 같이 월 15만원으로 한다.', 3) +
        lf('date', '계약일', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>갱신한 뒤에 꼭 하세요</h2><ul class="np-warn" id="lsRnAfter"></ul></div>';
  }
  function leaseForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var money = function (id, label, ph) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" inputmode="numeric" placeholder="' + (ph || '') + '" oninput="Formda.app.onMoney(\'' + id + '\', this)"></div>'; };
    var ta = function (id, label, ph, rows) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + (rows || 2) + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea></div>'; };
    if (cfg.lsKind === 'farm') return lsFarmForm(pick, money, ta);
    if (cfg.lsKind === 'shop') return lsShopForm(pick, money, ta);
    if (cfg.lsKind === 'sub') return lsSubForm(pick, money, ta);
    if (cfg.lsKind === 'renew') return lsRenewForm(pick, money, ta);   // 12/23 연장·갱신
    var free = cfg.lsKind === 'free', wolse = cfg.lsKind === 'wolse';
    var L = free ? ['대주 (빌려주는 사람, 소유자)', '차주 (빌려 쓰는 사람)'] : ['임대인 (집주인)', '임차인 (세입자)'];
    var party = function (p, h, eg) {
      return '<div class="form-sec"><h2>' + h + '</h2>' +
        '<div class="row2">' + lf(p + 'Name', '성명 (법인은 법인명)', eg[0]) + lf(p + 'Tel', '전화', '010-0000-0000') + '</div>' +
        lf(p + 'Addr', '주소', eg[1]) +
        (free ? '' : lf(p + 'Id', '주민등록번호 (선택)', '예: 800101-1******')) +
      '</div>';
    };
    var top = free
      ? '<div class="form-sec"><h2>무상으로 빌려줄 때 먼저 확인하세요</h2><ul class="np-warn">' +
          '<li><b>보증금이나 월세를 조금이라도 주고받았다면 이 계약서에 서명하지 마세요.</b> 보증금을 낸 상가 임차인이 은행에 "무상으로 쓴다"는 확인서를 써 주었고 경매로 산 사람이 그 확인서를 믿고 값을 정했다면, 보증금을 돌려받기 전까지 비워 줄 수 없다고 맞서는 것은 신의칙상 허용되지 않는다고 본 판결이 있습니다(대법원 2016. 12. 1. 선고 2016다228215). 그때는 전세·월세 종류로 쓰세요.</li>' +
          '<li>무상 사용(사용대차)은 주택임대차보호법의 대항력·확정일자 보호를 받지 못합니다.</li>' +
          '<li>함께 살지 않는 가족에게 시가 약 13억 원이 넘는 집을 무상으로 쓰게 하면 무상 사용 이익에 증여세가 붙을 수 있습니다(상속세 및 증여세법 제37조). 세금 판단은 세무서나 세무사에게 확인하세요.</li>' +
          '<li>은행 대출에 내는 "무상거주 사실확인서"는 대출기관이 정한 서식이 따로 있어 이 계약서로 대신할 수 없습니다. 건강보험료 조정에 내는 무상거주 사실확인서는 <a href="/tools/written-statement.html?kind=freelive">진술서 만들기의 무상거주 사실확인서</a>에서 공단 서식 그대로 만들 수 있습니다. 사업자등록이나 전입신고에도 법령상 꼭 내야 하는 서류는 아니어서, 내는 곳에서 받는 서류를 먼저 확인하세요.</li>' +
        '</ul></div>'
      : '<div class="form-sec"><h2>어떻게 계약하나요</h2>' +
          '<div class="aw-chips small">' + pick('lsBroker', 'direct', '직거래 (중개사 없음)') + pick('lsBroker', 'broker', '공인중개사 통해') + '</div>' +
          '<p class="field-help" id="lsBrokerHelp"></p>' +
        '</div>';
    var prop = '<div class="form-sec"><h2>' + (free ? '빌려줄 부동산' : '임차주택의 표시') + '</h2>' +
        lf('lsAddr', '소재지 (도로명주소)', '예: 서울특별시 ○○구 새봄로 45') +
        (free ? '' : '<div class="row2">' + lf('lsLandType', '토지 지목', '예: 대') + lf('lsLandArea', '토지 면적 (㎡)', '예: 330.5') + '</div>') +
        '<div class="row2">' + lf('lsBldg', '건물 구조·용도', '예: 철근콘크리트조 / 공동주택(아파트)') + lf('lsBldgArea', '건물 면적 (㎡)', '예: 84.97') + '</div>' +
        '<div class="row2">' + lf('lsPart', free ? '사용할 부분' : '임차할 부분 (동·층·호)', '예: 101동 1203호 전체') + lf('lsPartArea', '그 부분 면적 (㎡)', '예: 84.97') + '</div>' +
        '<p class="field-help">' + (free ? '사업장이면 실제로 쓰는 부분과 면적을 적으세요. ' : '') + '등기사항증명서(토지·건물)의 표시란과 같게 적으세요. ' + (free ? '상세주소(동·층·호)가 있으면 정확히 적어야 전입신고·사업자등록 주소가 그 집에 맞게 됩니다.' : '상세주소(동·층·호)가 있으면 정확히 적어야 전입신고·확정일자가 그 집에 맞게 됩니다.') + '</p>' +
        (free ? '<div class="field"><label>사용 용도</label><div class="aw-chips small">' + pick('lsUse', 'home', '주거') + pick('lsUse', 'biz', '사업장') + '</div></div>' +
          lf('lsRel', '두 사람의 관계 (선택)', '예: 부모와 자녀') : '') +
      '</div>';
    if (free) {
      return top + party('lsLl', L[0], ['김부모', '서울특별시 ○○구 새봄로 45']) + party('lsTn', L[1], ['김자녀', '서울특별시 ○○구 새봄로 45']) + prop +
        '<div class="form-sec"><h2>기간·비용</h2>' +
          '<div class="row2">' + lf('lsMoveIn', '사용 시작일', '', 'date') + lf('lsEnd', '반환일 (선택)', '', 'date') + '</div>' +
          '<p class="field-help np-warnline" id="lsPeriodWarn" style="display:none"></p>' +
          '<p class="field-help">반환일을 비우면 "반환 시기는 정하지 않는다"로 들어갑니다. 이때 쓰는 목적이 끝나면 돌려주고, 쓰기에 충분한 기간이 지나면 빌려준 사람이 언제든 해지할 수 있습니다(민법 제613조 제2항).</p>' +
          '<div class="field"><label>관리비·공과금은 누가 내나요</label><div class="aw-chips small">' + pick('lsCost', 'tn', '빌려 쓰는 사람') + pick('lsCost', 'll', '빌려주는 사람') + '</div></div>' +
        '</div>' +
        '<div class="form-sec"><h2>특약·작성일</h2>' +
          ta('lsSpecial', '특약 (선택)', '한 줄에 하나씩. 예) 반려동물은 기르지 않는다.', 3) +
          lf('date', '계약일', '', 'date') +
        '</div>';
    }
    return top +
      party('lsLl', L[0], ['박집주', '서울특별시 ○○구 하늘로 12']) +
      party('lsTn', L[1], ['이세입', '경기도 ○○시 새봄로 7']) +
      '<div class="form-sec"><h2>대리인 (선택)</h2>' +
        '<div class="aw-chips small">' + pick('lsAgSide', 'none', '없음') + pick('lsAgSide', 'll', '임대인 대리') + pick('lsAgSide', 'tn', '임차인 대리') + '</div>' +
        '<div id="lsAgBox" style="display:none">' +
          '<div class="row2">' + lf('lsAgName', '대리인 성명', '홍길동') + lf('lsAgId', '대리인 주민등록번호 (선택)', '예: 750101-1******') + '</div>' +
          lf('lsAgAddr', '대리인 주소', '서울특별시 ...') +
          '<p class="field-help">대리인과 계약할 때는 본인의 인감증명서가 붙은 위임장과 대리인 신분증을 확인하고, 보증금은 소유자 본인 계좌로 보내는 것이 안전합니다.</p>' +
        '</div>' +
      '</div>' +
      prop +
      '<div class="form-sec"><h2>계약의 종류</h2>' +
        '<div class="aw-chips small">' + pick('lsType', 'new', '신규 계약') + pick('lsType', 're', '합의 재계약') + pick('lsType', 'renew', '갱신요구권 행사') + '</div>' +
        '<p class="field-help" id="lsTypeHelp"></p>' +
        '<div id="lsPrevBox" style="display:none">' +
          '<div class="row2">' + lf('lsPrevFrom', '갱신 전 계약 시작일', '', 'date') + lf('lsPrevTo', '갱신 전 계약 종료일', '', 'date') + '</div>' +
          '<div class="row2">' + money('lsPrevDep', '갱신 전 보증금 (원)', '300,000,000') + money('lsPrevRent', '갱신 전 월 차임 (원)', '0') + '</div>' +
          '<p class="field-help np-warnline" id="lsRenewWarn" style="display:none"></p>' +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>미납 세금·선순위 확정일자</h2>' +
        '<div class="field"><label>임대인의 미납 국세·지방세</label><div class="aw-chips small">' + pick('lsTax', 'none', '없음') + pick('lsTax', 'yes', '있음') + '</div></div>' +
        '<div id="lsTaxNoteBox" style="display:none">' + lf('lsTaxNote', '있음 - 내용', '예: 종합소득세 미납 약 120만원') + '</div>' +
        '<div class="field"><label>선순위 확정일자 현황 (다가구 등 먼저 들어온 세입자의 보증금)</label><div class="aw-chips small">' + pick('lsSenior', 'none', '해당 없음') + pick('lsSenior', 'yes', '해당 있음') + '</div></div>' +
        '<div id="lsSeniorNoteBox" style="display:none">' + lf('lsSeniorNote', '해당 있음 - 내용', '예: 선순위 보증금 합계 2억원(3세대)') + '</div>' +
        '<p class="field-help">임대인은 계약할 때 확정일자 현황과 국세·지방세 납세증명서를 임차인에게 보여 주어야 합니다. 계약 전에 임차인이 직접 열람하도록 동의해 주는 것으로 갈음할 수도 있습니다(주택임대차보호법 제3조의7). "없음"이면 계약서의 그 칸에 임대인이 직접 서명하거나 날인합니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>' + (wolse ? '보증금·월세' : '보증금') + '</h2>' +
        money('lsDep', '보증금 (원)' + (wolse ? ' (없으면 비움)' : ''), wolse ? '10,000,000' : '300,000,000') +
        '<div class="row2">' + money('lsDown', '계약금 (원)', '') + money('lsMid', '중도금 (원, 없으면 비움)', '') + '</div>' +
        '<div class="row2">' + lf('lsMidDate', '중도금 지급일', '', 'date') + lf('lsBalDate', '잔금 지급일', '', 'date') + '</div>' +
        '<p class="field-help" id="lsBalHelp"></p>' +
        (wolse ? '<div class="row2">' + money('lsRent', '월 차임 (원)', '500,000') + lf('lsRentDay', '매월 지급일', '예: 25') + '</div>' + lf('lsAcct', '입금계좌', '예: 폼다은행 123-456-789012 (예금주 박집주)') : '') +
        '<p class="field-help" id="lsReportHelp"></p>' +
      '</div>' +
      '<div class="form-sec"><h2>관리비</h2>' +
        '<div class="aw-chips small">' + pick('lsMgType', 'fixed', '정액') + pick('lsMgType', 'var', '정액 아님 (사용량 등)') + pick('lsMgType', 'none', '없음') + '</div>' +
        '<div id="lsMgFixed">' + money('lsMgTotal', '관리비 월 총액 (원)', '150,000') +
          '<div id="lsMgItems" style="display:none"><p class="field-help">2023년 10월 개정 표준계약서는 정액 관리비가 <b>월 10만원 이상</b>이면 항목별 금액을 적게 합니다.</p>' +
            '<div class="row2">' + money('lsMg1', '일반관리비') + money('lsMg2', '전기료') + '</div>' +
            '<div class="row2">' + money('lsMg3', '수도료') + money('lsMg4', '가스사용료') + '</div>' +
            '<div class="row2">' + money('lsMg5', '난방비') + money('lsMg6', '인터넷사용료') + '</div>' +
            '<div class="row2">' + money('lsMg7', 'TV사용료') + money('lsMg8', '기타관리비') + '</div>' +
            '<p class="field-help np-warnline" id="lsMgWarn" style="display:none"></p>' +
          '</div></div>' +
        '<div id="lsMgVarBox" style="display:none">' + lf('lsMgVar', '관리비 항목과 산정방식', '예: 세대별 사용량 비례, 세대수 비례') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>기간·입주 전 수리</h2>' +
        '<div class="row2">' + lf('lsMoveIn', '집을 넘겨받는 날 (인도일)', '', 'date') + lf('lsEnd', '임대차 끝나는 날', '', 'date') + '</div>' +
        '<p class="field-help np-warnline" id="lsPeriodWarn" style="display:none"></p>' +
        '<div class="field"><label>입주 전에 고칠 곳</label><div class="aw-chips small">' + pick('lsRepair', 'none', '없음') + pick('lsRepair', 'yes', '있음') + '</div></div>' +
        '<div id="lsRepairBox" style="display:none">' +
          lf('lsRepairWhat', '수리할 내용', '예: 욕실 수전 교체, 도배') +
          '<div class="field"><label>수리 완료 시기</label><div class="aw-chips small">' + pick('lsRepairBy', 'bal', '잔금 지급일까지') + pick('lsRepairBy', 'etc', '기타') + '</div></div>' +
          '<div id="lsRepairByEtcBox" style="display:none">' + lf('lsRepairByEtc', '수리 완료 시기 (기타)', '예: 입주 후 2주 이내') + '</div>' +
          '<div class="field"><label>그때까지 고치지 않으면</label><div class="aw-chips small">' + pick('lsRepairFail', 'deduct', '수리비를 보증금·차임에서 공제') + pick('lsRepairFail', 'etc', '기타') + '</div></div>' +
          '<div id="lsRepairFailEtcBox" style="display:none">' + lf('lsRepairFailEtc', '고치지 않을 때 (기타)', '예: 임차인이 수리하고 영수증으로 청구') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>살면서 생기는 수리비 (제4조, 선택)</h2>' +
        ta('lsLlBurden', '임대인이 부담', '비우면 표준계약서 예시(주요 설비 노후·불량 수선)가 들어갑니다.') +
        ta('lsTnBurden', '임차인이 부담', '비우면 표준계약서 예시(고의·과실 파손, 전구 등 소모품)가 들어갑니다.') +
      '</div>' +
      '<div class="form-sec"><h2>특약사항</h2>' +
        '<p class="field-help">아래는 표준계약서에 들어 있는 특약입니다. 임차인 보호를 위해 기본으로 넣어 두었습니다.</p>' +
        '<div class="field"><label>담보권 설정 금지 특약 (전입·확정일자 받기로 한 날의 다음 날까지 근저당 금지)</label><div class="aw-chips small">' + pick('lsSp1', 'on', '넣기') + pick('lsSp1', 'off', '빼기') + '</div></div>' +
        '<div id="lsSp1Box">' + lf('lsSp1Date', '전입신고·확정일자 받기로 한 날', '', 'date') + '</div>' +
        '<div class="field"><label>미고지 선순위·체납 세금이 나오면 계약금 돌려받고 해제</label><div class="aw-chips small">' + pick('lsSp3', 'on', '넣기') + pick('lsSp3', 'off', '빼기') + '</div></div>' +
        '<div id="lsSp3Box">' + money('lsSp3Amt', '이 금액을 넘는 미납·체납 세금이면 해제 (원)', '0') + '<p class="field-help">0이면 미납·체납 세금이 조금이라도 확인될 때 임대차 시작일까지 계약금을 포기하지 않고 해제할 수 있습니다. 비우면 계약서에 빈칸으로 남습니다.</p></div>' +
        '<p class="field-help np-warnline" id="lsSpWarn" style="display:none"></p>' +
        '<div class="field"><label>분쟁이 생기면 소송 전에 주택임대차분쟁조정위원회 조정부터</label><div class="aw-chips small">' + pick('lsSp4', 'agree', '동의') + pick('lsSp4', 'disagree', '미동의') + '</div></div>' +
        '<div class="field"><label>철거·재건축 계획</label><div class="aw-chips small">' + pick('lsSp5', 'none', '없음') + pick('lsSp5', 'yes', '있음') + '</div></div>' +
        '<div id="lsSp5Box" style="display:none"><div class="row2">' + lf('lsSp5When', '공사 시기', '예: 2028년 상반기') + lf('lsSp5Dur', '소요 기간 (개월)', '예: 24') + '</div>' +
          '<p class="field-help">계약할 때 공사 시기·기간을 포함한 철거·재건축 계획을 구체적으로 알려 두고 그 계획대로 철거·재건축할 때에는 그 사유로 갱신을 거절할 수 있습니다(주택임대차보호법 제6조의3 제1항 제7호 가목).</p></div>' +
        '<div class="field"><label>상세주소가 없는 집이면, 임차인의 상세주소 부여 신청에 소유자가</label><div class="aw-chips small">' + pick('lsSp6', 'agree', '동의') + pick('lsSp6', 'disagree', '미동의') + '</div></div>' +
        ta('lsSpecial', '그 밖의 특약 (선택)', '한 줄에 하나씩. 예) 반려동물(소형견 1마리)을 기르는 것에 동의한다.', 3) +
      '</div>' +
      '<div class="form-sec"><h2>별지·작성일</h2>' +
        '<div class="field"><label>별지1 법의 보호를 받기 위한 중요사항 (넷째 장)</label><div class="aw-chips small">' + pick('lsAnnex1', 'on', '붙이기') + pick('lsAnnex1', 'off', '빼기') + '</div></div>' +
        '<div class="field"><label>별지2 계약갱신 거절통지서 빈 양식</label><div class="aw-chips small">' + pick('lsAnnex2', 'on', '붙이기') + pick('lsAnnex2', 'off', '빼기') + '</div></div>' +
        '<p class="field-help">별지는 표준계약서 본문(1쪽 안내·제8조)과 별지1이 가리키는 문서입니다. 빼도 본문의 별지 안내 문구는 원문대로 남으니, 빼고 출력했다면 필요할 때 이 화면에서 별지를 붙여 따로 출력해 두세요.</p>' +
        lf('date', '계약일', '', 'date') +
      '</div>' +
      '<div class="form-sec"><h2>계약 전후에 꼭 하세요</h2><ul class="np-warn">' +
        '<li><b>계약 전</b>: 등기사항증명서로 소유자·근저당을 확인하고, 계약하는 사람이 소유자 본인인지 신분증으로 확인하세요. 보증금은 소유자 명의 계좌로 보내세요.</li>' +
        '<li><b>계약 전</b>: 임대인 동의를 받아 미납 국세(가까운 세무서 어디서나)·지방세와 확정일자 현황(주민센터·등기소)을 확인할 수 있습니다. 계약한 뒤에는 보증금이 1천만원을 넘으면 임대차 시작일까지 임대인 동의 없이도 미납 국세를 열람할 수 있습니다(국세징수법 제109조).</li>' +
        '<li><b>계약일부터 30일 안</b>: 신고 대상 지역에서 보증금 6천만원 또는 월 차임 30만원을 넘으면 주택 임대차 신고를 해야 합니다. 계약서를 내고 신고를 마치면 확정일자가 따로 필요 없습니다. 계약서만 내서 한 사람이 신고하려면 임대인·임차인 주민등록번호와 연락처가 모두 적혀 있어야 합니다(같은 법 시행규칙 제6조의2 제9항).</li>' +
        '<li><b>잔금·입주일</b>: 이사하는 날 바로 전입신고를 하고 확정일자를 받는 것이 안전합니다(전입신고 법정 기한은 이사 후 14일이지만, 보증금을 지키려면 이사 당일에 하는 것이 좋습니다). 대항력은 집을 넘겨받고 전입신고를 마친 다음 날부터 생깁니다(주택임대차보호법 제3조 제1항).</li>' +
        '<li>확정일자를 받으려면 계약서가 두 장 이상일 때 <b>장마다 간인</b>을 하고, 글자가 이어져야 할 곳에 빈 공간이 있으면 직선이나 사선을 그어 다른 글자가 없음을 표시하고, 고친 곳에는 여백에 고친 글자 수를 적고 서명이나 날인을 해야 합니다.</li>' +
      '</ul></div>';
  }
  // 12/11 고소장. 칸 = 경찰 고소장 표준서식 1~8항 + 별지. 죄명 칩은 고소취지 죄명을 채우고 경찰 간이고소장(사기·폭행·모욕명예훼손)의 확인 질문을 안내로 보여 준다
  function complaintForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var ta = function (id, label, rows, ph, help) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + rows + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea>' + (help ? '<p class="field-help">' + help + '</p>' : '') + '</div>'; };
    var crimes = ['사기', '폭행', '모욕', '명예훼손', '협박', '횡령'];
    var evRow = function (pre, i, l2) {
      var g = pre === 'cpD' ? '증거서류 ' : '증거물 ', aria = function (h, k) { return h.replace('<input id="f-' + k + '"', '<input aria-label="' + g + i + ' ' + (k.slice(-1) === 'N' ? '증거' : l2) + '" id="f-' + k + '"'); };
      return '<div class="cp-evrow"><span class="cp-evn">' + i + '</span>' + aria(lf(pre + i + 'N', i === 1 ? '증거' : '', i === 1 ? (pre === 'cpD' ? '예: 계좌이체 내역' : '예: 휴대전화(대화 원본)') : ''), pre + i + 'N') +
        aria(lf(pre + i + 'W', i === 1 ? l2 : '', i === 1 ? (pre === 'cpD' ? '예: △△은행' : '예: 고소인') : ''), pre + i + 'W') +
        '<div class="aw-chips small cp-evs">' + pick(pre + i + 'S', 'now', '접수 때 제출') + pick(pre + i + 'S', 'later', '수사 중 제출') + '</div></div>';
    };
    return '' +
      '<div class="form-sec"><h2>내는 곳</h2>' +
        lf('cpTo', '경찰서 이름', '예: 서울○○경찰서') +
        '<p class="field-help">고소는 서면이나 말로 <b>사법경찰관</b>에게 합니다(형사소송법 제237조, 2026. 10. 2. 시행). 경찰서 민원실에 직접 내거나 출석이 어려우면 우편으로 보낼 수 있고(서울경찰청 안내), 경찰은 관할과 상관없이 고소를 접수합니다(범죄수사규칙 제49조). 모르면 가까운 경찰서 이름을 적으세요. 문서 맨 아래 "○○경찰서 귀중"에 들어갑니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>1. 고소인 (피해자)</h2>' +
        '<div class="row2">' + lf('cpName', '성명 (필수)', '김민지') + lf('cpId', '주민등록번호', '예: 950314-2******') + '</div>' +
        lf('cpAddr', '주소 (현 거주지)', '서울특별시 ○○구 ...') +
        '<div class="row2">' + lf('cpJob', '직업 (선택)', '회사원') + lf('cpOffice', '사무실 주소 (선택)', '') + '</div>' +
        '<div class="row2">' + lf('cpTel', '휴대폰', '010-0000-0000') + lf('cpTel2', '자택·사무실 전화 (선택)', '') + '</div>' +
        lf('cpEmail', '이메일 (선택)', '') +
        sealField(cfg, '도장 이미지 (선택)') +
        '<p class="field-help">표준서식은 고소인이 <b>직접 자필로 서명하고 도장(또는 지장)</b>을 찍게 되어 있습니다. 도장 이미지를 넣었더라도 출력한 뒤 이름 옆에 직접 서명하세요.</p>' +
        '<div class="field"><label>대리인에 의한 고소</label><div class="aw-chips small">' + pick('cpAgType', 'none', '본인이 고소') + pick('cpAgType', 'legal', '법정대리인 (미성년자의 부모 등)') + pick('cpAgType', 'attorney', '변호사 고소대리') + '</div>' +
          '<p class="field-help">고소인 칸에는 피해자 본인을 적습니다. 부모나 변호사가 대신 내면 여기서 고르세요. 그 밖의 사람(가족 등)이 대신 내려면 고소인 본인의 위임장과 인감증명서를 붙입니다(경찰수사규칙 제23조, 경찰 위임장 서식).</p></div>' +
        '<div id="cpAgBox" style="display:none"><div class="row2">' + lf('cpAgName', '대리인 성명', '이름만 (예: 김정수)') + lf('cpAgTel', '대리인 연락처', '') + '</div>' +
          '<p class="field-help">법정대리인은 가족관계증명서처럼 관계를 증명하는 서류를, 변호사는 위임장(선임을 증명하는 서류)을 붙여야 합니다(표준서식 안내, 경찰수사규칙 제23조). 대리인은 문서 아래 "제출인"란에도 들어갑니다.</p></div>' +
      '</div>' +
      '<div class="form-sec"><h2>2. 피고소인 (상대방)</h2>' +
        '<div class="row2">' + lf('cxName', '성명', '모르면 비워 두세요') + lf('cxId', '주민등록번호 (아는 경우)', '') + '</div>' +
        lf('cxAddr', '주소 (아는 경우)', '') +
        '<div class="row2">' + lf('cxJob', '직업 (아는 경우)', '') + lf('cxOffice', '사무실 주소 (아는 경우)', '') + '</div>' +
        '<div class="row2">' + lf('cxTel', '휴대폰 (아는 경우)', '') + lf('cxTel2', '다른 전화 (아는 경우)', '') + '</div>' +
        lf('cxEmail', '이메일 (아는 경우)', '') +
        ta('cxEtc', '기타사항', 3, '이름을 모르면 성별·외모·인상착의, 온라인이면 사이트·아이디(닉네임)·계좌번호처럼 상대를 특정할 정보를 적으세요.', '모르는 칸은 비워 두면 됩니다. 상대가 여러 명이면 기타사항에 나머지 사람을 적으세요.') +
      '</div>' +
      '<div class="form-sec"><h2>3. 고소취지 (죄명)</h2>' +
        '<div class="field"><label>죄명 (필수)</label><input id="f-cpCrime" placeholder="예: 사기" oninput="Formda.app.onField(\'cpCrime\', this.value)">' +
          '<div class="aw-chips small" style="margin-top:8px">' + crimes.map(function (c) { return pick('cpCrime', c, c); }).join('') + '</div>' +
          '<p class="field-help">문서에는 "고소인은 피고소인을 <b>○○죄</b>로 고소하오니 처벌하여 주시기 바랍니다."로 들어갑니다. 죄명을 정확히 몰라도 괜찮습니다. 수사기관이 범죄사실을 보고 판단합니다. 여러 개면 쉼표로 나눠 적으세요.</p>' +
          '<div class="np-guide" id="cpGuideBox" style="display:none"></div></div>' +
      '</div>' +
      '<div class="form-sec"><h2>4. 범죄사실</h2>' +
        ta('cpFacts', '범죄사실 (필수)', 9, '언제(일시), 어디서(장소), 누가, 어떤 방법으로, 어떤 결과(피해)가 생겼는지 차례로 적으세요.', '알고 있는 지식·경험과 증거로 사실이라고 볼 수 있는 내용만 적으세요. 추측이나 감정 표현은 고소이유에 짧게 적는 편이 낫습니다. 문서 둘째 장에 들어가며, 한 장을 넘으면 더 입력되지 않습니다. 길면 핵심만 적고 끝에 "자세한 경위는 별지와 같습니다"라고 쓴 뒤 따로 적은 종이를 붙이세요.') +
      '</div>' +
      '<div class="form-sec"><h2>5. 고소이유</h2>' +
        ta('cpReason', '고소이유 (선택)', 4, '범행 경위와 정황, 고소하게 된 동기와 사유를 간략히 적으세요.', '') +
      '</div>' +
      '<div class="form-sec"><h2>6. 증거자료</h2>' +
        '<div class="aw-chips small">' + pick('cpEv', 'none', '진술 외 증거 없음') + pick('cpEv', 'yes', '증거 있음 (별지 목록 붙이기)') + '</div>' +
        '<div id="cpEvBox" style="display:none">' +
          '<p class="field-help">별지 "증거자료 세부 목록"이 마지막 장에 붙습니다. 증거는 고소장과 함께 내거나 경찰서 출석 조사 때 낼 수 있습니다.</p>' +
          '<div class="cp-evh">인적증거 (목격자·참고인, 선택)</div>' +
          '<div class="row2">' + lf('cpWName', '성명', '') + lf('cpWId', '주민등록번호 (아는 경우)', '') + '</div>' +
          lf('cpWAddr', '주소', '') +
          '<div class="row2">' + lf('cpWJob', '직업', '') + lf('cpWTel', '전화', '') + '</div>' +
          ta('cpWWhat', '입증하려는 내용', 2, '예: 폭행 장면을 바로 옆에서 봄. 연락처를 모르면 성별·외모를 적으세요.', '') +
          '<div class="cp-evh">증거서류 (진술서·차용증·각서·금융거래내역·진단서 등)</div>' + [1, 2, 3, 4, 5].map(function (i) { return evRow('cpD', i, '작성자'); }).join('') +
          '<div class="cp-evh">증거물 (휴대전화·사진·영상 등)</div>' + [1, 2, 3, 4, 5].map(function (i) { return evRow('cpO', i, '소유자'); }).join('') +
          ta('cpEvEtc', '기타 증거 (선택)', 2, '', '') +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>7. 관련사건의 수사·재판 여부</h2>' +
        '<div class="field"><label>① 같은 내용으로 다른 수사기관(경찰서, 중대범죄수사청, 2026년 10월 1일까지의 검찰청 등)에 고소한 적이 있나요? (필수)</label><div class="aw-chips small">' + pick('cpDup', 'no', '없습니다') + pick('cpDup', 'yes', '있습니다') + '</div></div>' +
        '<div class="field"><label>② 관련 사건이나 공범을 다른 수사기관(공소청 포함)에서 수사 중인가요? (필수)</label><div class="aw-chips small">' + pick('cpRel', 'no', '수사 중이 아닙니다') + pick('cpRel', 'yes', '수사 중입니다') + '</div></div>' +
        '<div class="field"><label>③ 이 일로 법원에서 민사소송 중인가요?</label><div class="aw-chips small">' + pick('cpCivil', 'no', '아닙니다') + pick('cpCivil', 'yes', '민사소송 중입니다') + '</div></div>' +
        '<p class="field-help np-warnline" id="cpDupWarn" style="display:none"></p>' +
        ta('cpRelEtc', '기타사항 (선택)', 2, '수사·재판 중이면 어느 수사기관·법원인지 아는 범위에서 적으세요.', '①, ②는 표준서식에서 반드시 표시하게 되어 있습니다. 문서의 "다른 수사기관"은 경찰 서식의 "검찰청 또는 경찰서"를 2026년 10월 검찰청 폐지에 맞춰 중대범죄수사청 고소장 서식의 표현으로 바꾼 것입니다.') +
      '</div>' +
      '<div class="form-sec"><h2>8. 기타·작성일</h2>' +
        ta('cpEtc', '기타 (선택)', 2, '', '') +
        lf('date', '작성일 (제출일)', '', 'date') +
        '<p class="field-help">표준서식은 고소장 제출일을 적고, 고소인이 <b>직접 자필로 서명하고 도장(또는 지장)</b>을 찍게 되어 있습니다. 출력한 뒤 서명하세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>내기 전에 꼭 확인하세요</h2><ul class="np-warn">' +
        '<li>다른 사람이 형사처분을 받게 할 목적으로 <b>거짓 사실을 고소하면 무고죄</b>(10년 이하의 징역 또는 1천500만원 이하의 벌금)로 처벌됩니다(형법 제156조). 고소장 끝의 진실확약도 이 내용입니다.</li>' +
        '<li>고소장이라는 이름으로 내도 ① 내용이 분명하지 않거나 구체적 사실이 없을 때 ② 처벌을 원한다는 뜻이 없을 때 ③ 본인 뜻인지 확인되지 않을 때 ④ 같은 사실로 두 번 고소했을 때는 <b>진정</b>으로 처리될 수 있습니다(경찰수사규칙 제21조 제2항).</li>' +
        '<li><b>친고죄</b>(모욕, 사자 명예훼손, 비밀침해 등)는 범인을 알게 된 날부터 <b>6개월</b>이 지나면 고소할 수 없습니다(형사소송법 제230조).</li>' +
        '<li>자기나 배우자의 부모·조부모 같은 직계존속은 원칙적으로 고소할 수 없습니다(형사소송법 제224조). 다만 성폭력·가정폭력·아동학대 범죄와 친족 사이의 재산범죄(사기·횡령 등)는 고소할 수 있습니다(성폭력처벌법 제18조, 가정폭력처벌법 제6조 제2항, 아동학대처벌법 제10조의4 제2항, 형법 제328조). 재산범죄는 2024년 6월 27일 이후에 저지른 일부터 적용됩니다.</li>' +
        '<li>고소한 뒤 경찰은 수리한 날부터 3개월 안에 수사를 마치고 송치 여부를 정해야 하며, 송치하지 않으면 그 이유를 서면으로 알려 줍니다. 결정에 이의가 있으면 통지를 받은 날부터 3개월 안에 이의신청을 할 수 있습니다(형사소송법 제238조·제245조의6·제245조의7).</li>' +
      '</ul></div>';
  }
  // 12/11 부모 동의서(parent-consent): 종류 alba(노동부 2025 표준근로계약서 안 「친권자(후견인) 동의서」 원문) / stay(숙박, 법정 서식 없음)
  // / sauna(공중위생관리법 시행규칙 별표4 2.라.(11) 출입동의서 기재사항) / etc(국내 여행·캠프·행사). 근거 ~/notes/formda-parentconsent/설계안_1211.txt
  function pcForm(cfg) {
    var k = cfg.pcKind || 'alba';
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var ta = function (id, label, ph, rows) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + (rows || 2) + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea></div>'; };
    var warn = function (id) { return '<p class="field-help np-warnline" id="' + id + '" style="display:none"></p>'; };
    var who = k === 'alba' ? '연소근로자' : '청소년';
    var child = '<div class="form-sec"><h2>' + (k === 'alba' ? '일하는 자녀 (연소근로자)' : '자녀 (청소년)') + '</h2>' +
      '<div class="row2">' + lf('pcCName', '성명', '김하늘') + lf('pcCBirth', '생년월일', '', 'date') + '</div>' +
      (k === 'alba' || k === 'sauna' ? lf('pcCAddr', '주소', '서울특별시 ...') : '') +
      (k === 'sauna' ? '' : '<div class="row2">' + lf('pcCTel', '연락처', '010-0000-0000') + (k === 'alba' ? '' : lf('pcCSchool', '학교·학년 (선택)', '○○고등학교 2학년')) + '</div>') +
      warn('pcAgeWarn') +
    '</div>';
    var parent = '<div class="form-sec"><h2>' + (k === 'alba' || k === 'sauna' ? '친권자 (후견인)' : '보호자 (부모)') + '</h2>' +
      '<div class="row2">' + lf('pcPName', '성명', '김부모') + lf('pcPRel', who + (k === 'alba' ? '와의 관계' : '과의 관계'), '부 / 모 / 후견인') + '</div>' +
      (k === 'alba' || k === 'sauna' ? '<div class="row2">' + lf('pcPBirth', '생년월일', '', 'date') + lf('pcPTel', k === 'sauna' ? '연락전화' : '연락처', '010-0000-0000') + '</div>' + lf('pcPAddr', '주소', '서울특별시 ...')
        : lf('pcPTel', '연락처 (숙박·활동 중 연락받을 번호)', '010-0000-0000')) +
      sealField(cfg, '도장·서명 이미지 (선택)') +
      (k === 'stay' || k === 'etc'
        ? '<div class="field"><label>부모 두 분 모두 서명</label><div class="aw-chips small">' + pick('pcTwo', 'on', '두 번째 보호자 넣기') + '</div>' +
          '<div id="pcTwoBox" style="display:none;margin-top:8px"><div class="row2">' + lf('pcQName', '두 번째 보호자 성명', '이부모') + lf('pcQRel', '관계', '모') + '</div>' + lf('pcQTel', '연락처 (선택)', '010-0000-0000') + '</div>' +
          '<p class="field-help">부모가 혼인 중이면 친권을 함께 행사하는 것이 원칙입니다(민법 제909조 제2항). 받는 곳이 두 분 서명을 요구하면 켜세요.</p></div>'
        : '') +
    '</div>';
    var body = '';
    if (k === 'alba') {
      body = '<div class="form-sec"><h2>사업장 개요</h2>' +
        '<div class="row2">' + lf('pcBizName', '회사명 (가게 이름)', '폼다 카페 강남점') + lf('pcBizCeo', '대표자', '박사장') + '</div>' +
        lf('pcBizAddr', '회사주소', '서울특별시 ...') +
        lf('pcBizTel', '회사전화', '02-000-0000') +
        '<p class="field-help">고용노동부 표준근로계약서에 함께 실린 <b>친권자(후견인) 동의서</b> 양식 그대로입니다. 18세 미만을 고용한 사업장은 이 동의서와 가족관계증명서를 갖춰 두어야 합니다(근로기준법 제66조, 위반 시 500만원 이하 과태료).</p>' +
      '</div>';
    } else if (k === 'stay') {
      body = '<div class="form-sec"><h2>숙박 정보</h2>' +
        '<div class="row2">' + lf('pcPlace', '숙소 이름', '○○펜션') + lf('pcPlaceAddr', '숙소 주소 (선택)', '강원특별자치도 ...') + '</div>' +
        '<div class="row2">' + lf('pcFrom', '입실일', '', 'date') + lf('pcTo', '퇴실일', '', 'date') + '</div>' + warn('pcDateWarn') +
        ta('pcWith', '함께 묵는 사람 (한 줄에 한 명)', '예) 이바다 (친구, 010-0000-0000)', 3) +
        '<p class="field-help">숙박 동의서는 법으로 정한 서식이 없어 숙소마다 요구하는 서식과 서류가 다릅니다. 예약할 때 이 동의서로 되는지, 가족관계증명서나 부모 통화 확인이 필요한지 먼저 물어보세요. 청소년끼리 <b>남녀가 함께 묵는 것은 동의서가 있어도 안 됩니다</b>(청소년 보호법 제30조 제8호).</p>' +
      '</div>';
    } else if (k === 'sauna') {
      body = '<div class="form-sec"><h2>출입 사유 및 출입 허용 일시</h2>' +
        lf('pcPlace', '업소 이름 (선택)', '○○찜질방') +
        lf('pcReason', '출입 사유', '가족 여행 중 숙박 / 친구와 이용') +
        lf('pcDay', '출입 날짜', '', 'date') + '<div class="row2">' + lf('pcTFrom', '허용 시작 시각', '', 'time') + lf('pcTTo', '허용 끝 시각', '', 'time') + '</div>' + warn('pcDateWarn') +
        '<p class="field-help">24시간 찜질방은 오후 10시부터 오전 5시 사이에서 시·도가 정한 시간에 청소년 출입을 제한합니다. 친권자·후견인이 함께 가거나 <b>이 출입동의서</b>를 받으면 예외입니다(공중위생관리법 시행규칙 별표 4). 문서의 항목은 같은 별표가 정한 기재사항 그대로이고, 맨 아래 영업자 확인란은 업소가 적습니다.</p>' +
      '</div>';
    } else {
      body = '<div class="form-sec"><h2>활동 정보</h2>' +
        '<div class="field"><label>어떤 활동인가요?</label><div class="aw-chips small">' + pick('pcUse', 'trip', '국내 여행') + pick('pcUse', 'camp', '수련회·캠프') + pick('pcUse', 'event', '행사·대회 참가') + pick('pcUse', 'other', '그 밖의 활동') + '</div></div>' +
        lf('pcAct', '활동 내용', '친구 3명과 부산 여행') +
        '<div class="row2">' + lf('pcPlace', '장소', '부산광역시 해운대구') + lf('pcPlaceAddr', '주최·숙소 (선택)', '○○호텔 / ○○청소년수련원') + '</div>' +
        '<div class="row2">' + lf('pcFrom', '시작일', '', 'date') + lf('pcTo', '끝나는 날', '', 'date') + '</div>' + warn('pcDateWarn') +
        '<div class="row2">' + lf('pcLead', '인솔자·동행인 (선택)', '이선생 (담임교사)') + lf('pcLeadTel', '인솔자 연락처 (선택)', '010-0000-0000') + '</div>' +
        '<p class="field-help" id="pcCampHelp" style="display:none">신고된 청소년수련활동(숙박형 등)은 참가 전에 건강진단서나 <b>건강상태 확인서</b>(청소년활동 진흥법 시행규칙 별지 제6호서식 등) 중 하나를 냅니다(같은 법 제9조의3). 주최 측 안내를 확인하세요.</p>' +
      '</div>';
    }
    var end = '<div class="form-sec"><h2>' + (k === 'alba' ? '작성' : '특이사항·작성') + '</h2>' +
      (k === 'alba' ? '' : ta('pcSpecial', '특이사항 (선택)', k === 'sauna' ? '예) 오전 6시에 보호자가 데리러 갑니다.' : '예) 알레르기·복용 약, 귀가 시각, 비상시 연락 순서')) +
      lf('date', '작성일', '', 'date') +
      (k === 'alba' ? '' : '<div class="field"><label>첨부 서류</label><div class="aw-chips small">' + pick('pcAtt', 'on', '가족관계증명서 1부') + '</div><p class="field-help">받는 곳이 부모 관계 확인 서류를 요구하면 가족관계증명서를 붙이고 켜 두세요.</p></div>') +
    '</div>';
    var link = '<p class="field-help">해외여행이면 <a href="/tools/travel-consent.html">미성년자 해외여행동의서</a>를 쓰세요. 여권 발급 동의서는 정부 서식(여권법 시행규칙 별지 제1호의3)이라 여권 민원실에서 받습니다.</p>';
    return child + parent + body + end + '<div class="form-sec">' + link + '</div>';
  }
  // 12/14 체험학습 신청서·보고서(field-trip): 종류 apply(신청서 + 대리 인솔 위임장 별지) / report(결과 보고서 + 사진 별지)
  // 근거 ~/notes/formda-trip/규정조사_1214.md·수요서식조사_1214.md (학교 서식 8곳 공통 칸, 교육청 지침 6곳)
  function tpForm(cfg) {
    var k = cfg.tpKind || 'apply';
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var ta = function (id, label, ph, rows, help) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + (rows || 2) + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea>' + (help ? '<p class="field-help"' + (help.id ? ' id="' + help.id + '"' : '') + '>' + (help.t || '') + '</p>' : '') + '</div>'; };
    var warn = function (id) { return '<p class="field-help np-warnline" id="' + id + '" style="display:none"></p>'; };
    var head = '<div class="form-sec"><h2>문서 제목</h2>' +
      '<div class="aw-chips small">' + pick('tpName', 'out', '교외체험학습') + pick('tpName', 'field', '현장체험학습') + '</div>' +
      '<p class="field-help">학교 안내문에 적힌 이름에 맞추세요. 보호자와 함께 가는 개인 체험학습을 학교에 따라 교외체험학습, 현장체험학습, 개인별 체험학습 등으로 부릅니다.</p>' +
    '</div>';
    var stu = '<div class="form-sec"><h2>학생</h2>' +
      lf('tpSchool', '학교 이름', '○○초등학교') +
      '<div class="row3">' + lf('tpGrade', '학년', '4') + lf('tpClass', '반', '2') + lf('tpNo', '번호', '15') + '</div>' +
      '<div class="row2">' + lf('tpStu', '성명 (필수)', '김하늘') + (k === 'apply' ? lf('tpStuTel', '학생 연락처 (선택)', '010-0000-0000') : '') + '</div>' +
    '</div>';
    var trip = '<div class="form-sec"><h2>체험학습</h2>' +
      '<div class="row2">' + lf('tpFrom', '시작일', '', 'date') + lf('tpTo', '끝나는 날', '', 'date') + '</div>' +
      warn('tpDateWarn') +
      lf('tpDays', '체험학습 일수 (선택)', '예: 3일') +
      '<p class="field-help" id="tpDaysHelp"></p>' +
      (k === 'apply' ? lf('tpUsed', '올해 이미 쓴 체험학습 일수 (선택)', '예: 2일') +
        '<p class="field-help">학교 서식에 "누적 일수"나 "연간 인정 일수" 칸이 있으면 적으세요. 연간 허용 일수는 학교마다 다릅니다.</p>' : '') +
      '<div class="row2">' + lf('tpPlace', '장소 (목적지)', '경상북도 경주시') + (k === 'apply' ? lf('tpStay', '숙박 장소 (선택)', '○○호텔') : '') + '</div>' +
      '<div class="field"><div class="aw-chips small">' + pick('tpAbroad', 'on', '국외 (해외)') + '</div><p class="field-help" id="tpAbroadHelp" style="display:none">국외 체험학습은 비행기표나 출입국사실증명서처럼 날짜를 확인할 수 있는 자료를 요구하는 학교가 있습니다. 학교 안내문을 확인하세요.</p></div>' +
      '<div class="field"><label>학습 형태</label><div class="aw-chips small">' + [['family', '가족 동반 여행'], ['kin', '친인척 방문'], ['heritage', '고적 답사·향토 행사'], ['exp', '체험 활동'], ['etc', '기타']].map(function (x) { return pick('tpType', x[0], x[1]); }).join('') + '</div>' +
        '<div id="tpTypeEtcBox" style="display:none;margin-top:8px">' + lf('tpTypeEtc', '기타 내용', '예: 가족 행사 참석') + '</div></div>' +
      (k === 'apply'
        ? lf('tpPurpose', '목적', '역사 유적을 직접 보며 교과서 내용 체험') +
          ta('tpPlan', '계획 (날짜별로 한 줄씩)', '예) 1일차: 불국사·석굴암 견학&#10;2일차: 국립경주박물관 관람', 4)
        : lf('tpTitle', '보고서 제목', '천년 고도 경주 역사 탐방') + lf('tpWith', '함께 간 사람 (선택)', '아버지, 어머니, 동생')) +
    '</div>';
    var guard = '<div class="form-sec"><h2>' + (k === 'apply' ? '보호자·인솔자' : '보호자') + '</h2>' +
      '<div class="row3">' + lf('tpPName', '보호자 성명', '김부모') + lf('tpPRel', '관계', '부') + (k === 'apply' ? lf('tpPTel', '연락처', '010-0000-0000') : '') + '</div>' +
      (k === 'apply'
        ? '<div class="field"><label>인솔자</label><div class="aw-chips small">' + pick('tpLead', 'same', '보호자가 직접 인솔') + pick('tpLead', 'other', '다른 어른이 인솔 (위임장 붙이기)') + '</div>' +
            '<div id="tpLeadBox" style="display:none;margin-top:8px">' +
              '<div class="row3">' + lf('tpLName', '인솔자 성명', '이할머니') + lf('tpLRel', '학생과의 관계', '외할머니') + lf('tpLTel', '연락처', '010-0000-0000') + '</div>' +
              lf('tpLAddr', '인솔자 주소 (선택)', '서울특별시 ...') +
              lf('tpLWhy', '위임 사유', '부모 모두 직장 근무로 동행이 어려움') +
              '<p class="field-help">둘째 장에 "대리 인솔 위임장"과 인솔자 서약이 붙습니다. 별도 위임장을 받지 않고 신청서로 갈음하는 학교도 있으니 학교 안내를 확인하세요. 경기·대전 지침은 인솔자를 성인으로 정하고, 학교에 따라 만 19세 이상처럼 나이를 적어 두기도 합니다.</p>' +
            '</div></div>'
        : '') +
    '</div>';
    var body = '';
    if (k === 'report') {
      body = '<div class="form-sec"><h2>체험학습 내용</h2>' +
        '<div class="field"><div class="aw-chips small">' + pick('tpBlank', 'on', '내용 칸 비워서 인쇄 (손으로 쓰기)') + '</div><p class="field-help">학생이 직접 손으로 쓰게 하는 학교가 있습니다. 켜면 내용 칸을 빈칸으로 인쇄합니다.</p></div>' +
        '<div id="tpWriteBox">' +
          ta('tpContent', '체험학습 내용', '예) 첫째 날 불국사에 갔다. 다보탑과 석가탑을 직접 보니...', 9, { id: 'tpCount', t: '' }) +
          '<p class="field-help">어디서 무엇을 보고 했는지 날짜 순서대로 쓰고, 새로 알게 된 것을 한두 가지 적으면 됩니다. 학생이 직접 쓰게 하는 학교가 많으니 아이와 함께 정리하세요.</p>' +
          ta('tpFeel', '느낀 점 (선택, 쓰면 칸이 따로 생김)', '예) 사진으로만 보던 석굴암을 직접 보니...', 3) +
        '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>사진 (선택, 4장까지)</h2>' +
        '<p class="field-help">둘째 장 "체험학습 사진"에 붙습니다. 학생이 나온 사진이나 장소를 알 수 있는 사진을 요구하는 학교가 많습니다. 사진은 서버로 보내지 않고 이 화면에서만 씁니다.</p>' +
        [1, 2, 3, 4].map(function (i) {
          return '<div class="tp-phrow"><div class="seal-upload"><label class="seal-btn" for="f-tpPhF' + i + '">사진 ' + i + '</label>' +
            '<input id="f-tpPhF' + i + '" type="file" accept="image/*" onchange="Formda.app.onTripPhoto(this, ' + i + ')" hidden>' +
            '<button class="seal-clear" type="button" onclick="Formda.app.clearTripPhoto(' + i + ')">제거</button></div>' +
            '<span class="seal-name" id="tpPhName' + i + '"></span>' +
            '<input id="f-tpPc' + i + '" placeholder="사진 설명 (예: 1일차 불국사 다보탑 앞)" aria-label="사진 ' + i + ' 설명" oninput="Formda.app.onField(\'tpPc' + i + '\', this.value)"></div>';
        }).join('') +
      '</div>';
    }
    var end = '<div class="form-sec"><h2>' + (k === 'apply' ? '확인·신청일' : '작성일') + '</h2>' +
      (k === 'apply'
        ? '<div class="field"><div class="aw-chips small">' + pick('tpCall', 'on', '연속 5일 이상이면 주 1회 담임 통화') + pick('tpOath', 'on', '체험학습 중 문제는 보호자가 책임') + '</div>' +
            '<p class="field-help" id="tpCallHelp">연속 5일 이상 체험학습을 하면 주 1회 이상 담임 선생님과 통화하도록 정한 교육청이 있습니다(경기·대전 2026 지침 등). 학교 서식에 이 문구가 있으면 켜세요. 책임 서약은 학교 서식에 그 문구가 있을 때만 켜세요.</p></div>'
        : '') +
      lf('date', k === 'apply' ? '신청일' : '작성일 (제출일)', '', 'date') + warn('tpSubWarn') +
      '<div class="field"><div class="aw-chips small">' + pick('tpApprove', 'on', '결재란 넣기 (담임·교감·교장)') + '</div></div>' +
      '<p class="field-help">학생과 보호자는 출력한 뒤 직접 서명하세요. 나이스 학부모서비스로 내는 학교라면 저장한 PDF나 이미지를 첨부하면 됩니다.</p>' +
    '</div>';
    var tip = '<div class="form-sec"><h2>내기 전에 확인하세요</h2><ul class="np-warn">' +
      '<li>체험학습은 <b>학교장의 허가를 받아야</b> 출석으로 인정되는 결석(출석인정 결석)이 됩니다(초·중등교육법 시행령 제48조 제5항, 학교생활기록 작성 및 관리지침 별표 8). 허가 전에 떠나면 미인정 결석이 될 수 있습니다.</li>' +
      '<li>연간 허용 일수, 신청 기한, 보고서 기한은 교육청 기준 안에서 학교가 정합니다. 보통 신청서는 2~3일 전까지, 보고서는 끝난 뒤 7~10일 안에 내니 가정통신문을 확인하세요.</li>' +
      '<li>학원 수강, 해외 어학연수, 허가받은 기간을 넘긴 결석은 체험학습으로 인정되지 않습니다.</li>' +
    '</ul></div>';
    return head + stu + trip + guard + body + end + (k === 'apply' ? tip : '');
  }
  // 12/16 회의록(meeting-minutes): 종류 general(일반 회의록) / resolution(의사록, 회의 종류 칩으로 서명자·성원 단위가 바뀜)
  // 근거 ~/notes/formda-minutes/법령조사_1216.md·서식조사_1216.md
  function mnForm(cfg) {
    var k = cfg.mnKind || 'general', res = k === 'resolution';
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var ta = function (id, label, ph, rows) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + (rows || 2) + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea></div>'; };
    var warn = function (id) { return '<p class="field-help np-warnline" id="' + id + '" style="display:none"></p>'; };
    var time = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="time" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var num = function (id, label, ph) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" inputmode="numeric" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    var body = res ? '<div class="form-sec"><h2>어떤 회의인가요?</h2>' +
      '<div class="aw-chips small">' + [['board', '이사회'], ['gm', '주주총회'], ['assoc', '사단법인 총회'], ['coop', '협동조합 총회'], ['bldg', '관리단집회'], ['labor', '노사협의회'], ['etc', '그 밖의 총회·위원회']].map(function (x) { return pick('mnBody', x[0], x[1]); }).join('') + '</div>' +
      '<p class="field-help" id="mnBodyHelp"></p>' +
    '</div>' : '';
    var head = '<div class="form-sec"><h2>회의 정보</h2>' +
      lf('mnTitle', '회의명', res ? '제5기 정기주주총회' : '1월 신제품 출시 준비 회의') +
      lf('mnOrg', res ? '회사·단체 이름' : '부서·단체 (선택)', res ? '폼다 주식회사' : '마케팅팀') +
      lf('date', '날짜', '', 'date') + '<div class="row2">' + time('mnStart', '시작 시각') + time('mnEnd', '끝난 시각') + '</div>' + warn('mnTimeWarn') +
      lf('mnPlace', '장소', '본사 3층 회의실') +
      '<div class="row2">' + lf('mnChair', res ? '의장' : '진행자 (확인 서명)', res ? '김대표' : '김팀장') + (res ? '' : lf('mnWriter', '작성자', '이주임')) + '</div>' +
    '</div>';
    var people = '<div class="form-sec"><h2>' + (res ? '출석' : '참석자') + '</h2>' +
      (res
        ? '<div id="mnAttBox">' + ta('mnAttend', '<span id="mnAttLabel">참석자</span> (쉼표로 구분, 직함은 괄호)', '김대표(대표이사), 이사람(사내이사), 최감사(감사)', 2) + '</div>' +
          '<div id="mnLaborBox" style="display:none">' + ta('mnLW', '출석한 근로자위원 (쉼표로 구분)', '박근로, 정위원, 한위원', 2) + ta('mnLE', '출석한 사용자위원 (쉼표로 구분)', '김대표(대표이사), 오부장(인사부장)', 2) + '</div>' +
          lf('mnAbsent', '불참자 (선택)', '박이사(출장)') +
          '<div class="row3">' + num('mnTotal', '<span id="mnTotLabel">재적</span>', '3') + num('mnPresent', '<span id="mnPreLabel">출석</span>', '3') + '<div id="mnProxyBox">' + num('mnProxy', '<span id="mnPxLabel">그중 위임(대리)</span>', '0') + '</div></div>' +
          warn('mnQWarn') +
          '<p class="field-help" id="mnQHelp">숫자를 넣으면 "개회" 줄에 출석 현황 문장이 들어갑니다. 회의가 성립하는 출석 수(정족수)는 법령과 정관·규약이 정하니 직접 확인하세요.</p>'
        : ta('mnAttend', '참석자 (쉼표로 구분)', '김팀장, 박대리, 이주임, 최사원', 2) + '<p class="field-help" id="mnAttCount"></p>' +
          lf('mnAbsent', '불참자 (선택)', '정과장(출장)')) +
    '</div>';
    var prev = res ? '' : '<div class="form-sec"><h2>지난 회의 할 일 점검 (선택)</h2>' +
      ta('mnPrev', '지난번에 정한 할 일이 어떻게 됐는지', '예) 랜딩 페이지 시안 공유: 완료&#10;협력사 단가 회신: 12/18로 연기', 2) +
    '</div>';
    var agN = '<div class="field"><label>안건 수</label><div class="aw-chips small">' + [1, 2, 3, 4, 5].map(function (n) { return pick('mnAgN', String(n), n + '개'); }).join('') + '</div></div>';
    var ags = [1, 2, 3, 4, 5].map(function (i) {
      return '<div class="mn-agf" id="mnAg' + i + '"' + (i > 1 ? ' style="display:none"' : '') + '><div class="kind-h">' + (res ? '제' + i + '호 의안' : '안건 ' + i) + '</div>' +
        lf('mnA' + i + 'T', res ? '의안 제목' : '안건', res ? (i === 1 ? '본점 이전의 건' : '') : (i === 1 ? '출시일 확정' : '')) +
        ta('mnA' + i + 'D', res ? '경과 (설명·질의 요지)' : '논의 내용 (누가 어떤 의견을 냈는지)', res ? '예) 의장이 이전 사유와 일정을 설명하고 찬반을 물음' : '예) 1/8 출시 의견과 1/15 출시 의견이 나옴', 3) +
        (res
          ? '<div class="field"><label>결과</label><div class="aw-chips small">' + pick('mnA' + i + 'S', 'pass', '가결') + pick('mnA' + i + 'S', 'unan', '전원 찬성 가결') + pick('mnA' + i + 'S', 'fail', '부결') + pick('mnA' + i + 'S', 'report', '보고 사항(표결 없음)') + '</div></div>' +
            '<div class="row3 mn-votes">' + num('mnA' + i + 'Y', '찬성', '') + num('mnA' + i + 'N', '반대', '') + num('mnA' + i + 'B', '기권', '') + '</div>' + warn('mnVWarn' + i) + warn('mnRWarn' + i) +
            '<div class="mn-xbox" style="display:none">' + ta('mnA' + i + 'X', '반대한 이사와 반대 이유', '예) 박이사: 차입 금리가 높아 다음 분기로 미루자는 의견', 2) + warn('mnXWarn' + i) + '</div>'
          : ta('mnA' + i + 'R', '결정 사항', '예) 1월 15일 출시, 1월 8일부터 사전 예약', 2)) +
      '</div>';
    }).join('');
    var agenda = '<div class="form-sec"><h2>' + (res ? '의안과 결과' : '안건과 결정') + '</h2>' + agN + ags +
      (res ? '<p class="field-help" id="mnBoardHelp" style="display:none">이사회 의사록에는 반대한 사람과 반대 이유를 적어야 합니다(상법 제391조의3). 법령·정관을 어기거나 임무를 게을리한 일이 이사회 결의로 이루어져 이사의 손해배상 책임을 따질 때, 결의에 참가한 이사로서 이의를 했다는 기재가 의사록에 없으면 찬성한 것으로 추정됩니다(상법 제399조).</p>' : '') +
    '</div>';
    var todo = '<div class="form-sec"><h2>할 일 (선택)</h2>' +
      '<p class="field-help">누가 언제까지 무엇을 할지 적으면 문서에 표로 들어갑니다. 할 일 칸을 비운 줄은 빠집니다.</p>' +
      [1, 2, 3, 4, 5].map(function (i) {
        return '<div class="row3 mn-todof">' + lf('mnT' + i + 'W', i === 1 ? '할 일' : '', i === 1 ? '사전 예약 페이지 오픈' : '') + lf('mnT' + i + 'P', i === 1 ? '담당' : '', i === 1 ? '박대리' : '') + lf('mnT' + i + 'D', i === 1 ? '기한' : '', i === 1 ? '1/7' : '') + '</div>';
      }).join('') +
    '</div>';
    var end = '<div class="form-sec"><h2>' + (res ? '그 밖의 토의·서명' : '마무리') + '</h2>' +
      ta('mnEtc', res ? '그 밖의 토의사항 (선택)' : '그 밖의 이야기 (선택)', '예) 연말 휴무 일정 공유', 2) +
      (res
        ? '<div id="mnSignBox">' + ta('mnSigners', '<span id="mnSignLabel">서명할 사람</span> (쉼표로 구분)', '이사람(사내이사), 박이사(사내이사)', 2) + '</div>' +
          warn('mnSignWarn') +
          '<p class="field-help" id="mnSignHelp"></p>'
        : lf('mnNext', '다음 회의 (선택)', '12월 23일(화) 10:00, 같은 회의실')) +
      '<p class="field-help">출력한 뒤 서명란에 직접 서명하거나 도장을 찍으세요.</p>' +
    '</div>';
    var tip = res ? '<div class="form-sec"><h2>등기에 낼 의사록이라면</h2><ul class="np-warn">' +
      '<li>법인 등기(임원 변경, 본점 이전, 등기사항이 바뀌는 정관 변경 등)에 붙이는 총회·이사회 의사록은 원칙적으로 <b>공증인의 인증</b>을 받아야 합니다(공증인법 제66조의2).</li>' +
      '<li>자본금 10억 원 미만 회사의 발기설립, 정관 변경이 없는 지점 설치·이전·폐지와 명의개서대리인 선임·변경, 법무부장관이 지정·고시한 비영리법인 등은 인증이 면제됩니다.</li>' +
      '<li>폼다에서 만든 의사록은 공증을 대신하지 않습니다. 등기에 낼 의사록이면 공증사무소나 법무사에 먼저 확인하세요.</li>' +
      '<li>적어야 할 사항과 서명할 사람은 회의 종류마다 다르고, 정관·규약이 더 정해 둘 수 있습니다.</li>' +
    '</ul></div>' : '';
    return body + head + people + prev + agenda + todo + end + tip;
  }
  function legalForm(cfg) {
    if (cfg.variant === 'minutes') return mnForm(cfg);
    if (cfg.variant === 'trip') return tpForm(cfg);
    if (cfg.variant === 'parentconsent') return pcForm(cfg);
    if (cfg.variant === 'lease') return leaseForm(cfg);
    if (cfg.variant === 'complaint') return complaintForm(cfg);
    if (cfg.variant === 'nonpros') return nonprosForm(cfg);
    if (cfg.variant === 'petition') return petitionForm(cfg);
    if (cfg.variant === 'reflection') return reflectionForm(cfg);
    if (cfg.variant === 'privacy') return privacyForm(cfg);
    if (cfg.variant === 'pledge') {
      return '' +
        '<div class="form-sec"><h2>채권자 (받는 사람)</h2>' +
          '<div class="row2">' + lf('crName', '성명', '홍길동') + lf('crId', '주민등록번호 (선택)', '600101-1******') + '</div>' +
          lf('crAddr', '주소', '서울시 ...') +
          lf('crTel', '연락처', '010-0000-0000') +
        '</div>' +
        '<div class="form-sec"><h2>채무자 (지불인)</h2>' +
          '<div class="row2">' + lf('dbName', '성명', '김철수') + lf('dbId', '주민등록번호 (선택)', '900101-1******') + '</div>' +
          lf('dbAddr', '주소', '서울시 ...') +
          lf('dbTel', '연락처', '010-0000-0000') +
          sealField(cfg, '채무자 인감·도장 (선택)') +
        '</div>' +
        '<div class="form-sec"><h2>지불 금액·조건</h2>' +
          '<div class="field"><label>지불 금액 (원, 필수)</label>' +
            '<input id="f-amount" inputmode="numeric" placeholder="3,000,000" oninput="Formda.app.onMoney(\'amount\', this)">' +
            '<p class="field-help">금액은 미리보기에서 한글 정자(일금 ○○○원정)로 자동 변환됩니다.</p></div>' +
          lf('debtReason', '채무 발생 원인 (권장)', '예: 2026년 5월 물품대금 / 2026년 3월 대여금') +
          '<div class="row2">' + lf('dueDate', '지불 기일', '2026-08-31') + lf('repayMethod', '지불 방법', '채권자 명의 계좌로 이체') + '</div>' +
          lf('delayRate', '지연손해금 (연 %, 선택)', '12') +
          '<div class="field"><label>확약 문구 (선택)</label>' +
            '<textarea id="f-body" rows="3" placeholder="비우면 표준 확약 문구가 들어갑니다. 직접 문구를 쓰려면 입력하세요." oninput="Formda.app.onField(\'body\', this.value)"></textarea></div>' +
          '<div class="field"><label>특약사항 (선택)</label>' +
            '<textarea id="f-special" rows="2" placeholder="예) 기일 내 미지불 시 지연손해금을 가산하여 지불한다." oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
          '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '<p class="field-help"><b>채무 발생 원인</b>(무슨 돈인지)을 적어 두면 나중에 다툼을 줄일 수 있습니다. 지연손해금은 지나치게 높으면 법원이 감액할 수 있어 통상 연 20% 이내로 정합니다. 강제집행력이 필요하면 지불각서만으로는 부족하고 <b>강제집행 인낙문구가 있는 공정증서(공증)</b>가 필요합니다.</p>' +
        '</div>';
    }
    if (cfg.variant === 'agreement' && cfg.agKind === 'divorce') return divorceForm(cfg);
    if (cfg.variant === 'agreement' && cfg.agKind === 'criminal') return crimAgreeForm(cfg);
    if (cfg.variant === 'agreement') {
      return '' +
        '<div class="form-sec"><h2>' + (cfg.partyA || '갑 (당사자 1)') + '</h2>' +
          '<div class="row2">' + lf('prName', '성명', '홍길동') + lf('prId', '주민등록번호 (선택)', '600101-1******') + '</div>' +
          lf('prAddr', '주소', '서울시 ...') +
          lf('prTel', '연락처', '010-0000-0000') +
        '</div>' +
        '<div class="form-sec"><h2>' + (cfg.partyB || '을 (당사자 2)') + '</h2>' +
          '<div class="row2">' + lf('agName', '성명', '김철수') + lf('agId', '주민등록번호 (선택)', '900101-1******') + '</div>' +
          lf('agAddr', '주소', '서울시 ...') +
          lf('agTel', '연락처', '010-0000-0000') +
          sealField(cfg, '을 인감·도장 (선택)') +
        '</div>' +
        '<div class="form-sec"><h2>합의 내용</h2>' +
          '<div class="field"><label>합의·각서 내용</label>' +
            '<textarea id="f-content" rows="6" placeholder="' + (cfg.contentPh || '1항에 사건을 먼저 특정하세요(일시·장소·내용). 예)\n1. 을은 2026년 5월 1일 발생한 ○○ 건에 대하여 갑에게 금 300만원을 2026년 8월 31일까지 지급한다.\n2. 갑은 위 금액을 지급받고 본 건 손해배상(민사)에 관하여 이의를 제기하지 아니한다.') + '" oninput="Formda.app.onField(\'content\', this.value)"></textarea>' +
            '<p class="field-help">' + (cfg.contentHelp || '<b>사건(일시·장소·내용)을 먼저 특정</b>하고, 금액·기한·위반 시 조치를 조항별로 적으세요. <b>형사 사건 합의</b>라면 형사처벌 감경을 원할 때 "<b>처벌을 원하지 않는다(처벌불원)</b>"를 별도 조항으로 명확히 적어야 합니다(민사 이의 포기만으로는 형사 효과가 없습니다).') + '</p></div>' +
          '<div class="field"><label>맺음 문구 (선택)</label>' +
            '<input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
          '<div class="field"><label>특약사항 (선택)</label>' +
            '<textarea id="f-special" rows="2" placeholder="예) 본 합의를 위반할 경우 위약금 ○○만원을 지급한다." oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
          '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '<p class="field-help">한쪽만 작성하는 각서라면 상대(을)만 채우고 갑은 비워 두어도 됩니다. 중요한 합의는 <b>공증</b>을 권장합니다.</p>' +
        '</div>';
    }
    if (cfg.variant === 'mandate') return mandateForm(cfg);
    if (cfg.variant === 'contentproof') {
      return '' +
        (cfg.lpKind ? lpTopSection(cfg) : '') +
        '<div class="form-sec"><h2 id="cpSrH">발신인 (통고인)</h2>' +
          '<div class="row2">' + lf('srName', '성명', '홍길동') + lf('srId', '주민등록번호 (선택)', '600101-1******') + '</div>' +
          lf('srAddr', '주소', '서울시 ...') +
          lf('srTel', '연락처', '010-0000-0000') +
          sealField(cfg, '발신인 도장·서명 이미지 (선택)') +
        '</div>' +
        '<div class="form-sec"><h2 id="cpRcH">수신인 (피통고인)</h2>' +
          '<div class="row2">' + lf('rcName', '성명 (필수)', '김철수') + lf('rcId', '주민등록번호 (선택)', '900101-1******') + '</div>' +
          lf('rcAddr', '주소', '서울시 ...') +
          lf('rcTel', '연락처 (선택)', '010-0000-0000') +
          '<p class="field-help">' + (cfg.lpKind ? '계약서에 적힌 상대방 이름으로 보내세요. <span id="lpRcHelp">집주인 주소를 모르면 등기사항증명서(등기부)의 소유자 주소를 확인합니다.</span> ' : '') + (cfg.nzKind ? '소음을 내는 사람은 실제로 사는 사람이라 <b>소음을 내는 세대의 거주자</b>에게 보내는 것이 기본입니다(공동주택관리법 제20조의 "입주자등"에는 임차인도 들어갑니다). 주소에는 <b>동·호수</b>까지 적으세요. ' : '') +
            '문서와 봉투에 적는 수신인 <b>성명·주소가 같아야</b> 하므로(우편법 시행규칙 제51조) 성명을 적는 것이 안전합니다. 모르면 발송 전에 우체국에 접수 방법을 물어보세요.</p>' +
        '</div>' +
        (cfg.lpKind ? lpSection(cfg) : cfg.nzKind ? nzSection(cfg) : '<div class="form-sec"><h2>통고 내용</h2>' +
          lf('subject', '제목', '물품대금 지급 최고') +
          '<div class="field"><label>청구 금액 (원, 선택)</label>' +
            '<input id="f-amount" inputmode="numeric" placeholder="3,000,000" oninput="Formda.app.onMoney(\'amount\', this)">' +
            '<p class="field-help">금전 청구가 아니면 비워 두세요. 입력하면 한글 정자로 자동 변환됩니다.</p></div>' +
          '<div class="field"><label>본문 (사실관계·요구사항)</label>' +
            '<textarea id="f-content" rows="6" placeholder="예)\n발신인은 2026년 5월 1일 수신인과 물품공급계약을 체결하고 물품을 공급하였으나, 수신인은 대금 300만원을 현재까지 지급하지 않고 있습니다.\n\n이에 발신인은 수신인에게 위 대금을 아래 기한까지 지급하여 주실 것을 통고합니다." oninput="Formda.app.onField(\'content\', this.value)"></textarea>' +
            '<p class="field-help">언제·무슨 일이 있었는지(사실관계)를 먼저 적고, 무엇을 요구하는지를 명확히 적으세요.</p></div>' +
          lf('deadline', '이행기한 (선택)', '', 'date') +
          '<div class="field"><label>유의사항 (선택)</label>' +
            '<textarea id="f-special" rows="2" placeholder="비우면 유의사항 항목이 문서에서 빠집니다." oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
          '<div class="field"><label>맺음 문구 (선택)</label>' +
            '<input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
          '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          '<p class="field-help">내용증명은 <b>동일한 내용 3부</b>(발신인 보관용·수신인 발송용·우체국 보관용)를 만들어 우체국 창구에서 등기로 발송합니다. 상대방에게 도달한 날짜까지 증명하려면 <b>배달증명</b>을 함께 신청하세요.</p>' +
        '</div>');
    }
    // 12/22 연장보육 신청 사유서: 교육부 [서식7호] 칸 순서대로(신청인 → 아동 → 사유별 서류 표시 → 미제출 사유 → 신청)
    if (cfg.variant === 'incident' && cfg.ybKind) {
      var ybR = (root.Formda.docRender && root.Formda.docRender.YB_ROWS) || [];
      var ypick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
      var ymulti = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
      var ychips = function (col) { return ybR.filter(function (r) { return r.cols.indexOf(col) >= 0; }).map(function (r) { return ymulti('yb' + col, r.id, r.chip); }).join(''); };
      var yper = ybR.filter(function (r) { return r.p; }).map(function (r) {
        return '<div id="ybPBox' + r.id + '" style="display:none">' + lf('ybP' + r.id, r.chip + ' 보장기간', '예: 2027-03-01 ~ 2027-08-31') + '</div>';
      }).join('');
      return '' +
        '<div class="form-sec"><h2>신청인</h2>' +
          '<div class="row2">' + lf('name', '성명', '김하늘') + lf('dept', '생년월일', '', 'date') + '</div>' +
          '<div class="row2">' + lf('ybRel', '아동과의 관계', '모 / 부 / 조모') + lf('tel', '휴대전화', '010-0000-0000') + '</div>' +
          '<div class="row2">' + lf('ybHome', '집전화 (선택)', '02-000-0000') + '<div></div></div>' +
          lf('addr', '주소', '서울시 ○○구 ○○로 12, 101동 202호') +
        '</div>' +
        '<div class="form-sec"><h2>아동</h2>' +
          '<div class="row2">' + lf('ybC1Name', '아동 Ⅰ 성명', '박서윤') + lf('ybC1Birth', '아동 Ⅰ 생년월일', '', 'date') + '</div>' +
          '<div class="row2">' + lf('ybC2Name', '아동 Ⅱ 성명 (선택)', '') + lf('ybC2Birth', '아동 Ⅱ 생년월일', '', 'date') + '</div>' +
          '<p class="field-help">이 사유서는 <b>0~2세반(영아반) 연장반</b> 자격을 신청할 때 보육료 신청 서류와 함께 냅니다. 둘째 아동 칸은 형제를 함께 신청할 때만 적습니다.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>연장보육 필요 사유</h2>' +
          '<p class="field-help">해당하는 사유를 모두 고르세요. 서식 표에서 그 줄의 칸에 ☑ 표시가 들어갑니다. 서식대로 <b>부·모 칸</b>이 있는 사유와 <b>가구 칸</b>만 있는 사유가 나뉩니다.</p>' +
          '<div class="field"><label>부(아버지)의 사유</label><div class="aw-chips small">' + ychips('F') + '</div></div>' +
          '<div class="field"><label>모(어머니)의 사유</label><div class="aw-chips small">' + ychips('M') + '</div></div>' +
          '<div class="field"><label>가구 사유</label><div class="aw-chips small">' + ychips('G') + '</div></div>' +
          '<p class="field-help need-warn" id="ybOneWarn" style="display:none;color:#b91c1c"></p>' +
          '<p class="field-help" id="ybRuleHelp">취업·구직·학업·형제자매나 조부모 입원은 <b>부와 모가 각각</b> 사유가 있어야 인정되고(예: 부 임금근로, 모 구직), 농어업인·장애·임신·유산·부모 입원·장기부재는 한쪽만, 다자녀·한부모·조손·저소득층·다문화는 가구 특성만으로 인정됩니다(교육부 2026년도 보육사업안내 298쪽). 증빙서류는 원칙적으로 <b>신청일 기준 1개월 이내</b>에 발급된 것만 인정됩니다.</p>' +
          '<p class="field-help"><b>육아휴직 중</b>에는 그 회사 취업을 사유로 인정받지 못합니다. 복직할 예정이면 복직예정일 30일 전부터 복직예정신고서로 신청할 수 있으니 "임금근로(4대보험 미가입)" 줄(복직예정신고서)을 고르세요. 구직등록확인증, 학원·교습소 수강증, 논문심사의뢰서는 부모 한 사람당 한 번만 인정됩니다(보육사업안내 본문 299~303쪽).</p>' +
          '<p class="field-help">건강보험·고용보험 가입, 구직급여, 다자녀·조손(가족관계등록부), 한부모가족증명서, 다문화(주민등록등본), 생계·의료급여, 장애인등록, 장기요양·산정특례는 담당 공무원이 시스템으로 확인합니다(보육사업안내 부록 121쪽 표). 군복무·재소는 시스템으로 확인되기 전까지 낸 서류로 판단하므로 서류를 준비하세요. 재직증명서나 근로계약서를 받기 어려우면 회사에 <a href="/tools/employment.html?kind=daycare">어린이집 고용(근로) 확인서 [서식8호]</a>를 부탁할 수 있습니다.</p>' +
          '<div id="ybPerSec" style="display:none">' + yper +
            '<div id="ybDueBox" style="display:none">' + lf('ybDue', '출산예정일', '', 'date') + '<p class="field-help">임신·유산은 모만 증빙하고 <b>출산예정일이 속하는 달의 말일</b>까지 보장됩니다. 문서에는 그 날짜가 들어갑니다. 출산 뒤에 신청하면 다자녀 가구로 처리됩니다.</p></div>' +
            '<p class="field-help" id="ybPerHelp">기간이 정해진 사유입니다. 증빙서류에 적힌 기간(수강·입원·부재 기간 등)을 적으세요. 보장은 끝나는 날이 속한 달의 말일까지입니다(예: 1월 20일 만료 → 1월 31일). 구직은 끝나는 날이 적혀 있지 않거나 채용·자격시험 접수증·면접확인서를 내면 신청일부터 12개월입니다. 비우면 문서에 "(기간 기입)"이 남아 손으로 적을 수 있습니다.</p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>증빙자료 미제출 사유 (해당할 때만)</h2>' +
          '<div class="field"><div class="aw-chips small">' + ymulti('ybNo', 'deny', '발급 거부') + ymulti('ybNo', 'none', '증명할 방법 없음') + ymulti('ybNo', 'etc', '그 밖의 사유') + '</div></div>' +
          '<div id="ybNoDenyBox" style="display:none">' + lf('ybNoDeny', '발급거부기관', '예: ○○건설(일용직 현장)') + '</div>' +
          '<div id="ybNoNoneBox" style="display:none">' + lf('ybNoNone', '증명할 방법이 없는 사정', '예: 4대보험 미가입 일용직으로 재직증명서 발급처가 없음') + '</div>' +
          '<div id="ybNoEtcBox" style="display:none">' + lf('ybNoEtc', '그 밖의 사유', '예: 교통사고로 자택 요양 중(진단서 첨부)') + '</div>' +
          '<p class="field-help">무급가족종사자나 "기타(사실상)" 줄을 골랐거나 서류를 내기 어려울 때 적습니다. 지자체 담당자가 보완자료(최근 근무지·사진 등)를 요청할 수 있습니다. 원문 사례: 4대보험 미가입 일용직, 교통사고로 자택 요양 중인 경우(보육사업안내 부록 105쪽).</p>' +
        '</div>' +
        '<div class="form-sec"><h2>신청</h2>' +
          lf('date', '신청일', '', 'date') +
          '<div class="field"><label>누가 서명하나요</label><div class="aw-chips small">' + ypick('ybWho', 'self', '신청인 본인') + ypick('ybWho', 'agent', '대리 신청인') + '</div></div>' +
          '<div id="ybAgBox" style="display:none"><div class="row2">' + lf('ybAgName', '대리 신청인 성명', '박지성') + lf('ybAgRel', '신청인과의 관계', '배우자 / 조부') + '</div></div>' +
          sealField(cfg, '서명·도장 이미지 (선택)') +
          '<p class="field-help">서식에 서명 자리가 두 곳(신청 확인, 유의사항 확인) 있어 같은 날짜·이름이 함께 들어갑니다. 서명은 출력한 뒤 직접 해도 됩니다.</p>' +
          '<p class="field-help need-warn" style="color:#b91c1c">사유가 사실과 다르거나 사유가 없어진 뒤에도 알리지 않고 보육료를 받으면 환수되고, 영유아보육법 제54조 제4항 제4호에 따라 1년 이하의 징역 또는 1천만원 이하의 벌금에 처해질 수 있습니다. 사유가 바뀌면 읍·면·동 주민센터에 알리고 변경 신청을 하세요.</p>' +
          '<p class="field-help">보육료 신청과 함께 <b>읍·면·동 주민센터</b>나 <b>복지로</b>(온라인·모바일앱)에서 냅니다. 연장보육 자격이 나오면 어린이집에 연장보육 이용 신청서를 내야 연장반(16:00~19:30)에 편성됩니다.</p>' +
        '</div>';
    }
    // 12/22 무상거주 사실확인서: 국민건강보험공단 [별첨 9] 서식 칸 순서대로(무상거주자 → 기간·사유 → 확인자 → 신청)
    if (cfg.variant === 'incident' && cfg.flKind) {
      var fpick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
      return '' +
        '<div class="form-sec"><h2>무상거주자 (신청인)</h2>' +
          '<div class="row2">' + lf('name', '성명', '김지훈') + lf('dept', '생년월일', '', 'date') + '</div>' +
          '<div class="row2">' + lf('flNo', '증번호 (납부자번호)', '건강보험증 번호 또는 납부자번호') + lf('tel', '연락처', '010-0000-0000') + '</div>' +
          '<p class="field-help ec-gap">지역보험료 고지서나 건강보험증에 있는 번호입니다. 모르면 비워 두고 출력한 뒤 적어도 됩니다.</p>' +
          lf('addr', '주소', '서울시 ○○구 ○○로 45, 302호') +
          '<p class="field-help">지금 무상으로 살고 있는 집 주소입니다. 확인자가 건물 소유자이면 건축물대장·등기부등본의 주소와, 전월세 계약자이면 계약서의 주소와 같아야 합니다(서식 제출서류 안내).</p>' +
        '</div>' +
        '<div class="form-sec"><h2>거주기간·무상거주 사유</h2>' +
          '<div class="row2">' + lf('flFrom', '무상거주 시작일', '', 'date') + lf('flTo', '끝나는 날 (선택)', '', 'date') + '</div>' +
          '<p class="field-help need-warn" id="flToWarn" style="display:none;color:#b91c1c">끝나는 날이 시작일보다 앞입니다. 날짜를 확인하세요.</p>' +
          '<p class="field-help">보험료는 <b>무상거주 시작일이 속한 달의 다음 달부터</b>(1일이면 그 달부터) 조정됩니다(국민건강보험공단 지역보험료 조정 안내). 끝나는 날이 정해지지 않았으면 비워 두세요. 문서에는 빈칸으로 남습니다.</p>' +
          '<div class="field"><label>확인자와의 관계</label><div class="aw-chips small">' +
            fpick('flRel', 'parent', '부모') + fpick('flRel', 'child', '자녀') + fpick('flRel', 'sib', '형제') + fpick('flRel', 'spouse', '배우자') + fpick('flRel', 'kin', '친척') +
            fpick('flRel', 'friend', '친구') + fpick('flRel', 'emp', '고용') + fpick('flRel', 'etc', '기타') + '</div>' +
            '<div id="flRelEtcBox" style="display:none">' + lf('flRelEtc', '<span id="flRelEtcL">친척 관계</span>', '예: 외삼촌') + '</div>' +
            '<p class="field-help">고른 칸에 서식대로 √ 표시가 들어갑니다. 고르지 않으면 출력한 뒤 손으로 표시할 수 있습니다.</p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>무상대여 확인자</h2>' +
          '<div class="field"><label>확인자는</label><div class="aw-chips small">' + fpick('flCType', 'owner', '건물 소유자') + fpick('flCType', 'tenant', '전월세 계약자') + '</div>' +
            '<p class="field-help" id="flCTypeHelp"></p></div>' +
          '<div class="row2">' + lf('flCName', '확인자 성명', '김영수') + lf('flCBirth', '확인자 생년월일', '', 'date') + '</div>' +
          '<div class="row2">' + lf('flCRel', '거주자와의 관계', '부 / 모 / 친구') + lf('flCTel', '전화번호', '010-0000-0000') + '</div>' +
          '<div class="field"><label for="f-flReason">무상거주 사유</label><textarea id="f-flReason" rows="2" placeholder="예: 아버지 소유 주택에 세대를 나누어 보증금·월세 없이 거주" oninput="Formda.app.onField(\'flReason\', this.value)"></textarea></div>' +
          '<p class="field-help"><b>확인자의 확인(서명 또는 도장)을 반드시 받아야</b> 합니다(서식 제출서류 ①). 확인자 서명은 출력한 뒤 확인자가 직접 하세요. 공단이 사실 확인을 위해 확인자에게 전화할 수 있습니다.</p>' +
          '<div class="field"><label>건물 소유자 행정정보 공동이용 동의</label><div class="aw-chips small">' + fpick('flAgree', 'yes', '동의') + fpick('flAgree', 'no', '부동의') + '</div>' +
            '<p class="field-help" id="flAgreeHelp"></p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>신청</h2>' +
          '<div class="row2">' + lf('date', '신청일', '', 'date') + lf('flBranch', '제출할 지사', '예: 서울강남') + '</div>' +
          '<p class="field-help">문서 끝에 "국민건강보험공단 ○○지사장 귀하"로 들어갑니다. 비우면 ○○로 남습니다.</p>' +
          sealField(cfg, '신청인 도장·서명 이미지 (선택)') +
          '<p class="field-help need-warn" style="color:#b91c1c">함께 낼 서류: 대여자의 신분증 사본, 건축물대장·등기부등본(공단 전산으로 확인되거나 건물주가 동의하면 생략), 확인자가 전월세 계약자이면 확정일자가 있는 전월세계약서, 대여자가 법인·단체이면 사업자등록증, 관계 확인이 필요하면 가족관계증명서·혼인관계증명서(상세). 신고와 다른 사실이 확인되면 무상거주로 깎인 보험료가 다시 매겨집니다. 확인자의 서명을 대신 쓰지 마세요. 확인자 허락 없이 그 이름으로 서명하면 사문서위조(형법 제231조)가 될 수 있습니다.</p>' +
          '<p class="field-help">이 서식은 국민건강보험공단 지역보험료 조정용입니다. 은행·한국주택금융공사 대출에 내는 무상거주 사실확인서는 대출기관이 정한 서식(거주자 표, 인감증명서 또는 신분증 사본 첨부)을, 개인회생은 법원 안내를 따르세요.</p>' +
        '</div>';
    }
    // 12/24 명도확인서(법원 경매 배당용): 사건 → 임차인 → 매수인(작성자) → 인도 내용(선택) → 작성. 인감 날인은 출력 뒤 직접(이미지 칸 없음)
    if (cfg.variant === 'incident' && cfg.myKind) {
      var mpick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
      return '' +
        '<div class="form-sec"><h2>경매 사건</h2>' +
          '<div class="row2">' + lf('myCourt', '법원', '서울중앙지방법원') + lf('myCase', '사건번호', '2026타경12345') + '</div>' +
          '<p class="field-help ec-gap">경매 사건이 걸린 법원과 사건번호입니다. 매각허가결정이나 배당기일 통지서에 적힌 그대로 적으세요. 문서 끝에 "○○지방법원 귀중"으로 들어갑니다.</p>' +
          '<div class="field"><label for="f-myProp">부동산의 표시</label><textarea id="f-myProp" rows="2" placeholder="예: 서울시 ○○구 ○○로 45, ○○아파트 101동 1203호" oninput="Formda.app.onField(\'myProp\', this.value)"></textarea>' +
            '<p class="field-help">경매 기록(매각물건명세서)에 적힌 주소와 같게 적습니다. 다르면 법원이 다시 확인을 요구할 수 있습니다.</p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>임차인 (집을 비워 준 사람)</h2>' +
          '<div class="row2">' + lf('myTnName', '임차인 성명', '이수진') + lf('myDay', '명도일 (집을 넘겨준 날)', '', 'date') + '</div>' +
          lf('myTnAddr', '임차인 주소 (선택)', '비우면 위 부동산 주소가 들어갑니다') +
          '<p class="field-help">경매 기록에는 보통 임차한 집 주소로 올라 있어, 비우면 부동산 주소가 그대로 들어갑니다. 법원이 다른 주소를 요구할 때만 적으세요.</p>' +
          '<p class="field-help need-warn" id="myDayWarn" style="display:none;color:#b91c1c">명도일이 작성일보다 뒤입니다. 명도확인서는 집을 실제로 넘겨받은 뒤에 쓰는 문서입니다.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>매수인 (낙찰자, 작성자)</h2>' +
          '<div class="row2">' + lf('name', '매수인 성명', '박정호') + lf('tel', '연락처', '010-0000-0000') + '</div>' +
          lf('addr', '매수인 주소', '인감증명서에 적힌 주소') +
          '<p class="field-help">명도확인서는 임차인이 아니라 <b>매수인(낙찰자)이</b> 써 주는 문서입니다. 주소는 함께 붙일 인감증명서의 주소와 같게 적습니다.</p>' +
          '<div class="field"><label>공동 매수인</label><div class="aw-chips small">' + mpick('myJoint', 'on', '공동 매수인 넣기') + '</div>' +
            '<div id="myJointBox" style="display:none;margin-top:8px"><div class="row2">' + lf('myB2Name', '공동 매수인 성명', '김은영') + lf('myB2Tel', '연락처 (선택)', '010-0000-0000') + '</div>' +
              lf('myB2Addr', '공동 매수인 주소', '인감증명서에 적힌 주소') + '</div>' +
            '<p class="field-help">여러 사람이 함께 낙찰받았으면 넣습니다. 문서에 날인 자리가 하나 더 생기고, 첨부가 "매수인 인감증명서 각 1통"으로 바뀝니다. 공동 매수인 중 누가 날인해야 하는지는 배당을 맡은 법원 경매계에 미리 물어 두세요.</p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>인도 내용 (선택)</h2>' +
          '<div class="field"><div class="aw-chips small">' + mpick('myExtra', 'on', '열쇠·남은 물건·공과금 정산 적기') + '</div>' +
            '<div id="myExtraBox" style="display:none;margin-top:8px">' +
              lf('myKey', '넘겨받은 열쇠 등', '현관 열쇠 2개, 공동현관 출입카드 1개') +
              lf('myLeft', '남은 물건', '남은 물건 없음 / 에어컨 1대는 매수인이 처리하기로 함') +
              lf('myBill', '관리비·공과금 정산 기준일', '', 'date') +
            '</div>' +
            '<p class="field-help">배당에 꼭 필요한 칸은 아니지만, 나중에 남은 짐이나 밀린 관리비로 다투지 않게 적어 둘 수 있습니다. 비운 줄은 문서에 나오지 않습니다.</p></div>' +
        '</div>' +
        '<div class="form-sec"><h2>작성</h2>' +
          lf('date', '작성일자', '', 'date') +
          '<p class="field-help need-warn" style="color:#b91c1c"><b>출력한 뒤 매수인이 인감도장을 직접 찍고, 매수인 인감증명서를 붙여</b> 임차인에게 건넵니다. 화면에 올린 도장 이미지는 인감 날인으로 인정되지 않아 이 종류에는 이미지 칸이 없습니다.</p>' +
          '<p class="field-help"><b>매수인이라면</b>: 집이 비었는지, 열쇠를 받았는지 확인한 뒤에 써 주세요. 이사 전에 먼저 써 주면 임차인은 배당금을 받을 수 있지만, 그 뒤 집을 비우지 않으면 인도명령(민사집행법 제136조, 대금을 낸 뒤 6개월 안에 신청)이나 소송으로 다시 받아내야 합니다.</p>' +
          '<p class="field-help"><b>임차인이라면</b>: 대항력이 있는 선순위 임차인이 보증금 일부만 배당받으면, 못 받은 나머지를 매수인에게 받을 때까지 집을 비우지 않아도 되므로(대법원 1997. 8. 22. 선고 96다53628 판결) 보통 명도확인서 없이 배당금을 받습니다. HUG 전세보증금 반환보증 이행청구에 내는 "명도 및 퇴거(예정) 확인서"는 HUG가 정한 서식을 쓰고, 세금 체납 등으로 진행되는 공매는 세무서나 한국자산관리공사의 배분 안내를 따르세요.</p>' +
        '</div>';
    }
    if (cfg.variant === 'incident' && cfg.factKind) {
      var fta = function (id, label, rows, ph, help) { return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + rows + '" placeholder="' + phq(ph) + '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea>' + (help ? '<p class="field-help">' + help + '</p>' : '') + '</div>'; };
      var multi = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
      return '' +
        '<div class="form-sec"><h2>확인자 (작성자)</h2>' +
          '<div class="row2">' + lf('name', '성명', '홍길동') + lf('dept', '생년월일', '', 'date') + '</div>' +
          lf('addr', '주소', '서울시 ○○구 ○○로 12') +
          '<div class="row2">' + lf('tel', '연락처', '010-0000-0000') + lf('position', '확인 대상자와의 관계', '이웃 / 직장 동료 / 지인') + '</div>' +
          lf('fcId', '주민등록번호 (선택, 제출처가 요구할 때만)', '') +
          '<p class="field-help ec-gap">대법원 증인진술서처럼 보통은 <b>생년월일</b>만 적습니다. 제출처가 주민등록번호를 요구할 때만 적으세요. 적으면 생년월일 대신 들어갑니다.</p>' +
          sealField(cfg, '확인자 도장·서명 이미지 (선택)') +
        '</div>' +
        '<div class="form-sec"><h2>확인 대상·용도</h2>' +
          '<div class="row2">' + lf('fcTgtName', '확인 대상 (선택)', '김민지') + lf('fcTgtBirth', '확인 대상 생년월일 (선택)', '', 'date') + '</div>' +
          lf('fcPurpose', '용도', '법원 제출용 / 회사 제출용') + lf('recipient', '제출처', '○○지방법원 / ○○주식회사') +
          '<p class="field-help">누구에 관한 사실인지(확인 대상)가 있으면 적고, 어디에 무엇으로 쓰는지 적어 두면 받는 쪽이 판단하기 쉽습니다. 제출처 뒤에는 "귀중"이 붙습니다. 사람에게 내면 끝에 "귀하"를 붙여 적으세요.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>확인 내용</h2>' +
          fta('content', '확인 내용', 6, '언제, 어디서, 누가, 무엇을 했는지 직접 보고 겪은 것을 시간 순서로 적습니다. 예)\n저는 2024년 3월부터 2026년 10월까지 ○○구 ○○로 12 다세대주택 201호에 살았고, 같은 기간 김민지 씨가 바로 옆 202호에 사는 것을 거의 매일 보았습니다.',
            '<b>직접 보거나 겪은 사실</b>을 적고(남에게 들은 것은 아래 칸에), 개인 의견이나 법률적 견해는 빼세요(대법원 증인진술서 작성 안내). 날짜·장소·사람을 구체적으로 적을수록 받는 쪽이 판단하기 쉽습니다.') +
          fta('cause', '직접 확인하지 못한 부분 (선택)', 3, '예) 202호 계약자가 누구인지는 모르고, 이사 날짜는 이웃에게 들었습니다.',
            '남에게 들은 사실은 <b>누구에게 어떻게 들었는지</b> 적습니다. 해당 없으면 비워 두세요. 문서에서 항목째 빠집니다.') +
          '<div class="field"><label>첨부 서류</label><div class="aw-chips small">' + multi('fcAtt', 'seal', '인감증명서') + multi('fcAtt', 'sign', '본인서명사실확인서') + multi('fcAtt', 'idc', '신분증 사본') + '</div>' +
            '<p class="field-help">법으로 정해진 첨부 서류는 없고 제출처의 요구에 따릅니다. 제출처가 요구하면 <b>인감도장을 찍고 인감증명서를 붙이거나, 손으로 서명하고 본인서명사실확인서를 붙입니다</b>(대법원 [가사] 부재사실확인서 서식 안내). 인감증명서를 내야 하는 경우 본인서명사실확인서를 내면 인감증명서를 낸 것으로 봅니다(본인서명사실 확인 등에 관한 법률 제13조). 이때는 <b>출력한 뒤 직접 인감을 찍거나 손으로 서명</b>하세요. 화면에서 올린 서명·도장 이미지는 인감 날인이나 본인 서명으로 인정되지 않을 수 있어, 이 두 첨부를 고르면 문서에는 이미지 대신 날인·서명 자리만 표시됩니다. 본인의 서명이나 날인이 있으면 본인이 작성한 문서로 추정되지만, 내용이 사실이라는 추정은 아닙니다(민사소송법 제358조). 서명이 본인 것임을 더 확실히 하려면 공증인에게 사서증서 인증을 받을 수 있습니다(공증인법 제57조).</p></div>' +
          lf('attach', '그 밖의 첨부 (선택, 여러 개는 쉼표로)', '예: 관리비 영수증 사본 1부') +
          '<div class="field"><label>맺음 문구 (선택)</label><input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
          lf('date', '작성일자', '', 'date') +
          '<p class="field-help"><b>먼저 확인하세요</b>: 실거주 의무용 「거주사실 확인서」는 지방자치단체(시·군·구청)가 발급하는 서식(주택법 시행규칙 별지 제25호의4)이라 이 양식으로 대신할 수 없습니다. 건강보험공단에 내는 무상거주 사실확인서는 위 종류에서 <b>무상거주 사실확인서</b>를 고르면 공단 서식 그대로 만들어지고, 은행·한국주택금융공사 대출용은 대출기관 서식을 쓰세요. 재직은 <a href="/tools/employment.html">재직증명서</a>, 경력은 <a href="/tools/career-certificate.html">경력증명서</a>를 쓰고, 법원이 내라고 한 증인진술서(민사소송규칙 제79조)는 법원 안내(대법원 증인진술서 양식 등)에 따릅니다.</p>' +
          '<p class="field-help">자기 이름으로 쓴 확인서는 내용이 거짓이어도 사문서위조는 아니지만(대법원 83도332), 재산이 걸린 소송에서 거짓 확인서를 증거로 내 법원을 속이면 이를 낸 사람에게 소송사기가(대법원 97도2786), 수사기관에 내 다른 사람을 처벌받게 하려 했다면 무고(형법 제156조)가 문제될 수 있습니다. 거짓인 줄 알면서 그런 데 쓰일 것을 알고 써 준 사람도 함께 문제될 수 있습니다.</p>' +
        '</div>';
    }
    if (cfg.variant === 'incident') {
      var L = cfg.labels || {};
      // 12/09 사고경위서 종류: 사고 유형·차량 정보·관련자·피해 내용·재발 방지·확인자 칸
      var acc = !!cfg.accKind;
      var apick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
      function ta(id, label, rows, ph, help) {
        return '<div class="field"><label>' + label + '</label><textarea id="f-' + id + '" rows="' + rows + '" placeholder="' + phq(ph) +
          '" oninput="Formda.app.onField(\'' + id + '\', this.value)"></textarea>' + (help ? '<p class="field-help">' + help + '</p>' : '') + '</div>';
      }
      return '' +
        '<div class="form-sec"><h2>' + (cfg.signLabel || '작성자') + '</h2>' +
          '<div class="row2">' + lf('dept', L.dept || '소속', cfg.deptPh || '영업1팀') + lf('position', L.position || '직위', cfg.positionPh || '사원') + '</div>' +
          '<div class="row2">' + lf('name', '성명', '홍길동') + lf('tel', '연락처 (선택)', '010-0000-0000') + '</div>' +
          (cfg.showAddr ? lf('addr', '주소 (선택)', cfg.addrPh || '서울시 ○○구 ○○로 12') : '') +
          lf('recipient', '제출 대상', cfg.recipientPh || '예: 대표이사 / 영업1팀장 ○○○') +
          sealField(cfg, (cfg.signLabel || '작성자') + ' 도장·서명 이미지 (선택)') +
        '</div>' +
        '<div class="form-sec"><h2>' + (acc ? '사고 내용' : (L.content || '경위')) + '</h2>' +
          (acc ? '<div class="field"><label>사고 유형</label><div class="aw-chips small">' + apick('acType', 'car', '교통·차량') + apick('acType', 'work', '작업·안전사고') + apick('acType', 'fac', '시설·물품 파손') + apick('acType', 'etc', '기타') + '</div>' +
            '<p class="field-help">문서에는 네 가지가 모두 찍히고 고른 것에 표시됩니다. 고르지 않으면 출력한 뒤 손으로 표시할 수 있습니다.</p></div>' : '') +
          '<div class="row2">' + lf('incDate', L.when || '발생 일시', cfg.whenPh || '2026-11-18 09:40') + lf('place', L.place || '발생 장소', cfg.placePh || '본사 3층 사무실') + '</div>' +
          (acc ? '<div id="acCarBox" style="display:none">' +
            '<div class="row2">' + lf('acCar1', '우리 차량번호', '12가 3456 (회사 업무용 승용차)') + lf('acCar2', '상대 차량번호 (선택)', '34나 5678') + '</div>' +
            lf('acIns', '보험사·사고 접수번호 (선택)', '○○손해보험 / 접수번호 2026-1234567') + '</div>' +
            '<div class="field"><label>관련자 (선택, 최대 3명)</label></div>' +
              [['상대방', '이○○', '○○상사 / 010-0000-0000', '범퍼 긁힘, 부상 없음'], ['목격자', '박○○', '주차관리원 / 010-0000-0000', '없음'], ['피해자', '최○○', '010-0000-0000', '손목 염좌, 병원 진료']].map(function (ph, i) {
                var n = i + 1;
                return '<div class="ac-pp"><div class="ac-pp-h">관련자 ' + n + '</div>' +
                  '<div class="row2">' + lf('acR' + n, '구분', '예: ' + ph[0]) + lf('acN' + n, '성명', ph[1]) + '</div>' +
                  '<div class="row2">' + lf('acC' + n, '소속·연락처', ph[2]) + lf('acH' + n, '피해 정도', ph[3]) + '</div></div>';
              }).join('') +
            '<p class="field-help ec-gap">상대방·목격자·다친 사람을 적습니다. 비운 사람은 문서에 나오지 않고, 다 비우면 표째 빠집니다. 연락처는 당사자가 동의한 경우에만 적으세요.</p>' : '') +
          ta('content', L.content || '경위', 6, cfg.contentPh || '', cfg.contentHelp) +
          (cfg.showCause ? ta('cause', (L.cause || '원인') + (cfg.causeOptional ? ' (선택)' : ''), 3, cfg.causePh || '', cfg.causeHelp) : '') +
          (acc ? ta('acDmg', '피해 내용', 3, '예) 인적 피해: 없음\n물적 피해: 상대 차량 뒤 범퍼 긁힘(수리 견적 35만원)', '다친 사람(인적 피해)과 부서진 물건(물적 피해)을 나눠 적고, 금액은 견적·영수증이 있을 때만 적습니다. 아직 모르면 "확인 중"으로 적으세요.') : '') +
          (cfg.showAction ? ta('action', L.action || '조치 및 영향', 3, cfg.actionPh || '') : '') +
          (acc ? ta('acPrev', '재발 방지 대책 (선택)', 2, '예) 후진할 때는 후방 카메라와 양쪽 사이드미러를 함께 확인합니다.', '회사가 요구하면 적습니다. 비우면 문서에서 항목째 빠집니다.') : '') +
          (cfg.showPledge ? ta('pledge', L.pledge || '재발 방지 다짐', 3, cfg.pledgePh || '', cfg.pledgeHelp) : '') +
          lf('attach', '첨부 (선택)', cfg.attachPh || '예: 거래처 확인 메일 1부') +
          (acc ? '<p class="field-help ec-gap">사고 현장·피해 부위 사진은 찍은 매수를 첨부 칸에 적고 따로 붙여 냅니다.</p>' +
            '<div class="field"><label>확인자 서명란</label><div class="aw-chips small">' + apick('acChk', 'on', '확인자 서명란 넣기') + '</div>' +
            '<div id="acChkBox" style="display:none;margin-top:8px">' + lf('acChkName', '확인자 (선택, 비우면 빈칸)', '총무팀장 김○○').replace('<input ', '<input maxlength="20" ') + '</div>' +
            '<p class="field-help">팀장·현장 관리자가 내용을 확인하고 서명하는 칸입니다. 회사 양식에 확인란이 있으면 넣으세요.</p></div>' : '') +
          '<div class="field"><label>맺음 문구 (선택)</label><input id="f-lead" placeholder="비우면 표준 문구가 들어갑니다." oninput="Formda.app.onField(\'lead\', this.value)"></div>' +
          '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          (cfg.formHelp ? '<p class="field-help">' + cfg.formHelp + '</p>' : '') +
        '</div>';
    }
    if (cfg.variant === 'travelconsent') {
      return '' +
        '<div class="form-sec"><h2>친권자 (동의인)</h2>' +
          '<div class="row2">' + lf('parentName', '성명', '홍길동') + lf('relation', '자녀와의 관계', '부') + '</div>' +
          lf('parentAddr', '주소', '서울시 ...') +
          '<div class="row2">' + lf('parentTel', '연락처', '010-0000-0000') + lf('parentPassport', '여권번호 (선택)', 'M12345678') + '</div>' +
          sealField(cfg, '친권자 도장·서명 이미지 (선택)') +
        '</div>' +
        '<div class="form-sec"><h2>미성년자 (여행자)</h2>' +
          '<div class="row2">' + lf('childName', '성명', '홍서연') + lf('childBirth', '생년월일', '', 'date') + '</div>' +
          lf('childPassport', '여권번호 (선택)', 'M23456789') +
        '</div>' +
        '<div class="form-sec"><h2>동행인</h2>' +
          '<div class="row2">' + lf('compName', '성명', '김이모') + lf('compRelation', '자녀와의 관계·소속', '이모 / 인솔교사 등') + '</div>' +
          '<div class="row2">' + lf('compTel', '연락처', '010-0000-0000') + lf('compPassport', '여권번호 (선택)', '') + '</div>' +
          '<p class="field-help">부모 <b>모두</b>가 함께 여행하면 이 동의서 없이 가족관계증명서만으로 충분합니다. 이 동의서는 부모 중 <b>한 명만</b> 동행하거나, 조부모·친척·인솔교사 등 <b>제3자와</b> 여행할 때 필요합니다.</p>' +
        '</div>' +
        '<div class="form-sec"><h2>여행 정보</h2>' +
          lf('destination', '여행 국가·도시', '태국 방콕') +
          '<div class="row2">' + lf('startDate', '출발일', '', 'date') + lf('endDate', '귀국일', '', 'date') + '</div>' +
          '<div class="row2">' + lf('purpose', '여행 목적 (선택)', '가족 여행 / 어학연수 / 캠프 등') + lf('lodging', '숙소 (선택)', '현지 호텔명') + '</div>' +
        '</div>' +
        '<div class="form-sec"><h2>동의 내용·작성</h2>' +
          '<div class="field"><label>동의 문구 (선택)</label>' +
            '<textarea id="f-content" rows="2" placeholder="비우면 표준 동의 문구가 들어갑니다." oninput="Formda.app.onField(\'content\', this.value)"></textarea></div>' +
          '<div class="field"><label>특이사항 (선택)</label>' +
            '<textarea id="f-special" rows="2" placeholder="예: 비상연락처, 의료행위 동의 여부 등" oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
          lf('date', '작성일자', '', 'date') +
          '<p class="field-help">나라에 따라 부모 동의서를 요구하거나 권하고, 공증까지 요구하는 곳도 있습니다. 예를 들어 필리핀은 부모와 함께 오지 않고 필리핀에 있는 부모에게 가는 것도 아닌 만 15세 미만 외국 아동에게 <b>공증된 동의서</b>를 요구하고, 미국은 영문으로 쓰고 공증받은 동의서를 권합니다. 이 도구는 한국어 참고용 양식이므로, 방문국 요구사항은 해당 국가 주한대사관이나 항공사에 여행 최소 2~3주 전 확인하세요.</p>' +
        '</div>';
    }
    var lc = !!cfg.lcKind;   // 12/18 금전소비대차 계약서(대여인·차용인, 서울중앙지방법원 금전대차계약서 양식 구성)
    var lcPick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var lcMul = function (key, val, label) { return '<button type="button" data-multi="' + key + '" data-v="' + val + '" onclick="Formda.app.pickMulti(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var lcType = function (key) { return lc ? '<div class="field"><div class="aw-chips small">' + lcPick(key, 'person', '개인') + lcPick(key, 'corp', '회사 (법인·개인사업자)') + '</div></div>' : ''; };
    var lcCeo = function (key) { return lc ? '<div id="' + key + 'Box">' + lf(key, '대표자', '김대표') + '</div>' : ''; };
    return '' +
      '<div class="form-sec"><h2>' + (lc ? '대여인 (빌려주는 사람)' : '채권자 (빌려준 사람)') + '</h2>' + lcType('lcCrType') +
        '<div class="row2">' + lf('crName', '성명', '홍길동') + lf('crId', '주민등록번호', '600101-1******') + '</div>' + lcCeo('lcCrCeo') +
        lf('crAddr', '주소', '서울시 ...') +
        lf('crTel', '연락처', '010-0000-0000') +
      '</div>' +
      '<div class="form-sec"><h2>' + (lc ? '차용인 (빌리는 사람)' : '채무자 (빌린 사람)') + '</h2>' + lcType('lcDbType') +
        '<div class="row2">' + lf('dbName', '성명', '김철수') + lf('dbId', '주민등록번호', '900101-1******') + '</div>' + lcCeo('lcDbCeo') +
        lf('dbAddr', '주소', '서울시 ...') +
        lf('dbTel', '연락처', '010-0000-0000') +
        sealField(cfg, lc ? '차용인 인감·도장 (선택)' : '채무자 인감·도장 (선택)') +
      '</div>' +
      '<div class="form-sec"><h2>' + (lc ? '빌려주는 금액·조건' : '차용 금액·조건') + '</h2>' +
        '<div class="field"><label>' + (lc ? '빌려주는 금액 (원)' : '차용 금액 (원)') + '</label>' +
          '<input id="f-amount" inputmode="numeric" placeholder="3,000,000" oninput="Formda.app.onMoney(\'amount\', this)">' +
          '<p class="field-help">금액은 미리보기에서 한글 정자(일금 ○○○원정)로 자동 변환됩니다.</p></div>' +
        (lc ? '<div class="field"><label>돈을 주는 방법</label><div class="aw-chips small">' + lcPick('lcPay', 'now', '계약하는 날 바로 지급') + lcPick('lcPay', 'later', '정한 날 계좌로 지급') + '</div>' +
          '<p class="field-help" id="lcPayHelp"></p></div>' : '') +
        '<div class="field"><label id="loanDateLabel">' + (lc ? '빌려주는 날 (선택)' : '빌린 날 (돈을 건넨 날, 선택)') + '</label><input id="f-loanDate" type="date" oninput="Formda.app.onField(\'loanDate\', this.value)">' +
          '<p class="field-help" id="loanDateHelp">비우면 작성일로 적힙니다. ' + (cfg.loanDateHelp || '실제로 돈을 보낸 날과 같게 적어 두면 나중에 이체 기록과 맞춰 보기 쉽습니다.') + '</p></div>' +
        (lc ? '<div class="row2" id="lcDbAcctBox">' + lf('lcDbBank', '받을 은행 (차용인)', '폼다은행') + lf('lcDbAcct', '계좌번호', '123-456-789012') + '</div>' : '') +
        '<div class="field"><label>갚는 방식</label><div class="aw-chips small loan-type">' +
          '<button type="button" data-lt="lump" onclick="Formda.app.onLoanRepay(\'lump\')">한 번에 갚기</button>' +
          '<button type="button" data-lt="monthly" onclick="Formda.app.onLoanRepay(\'monthly\')">매달 나눠 갚기</button></div></div>' +
        '<div id="loanMonthly" style="display:none">' +
          '<div class="row3 loan-m">' +
            '<div class="field"><label>첫 상환 달</label><input id="f-firstMonth" type="month" oninput="Formda.app.onField(\'firstMonth\', this.value)"></div>' +
            '<div class="field"><label>매월 상환일</label><select id="f-payDay" onchange="Formda.app.onField(\'payDay\', this.value)">' + '<option value="end">말일</option>' + Array.from({ length: 28 }, function (_, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + '일</option>'; }).join('') + '</select></div>' +
            '<div class="field"><label>상환 횟수</label><input id="f-payCount" type="number" min="1" max="600" inputmode="numeric" placeholder="예: 60" oninput="Formda.app.onField(\'payCount\', this.value)"></div>' +
          '</div>' +
          '<p class="field-help">매달 같은 원금을 갚고, 이자는 남은 원금에 붙습니다. 변제기일은 마지막 회차로 자동으로 정해집니다. 회차별 금액은 아래 추가 조항의 <b>상환 일정표 붙이기</b>를 켜 두면 둘째 장부터 붙고, 끄면 본문 한 장만 나옵니다. 두 장 이상이면 장과 장 사이에 도장을 걸쳐 찍어(간인) 두세요.</p>' +
        '</div>' +
        '<div class="row2">' + lf('rate', cfg.rateLabel || '이자율 (연 %)', cfg.ratePh == null ? '5' : cfg.ratePh) + lf('dueDate', '변제기일', '2027-06-30') + '</div>' +
        (cfg.rateHelp ? '<p class="field-help">' + cfg.rateHelp + '</p>' : '') +
        '<div class="field" id="loanIntPay" style="display:none"><label>이자 내는 날</label><select id="f-intPay" onchange="Formda.app.onField(\'intPay\', this.value)">' +
          '<option value="end">매월 말일</option>' + Array.from({ length: 28 }, function (_, i) { return '<option value="' + (i + 1) + '">매월 ' + (i + 1) + '일</option>'; }).join('') + '<option value="maturity">원금 갚을 때 한꺼번에</option></select>' +
          '<p class="field-help">이자를 언제 낼지 정해 두어야 이자가 밀렸을 때(기한이익상실) 판단할 수 있습니다.</p></div>' +
        (cfg.giftCheck ? '<div class="gift-check" id="giftCheck" aria-live="polite"></div>' : '') +
        (lc ? '<div class="sub mt">갚을 계좌 (대여인이 지정)</div>' +
            '<div class="row2">' + lf('lcBank', '은행', '폼다은행') + lf('lcAcct', '계좌번호', '987-654-321098') + '</div>' + '<div class="row2">' + lf('lcHolder', '예금주 (비우면 대여인 이름)', '홍길동') + '<div class="field"></div></div>' +
            '<p class="field-help">셋 다 비우면 갚는 곳 문장이 빠집니다. 따로 정하지 않으면 돈은 대여인의 현주소(영업에 관한 빚이면 영업소)에서 갚는 것이 원칙입니다(민법 제467조 제2항).</p>' +
            '<div class="row2">' + lf('delayRate', '지연손해금 (연 %, 선택)', '12') + '<div class="field"></div></div>'
          : '<div class="row2">' + lf('repayMethod', '변제 방법', cfg.repayPh || '만기 일시 상환') + lf('delayRate', '지연손해금 (연 %, 선택)', '12') + '</div>') +
        '<div class="field"><label>추가 조항</label><div class="aw-chips small loan-opt">' +
          '<button type="button" data-lo="accel" onclick="Formda.app.onLoanOpt(\'accel\')">기한이익상실 조항</button>' +
          '<button type="button" data-lo="hasGuar" onclick="Formda.app.onLoanOpt(\'hasGuar\')">연대보증인 넣기</button>' +
          '<button type="button" data-lo="sched" onclick="Formda.app.onLoanOpt(\'sched\')">상환 일정표 붙이기</button></div>' +
          '<p class="field-help"><b>기한이익상실</b>: 이자·분할금을 2회 연속 안 내거나 압류·파산 등이 생기면 남은 돈을 한꺼번에 갚게 하는 조항입니다.</p></div>' +
        '<div id="loanGuar" style="display:none">' +
          '<div class="row2">' + lf('gtName', '연대보증인 성명', '박보증') + lf('gtId', '주민등록번호', '700101-1******') + '</div>' +
          lf('gtAddr', '주소', '서울시 ...') +
          '<div class="row2">' + lf('gtTel', '연락처', '010-0000-0000') +
            '<div class="field"><label>보증 최고액 (원, 필수)</label><input id="f-gtMax" inputmode="numeric" placeholder="예: 원금 + 이자 여유분" oninput="Formda.app.onMoney(\'gtMax\', this)"></div></div>' +
          '<div class="field"><label>보증기간 (선택)</label><input id="f-gtUntil" type="date" oninput="Formda.app.onField(\'gtUntil\', this.value)">' +
            '<p class="field-help">개인 간 채무를 보증할 때는 <b>보증 최고액을 서면에 적어야</b> 하고(보증인 보호를 위한 특별법 제4조), 보증기간을 정하지 않으면 <b>3년</b>으로 봅니다(제7조). 상환이 3년보다 길면 보증기간을 <b>마지막 상환일 이후</b>로 적으세요. 보증은 보증인이 <b>종이에 직접 서명하거나 도장을 찍어야</b> 효력이 있습니다(민법 제428조의2, 전자 서명만으로는 무효).</p></div>' +
        '</div>' +
        (lc ? '<div class="field"><label>저당권 (부동산 담보)</label><div class="aw-chips small">' + lcPick('lcMort', 'own', '차용인 소유 부동산') + lcPick('lcMort', 'third', '다른 사람 소유 부동산') + '</div>' +
            '<p class="field-help">계약서에 적는 것만으로는 저당권이 생기지 않습니다. 등기소에 저당권(근저당권) 설정 등기를 해야 효력이 생깁니다(민법 제186조). 다시 누르면 뺍니다.</p></div>' +
          '<div id="lcMortBox">' +
            '<div id="lcMgPerson"><div class="row2">' + lf('lcMgName', '저당권설정자 성명', '박소유') + lf('lcMgId', '주민등록번호', '650101-2******') + '</div>' +
              '<div class="row2">' + lf('lcMgAddr', '주소', '서울시 ...') + lf('lcMgTel', '연락처', '010-0000-0000') + '</div>' +
              '<p class="field-help">다른 사람의 부동산을 담보로 잡으면 그 사람(물상보증인)은 부동산 한도에서만 책임지고, 돈을 갚으라는 청구를 받지는 않습니다.</p></div>' +
            '<div class="field"><label for="f-lcMgProp">부동산의 표시</label><textarea id="f-lcMgProp" rows="2" placeholder="예) 서울특별시 ○○구 ○○동 123-4 ○○아파트 101동 1001호 (전용 84.9㎡)" oninput="Formda.app.onField(\'lcMgProp\', this.value)"></textarea>' +
              '<p class="field-help">등기부(등기사항전부증명서)에 적힌 그대로 옮겨 적으세요.</p></div>' +
            '<div class="row2">' + lf('lcMgRank', '순위 (선택)', '1') + '<div class="field"></div></div>' +
          '</div>' +
          '<div class="field"><label>특별히 정하는 사항</label><div class="aw-chips small">' + lcMul('lcSp', 'use', '돈의 용도') + lcMul('lcSp', 'notary', '공정증서 작성에 협조') + lcMul('lcSp', 'court', '관할법원 (대여인 주소지)') + '</div>' +
            '<p class="field-help" id="lcSpHelp"></p></div>' +
          '<div id="lcUseBox">' + lf('lcUse', '돈의 용도', '예: 가게 보증금') + '</div>' : '') +
        '<div class="field"><label>' + (lc ? '그 밖에 정하는 사항 (선택)' : '특약사항 (선택)') + '</label>' +
          '<textarea id="f-special" rows="3" placeholder="' + (cfg.specialPh || '예) 이자는 매월 말일에 지급한다. 변제기일 도래 전이라도 채무자가 ...') + '" oninput="Formda.app.onField(\'special\', this.value)"></textarea></div>' +
        (lc ? '<div class="field"><label>서명란</label><div class="aw-chips small">' + lcPick('lcAgent', 'on', '대리인 서명란 넣기') + '</div>' +
          '<p class="field-help">본인 대신 대리인이 서명하면 대리인 이름·주민등록번호를 적고, 본인 인감이 찍힌 위임장과 인감증명서를 받아 두세요.</p></div>' : '') +
        '<div class="field"><label>' + (lc ? '계약일' : '작성일자') + '</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
        '<p class="field-help">' + (cfg.loanHelp || '이자율은 <b>이자제한법상 연 20%</b>를 넘을 수 없습니다. 강제집행력이 필요하면 공증을 권장합니다.') + '</p>' +
      '</div>';
  }

  // ===== 급여명세서 (payslip) =====
  // 12/10 종류: 월급제(기본) / 알바(시급제, psKind 'alba') / 일용직('daily') / 프리랜서('freelance', 용역비 지급명세서).
  // 원문 ~/notes/formda-payslip/(노동부 임금명세서 설명자료 2021.11 작성례, 소득세법 시행규칙 별지 23호(2)·24호(3)) · 설계안_1210.txt
  function payslipForm(cfg) {
    var k = cfg.psKind || '', fl = k === 'freelance';
    var people = fl
      ? '<div class="form-sec"><h2>지급하는 쪽</h2>' +
          lf('company', '회사명·상호', '폼다 주식회사') +
          '<div class="row2">' + lf('bizNo', '사업자등록번호', '123-45-67890') + lf('ceo', '대표자 (선택)', '김폼다') + '</div>' +
          '<p class="field-help">3.3% 원천징수는 <b>지급하는 쪽이 사업자</b>(법인·개인사업자 등)일 때 합니다. 사업자가 아닌 개인이 주면 원천징수 의무가 없습니다(소득세법 시행령 제184조 제3항, 국세청).</p>' +
        '</div>' +
        '<div class="form-sec"><h2>용역비 받는 분</h2>' +
          '<div class="row2">' + lf('empName', '성명', '최하나') + lf('empBirth', '생년월일 (선택)', '1995-04-12') + '</div>' +
          lf('psJob', '용역 내용', '홈페이지 디자인') +
        '</div>'
      : '<div class="form-sec"><h2>회사 정보</h2>' +
          lf('company', '회사명', '폼다 주식회사') +
          '<div class="row2">' + lf('bizNo', '사업자등록번호 (선택)', '123-45-67890') + lf('ceo', '대표자 (선택)', '김폼다') + '</div>' +
        '</div>' +
        '<div class="form-sec"><h2>근로자 정보</h2>' +
          '<div class="row2">' + lf('empName', '성명', '홍길동') + lf('empDept', '부서 (선택)', k ? '홀' : '영업팀') + '</div>' +
          '<div class="row2">' + lf('empRank', '직급 (선택)', k ? '' : '대리') + lf('empHireDate', k === 'daily' ? '근무 시작일 (선택)' : '입사일 (선택)', '2022-03-02') + '</div>' +
          '<div class="row2">' + lf('empNo', '사원번호 (선택)', '2022-017') + lf('empBirth', '생년월일 (선택)', '1993-06-10') + '</div>' +
          '<p class="field-help">급여명세서에는 성명 등 <b>근로자를 특정할 수 있는 정보</b>를 적어야 합니다(근로기준법 시행령 제27조의2). 같은 이름이 있을 수 있으면 생년월일이나 사원번호를 함께 적어 두세요.</p>' +
        '</div>';
    var when = '<div class="form-sec"><h2>귀속·지급</h2>' +
        '<div class="row2">' + lf('payMonth', '귀속 연월', '2026년 6월') +
          '<div class="field"><label>지급일</label><input id="f-payDate" type="date" oninput="Formda.app.onField(\'payDate\', this.value)"></div></div>' +
        (k === 'daily' ? '<p class="field-help">일용직은 근로계약에서 정한 임금 지급일(매일·매주 등)마다 급여명세서를 줍니다(고용노동부 임금명세서 설명자료).</p>' : '') +
      '</div>';
    var small = insChk('psSmall', '상시 근로자 5명 미만 사업장 (연장·야간·휴일 가산수당 없음)');
    var hours;
    if (k === 'alba') {
      hours = '<div class="form-sec"><h2>시급 · 근로시간</h2>' +
          '<div class="row2">' + lf('psWage', '시급 (원)', '11,000') + lf('workDaysN', '근로일수 (일, 선택)', '20') + '</div>' +
          '<div class="row2">' + lf('workHoursTotal', '근로시간 (주휴 제외, 시간)', '80') + lf('psWeekH', '주휴시간 (시간)', '16') + '</div>' +
          '<div class="row3">' + lf('hoursOT', '연장 (시간)', '0') + lf('hoursNight', '야간 (시간)', '0') + lf('hoursHoliday', '휴일 (시간)', '0') + '</div>' +
          small +
          '<p class="field-help" id="psMwHint"></p>' +
          '<div class="ps-auto-bar"><button type="button" class="mini-btn" onclick="Formda.app.psFillEarn()">시급으로 지급 항목 채우기</button>' +
            '<span class="ps-auto-help">기본급·주휴수당·가산수당과 계산방법을 채우고, 체크한 4대보험도 다시 계산합니다. 식대 등 다른 항목은 그대로 둡니다.</span></div>' +
          '<p class="field-help"><b>주휴수당</b>은 1주 소정근로시간이 15시간 이상이고 그 주 소정근로일을 개근하면 받습니다(근로기준법 제55조·제18조 제3항, 시행령 제30조). 주휴시간은 1주 소정근로시간 ÷ 40 × 8(최대 8시간, 예: 주 20시간이면 4시간, 시행령 별표 2)을 그달 주 수만큼 더합니다. 야간(밤 10시~오전 6시) 시간은 근로시간에 이미 들어 있어 가산분 50%만 더합니다. 연장·휴일 시간은 근로시간에 넣지 말고 따로 적으세요(1.5배 전체를 더합니다). 휴일에 하루 8시간을 넘겨 일한 시간은 2배이므로(5명 미만 사업장 제외) 그런 날이 있으면 휴일근로수당을 직접 고쳐 주세요(근로기준법 제56조 제2항).</p>' +
        '</div>';
    } else if (k === 'daily') {
      hours = '<div class="form-sec"><h2>일급 · 근무일수</h2>' +
          '<div class="row2">' + lf('psWage', '일급 (원)', '150,000') + lf('workDaysN', '근무일수 (일)', '7') + '</div>' +
          '<div class="row2">' + lf('psDayH', '1일 소정근로시간 (시간)', '8') + lf('hoursOT', '연장 (시간, 기간 합계)', '0') + '</div>' +
          small +
          '<p class="field-help" id="psMwHint"></p>' +
          '<div class="ps-auto-bar"><button type="button" class="mini-btn" onclick="Formda.app.psFillEarn()">일급으로 지급 항목 채우기</button>' +
            '<span class="ps-auto-help">일급 × 근무일수, 연장수당(일급 ÷ 1일 소정근로시간 × 1.5)과 계산방법을 채우고, 소득세와 체크한 4대보험도 다시 계산합니다.</span></div>' +
        '</div>';
    } else if (fl) {
      hours = '';
    } else {
      hours = '<div class="form-sec"><h2>근로시간</h2>' +
          '<div class="row2">' + lf('workDaysN', '근로일수 (일, 선택)', '22') + lf('workHoursTotal', '총 근로시간 (시간, 선택)', '209') + '</div>' +
          '<div class="row3">' + lf('hoursOT', '연장 (시간)', '0') + lf('hoursNight', '야간 (시간)', '0') + lf('hoursHoliday', '휴일 (시간)', '0') + '</div>' +
          '<p class="field-help">연장·야간·휴일 근로를 했으면 그 <b>시간 수</b>와 수당 계산방법을 적어야 합니다(근로기준법 시행령 제27조의2 제5호). 근로일수·총 근로시간은 임금대장 항목이라 명세서에는 선택입니다. 수당 계산식은 아래 비고(계산 방법)에 남기세요.</p>' +
        '</div>';
    }
    var earn = '<div class="form-sec"><h2>' + (fl ? '지급 내역' : '지급 항목') + '</h2>' +
        '<table class="items"><colgroup><col style="width:46%"><col style="width:28%"><col style="width:16%"><col style="width:10%"></colgroup>' +
          '<thead><tr><th>항목</th><th>금액</th><th>비과세</th><th></th></tr></thead><tbody id="earnRows"></tbody></table>' +
        '<button class="addrow" id="addEarnBtn" type="button" onclick="Formda.app.addEarn()">+ ' + (fl ? '지급 내역' : '지급 항목') + ' 추가</button>' +
        (fl ? '<p class="field-help">용역비 전체가 원천징수 대상입니다. 실비로 받은 돈을 따로 적으려면 항목을 추가하고 비과세에 체크하세요.</p>'
            : '<p class="field-help">식대(월 20만원 한도)·자가운전보조금 등 비과세 항목은 <b>비과세</b>에 체크하세요. 4대보험·세금 자동 계산의 기준에서 제외됩니다.</p>') +
      '</div>';
    var insRow = '<div class="field"><label>적용하는 4대보험 (체크한 것만 계산)</label><div class="ec-ins-row">' +
        insChk('psInsNp', '국민연금') + insChk('psInsHi', '건강·장기요양') + insChk('psInsEi', '고용보험') + '</div></div>';
    var ded;
    if (fl) {
      ded = '<div class="form-sec"><h2>원천징수</h2>' +
          '<div class="ps-auto-bar"><button type="button" class="mini-btn" onclick="Formda.app.autoInsurance()">3.3% 원천징수 계산</button>' +
            '<span class="ps-auto-help">소득세 3%와 지방소득세(소득세의 10%)를 채웁니다. 4대보험은 없습니다.</span></div>' +
          '<table class="items"><colgroup><col style="width:58%"><col style="width:32%"><col style="width:10%"></colgroup>' +
            '<thead><tr><th>항목</th><th>금액</th><th></th></tr></thead><tbody id="deductRows"></tbody></table>' +
          '<button class="addrow" id="addDeductBtn" type="button" onclick="Formda.app.addDeduct()">+ 공제 항목 추가</button>' +
          '<p class="field-help">사업소득 원천징수는 지급액의 3%(소득세법 제129조 제1항 제3호)와 그 10%인 지방소득세(지방세법 제103조의13)이고, 계속·반복해서 일을 맡기는 사람에게는 2024년 7월 지급분부터 1천원 미만이어도 뗍니다(소득세법 제86조, 시행령 제149조의3). 한 번만 맡긴 일이라 세액이 1천원 미만이면 직접 0으로 고치세요. 지급한 쪽은 다음 달 말일까지 간이지급명세서를 내야 합니다(제164조의3). 임금명세서는 근로자에게 주는 문서라 프리랜서에게는 이 용역비 지급명세서를 쓰지만, 계약 이름이 프리랜서여도 출퇴근·업무 지시를 받으며 일하면 근로자로 볼 수 있습니다(고용노동부: 근로자 여부는 실질로 판단). 이때는 월급제·알바 급여명세서를 주세요.</p>' +
        '</div>';
    } else {
      var lab = k === 'daily' ? '4대보험·소득세 자동 계산' : '4대보험 자동 계산';
      var help = k === 'daily'
        ? '체크한 4대보험과 일용근로소득세를 채웁니다. 값은 수정할 수 있어요.'
        : '과세 지급액 기준 귀속 연도 근로자 요율로 ' + (k ? '체크한 ' : '') + '4대보험을 채웁니다. 값은 수정할 수 있어요.';
      var foot = k === 'daily'
        ? '<b>일용근로소득세</b> = (하루 일급 − 15만원) × 6% × 45%(세액공제 55%)를 근무일수만큼 더하고, 합계가 1천원 미만이면 떼지 않습니다(소득세법 제47조 제2항·제129조 제1항 제4호·제59조 제3항·제86조). 검산: 일급 20만원 7일 = 9,450원, 지방소득세 940원(국세청 서식 작성 예시). 날마다 일급이 다르면 날짜별로 계산해 고치세요. 고용보험은 일용직도 적용되고, 국민연금·건강보험은 1개월 이상 계속해 월 8일 이상 일하는 등의 경우에만 적용됩니다.'
        : k === 'alba'
        ? '월 소정근로시간이 60시간(주 15시간) 미만이면 국민연금·건강보험은 보통 빠집니다. 고용보험은 2026년까지는 같은 시간 기준(3개월 이상 계속 근무하면 적용)이고, 2027년부터 월 보수 기준으로 바뀔 예정이라(정부안 월 80만원, 시행령 개정 중) 고지서에 맞춰 체크하세요. 소득세는 근로소득 간이세액표를 따르며 지방소득세는 소득세의 10%입니다.'
        : '소득세는 근로소득 간이세액표(부양가족 수에 따라 다름)를 따르며, 지방소득세는 소득세의 10%입니다. 국민연금 실제 보험료는 신고한 기준소득월액(상한 659만원·하한 41만원은 자동 반영)으로 정해져 자동값과 다를 수 있습니다.';
      ded = '<div class="form-sec"><h2>공제 항목</h2>' +
          (k ? insRow : '') +
          '<div class="ps-auto-bar">' +
            '<button type="button" class="mini-btn" onclick="Formda.app.autoInsurance()">' + lab + '</button>' +
            '<span class="ps-auto-help">' + help + '</span>' +
          '</div>' +
          '<table class="items"><colgroup><col style="width:58%"><col style="width:32%"><col style="width:10%"></colgroup>' +
            '<thead><tr><th>항목</th><th>금액</th><th></th></tr></thead><tbody id="deductRows"></tbody></table>' +
          '<button class="addrow" id="addDeductBtn" type="button" onclick="Formda.app.addDeduct()">+ 공제 항목 추가</button>' +
          '<p class="field-help">' + foot + ' 2027년 귀속분은 국민연금 5%(법률 확정)를 적용하고, 장기요양·고용보험은 2027년 요율이 아직 공포 전이라 현행 요율로 계산합니다.</p>' +
        '</div>';
    }
    return people + when + hours + earn + ded +
      '<details class="form-opt"><summary>선택 항목 (직인·비고)</summary>' +
        sealField(cfg, '회사 직인 이미지 (선택)') +
        '<div class="field"><label>' + (fl ? '비고' : '계산 방법·비고') + '</label>' +
          '<textarea id="f-note" rows="3" placeholder="' + (fl ? '예: 2026년 11월 홈페이지 디자인 1차 납품분' : '예: 연장근로수당 = 통상시급 × 1.5 × 연장근로시간. 식대 20만원은 비과세.') + '" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
      '</details>';
  }
  function payslipEarnRows(list) {
    var calc = root.Formda.calc;
    return (list || []).map(function (it, i) {
      var amt = it.amount ? it.amount.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td><input value="' + calc.esc(it.name || '') + '" placeholder="예: 기본급" oninput="Formda.app.onEarn(' + i + ', this.value)"></td>' +
        '<td><input inputmode="numeric" value="' + amt + '" placeholder="0" oninput="Formda.app.onEarnAmt(' + i + ', this)"></td>' +
        '<td class="ps-tf"><label><input type="checkbox" ' + (it.taxfree ? 'checked' : '') + ' onchange="Formda.app.onEarnTax(' + i + ', this.checked)">비과세</label></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delEarn(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }
  function payslipDeductRows(list) {
    var calc = root.Formda.calc;
    return (list || []).map(function (it, i) {
      var amt = it.amount ? it.amount.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td><input value="' + calc.esc(it.name || '') + '" placeholder="예: 국민연금" oninput="Formda.app.onDeduct(' + i + ', this.value)"></td>' +
        '<td><input inputmode="numeric" value="' + amt + '" placeholder="0" oninput="Formda.app.onDeductAmt(' + i + ', this)"></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delDeduct(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }

  // ===== 근로계약서 (contract) - 고용노동부 표준근로계약서 =====
  function insChk(id, label) {
    return '<label class="ec-chk"><input type="checkbox" id="f-' + id + '" onchange="Formda.app.onCheck(\'' + id + '\', this.checked)"><span>' + label + '</span></label>';
  }
  function serviceContractForm(cfg) {
    return '' +
      '<div class="form-sec"><h2>갑 (발주자)</h2>' +
        '<div class="row2">' + lf('coName', '상호(성명)', '폼다 주식회사') + lf('coRegNo', '사업자등록번호 (선택)', '123-45-67890') + '</div>' +
        '<div class="row2">' + lf('coCeo', '대표자', '김폼다') + lf('coTel', '연락처', '02-1234-5678') + '</div>' +
        lf('coAddr', '주소', '서울시 강남구 테헤란로 1') +
      '</div>' +
      '<div class="form-sec"><h2>을 (프리랜서)</h2>' +
        '<div class="row2">' + lf('frName', '성명(상호)', '홍길동') + lf('frRegNo', '사업자등록번호 (선택)', '123-45-67890') + '</div>' +
        lf('frAddr', '주소', '서울시 ...') +
        lf('frTel', '연락처', '010-0000-0000') +
      '</div>' +
      '<div class="form-sec"><h2>용역 내용·기간</h2>' +
        '<div class="field"><label>용역의 내용</label>' +
          '<textarea id="f-scope" rows="3" placeholder="예: 회사 홈페이지 리뉴얼 디자인 및 퍼블리싱 (메인 1종, 서브 4종)" oninput="Formda.app.onField(\'scope\', this.value)"></textarea></div>' +
        '<div class="row2">' + lf('startDate', '용역개시일', '', 'date') + lf('endDate', '용역종료일 (선택)', '', 'date') + '</div>' +
        '<p class="field-help">용역종료일을 비우면 "용역 완료 시까지"로 표기됩니다.</p>' +
        lf('workplace', '수행 장소 (선택)', '재택 (필요 시 발주자 사무실)') +
      '</div>' +
      '<div class="form-sec"><h2>용역대금</h2>' +
        '<div class="field"><label>용역대금 (원)</label>' +
          '<input id="f-amount" inputmode="numeric" placeholder="3,000,000" oninput="Formda.app.onMoney(\'amount\', this)">' +
          '<p class="field-help">금액은 미리보기에서 한글 정자로 자동 변환됩니다.</p></div>' +
        lf('paySchedule', '지급 일정', '계약체결 시 50%, 결과물 납품·검수 완료 후 50%') +
        insChk('withhold', '사업소득세 3.3% 원천징수 후 지급') +
        '<p class="field-help">프리랜서(개인사업자)에게 용역대금을 지급할 때는 원천징수의무자인 발주자가 지급액에서 사업소득세 3.3%(소득세 3% + 지방소득세 0.3%)를 떼고 지급하는 것이 일반적입니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>결과물·특약·작성</h2>' +
        '<div class="field"><label>결과물 귀속 추가사항 (선택)</label>' +
          '<input id="f-ipNote" placeholder="예: 을은 포트폴리오 목적으로 결과물 일부를 공개할 수 있다." oninput="Formda.app.onField(\'ipNote\', this.value)"></div>' +
        '<div class="field"><label>특약사항 (선택)</label>' +
          '<textarea id="f-note" rows="2" placeholder="추가로 정할 사항이 있으면 적으세요." oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        lf('date', '계약일자', '', 'date') +
        sealField(cfg, '갑 도장·서명 이미지 (선택)') +
        '<p class="field-help">이 계약은 여러 업종에 두루 쓸 수 있는 <b>참고용 일반 양식</b>입니다. 소프트웨어 분야처럼 관계 부처가 만든 업종별 공식 표준계약서(예: 과학기술정보통신부 SW종사자 표준계약서)가 있다면 그 표준계약서를 우선 확인하세요. 또한 계약 명칭과 무관하게 근무시간·장소를 구속하고 상당한 지휘·감독을 하는 등 실질적으로 근로자처럼 일하게 하면 근로기준법상 근로자로 인정될 수 있으니 유의하세요.</p>' +
      '</div>';
  }
  function contractForm(cfg) {
    if (cfg.variant === 'service') return serviceContractForm(cfg);
    var kind = cfg.ecKind || '';
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + label + '</button>'; };
    var payTypes = kind === 'part' ? ['시급', '일급', '월급'] : kind === 'daily' ? ['일급', '시급', '월급'] : ['월급', '일급', '시급'];
    var biz = '<div class="form-sec"><h2>사업주</h2>' +
        '<div class="row2">' + lf('bizName', '사업체명', '폼다 주식회사') + lf('bizRegNo', '사업자등록번호 (선택)', '123-45-67890') + '</div>' +
        '<div class="row2">' + lf('bizCeo', '대표자', '김폼다') + lf('bizTel', '연락처', '02-1234-5678') + '</div>' +
        lf('bizAddr', '주소', '서울시 강남구 테헤란로 1') +
      '</div>' +
      '<div class="form-sec"><h2>근로자</h2>' +
        '<div class="row2">' + lf('wName', '성명', '홍길동') + lf('wBirth', '생년월일 (선택)', '', 'date') + '</div>' +
        lf('wAddr', '주소', '서울시 ...') +
        lf('wTel', '연락처', '010-0000-0000') +
        '<p class="field-help" id="ecMinorHelp" style="display:none">근로개시일 기준 만 18세 미만입니다. 근로조건을 반드시 서면으로 교부해야 하고, 가족관계증명서와 친권자(후견인) 동의서를 사업장에 갖춰 두어야 하며(근로기준법 제66조·제67조), 문서에 "가족관계증명서 및 동의서" 항목이 들어갑니다. 친권자가 대신 계약할 수는 없습니다. 근로시간은 1일 7시간, 1주 35시간을 넘을 수 없고 합의해도 1일 1시간, 1주 5시간까지만 늘릴 수 있으며(제69조), 오후 10시~오전 6시와 휴일에는 본인 동의와 고용노동부장관 인가 없이 일을 시킬 수 없습니다(제70조 제2항). 문서는 2025년 연소근로자 표준근로계약서 문구(교부 제67조, 취직인허증)로 바뀝니다. 15세 미만(중학생 포함)은 고용노동부 취직인허증이 있어야 합니다(제64조).</p>' +
      '</div>';
    var work;
    if (kind === 'part') {
      var DAYS = ['', '월', '화', '수', '목', '금', '토', '일'];
      var row = function (n) {
        var t = function (k) { return '<td><input id="f-' + k + n + '" type="time" oninput="Formda.app.onField(\'' + k + n + '\', this.value)"></td>'; };
        return '<tr><td><select id="f-pDay' + n + '" onchange="Formda.app.onField(\'pDay' + n + '\', this.value)">' + DAYS.map(function (d) { return '<option value="' + d + '">' + (d || '-') + '</option>'; }).join('') + '</select></td>' +
          t('pS') + t('pE') + t('pBs') + t('pBe') + '<td class="ec-ph" id="pH' + n + '"></td></tr>';
      };
      work = '<div class="form-sec"><h2>근로 조건</h2>' +
        '<div class="row2">' + lf('startDate', '근로개시일', '', 'date') + lf('endDate', '계약종료일 (선택)', '', 'date') + '</div>' +
        '<p class="field-help ec-gap">계약종료일을 적으면 "근로계약기간 ○부터 ○까지"로 표기됩니다.</p>' +
        '<div class="row2">' + lf('workplace', '근무장소', '○○카페 신촌점') + lf('jobDesc', '업무의 내용', '음료 제조, 매장 정리') + '</div>' +
        '<div class="field"><label>근로일 및 근로일별 근로시간</label>' +
          '<div class="tbl-scroll"><table class="items ec-pform"><colgroup><col style="width:10%"><col style="width:20%"><col style="width:20%"><col style="width:20%"><col style="width:20%"><col style="width:10%"></colgroup><thead><tr><th>요일</th><th>업무 시작</th><th>업무 종료</th><th>휴게 시작</th><th>휴게 끝</th><th>근로시간</th></tr></thead><tbody>' +
            [1, 2, 3, 4, 5, 6].map(row).join('') +
          '</tbody></table></div>' +
          '<p class="field-help" id="ecWeekHelp"></p>' +
          '<p class="field-help">단시간근로자는 <b>근로일과 근로일별 근로시간</b>을 서면으로 적어야 합니다(기간제법 제17조 제6호, 위반 시 1인당 500만원 이하 과태료). 상시 4명 이하 사업장은 이 과태료 대상은 아니지만, 근로기준법 시행령 별표 2에 따라 단시간 근로계약서에는 근로일과 근로일별 근로시간을 적어야 합니다. 휴게시간은 근로시간이 4시간이면 30분 이상, 8시간이면 1시간 이상을 근로시간 도중에 줘야 합니다(근로기준법 제54조). 사용자가 업무량을 이유로 근로시간을 혼자 바꿀 수는 없고, 바꾸려면 근로자와 합의해야 합니다.</p></div>' +
        '<div id="ecRestBox" style="display:none"><div class="aw-chips small np-chips">' + pick('pRestWaive', 'on', '4시간 근무일 휴게 30분 안 쓰기를 근로자가 요청') + '</div>' +
          '<p class="field-help">2026년 12월 10일부터 하루 근로시간이 <b>정확히 4시간</b>이고 근로자가 휴게시간을 쓰지 않겠다고 명시적으로 요청하면, 사용자는 휴게를 주지 않을 수 있어 바로 퇴근할 수 있게 됩니다(근로기준법 제54조 제1항 단서). 4시간을 넘는 날(4시간 30분, 5시간 등)이나 연장근로로 4시간을 넘는 날은 해당하지 않고, 사용자가 일방적으로 정할 수 없습니다. 요청이 있어도 사업장 사정이나 산재 예방을 위해 휴게를 줄 수는 있습니다. 고용노동부는 요청을 원칙적으로 그때그때 하고, 계약서에 미리 적는 경우에는 철회할 수 있게 하라고 안내합니다. 켜면 고용노동부 설명자료의 예시 문장과 "필요시 철회할 수 있다"는 문장이 들어갑니다.</p><p class="field-help" id="ecWaiveDate" style="display:none"><b>근로개시일이 2026년 12월 9일 이전</b>이라 그날까지는 4시간 근무일에도 30분 휴게를 줘야 합니다. 이 문장은 12월 10일부터 효력이 있습니다.</p></div>' +
        '<div class="row2"><div class="field"><label>주휴일</label><select id="f-pHol" onchange="Formda.app.onField(\'pHol\', this.value)">' +
          ['', '일', '월', '화', '수', '목', '금', '토', '없음'].map(function (d) { return '<option value="' + d + '">' + (d === '없음' ? '해당 없음' : d ? '매주 ' + d + '요일' : '-') + '</option>'; }).join('') + '</select></div>' +
          lf('pOtRate', '초과근로 가산임금률 (%)', '50') + '</div>' +
        '<p class="field-help">4주 평균 1주 소정근로시간이 <b>15시간 미만</b>이면 주휴일과 연차유급휴가가 적용되지 않아 주휴일을 "해당 없음"으로 둘 수 있습니다(근로기준법 제18조 제3항). 15시간 이상이면 1주 소정근로일을 개근한 경우 주 1일 유급휴일을 줘야 하고(같은 법 시행령 제30조, 상시 4명 이하 사업장도 적용), 연차는 상시 5명 이상 사업장에 적용됩니다. 상시 5명 이상 사업장에서 정한 시간을 넘겨 일하면 법정 근로시간 안이라도 통상임금의 50% 이상을 더 줘야 합니다(기간제법 제6조 제3항).</p>' +
      '</div>';
    } else if (kind === 'daily') {
      work = '<div class="form-sec"><h2>근로 조건</h2>' +
        '<div class="aw-chips small np-chips">' + pick('dSite', 'build', '건설 현장') + pick('dSite', 'gen', '그 밖의 일용 (행사·물류·식당 등)') + '</div>' +
        '<div class="row2">' + lf('startDate', '근로계약 시작일', '', 'date') + lf('endDate', '근로계약 종료일', '', 'date') + '</div>' +
        '<p class="field-help ec-gap">하루만 일하면 두 날짜를 같게 적습니다.</p>' +
        lf('workplace', '근무장소', '○○ 신축공사 현장') + lf('jobDesc', '업무의 내용(직종)', '형틀목공') +
        '<div class="row2">' + lf('workTime', '소정근로시간', '08:00 ~ 17:00') + '<div class="row2">' + lf('dDayH', '1일 (시간)', '8') + lf('dWeekH', '1주 (시간)', '40') + '</div></div>' +
        '<div class="row2">' + lf('dBr1', '휴게시간 1', '12:00 ~ 13:00') + lf('dBr2', '휴게시간 2 (선택)', '') + '</div>' + lf('dBr3', '휴게시간 3 (선택)', '') +
        '<div class="row2">' + lf('workDays', '근무일', '매주 5일') + lf('dNeedDays', '필요시 근무요일 (선택)', '토요일') + '</div>' +
        lf('holiday', '주휴일 (해당자에 한정)', '매주 일요일') +
        '<p class="field-help">주휴일은 1주 소정근로일을 모두 일한 경우에 유급으로 주는 날이라, 일용직은 해당자에게만 적용됩니다. 4주 평균 1주 소정근로시간이 15시간 미만이면 주휴·연차가 적용되지 않습니다(근로기준법 제18조 제3항).</p>' +
      '</div>';
    } else {
      work = '<div class="form-sec"><h2>근로 조건</h2>' +
        '<div class="row2">' + lf('startDate', '근로개시일', '', 'date') + lf('endDate', '계약종료일 (선택)', '', 'date') + '</div>' +
        '<p class="field-help ec-gap">계약종료일을 비우면 <b>기간의 정함이 없는(정규직)</b> 계약으로, 적으면 "근로계약기간 ○부터 ○까지"(기간제)로 표기됩니다.</p>' +
        lf('workplace', '근무장소', '본사 사무실') +
        lf('jobDesc', '업무의 내용', '마케팅 기획 및 운영') +
        '<div class="row2">' + lf('workTime', '소정근로시간', '09:00 ~ 18:00') + lf('breakTime', '휴게시간', '12:00 ~ 13:00') + '</div>' +
        '<div class="row2">' + lf('dDayH', '1일 소정근로시간 (시간)', '8') + lf('dWeekH', '1주 소정근로시간 (시간)', '40') + '</div>' +
        '<div class="row2">' + lf('workDays', '근무일', '매주 5일 (월~금)') + lf('holiday', '주휴일', '매주 일요일') + '</div>' +
        lf('dNeedDays', '필요시 근무요일 (선택)', '토요일') +
      '</div>';
    }
    var wage = '<div class="form-sec"><h2>임금</h2>' +
        '<div class="row2">' +
          '<div class="field"><label>임금 형태</label><select id="f-payType" onchange="Formda.app.onField(\'payType\', this.value)">' +
            payTypes.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>금액 (원)</label><input id="f-payAmount" inputmode="numeric" placeholder="' + (kind === 'part' ? '10,700' : kind === 'daily' ? '200,000' : '3,000,000') + '" oninput="Formda.app.onMoney(\'payAmount\', this)"></div>' +
        '</div>' +
        '<p class="field-help" id="ecWageHelp"></p>' +
        '<div class="row2">' + lf('bonus', '상여금 (선택)', '명절 상여 연 200%') + lf('allowance', '그 밖의 수당 (선택)', '식대 월 20만원') + '</div>' +
        '<div class="row2">' + lf('wageDate', '임금지급일', kind === 'daily' ? '매일 / 매주 금요일' : kind === 'part' ? '매월 10일' : '매월 25일') +
          '<div class="field"><label>지급방법</label><select id="f-payMethod" onchange="Formda.app.onField(\'payMethod\', this.value)">' +
            '<option>근로자 명의 계좌에 입금</option><option>근로자에게 직접(현금)지급</option></select></div>' +
        '</div>' +
        (kind === 'daily' ? '<p class="field-help"><b>일용근로소득 세금</b>은 일당에서 1일 15만원을 빼고 6%를 곱한 뒤 그 금액의 55%를 빼서 원천징수합니다(소득세법 제47조 제2항·제129조 제1항 제4호·제59조 제3항). 검산: 일급 20만원이면 (200,000 - 150,000) × 6% = 3,000원, 55%를 빼면 1,350원이고 지방소득세가 따로 붙습니다. 원천징수할 세액이 1천원 미만이면 걷지 않습니다(같은 법 제86조).</p>' : '') +
      '</div>';
    var tail = '<div class="form-sec"><h2>사회보험 · 작성</h2>' +
        '<div class="field"><label>사회보험 (체크한 것은 가입, 뺀 것만 예외로 표기)</label><div class="ec-ins-row">' +
          insChk('insEmploy', '고용보험') + insChk('insInjury', '산재보험') + insChk('insPension', '국민연금') + insChk('insHealth', '건강보험') +
        '</div></div>' +
        lf('insNote', '가입 예외 사유 (선택)', kind === 'daily' ? '1개월 미만 일용근로' : '월 소정근로시간 60시간 미만') +
        '<p class="field-help ec-gap">2025년 표준근로계약서는 "4대 사회보험 적용(가입)을 원칙으로 함"으로 쓰고, 예외일 때만 그 보험과 사유를 적습니다. ' +
          (kind === 'part' ? '월 소정근로시간 60시간(주 15시간) 미만이면 국민연금·건강보험이 빠지고(예외 있음), 고용보험도 빠지지만 3개월 이상 계속 근로하면 가입합니다(고용보험법 시행령 제3조). 국민연금은 1개월 이상 일하면서 월 소득이 220만원 이상이면 근로시간과 관계없이 가입합니다(국민연금공단 2026 실무안내).'
          : kind === 'daily' ? '일용근로자도 고용보험은 근로시간과 관계없이 적용되고(고용보험법 시행령 제3조 제2항), 산재보험은 원칙적으로 근로자를 쓰는 모든 사업에 적용됩니다(산업재해보상보험법 제6조). 건강보험은 고용 기간 1개월 미만이면 빠지고(국민건강보험법 제6조 제2항), 국민연금은 1개월 이상 일하면서 월 8일 이상(건설 외 일용은 60시간 이상도) 일하거나 월 소득 220만원 이상이면 가입합니다(국민연금법 시행령 제2조, 국민연금공단 2026 실무안내).'
          : '예외 사유 해당 여부는 근로복지공단, 국민연금공단, 국민건강보험공단 누리집에서 확인합니다.') + '</p>' +
        lf('date', '작성일자', '', 'date') +
        '<div class="field"><label>특약사항 (선택)</label>' +
          '<textarea id="f-note" rows="2" placeholder="수습기간, 비밀유지 등 추가 약정" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        sealField(cfg, '사업주 도장·서명 이미지 (선택)') +
        '<p class="field-help">고용노동부 표준근로계약서(2025년 3월 개정)를 기초로 한 <b>참고용</b> 양식입니다. 사업주는 계약과 동시에 사본을 근로자에게 줘야 합니다(근로기준법 제17조).</p>' +
      '</div>';
    return biz + work + wage + tail;
  }

  // ===== 지출결의서 (expense) - 품목행(itemRows)·합계는 business-invoice와 공유 =====
  function expenseForm(cfg) {
    if (cfg.pmKind) return pumuiForm(cfg);
    return '' +
      '<div class="form-sec"><h2>기본 정보</h2>' +
        '<div class="row2">' +
          '<div class="field"><label>작성일자</label><input id="f-date" type="date" oninput="Formda.app.onField(\'date\', this.value)"></div>' +
          lf('no', '문서번호', '2026-001') +
        '</div>' +
        '<div class="row2">' + lf('dept', '부서', '경영지원팀') + lf('writer', '작성자', '홍길동') + '</div>' +
        lf('approvers', '결재선 (쉼표로 구분)', '담당,팀장,대표') +
        '<p class="field-help">결재선에 적은 순서대로 상단 결재란이 만들어집니다(예: 담당,팀장,대표). 도장은 인쇄 후 날인하세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>지출 내역</h2>' +
        '<table class="items">' +
          '<colgroup><col style="width:34%"><col style="width:40%"><col style="width:21%"><col style="width:30px"></colgroup>' +
          '<thead><tr><th>계정과목</th><th>적요</th><th>금액</th><th></th></tr></thead>' +
          '<tbody id="rows"></tbody>' +
        '</table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 항목 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요.</p>' +
        '<p class="field-help">지급처(거래처)·지급방법(계좌이체·법인카드 등)이 있으면 적요나 아래 비고에 적으면 결재·정산에 도움이 됩니다.</p>' +
      '</div>' +
      '<details class="form-opt"><summary>선택 항목 (도장·비고)</summary>' +
        sealField(cfg, '작성자 도장·서명 이미지 (선택)') +
        '<div class="field"><label>비고</label>' +
          '<textarea id="f-note" rows="2" placeholder="지출 목적, 첨부(영수증 등) 안내" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
      '</details>';
  }

  // 12/09 품의서(지출결의서 도구 종류): 지출 전 승인. 칸은 서울교육청 지출품의서(별지 8의2)·제주 별지1·정치자금 별지36 기준
  function pumuiForm(cfg) {
    var pick = function (key, val, label) { return '<button type="button" data-pick="' + key + '" data-v="' + val + '" onclick="Formda.app.pickVal(\'' + key + '\', \'' + val + '\')">' + (label || val) + '</button>'; };
    var dateF = function (id, label) { return '<div class="field"><label>' + label + '</label><input id="f-' + id + '" type="date" oninput="Formda.app.onField(\'' + id + '\', this.value)"></div>'; };
    return '' +
      '<div class="form-sec"><h2>기본 정보</h2>' +
        '<div class="field"><label>문서 제목</label><div class="aw-chips small">' + pick('pmType', '품의서') + pick('pmType', '지출품의서') + pick('pmType', '구매품의서') + '</div></div>' +
        '<div class="row2">' + dateF('date', '품의일자') + lf('no', '품의번호', '2026-001') + '</div>' +
        '<div class="row2">' + lf('dept', '요구부서', '경영지원팀') + lf('writer', '요구자', '홍길동') + '</div>' +
        lf('approvers', '결재선 (쉼표로 구분)', '담당,팀장,대표') +
        lf('pmCoop', '협조 부서 (선택, 쉼표로 구분)', '재무팀') +
        '<p class="field-help">결재선에 적은 순서대로 상단 결재란이 만들어집니다. 예산이나 구매를 다른 부서와 맞춰야 하면 협조 부서를 적으세요. 비우면 협조란이 빠집니다.</p>' +
        lf('pmTo', '받는 사람', '대표이사') +
        '<p class="field-help">문서 아래 "○○ 귀하"로 들어갑니다. 최종 결재권자(대표이사, 학교장 등)를 적습니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>품의 내용</h2>' +
        lf('pmSubject', '제목', '신규 입사자 업무용 노트북 구입') +
        '<div class="field"><label>품의 개요</label>' +
          '<textarea id="f-pmPurpose" rows="3" placeholder="무엇을, 왜 사거나 집행하려는지 적습니다" oninput="Formda.app.onField(\'pmPurpose\', this.value)"></textarea></div>' +
      '</div>' +
      '<div class="form-sec"><h2>품목 내역</h2>' +
        '<table class="items items-biz">' +
          '<colgroup><col style="width:30%"><col style="width:28%"><col style="width:13%"><col style="width:24%"><col style="width:30px"></colgroup>' +
          '<thead><tr><th>내용</th><th>규격</th><th>수량</th><th>예상단가</th><th></th></tr></thead>' +
          '<tbody id="rows"></tbody>' +
        '</table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 항목 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요.</p>' +
        '<p class="field-help">예상금액(수량 × 예상단가)과 합계, 한글 금액은 자동으로 채워집니다. 아직 사기 전이라 견적서 기준 금액을 적습니다.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>기한·첨부</h2>' +
        '<div class="row2">' + dateF('pmDue', '완료(납품) 기한 (선택)') + lf('pmAttach', '첨부 (선택)', '견적서 2부') + '</div>' +
        '<p class="field-help need-warn" id="pmDueWarn" style="display:none;color:#b91c1c">완료 기한이 품의일자보다 앞입니다. 날짜를 확인하세요.</p>' +
        '<p class="field-help">기한을 적으면 "위 사항을 ○년 ○월 ○일까지 완료하여 주시기 바랍니다."로, 비우면 "위와 같이 예산을 집행하고자 합니다."로 끝납니다.</p>' +
      '</div>' +
      '<details class="form-opt"><summary>선택 항목 (예산·도장·비고)</summary>' +
        '<div class="field"><label>예산 칸</label><div class="aw-chips small">' + pick('pmBudget', 'on', '예산 칸 넣기') + '</div>' +
          '<p class="field-help">학교·기관이나 예산을 나눠 쓰는 회사는 예산 과목과 남은 예산을 함께 적습니다. 품의 후 잔액은 자동으로 계산됩니다.</p></div>' +
        '<div id="pmBgtBox" style="display:none"><div class="row2">' + lf('pmBgtItem', '예산 과목', '비품') +
          '<div class="field"><label>현재 예산 잔액 (원)</label><input id="f-pmBgtLeft" inputmode="numeric" placeholder="0" oninput="Formda.app.onMoney(\'pmBgtLeft\', this)"></div></div></div>' +
        sealField(cfg, '요구자 도장·서명 이미지 (선택)') +
        '<div class="field"><label>비고</label>' +
          '<textarea id="f-note" rows="2" placeholder="업체 비교 결과, 참고 사항" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
      '</details>';
  }

  // 지출결의서 항목행: 계정과목·적요·금액만 (수량·단가 개념 없이 금액 직접 입력). qty는 1로 고정.
  function expenseRows(items) {
    var calc = root.Formda.calc;
    return items.map(function (it, i) {
      var priceVal = it.price ? it.price.toLocaleString('ko-KR') : '';
      return '<tr>' +
        '<td><input value="' + calc.esc(it.name) + '" placeholder="계정과목" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
        '<td><input value="' + calc.esc(it.spec || '') + '" placeholder="적요(내용)" oninput="Formda.app.onSpec(' + i + ', this.value)"></td>' +
        '<td><input inputmode="numeric" value="' + priceVal + '" placeholder="0" oninput="Formda.app.onPrice(' + i + ', this)"></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }

  // ===== 업무 인수인계서 (handover) - 항목행은 name(업무)·spec(내용) 재사용 =====
  function handoverForm(cfg) {
    return '' +
      '<div class="form-sec"><h2>인계자 (넘기는 사람)</h2>' +
        lf('hoFrom', '성명', '홍길동') +
        '<div class="row2">' + lf('hoFromDept', '부서', '경영지원팀') + lf('hoFromPos', '직위', '과장') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>인수자 (받는 사람)</h2>' +
        lf('hoTo', '성명', '김철수') +
        '<div class="row2">' + lf('hoToDept', '부서', '경영지원팀') + lf('hoToPos', '직위', '대리') + '</div>' +
      '</div>' +
      '<div class="form-sec"><h2>인수인계 항목</h2>' +
        '<table class="items"><colgroup><col style="width:36%"><col style="width:59%"><col style="width:30px"></colgroup>' +
          '<thead><tr><th>업무 / 구분</th><th>인계 내용 · 진행 현황</th><th></th></tr></thead>' +
          '<tbody id="rows"></tbody></table>' +
        '<button class="addrow" id="addRowBtn" type="button" onclick="Formda.app.addRow()">+ 항목 추가</button>' +
        '<p class="field-help" id="rowLimit" style="display:none">무료는 한 페이지 분량까지 작성할 수 있어요.</p>' +
        '<p class="field-help"><b>진행 중인 건은 [현재 상태 + 다음 조치]</b>를 반드시 적으세요. 함께 넘기는 파일·물품도 한 줄씩 항목으로 추가하면 좋습니다. 비밀번호는 문서에 직접 쓰지 말고 위치만 적으세요.</p>' +
      '</div>' +
      '<div class="form-sec"><h2>일자·확인</h2>' +
        '<div class="row2">' +
          '<div class="field"><label>인수인계일</label><input id="f-hoDate" type="date" oninput="Formda.app.onField(\'hoDate\', this.value)"></div>' +
          lf('hoPeriod', '인수인계 기간 (선택)', '2026-07-01 ~ 2026-07-15') +
        '</div>' +
        '<div class="row2">' + lf('no', '문서번호 (선택)', '2026-001') + lf('hoConfirm', '확인자 (부서장·입회자 등, 선택)', '이부장') + '</div>' +
        '<div class="field"><label>특이사항·비고 (선택)</label>' +
          '<textarea id="f-note" rows="2" placeholder="미결 사항, 주의점 등" oninput="Formda.app.onField(\'note\', this.value)"></textarea></div>' +
        sealField(cfg, '인계자 도장·서명 이미지 (선택)') +
      '</div>';
  }
  function handoverRows(items) {
    var calc = root.Formda.calc;
    return (items || []).map(function (it, i) {
      return '<tr>' +
        '<td><input value="' + calc.esc(it.name) + '" placeholder="업무명" oninput="Formda.app.onName(' + i + ', this.value)"></td>' +
        '<td><input value="' + calc.esc(it.spec || '') + '" placeholder="인계 내용·진행 현황" oninput="Formda.app.onSpec(' + i + ', this.value)"></td>' +
        '<td style="text-align:center"><button class="del" type="button" onclick="Formda.app.delRow(' + i + ')">×</button></td>' +
        '</tr>';
    }).join('');
  }

  root.Formda.formEngine = {
    'business-invoice': businessInvoiceForm,
    'legal': legalForm,
    awardThumbs: awardThumbs,
    'payslip': payslipForm,
    'contract': contractForm,
    'expense': expenseForm,
    'handover': handoverForm,
    expenseRows: expenseRows,
    depositRows: depositRows,
    takeRows: takeRows,
    takeHead: takeHead,
    dnHead: dnHead,
    dnRows: dnRows,
    nbHead: nbHead,
    ciHead: ciHead,
    ciRows: ciRows,
    nbRows: nbRows,
    handoverRows: handoverRows,
    payslipEarnRows: payslipEarnRows,
    payslipDeductRows: payslipDeductRows,
    'resume': resumeForm,
    'certificate': certificateForm,
    'notice': noticeForm,
    'card': cardForm,
    'cover-letter': coverLetterForm,
    'career': careerForm,
    qRows: qRows,
    careerExpRows: careerExpRows,
    nzLogRows: nzLogRows,
    lpArrRows: lpArrRows,   // 12/21 임대차 내용증명
    NZ_MAX: NZ_MAX,
    enExpRows: enExpRows,
    enEduRows: enEduRows,
    qcLabel: qcLabel,
    itemRows: itemRows,
    eduRows: eduRows,
    careerRows: careerRows,
    actRows: actRows,
  };
})(typeof window !== 'undefined' ? window : this);
