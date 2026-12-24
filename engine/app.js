// 폼다 엔진 - 컨트롤러 (상태·이벤트·부팅)
// 페이지의 window.FORMDA_TOOL = { docType, doc, sample } 을 읽어 입력폼 + 미리보기를 구동.
(function (root) {
  'use strict';
  root.Formda = root.Formda || {};
  var F = root.Formda;

  // 12/01 위임장: 법령이 서식을 정해 둔 업무 안내(법제처 서식 페이지 링크는 개정돼도 현행 서식이 열리는 형식)
  var MD_LAW = 'https://www.law.go.kr/LSW/lsBylInfoPLinkR.do?', MD_TAIL = '&bylCls=BF&bylEfYd=&bylEfYdYn=Y';
  var mdLink = function (q, t) { return '<a href="' + MD_LAW + q + MD_TAIL + '" target="_blank" rel="noopener">' + t + '</a>'; };
  var MD_OFFICIAL = {
    ingam: '<b>인감증명서 발급 위임장</b>은 인감증명법 시행령 별지 제13호서식(재외국민 등은 제13호의2·제13호의3서식)을 써야 합니다(시행령 제13조). ' + mdLink('lsNm=인감증명법시행령&bylNo=0013&bylBrNo=00', '서식 받기') + '<br>위임자 본인이 직접 자필로 써야 하고, 대리인이 대신 쓰거나 컴퓨터로 출력한 위임장은 받아 주지 않습니다(법제처 법령해석 23-0997, 행정안전부 인감증명 사무편람). 서명은 사인 형태도 되며 날인은 인감도장이 아니어도 됩니다. 위임장은 6개월 동안 유효하고, 대리인은 17세 이상이어야 하며 위임자와 대리인의 주민등록증 등을 함께 냅니다.',
    jumin: '<b>주민등록 등·초본 대리 발급</b>은 주민등록법 시행규칙 별지 제9호서식 "주민등록표 열람 또는 등·초본 교부 신청서(위임용)"를 씁니다. ' + mdLink('lsNm=주민등록법시행규칙&bylNo=0009&bylBrNo=00', '서식 받기') + '<br>주민센터에도 있습니다. 정부24 온라인은 대리 신청이 안 됩니다.',
    jeonip: '<b>전입신고</b>는 별도 위임장이 아니라 주민등록법 시행령 별지 제15호의2서식(위임용 전입신고서) 안의 위임 칸에 세대주가 서명합니다. ' + mdLink('lsNm=주민등록법시행령&bylNo=0015&bylBrNo=02', '서식 받기') + '<br>전입하는 본인이나 세대를 관리하는 사람은 직접 신고할 수 있습니다. 세대주의 위임을 받아 신고할 수 있는 사람은 세대주의 배우자, 직계혈족, 배우자의 직계혈족, 직계혈족의 배우자로 한정되어 친구나 지인은 위임받을 수 없고(법 제11조), 세대주의 신분증을 함께 제시해야 합니다.',
    med: '<b>병원 진료기록 열람·사본 발급</b>은 환자가 자필 서명한 의료법 시행규칙 별지 제9호의2서식 동의서와 제9호의3서식 위임장 두 장을 냅니다(시행규칙 제13조의3). ' + mdLink('lsNm=의료법시행규칙&bylNo=0009&bylBrNo=02', '동의서') + ' · ' + mdLink('lsNm=의료법시행규칙&bylNo=0009&bylBrNo=03', '위임장') + '<br>환자와 대리인의 신분증 사본도 함께 냅니다. 병원 원무과에도 서식이 있습니다.'
  };
  var app = {
    cfg: null,       // doc 설정 (라벨/문서명)
    docType: null,
    state: null,     // 입력 상태

    init: function (tool) {
      this.docType = tool.docType;
      this.slug = tool.slug || tool.docType;
      // 종류(kinds): 같은 URL 안에서 양식 종류를 고른다. ?kind=id 링크로 미리 선택(블로그·가이드 연결용)
      this.baseDoc = tool.doc;
      this.baseSample = tool.sample;
      this.kinds = (tool.kinds && tool.kinds.length) ? tool.kinds : null;
      var kind = null;
      if (this.kinds) {
        var q = null;
        try { q = new URLSearchParams(window.location.search).get('kind'); } catch (e) {}
        kind = this.kindOf(q);
        this.kind = kind.id;
        this.markKindBar();
      }
      this.cfg = this.kindCfg(kind);
      // 데스크톱 A4 기본 130%. 모바일·가로형(명함)은 폭에 맞게 100%(아니면 폭을 넘어 잘림)
      // 기본 배율 100% = 미리보기 폭을 꽉 채움(회색 여백 최소화). 세로가 길면 스크롤.
      this.userZoom = 1;
      this.MAX_ITEMS = this.cfg.maxItems || 14;   // 무료: 문서별 한 페이지 분량(종류마다 다를 수 있음: 품의서 10)
      this.sampleState = this.resolveSample(this.kindSample(kind)); // 원본 샘플 보관 (샘플 불러오기용)

      // 입력폼 주입 (한 번만)
      var formHost = document.getElementById('formPanel');
      formHost.innerHTML = F.formEngine[this.docType](this.cfg);
      this.linkLabels(formHost);
      this.mountDesign();

      this.applyState(JSON.parse(JSON.stringify(this.sampleState)));
      // 반복 사용: 저장된 내 회사 정보 자동 적용 + 문서번호 자동증가
      var prof = this.loadProfileRaw();
      if (prof && this.docType === 'business-invoice' && !this.cfg.kpKind && !this.cfg.crKind && !this.cfg.tkKind && !this.cfg.dnKind) this.applyProfile(prof);   // 현금보관증은 개인 간 문서라 회사 정보·도장을 넣지 않는다
      this.applyNextDocNo();
      this.applyPrefill();   // ?d= 쿼리(제이퍼 브릿지)가 있으면 샘플 위에 덮어씀
      this.updateProfileBar();
      this.syncKindExtras();
      this.bindResize();

      // CSS/폰트 로딩 후 다시 맞춤 (초기 크기 어긋남 방지)
      var self = this;
      if (window.requestAnimationFrame) requestAnimationFrame(function () { self.fitPreview(true); });
      window.addEventListener('load', function () { self.fitPreview(true); });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { self.fitPreview(true); });
      }
    },

    // 12/09 사고경위서 종류에만 있는 칸
    // 12/17 납품확인서(거래명세서 도구) 종류에만 있는 칸
    LC_KEYS: ['lcCrType', 'lcDbType', 'lcCrCeo', 'lcDbCeo', 'lcPay', 'lcDbBank', 'lcDbAcct', 'lcBank', 'lcAcct', 'lcHolder', 'lcMort', 'lcMgName', 'lcMgId', 'lcMgAddr', 'lcMgTel', 'lcMgProp', 'lcMgRank', 'lcSp', 'lcUse', 'lcAgent'],   // 12/18 금전소비대차 계약서
    LP_KEYS: ['lpWho', 'lpWhat', 'lpType', 'lpAddr', 'lpStart', 'lpEnd', 'lpDep', 'lpRent', 'lpPayDay', 'lpArr', 'lpDenyWhy', 'lpMove', 'lpBank'],   // 12/21 임대차 내용증명
    CI_KEYS: ['ciName', 'ciPlace', 'ciStart', 'ciEnd', 'ciLic', 'ciSplit', 'ciOver', 'ciProfit', 'ciPay1', 'ciPay1When', 'ciPay2', 'ciPay2When', 'ciPay3', 'ciPay3When', 'ciAcct', 'ciWarr', 'ciExcl'],   // 12/18 공사·인테리어 견적서
    NB_KEYS: ['nbTitle', 'nbWhat', 'nbToWho', 'nbPlace', 'nbRef', 'nbPrice', 'nbVat', 'nbCheck', 'nbIssue', 'nbChkDate'],
    // 12/17 인수증 종류에만 있는 칸
    YB_KEYS: ['ybRel', 'ybHome', 'ybC1Name', 'ybC1Birth', 'ybC2Name', 'ybC2Birth', 'ybF', 'ybM', 'ybG', 'ybPj1', 'ybPj2', 'ybPj3', 'ybPj4', 'ybPj5', 'ybPc11', 'ybPc12', 'ybPc15', 'ybDue', 'ybNo', 'ybNoDeny', 'ybNoNone', 'ybNoEtc', 'ybWho', 'ybAgName', 'ybAgRel'],   // 12/22 연장보육 신청 사유서
    FL_KEYS: ['flNo', 'flFrom', 'flTo', 'flRel', 'flRelEtc', 'flCType', 'flCName', 'flCBirth', 'flCRel', 'flCTel', 'flReason', 'flAgree', 'flBranch'],   // 12/22 무상거주 사실확인서
    QN_KEYS: ['qnId', 'qnTel', 'qnN', 'qnF1', 'qnT1', 'qnD1', 'qnW1', 'qnF2', 'qnT2', 'qnD2', 'qnW2', 'qnF3', 'qnT3', 'qnD3', 'qnW3', 'qnF4', 'qnT4', 'qnD4', 'qnW4', 'qnF5', 'qnT5', 'qnD5', 'qnW5', 'qnF6', 'qnT6', 'qnD6', 'qnW6', 'qnF7', 'qnT7', 'qnD7', 'qnW7', 'qnF8', 'qnT8', 'qnD8', 'qnW8', 'qnF9', 'qnT9', 'qnD9', 'qnW9', 'qnSubDate', 'qnAgree'],   // 12/24 큐넷 제출용 경력증명서
    RG_KEYS: ['birth', 'dept', 'position', 'period', 'body', 'purpose', 'docNo'],   // 12/24 경력증명서 기본 종류에만 있는 칸
    MY_KEYS: ['myCourt', 'myCase', 'myProp', 'myTnName', 'myTnAddr', 'myDay', 'myJoint', 'myB2Name', 'myB2Addr', 'myB2Tel', 'myExtra', 'myKey', 'myLeft', 'myBill'],   // 12/24 명도확인서
    DN_KEYS: ['dnDonorType', 'dnDonor', 'dnDonorId', 'dnDonorAddr', 'dnOrg', 'dnOrgNo', 'dnOrgAddr', 'dnLaw', 'dnLawEtc', 'dnBranch', 'dnBrName', 'dnBrNo', 'dnBrAddr', 'dnVia', 'dnViaName', 'dnViaNo', 'dnViaAddr', 'dnCode', 'dnType', 'dnYear', 'dnRecv', 'dnApply'],
    CR_KEYS: ['crTitle', 'crAmt', 'crDate', 'crWhy', 'crWhyEtc', 'crItem', 'crPeriod', 'crGross', 'crDed', 'crHow', 'crCash', 'crPart', 'crTotal', 'crPrev', 'crPName', 'crPTel', 'crPAddr', 'crName', 'crBirth', 'crTel', 'crAddr', 'crAgent', 'crAgName', 'crAgRel'],   // 12/23 현금수령증
    TK_KEYS: ['tkWhat', 'tkFromName', 'tkFromTel', 'tkToName', 'tkToDept', 'tkToTel', 'tkPlace', 'tkRef', 'tkCarNo', 'tkCarModel', 'tkCarKm', 'tkCarFuel', 'tkPrice', 'tkCheck', 'tkIssue', 'tkHidden', 'tkFromSign'],
    AC_KEYS: ['acType', 'acCar1', 'acCar2', 'acIns', 'acR1', 'acN1', 'acC1', 'acH1', 'acR2', 'acN2', 'acC2', 'acH2', 'acR3', 'acN3', 'acC3', 'acH3', 'acDmg', 'acPrev', 'acChk', 'acChkName'],
    // ----- 종류(kinds) -----
    kindOf: function (id) {
      var ks = this.kinds || [];
      for (var i = 0; i < ks.length; i++) if (ks[i].id === id) return ks[i];
      return ks[0] || null;
    },
    kindCfg: function (kind) {
      var c = JSON.parse(JSON.stringify(this.baseDoc || {}));
      if (kind && kind.doc) for (var k in kind.doc) c[k] = kind.doc[k];
      return c;
    },
    kindSample: function (kind) {
      var s = JSON.parse(JSON.stringify(this.baseSample || {}));
      if (kind && kind.sample) for (var k in kind.sample) s[k] = kind.sample[k];
      return s;
    },
    // 종류에 맞지 않는 화면 요소: 현금보관증(개인 간)에는 세금계산서 제휴 카드를, 임대차 농지에는 이사 견적 카드를 숨긴다(12/09, 12/11)
    syncKindExtras: function () {
      var pr = document.querySelector('.fd-pricing');
      if (pr) pr.style.display = this.cfg && (this.cfg.kpKind || this.cfg.crKind || this.cfg.tkKind || this.cfg.dnKind || this.cfg.lsKind === 'farm' || this.cfg.lsKind === 'renew' || this.cfg.qnKind) ? 'none' : '';   // 12/24 큐넷 제출용은 응시자 본인이 쓰는 서식이라 구인 카드(알바몬)를 숨긴다   // 12/23 연장·갱신은 이사하지 않아 이사 견적 카드를 숨긴다   // 12/17 인수증도 물건을 받은 확인이라 세금계산서 카드를 숨긴다
    },
    markKindBar: function () {
      var self = this;
      var btns = document.querySelectorAll('#kindBar [data-kind]');
      for (var i = 0; i < btns.length; i++) {
        var on = btns[i].getAttribute('data-kind') === self.kind;
        btns[i].classList.toggle('on', on);
        btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    },
    // ----- 상장 모양 영역: 데스크톱은 미리보기 아래, 모바일(≤980)은 입력 칸 맨 아래 -----
    // 12/18 접근성: for 없는 칸 라벨을 같은 칸의 글자 입력과 잇는다(라벨 누르면 그 칸으로, 화면 낭독기가 칸 이름을 읽음).
    // 파일·체크·라디오·숨김 입력은 라벨을 누르면 동작이 생기므로 잇지 않는다
    linkLabels: function (root) {
      if (!root || !root.querySelectorAll) return;
      var ls = root.querySelectorAll('.field > label:not([for])');
      for (var i = 0; i < ls.length; i++) {
        var fld = ls[i].parentNode, ins = fld.querySelectorAll('input[id], textarea[id], select[id]');
        for (var j = 0; j < ins.length; j++) {
          var t = (ins[j].getAttribute('type') || '').toLowerCase();
          if (/^(file|checkbox|radio|hidden|button|submit|reset|image|color|range)$/.test(t)) continue;
          if (ins[j].closest('.field') !== fld) continue;
          ls[i].htmlFor = ins[j].id; break;
        }
      }
    },

    mountDesign: function () {
      var host = document.getElementById('designHost');
      if (host && !host.innerHTML && F.formEngine.awardThumbs) host.innerHTML = F.formEngine.awardThumbs();
    },
    placeDesign: function () {},
    // ----- 상장 모양 칩 -----
    onAw: function (key, val) { this.markInput(); this.state[key] = val; this.syncAwChips(); this.renderDoc(); this.fitPreview(true); },
    onAwNum: function (key, v) { this.state[key] = v; this.renderDoc(); },
    syncAwChips: function () {
      var st = this.state || {};
      var cur = { awStyle: st.awStyle || 'gold', awFont: st.awFont || (this.cfg && this.cfg.awFont) || 'myeongjo', awOrient: st.awOrient || 'port' };
      var btns = document.querySelectorAll('[data-aw]');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', cur[btns[i].getAttribute('data-aw')] === btns[i].getAttribute('data-v'));
      var pp = document.getElementById('awPaper'); if (pp) pp.style.display = cur.awStyle === 'none' ? '' : 'none';
      var self = this;
      ['awOffX', 'awOffY', 'awInset', 'grade', 'batch'].forEach(function (k) { var el = document.getElementById('f-' + k); if (el) el.value = st[k] == null ? '' : st[k]; });
    },
    awGrade: function (g) { this.markInput(); this.state.grade = g; this.setVal('grade', g); this.renderDoc(); },
    awPhrase: function (k) {
      var ph = (this.cfg.phrases || [])[k]; if (!ph) return;
      var tx = F.calc.sampleText(ph.text, new Date());   // 문구 속 {Y} 등 날짜 규칙
      this.markInput(); this.state.body = tx; this.setVal('body', tx); this.renderDoc();
    },
    // 종류 바꾸기: 입력칸을 새 종류로 다시 그리고 그 종류 예시를 채운다.
    // 사용자가 이미 바꿔 적은 공통 칸(이름·기관 등, cfg.kindKeep)은 그대로 옮긴다.
    setKind: function (id) {
      if (!this.kinds) return;
      var kind = this.kindOf(id);
      if (kind.id === this.kind) return;
      var cur = this.state || {}, oldSample = this.sampleState || {}, prevKindId = this.kind;
      // 12/21 임대차에서 집주인으로 맞바꾼 예시 이름·주소는 다른 종류로 옮길 때 원래 자리로 되돌려 비교한다(예시 그대로로 본다)
      if (this.cfg && this.cfg.lpKind && this.lpSwapped(cur, oldSample)) { cur = JSON.parse(JSON.stringify(cur)); this.lpSwap(cur); }
      this.kind = kind.id;
      this.cfg = this.kindCfg(kind);
      this.MAX_ITEMS = this.cfg.maxItems || 14;
      this.sampleState = this.resolveSample(this.kindSample(kind));
      document.getElementById('formPanel').innerHTML = F.formEngine[this.docType](this.cfg);
      this.linkLabels(document.getElementById('formPanel'));
      this.mountDesign();
      var next = JSON.parse(JSON.stringify(this.sampleState));
      (this.cfg.kindKeep || []).forEach(function (k) {
        if (cur[k] !== undefined && JSON.stringify(cur[k]) !== JSON.stringify(oldSample[k])) next[k] = cur[k];
      });
      // 12/18 반성문: 전체 지우기 뒤에는 종류를 바꿔도 새 종류 예시(받는 사람·소속)를 채우지 않는다
      if (this.cfg.variant === 'reflection' && this._rfCleared) (this.cfg.kindKeep || []).forEach(function (k) { if (k !== 'date') next[k] = cur[k] == null ? '' : cur[k]; });
      // 12/21 개인정보 동의서: 전체 지우기 뒤에는 종류를 바꿔도 새 종류 예시를 채우지 않는다(아동 종류의 법정대리인 칸은 문서가 늘 넣는다)
      if (this.cfg.variant === 'privacy' && this._pvCleared) (this.cfg.kindKeep || []).forEach(function (k) { next[k] = cur[k] == null ? '' : cur[k]; });
      // 12/21 재검증: 사용자가 직접 고친 칸은 값이 다른 종류 예시와 같아도(예: 민감정보 켬 = 아동 예시) 그대로 옮기고,
      // 한 줄(목적·항목·기간·제공받는 자)은 한 칸이라도 옮기면 줄 전체를 옮겨 사용자 값과 새 예시가 섞이지 않게 한다
      else if (this.cfg.variant === 'privacy') {
        var pvT = this._pvTouched || {};
        (this.cfg.kindKeep || []).forEach(function (k) { if (pvT[k] && cur[k] !== undefined) next[k] = cur[k]; });
        (this.cfg.kindKeep || []).forEach(function (k) {
          var m = /^(pv[KABCD]\d)(to|p|i|t)$/.exec(k); if (!m || next[k] === this.sampleState[k]) return;
          ['to', 'p', 'i', 't'].forEach(function (x) { var rk = m[1] + x; if (rk in cur || rk in next) next[rk] = cur[rk] == null ? '' : cur[rk]; });
        }, this);
      }
      // 12/10 급여명세서: 귀속 연월·지급일을 옮겨 왔으면 그 연도 요율로 예시 공제를 다시 계산한다
      if (this.docType === 'payslip' && (next.payMonth !== this.sampleState.payMonth || next.payDate !== this.sampleState.payDate)) { var pk = this.psCalcDed(next); if (pk.deductions) next.deductions = pk.deductions; }
      next.sealImg = cur.sealImg || null;
      // 12/24 경력증명서 ↔ 큐넷 제출용: 한쪽에만 있는 칸은 떠날 때 보관했다가 돌아오면 되살린다.
      // 비우고 왔거나 이름을 바꿔 왔으면 새 종류의 예시 경력·전화·업무를 그 이름 옆에 붙이지 않는다(동의 표시는 예시 그대로)
      if (this.slug === 'career-certificate' && prevKindId !== kind.id) {
        var wasQn = !!(((this.kindOf(prevKindId) || {}).doc) || {}).qnKind, qs = this.sampleState, qBlank = this._qnCleared || next.name !== qs.name;
        if (wasQn) { this._qnKeep = {}; this.QN_KEYS.forEach(function (k) { this._qnKeep[k] = cur[k]; }, this); }
        else { this._rgKeep = {}; this.RG_KEYS.forEach(function (k) { this._rgKeep[k] = cur[k]; }, this); }
        var qKeep = this.cfg.qnKind ? this._qnKeep : this._rgKeep, qKeys = this.cfg.qnKind ? this.QN_KEYS : this.RG_KEYS;
        if (qKeep) qKeys.forEach(function (k) { if (qKeep[k] !== undefined) next[k] = qKeep[k]; });
        else if (qBlank) {
          qKeys.forEach(function (k) { if (k !== 'qnAgree') next[k] = k === 'qnN' ? '1' : ''; });
          if (!this.cfg.qnKind) next.body = this.cfg.bodyDefault || '';
        }
        if (qBlank && next.addr === qs.addr) next.addr = '';
      }
      // 12/09 현금보관증(개인 보관인 도장) ↔ 영수증·입금표(회사 도장): 도장을 옮기지 않고, 돌아오면 저장된 회사 정보를 다시 넣는다
      // 영수증 도구 묶음: 영수증·입금표(회사 문서) / 현금보관증 / 인수증(12/17). 묶음이 바뀌면 도장을 옮기지 않고, 돌아오면 저장된 회사 정보를 다시 넣는다
      var rcG = function (kid) { var d = ((this.kindOf(kid) || {}).doc) || {}; return d.kpKind ? 'keep' : d.crKind ? 'cash' : d.tkKind ? 'take' : d.dnKind ? 'dona' : 'biz'; }.bind(this);
      var rcOg = rcG(prevKindId), rcNg = rcG(kind.id);
      var kpSwitch = this.docType === 'business-invoice' && rcOg !== rcNg;
      if (kpSwitch) next.sealImg = null;
      // 영수증·입금표에 적은 번호·공급자·받는 분·도장은 현금보관증·인수증에 다녀와도 그대로 되살린다(12/09 재검증)
      var BIZ = ['no', 'from', 'fromReg', 'fromCeo', 'fromBiz', 'fromTel', 'fromAddr', 'to', 'sealImg'];
      if (kpSwitch && rcOg === 'biz') { this._bizKeep = {}; BIZ.concat(['items', 'note', 'vat', 'depDate', 'depMethod', 'prevBalance']).forEach(function (k) { this._bizKeep[k] = JSON.parse(JSON.stringify(cur[k] === undefined ? null : cur[k])); }, this); this._bizKeepKind = prevKindId; }
      var bizBack = kpSwitch && rcNg === 'biz' && this._bizKeep;
      if (bizBack) BIZ.forEach(function (k) { if (this._bizKeep[k] !== undefined) next[k] = this._bizKeep[k]; }, this);
      // 품목·비고(입금표는 입금일·방법·잔액)는 떠난 그 종류로 돌아올 때만 되살린다(12/17 재검증: 영수증 품목이 인수증에 다녀오면 예시로 돌아가던 문제)
      if (bizBack && this._bizKeepKind === kind.id) ['items', 'note', 'vat', 'depDate', 'depMethod', 'prevBalance'].forEach(function (k) { if (this._bizKeep[k] !== null && this._bizKeep[k] !== undefined) next[k] = this._bizKeep[k]; }, this);
      // 현금보관증·인수증에 적은 칸(인수증은 품목 포함)과 그 도장도 다른 종류에 다녀오면 되살린다(12/09 2차 재검증, 12/17 인수증)
      this._rcKeep = this._rcKeep || {};
      if (kpSwitch && rcOg === 'keep') { var kk = {}; Object.keys(oldSample).concat(['sealImg']).forEach(function (k) { if (k !== 'date') kk[k] = cur[k]; }); this._rcKeep.keep = kk; }
      if (kpSwitch && rcOg === 'dona') { var dk = {}; this.DN_KEYS.concat(['items', 'note', 'sealImg', 'no']).forEach(function (k) { dk[k] = JSON.parse(JSON.stringify(cur[k] === undefined ? null : cur[k])); }); this._rcKeep.dona = dk; }   // 12/22 기부금 영수증
      if (kpSwitch && rcOg === 'cash') { var ck = {}; this.CR_KEYS.concat(['note', 'sealImg']).forEach(function (k) { ck[k] = cur[k] === undefined ? null : cur[k]; }); this._rcKeep.cash = ck; }   // 12/23 현금수령증
      if (kpSwitch && rcOg === 'take') { var tk = {}; this.TK_KEYS.concat(['items', 'note', 'sealImg']).forEach(function (k) { tk[k] = JSON.parse(JSON.stringify(cur[k] === undefined ? null : cur[k])); }); this._rcKeep.take = tk; }
      // 12/17 거래명세서 ↔ 납품확인서: 품목·비고·정산·납품확인서 칸은 종류마다 보관했다가 돌아오면 되살린다(두 문서의 품목 뜻이 달라 옮기지 않음)
      // 12/18 차용증 ↔ 금전소비대차 계약서: 계약서에만 있는 칸(개인·회사, 지급, 계좌, 저당권, 특약, 대리인)은 보관했다가 돌아오면 되살린다.
      // 전체 비운 뒤에는 어느 종류로 가도 예시를 채우지 않는다(지금 값 그대로, 없는 칸은 빈 값)
      if (this.cfg.variant === 'loan' && prevKindId !== kind.id) {
        var wasLc = !!(((this.kindOf(prevKindId) || {}).doc) || {}).lcKind;
        if (wasLc) { this._lcKeep = {}; this.LC_KEYS.forEach(function (k) { this._lcKeep[k] = cur[k]; }, this); }
        if (this._lnCleared) Object.keys(this.sampleState).forEach(function (k) { if (k !== 'sealImg' && this.LC_KEYS.indexOf(k) < 0) next[k] = cur[k] !== undefined ? cur[k] : (typeof this.sampleState[k] === 'number' ? 0 : ''); }, this);
        if (this.cfg.lcKind) {
          if (this._lcKeep) this.LC_KEYS.forEach(function (k) { if (this._lcKeep[k] !== undefined) next[k] = this._lcKeep[k]; }, this);
          else if (this._lnCleared) this.LC_KEYS.forEach(function (k) { next[k] = k === 'lcPay' ? 'now' : /^lc(Cr|Db)Type$/.test(k) ? 'person' : ''; });
        }
      }
      // 12/18 견적서 ↔ 공사·인테리어 견적서: 품목은 두 문서의 칸이 달라(공정·자재비·인건비) 옮기지 않고 종류마다 보관했다가 돌아오면 되살린다.
      // 공급자·받는 분·날짜·번호·유효기간은 kindKeep으로 옮긴다. 전체 비운 뒤에는 처음 가는 종류도 예시를 채우지 않는다
      if (this.slug === 'estimate' && prevKindId !== kind.id) {
        var ESK = ['items', 'note', 'vat'].concat(this.CI_KEYS, this.CM_TEXT(), ['cmN', 'cmRows', 'cmSign', 'cmAtt', 'cmPick', 'cmX1', 'cmX2', 'cmX3']);   // 12/23 비교견적서 칸도 종류마다 보관
        this._esKeep = this._esKeep || {};
        var esv = {}; ESK.forEach(function (k) { esv[k] = JSON.parse(JSON.stringify(cur[k] === undefined ? null : cur[k])); }); this._esKeep[prevKindId] = esv;
        var esb = this._esKeep[kind.id];
        if (esb) ESK.forEach(function (k) { if (esb[k] !== null) next[k] = esb[k]; });
        // 저장해 둔 건설업 등록번호: 일반 견적서로 열었다가 공사로 와도 채운다(비어 있을 때만)
        if (kind.id === 'construction' && !next.ciLic) { var cip = this.loadProfileRaw(); if (cip && cip.ciLic) next.ciLic = cip.ciLic; }
        if (this._esCleared) {
          Object.keys(this.sampleState).forEach(function (k) { if (ESK.indexOf(k) < 0 && k !== 'sealImg') next[k] = cur[k] !== undefined ? cur[k] : (typeof this.sampleState[k] === 'number' ? 0 : ''); }, this);
          if (!esb) { next.items = [{ name: '', spec: '', qty: 1, price: 0 }]; next.note = ''; next.vat = cur.vat || '0.1';
            this.CI_KEYS.forEach(function (k) { next[k] = k === 'ciSplit' ? (this.sampleState[k] || '') : ''; }, this);
            if (kind.id === 'compare') { this.CM_TEXT().forEach(function (k) { next[k] = ''; }); next.date = cur.date || ''; next.cmSign = ''; next.cmAtt = ''; next.cmPick = ''; next.cmRows = '3'; next.cmN = '3'; next.items = []; [1, 2, 3].forEach(function (v) { next['cmX' + v] = 'ex'; }); } }
        }
      }
      if (this.slug === 'statement' && prevKindId !== kind.id) {
        var STK = ['items', 'note', 'vat', 'prevBalance', 'paidAmount'].concat(this.NB_KEYS);
        this._stKeep = this._stKeep || {};
        var stv = {}; STK.forEach(function (k) { stv[k] = JSON.parse(JSON.stringify(cur[k] === undefined ? null : cur[k])); }); this._stKeep[prevKindId] = stv;
        var stb = this._stKeep[kind.id];
        if (stb) STK.forEach(function (k) { if (stb[k] !== null) next[k] = stb[k]; });
        // 전체 비운 뒤: 공통 칸은 지금 값(빈칸) 그대로, 처음 가는 종류의 품목·비고·정산·납품 칸도 빈 값으로(고르는 칸은 지금 고른 그대로)
        if (this._stCleared) {
          Object.keys(this.sampleState).forEach(function (k) { if (STK.indexOf(k) < 0 && k !== 'sealImg') next[k] = cur[k] !== undefined ? cur[k] : (typeof this.sampleState[k] === 'number' ? 0 : ''); }, this);
          if (!stb) { next.items = [{ name: '', spec: '', qty: 1, price: 0 }]; next.note = ''; next.prevBalance = ''; next.paidAmount = ''; next.vat = cur.vat || '0.1';
            this.NB_KEYS.forEach(function (k) { next[k] = cur[k] !== undefined ? cur[k] : ''; }); }
        }
      }
      if (kpSwitch && rcNg !== 'biz' && this._rcKeep[rcNg]) { var rk = this._rcKeep[rcNg]; Object.keys(rk).forEach(function (k) { if (rk[k] !== undefined && rk[k] !== null) next[k] = rk[k]; }); }
      // 12/09 사고경위서에만 있는 칸(유형·차량·관련자·피해·재발 방지·확인자)은 경위서에 다녀와도 그대로 되살린다(비운 칸이 예시로 돌아오지 않게)
      var acBack = false;
      if (this.docType === 'legal' && (this.kindOf(prevKindId) || {}).doc && (this.kindOf(prevKindId).doc.accKind || this.cfg.accKind)) {
        // 떠날 때의 경위도 같이 적어 둔다: 경위서에서 경위를 새로 써 왔으면 예시 그대로였던 차량·관련자·피해는 그 경위와 짝이 아니다
        if (!this.cfg.accKind) { this._acKeep = { content: cur.content }; this.AC_KEYS.forEach(function (k) { this._acKeep[k] = cur[k]; }, this); }
        else if (this._acKeep) { acBack = next.content === this._acKeep.content; this.AC_KEYS.forEach(function (k) { if (this._acKeep[k] !== undefined) next[k] = this._acKeep[k]; }, this); }
      }
      // 임대차계약서(12/09 재검증): 전세·월세 ↔ 무상은 계약 성격이 달라 계약 내용을 옮기지 않고 묶음별로 보관했다가 돌아오면 되살린다
      if (this.cfg.variant === 'lease') {
        var lsG = function (kid) { return kid === 'free' || kid === 'farm' || kid === 'shop' || kid === 'sub' || kid === 'renew' ? kid : 'lease'; }, og = lsG(prevKindId), ng = lsG(kind.id), LSK = null;
        if (og !== ng) {
          LSK = ['lsType', 'lsPrevFrom', 'lsPrevTo', 'lsPrevDep', 'lsPrevRent', 'lsTax', 'lsTaxNote', 'lsSenior', 'lsSeniorNote', 'lsMidDate', 'lsAcct', 'lsRentDay',
            'lsRepair', 'lsRepairWhat', 'lsRepairBy', 'lsRepairByEtc', 'lsRepairFail', 'lsRepairFailEtc', 'lsLlBurden', 'lsTnBurden',
            'lsSp1', 'lsSp3', 'lsSp3Amt', 'lsSp4', 'lsSp5', 'lsSp5When', 'lsSp5Dur', 'lsSp6', 'lsSpecial', 'lsAnnex1', 'lsAnnex2', 'lsUse', 'lsRel', 'lsCost',
            'lsMgType', 'lsMgTotal', 'lsMg1', 'lsMg2', 'lsMg3', 'lsMg4', 'lsMg5', 'lsMg6', 'lsMg7', 'lsMg8', 'lsMgVar'].concat(this.LS_FM).concat(this.LS_SH).concat(this.LS_SB).concat(this.LS_RN);   // 12/16 상가·전대차 칸도 묶음별   // 농지 칸·관리비(12/11 재검증: 무상·농지를 다녀오면 직접 고친 관리비가 예시로 돌아가던 문제)도 묶음별로 보관
          this._lsKeep = this._lsKeep || {};
          var lsv = {}; LSK.forEach(function (k) { lsv[k] = cur[k]; }); this._lsKeep[og] = lsv;
          this._lsKeepKind = this._lsKeepKind || {}; this._lsKeepKind[og] = prevKindId;
          var lsb = this._lsKeep[ng], ss = this.sampleState, cl = this._lsCleared;
          // 같은 묶음의 다른 종류(전세↔월세)로 되살릴 때: 보관한 종류의 예시 그대로였던 칸은 새 종류 예시로(12/11 재검증: 월세→농지→전세에 월세 예시 특약·관리비가 남던 문제)
          var bkId = lsb && this._lsKeepKind[ng], bks = bkId && bkId !== kind.id ? this.resolveSample(this.kindSample(this.kindOf(bkId))) : null;
          if (bks) { var lsb2 = {}; LSK.forEach(function (k) { lsb2[k] = JSON.stringify(lsb[k]) === JSON.stringify(bks[k]) ? (cl ? lsb[k] : ss[k]) : lsb[k]; }); lsb = lsb2; }
          // 전체 비우기 뒤에는 예시 대신 빈 값(고르는 칸은 기본값)으로(12/09 배포 전 재검증)
          var LSB = { lsType: 'new', lsRepair: 'none', lsRepairBy: 'bal', lsRepairFail: 'deduct', lsSp1: 'on', lsSp3: 'on', lsAnnex1: 'on', lsAnnex2: 'off', lsUse: 'home', lsCost: 'tn', lsFmPay: 'cash', lsMgType: 'fixed', lsSbType: 'home', lsSbPay: 'paid', lsSbWhole: '', lsSbAnnex: 'on', lsRnTitle: 'renew', lsRnBld: 'home', lsRnWay: 'agree', lsRnKeep: 'on' };
          LSK.forEach(function (k) { next[k] = lsb && lsb[k] !== undefined ? lsb[k] : cl ? (LSB[k] || '') : ss[k]; });
        } else {
          // 전세↔월세: 관리비는 칸 하나라도 바꿨으면 묶음째 옮긴다. 예시 그대로면 새 예시를 쓰되, 그 예시 표 때문에 한 장을 넘으면 아래에서 지금 값으로 되돌린다
          var MGK = ['lsMgType', 'lsMgTotal', 'lsMg1', 'lsMg2', 'lsMg3', 'lsMg4', 'lsMg5', 'lsMg6', 'lsMg7', 'lsMg8', 'lsMgVar'], lsMgCur = {};
          MGK.forEach(function (k) { lsMgCur[k] = cur[k]; });
          if (MGK.some(function (k) { return JSON.stringify(cur[k]) !== JSON.stringify(oldSample[k]); })) MGK.forEach(function (k) { if (cur[k] !== undefined) next[k] = cur[k]; });
          else this._lsMgBack = lsMgCur;
        }
        // 전체 비운 뒤: 지금 칸 값을 그대로 쓰고 새 종류 예시를 채우지 않는다
        if (this._lsCleared) Object.keys(this.sampleState).forEach(function (k) {
          if (LSK && LSK.indexOf(k) >= 0 && og !== ng) return;
          next[k] = cur[k] !== undefined ? cur[k] : (typeof this.sampleState[k] === 'number' ? 0 : '');
        }, this);
        // 이름은 예시 그대로 두고 주소·전화·주민번호만 고쳤으면 그 당사자 칸을 묶어서 옮긴다(새 예시 이름 옆에 내 주소가 붙지 않게, 12/11 재검증)
        ['lsLl', 'lsTn'].forEach(function (p) {
          if (cur[p + 'Name'] === oldSample[p + 'Name'] && ['Addr', 'Tel', 'Id'].some(function (f) { return cur[p + f] !== undefined && cur[p + f] !== oldSample[p + f]; }))
            ['Name', 'Addr', 'Tel', 'Id'].forEach(function (f) { if (cur[p + f] !== undefined) next[p + f] = cur[p + f]; });
        });
        // 임대인 이름을 바꿔 왔으면 새 예시의 입금계좌(예금주가 예시 이름)와 예시 특약을 붙이지 않는다
        var ss2 = this.sampleState;
        if (next.lsLlName !== ss2.lsLlName || (this.cfg.lsKind === 'sub' && next.lsTnName !== ss2.lsTnName)) {   // 전대차 입금계좌 예금주는 전대인(lsTn)
          if (next.lsAcct === ss2.lsAcct) next.lsAcct = '';
          if (next.lsSpecial === ss2.lsSpecial && (og === ng || !lsb)) next.lsSpecial = '';   // 처음 가는 묶음이면 특약도 예시값이다(12/11 재검증)
        }
        // 묶음이 바뀔 때 이름을 바꿔 온 사람에게 새 종류 예시 주소·전화·주민번호를 붙이지 않는다(12/11 재검증: 바꾼 이름 옆에 농지 예시 주소)
        if (og !== ng) ['lsLl', 'lsTn'].forEach(function (p) {
          if (next[p + 'Name'] !== ss2[p + 'Name']) ['Addr', 'Tel', 'Id'].forEach(function (f) { if (next[p + f] === ss2[p + f]) next[p + f] = ''; });
        });
      }
      // 합의서 이혼 종류: 이름을 바꿔 온 사람에게 예시 생년월일을 붙이지 않는다
      // 진술서·사실확인서: 이름을 바꿔 온 사람에게 새 종류의 예시 생년월일·주소·연락처·관계를 붙이지 않는다.
      // 사실확인서 생년월일 칸은 날짜 입력이라 진술서에서 "1990년생"처럼 적어 온 값은 비운다
      if (this.cfg.variant === 'incident' && this.kinds) {
        var ws = this.sampleState;
        if (next.name !== ws.name) ['dept', 'addr', 'tel', 'position'].forEach(function (k) { if (next[k] === ws[k]) next[k] = ''; });
        if ((this.cfg.factKind || this.cfg.flKind || this.cfg.ybKind) && next.dept && !/^\d{4}-\d{2}-\d{2}$/.test(String(next.dept))) next.dept = '';
        // 12/22 연장보육 신청 사유서: 이 종류에만 있는 칸(아동·사유·기간·대리인)은 떠날 때 보관했다가 돌아오면 되살린다.
        // 비우고 왔거나 이름을 바꿔 왔으면 예시 아동·사유를 붙이지 않는다(서명 구분만 지금 값)
        var wasYb = !!(((this.kindOf(prevKindId) || {}).doc) || {}).ybKind;
        if (wasYb && !this.cfg.ybKind) { this._ybKeep = {}; this.YB_KEYS.forEach(function (k) { this._ybKeep[k] = cur[k]; }, this); }
        if (this.cfg.ybKind && this._ybKeep) this.YB_KEYS.forEach(function (k) { if (this._ybKeep[k] !== undefined) next[k] = this._ybKeep[k]; }, this);
        else if (this.cfg.ybKind && (this._ybCleared || next.name !== ws.name)) this.YB_KEYS.forEach(function (k) { if (k !== 'ybWho') next[k] = ''; });
        // 12/22 무상거주 사실확인서: 이 종류에만 있는 칸(기간·관계·확인자·지사)은 떠날 때 보관했다가 돌아오면 되살린다
        var wasFl = !!(((this.kindOf(prevKindId) || {}).doc) || {}).flKind;
        if (wasFl && !this.cfg.flKind) { this._flKeep = {}; this.FL_KEYS.forEach(function (k) { this._flKeep[k] = cur[k]; }, this); }
        if (this.cfg.flKind && this._flKeep) this.FL_KEYS.forEach(function (k) { if (this._flKeep[k] !== undefined) next[k] = this._flKeep[k]; }, this);
        else if (this.cfg.flKind && (this._wsCleared || next.name !== ws.name)) this.FL_KEYS.forEach(function (k) { if (k !== 'flCType') next[k] = ''; });   // 12/22 재검증: 예시 확인자(김영수)가 사용자 이름 옆에 붙던 문제
        // 12/24 명도확인서: 이 종류에만 있는 칸(사건·임차인·공동 매수인·인도 내용)은 떠날 때 보관했다가 돌아오면 되살린다.
        // 비우고 왔거나 이름(매수인)을 바꿔 왔으면 예시 사건·임차인을 붙이지 않는다
        var wasMy = !!(((this.kindOf(prevKindId) || {}).doc) || {}).myKind;
        if (wasMy && !this.cfg.myKind) { this._myKeep = {}; this.MY_KEYS.forEach(function (k) { this._myKeep[k] = cur[k]; }, this); }
        if (this.cfg.myKind && this._myKeep) this.MY_KEYS.forEach(function (k) { if (this._myKeep[k] !== undefined) next[k] = this._myKeep[k]; }, this);
        else if (this.cfg.myKind && (this._wsCleared || next.name !== ws.name)) this.MY_KEYS.forEach(function (k) { next[k] = ''; });
        // 경위서 ↔ 사고경위서(12/09 재검증): 직접 쓴(또는 비운) 경위를 옮겨 왔으면 새 종류 예시의 장소·원인·조치·첨부와
        // 사고경위서 예시(차량·관련자·피해·재발 방지)를 붙이지 않는다(지게차 경위에 주차장 접촉사고 원인이 붙던 문제)
        var accSw = !!this.cfg.accKind !== !!(((this.kindOf(prevKindId) || {}).doc || {}).accKind);
        if (accSw && next.content !== ws.content) {
          // 사고경위서에 다녀와 되살린 칸은 떠날 때와 같은 경위로 돌아왔을 때만(acBack) 그때 보던 값 그대로 둔다(직접 고친 값은 늘 남는다)
          ['place', 'cause', 'action', 'attach'].concat(acBack ? [] : this.AC_KEYS.filter(function (k) { return k !== 'acChk' && k !== 'acChkName'; }))
            .forEach(function (k) { if (next[k] === ws[k]) next[k] = ''; });
        }
      }
      // 알바 이력서 첫 알바(12/09 재검증): 이름을 바꿔 온 사람에게 새 종류 예시 생년월일을 붙이지 않고(청소년 안내가 엉뚱하게 뜸),
      // 쓴 자기소개는 종류마다 칸이 달라 옮기지 않으므로 보관된다고 알린다
      var albaWrote = false;
      if (this.docType === 'resume' && this.cfg.variant === 'alba' && this.kinds) {
        if (next.name !== this.sampleState.name && next.birth === this.sampleState.birth) next.birth = '';
        albaWrote = ['selfIntro', 'fiMotive', 'fiStrength', 'fiPromise'].some(function (k) { return String(cur[k] || '').trim() && cur[k] !== oldSample[k]; });
      }
      // 탄원서: 고른 제출 단계는 종류를 바꿔도 그대로 둔다. 기관·담당·번호가 예시 그대로였다면 단계가 새 예시와 다를 때 비운다
      if (this.cfg.variant === 'petition') {
        var ps = this.sampleState, PB = ['ptP1', 'ptP2', 'ptP3', 'ptP4', 'ptP5', 'ptP6', 'ptRel', 'ptRole', 'ptClose'];
        // 이름을 바꿔 온 사람에게 새 종류 예시의 생년월일·주소·연락처·직업을 붙이지 않는다(대상자도 같게)
        if (next.ptName !== ps.ptName) ['ptBirth', 'ptAddr', 'ptTel', 'ptJob'].forEach(function (k) { if (next[k] === ps[k]) next[k] = ''; });
        if (next.ptOf !== ps.ptOf && next.ptOfBirth === ps.ptOfBirth) next.ptOfBirth = '';
        // 본문·관계·처지는 종류마다 질문이 달라 옮기지 않고 종류별로 보관했다가 돌아오면 되살린다.
        // 예시와 다른 값(지운 칸 포함)이 하나라도 있으면 보관한다. 관계 칸의 피고인/피의자 자동 치환은 사용자 입력으로 치지 않는다
        this._ptKeep = this._ptKeep || {};
        var nz = function (k, v) { v = String(v == null ? '' : v); return k === 'ptRel' ? v.replace(/^(피의자|피고인)/, '') : v; };
        var had = PB.some(function (k) { return nz(k, cur[k]) !== nz(k, oldSample[k]); });
        var wrote = ['ptP1', 'ptP2', 'ptP3', 'ptP4', 'ptP5', 'ptP6', 'ptClose'].some(function (k) { return String(cur[k] || '').trim() && cur[k] !== oldSample[k]; });
        if (had) { var sv = {}; PB.forEach(function (k) { sv[k] = cur[k]; }); this._ptKeep[prevKindId] = sv; } else delete this._ptKeep[prevKindId];
        var kept = this._ptKeep[kind.id];
        if (kept) PB.forEach(function (k) { next[k] = kept[k]; });
        else if (next.ptName !== ps.ptName) { next.ptRel = ''; next.ptRole = ''; }   // 다른 사람이 쓰는데 새 예시의 관계·처지를 붙이지 않는다
        if (wrote) this.toast('쓴 본문은 종류마다 따로 보관돼요. 다시 돌아오면 그대로 있어요.');
      }
      // 제출 단계: 직접 골랐거나 기관·담당·번호를 직접 적었으면 그 단계를 유지한다(적은 기관과 단계가 어긋나지 않게).
      // 단계가 새 예시와 다르면 예시 그대로인 기관·담당·번호는 비운다
      if (this.cfg.variant === 'petition' && cur.ptTo && (this._ptToPicked || ['ptAgency', 'ptDept', 'ptCaseNo'].some(function (k) { return String(cur[k] || '').trim() && cur[k] !== oldSample[k]; }))) {
        var ns = this.sampleState;
        if (cur.ptTo !== ns.ptTo) ['ptAgency', 'ptDept', 'ptCaseNo'].forEach(function (k) { if (next[k] === ns[k]) next[k] = ''; });
        next.ptTo = cur.ptTo;
      }
      // 되살린 관계 칸의 호칭을 지금 제출 단계에 맞춘다
      if (this.cfg.variant === 'petition' && /^(피의자|피고인)/.test(String(next.ptRel || ''))) next.ptRel = next.ptRel.replace(/^(피의자|피고인)/, next.ptTo === 'court' ? '피고인' : '피의자');
      if (this.cfg.agKind === 'divorce' || this.cfg.agKind === 'criminal') ['pr', 'ag'].forEach(function (p) { if (next[p + 'Name'] !== this.sampleState[p + 'Name'] && next[p + 'Birth'] === this.sampleState[p + 'Birth']) next[p + 'Birth'] = ''; }, this);
      // 위임장: 개인만 쓰는 종류(가족관계·상속예금)로 오면 법인 상태를 끄고, 법인 예시 값은 개인 예시로 되돌린다
      if (this.cfg.variant === 'mandate' && (this.cfg.mdKind === 'fam' || this.cfg.mdKind === 'inh') && next.prCorp === 'on') {
        next.prCorp = '';
        if (next.prName === '폼다 주식회사' || !next.prName) next.prName = this.sampleState.prName;
        if (!next.prId) next.prId = this.sampleState.prId;
        if (!next.relation) next.relation = this.sampleState.relation;
      }
      // 재직증명서 영문: 한글 쪽에서 바꾼 사람·회사 정보가 있으면, 그와 어긋나는 영문 예시 값은 비운다(예시 회사 이메일이 사용자 전화번호 옆에 붙는 등)
      var emptied = false;
      if (this.cfg.empKind === 'en') {
        var base = this.baseSample || {}, ex = this.sampleState;
        var drop = function (ko, ens) { if (next[ko] != null && next[ko] !== base[ko] && next[ko] !== ex[ko]) ens.forEach(function (e) { if (next[e] === ex[e] && next[e]) { next[e] = ''; emptied = true; } }); };
        drop('name', ['nameEn']); drop('dept', ['deptEn']); drop('position', ['posEn']);
        drop('orgName', ['orgNameEn', 'orgEmail', 'orgAddrEn', 'signName']); drop('orgCeo', ['signName']); drop('orgAddr', ['orgAddrEn']); drop('orgTel', ['orgEmail']);
      }
      // 12/10 이력서 국문↔영문: 한쪽에서 바꾼 이름·연락처가 있으면 다른 쪽의 예시 사람 정보(홍길동·Gildong Hong)는 비운다(남의 이름 옆에 내 이메일이 붙지 않게)
      if (this.docType === 'resume' && this.kinds && this.kinds.some(function (k) { return k.doc && k.doc.enKind; })) {
        var rsEx = this.sampleState, rsChg = function (keys, ref) { return keys.some(function (k) { return next[k] != null && next[k] !== '' && next[k] !== ref[k]; }); };
        var rsDrop = function (keys) { keys.forEach(function (k) { if (next[k] && next[k] === rsEx[k]) { next[k] = ''; emptied = true; } }); };
        if (this.cfg.enKind && rsChg(['name', 'tel', 'email', 'addr'], this.baseSample || {})) rsDrop(['enName', 'enTel', 'enLink', 'enLoc']);   // 이메일은 두 종류가 함께 쓰는 칸이라 여기서 비우면 국문으로 돌아갈 때 이메일만 빈다(12/11 크롬 확인)
        if (!this.cfg.enKind && rsChg(['enName', 'enTel', 'email', 'enLink', 'enLoc'], oldSample)) rsDrop(['name', 'birth', 'tel', 'addr', 'email']);
      }
      // 부모 동의서(12/11): 자녀·보호자 이름을 바꿔 왔으면 새 종류에만 있는 칸(주소·생년월일 등)에 예시 값을 붙이지 않는다
      if (this.cfg.variant === 'parentconsent') {
        var pcs = this.sampleState;
        if (this._pcCleared) Object.keys(pcs).forEach(function (k) { if (/^pc/.test(k) && (this.cfg.kindKeep || []).indexOf(k) < 0) next[k] = ''; }, this);
        // 종류마다 따로 쓰는 칸(사업장·숙소·활동·특이사항 등)은 떠날 때 보관했다가 돌아오면 되살린다(12/11 재검증: 회사명이 예시로 돌아가던 문제)
        var pcKK = this.cfg.kindKeep || [], pcOwn = Object.keys(oldSample).filter(function (k) { return /^pc/.test(k) && pcKK.indexOf(k) < 0; });
        this._pcKeep = this._pcKeep || {};
        var pcSv = {}; pcOwn.forEach(function (k) { pcSv[k] = cur[k]; }); this._pcKeep[prevKindId] = pcSv;
        var pcBack = this._pcKeep[kind.id];
        if (pcBack) Object.keys(pcBack).forEach(function (k) { if (pcBack[k] !== undefined) next[k] = pcBack[k]; });
        if (next.pcCName !== pcs.pcCName) ['pcCBirth', 'pcCAddr', 'pcCTel', 'pcCSchool'].forEach(function (k) { if (next[k] === pcs[k]) next[k] = ''; });
        if (next.pcPName !== pcs.pcPName) ['pcPRel', 'pcPBirth', 'pcPAddr', 'pcPTel'].forEach(function (k) { if (next[k] === pcs[k]) next[k] = ''; });
      }
      // 체험학습(12/14): 신청서↔보고서에만 있는 칸(계획·내용·사진 등)은 떠날 때 보관했다가 돌아오면 되살린다
      if (this.cfg.variant === 'trip') {
        var tps = this.sampleState, tpKK = this.cfg.kindKeep || [];
        var tpNoClr = tpKK.concat(['tpLead', 'tpName']);   // 기본값이 있는 칩(인솔자·제목)은 예시와 같아도 지우지 않는다(12/14 재검증: 둘 다 꺼짐)
        if (this._tpCleared) Object.keys(tps).forEach(function (k) { if (/^tp/.test(k) && tpNoClr.indexOf(k) < 0) next[k] = ''; });
        var tpOwn = Object.keys(oldSample).concat(['tpPh1', 'tpPh2', 'tpPh3', 'tpPh4']).filter(function (k) { return /^tp/.test(k) && tpKK.indexOf(k) < 0; });
        this._tpKeep = this._tpKeep || {};
        var tpSv = {}; tpOwn.forEach(function (k) { tpSv[k] = cur[k]; }); this._tpKeep[prevKindId] = tpSv;
        var tpBack = this._tpKeep[kind.id];
        if (tpBack) Object.keys(tpBack).forEach(function (k) { if (tpBack[k] !== undefined) next[k] = tpBack[k]; });
        if (next.tpStu !== tps.tpStu) Object.keys(tps).forEach(function (k) { if (/^tp/.test(k) && tpNoClr.indexOf(k) < 0 && next[k] === tps[k]) next[k] = ''; });   // 이름을 바꿔 왔으면 그 종류의 예시 내용(경주 계획·보고 글)을 붙이지 않는다(되살린 보관본이 손대지 않은 예시여도)
        // 기간은 한 쌍으로 옮긴다(12/14 재검증: 끝나는 날만 바꾸면 시작일은 다른 종류 예시로 섞였다)
        if (cur.tpFrom !== oldSample.tpFrom || cur.tpTo !== oldSample.tpTo) { next.tpFrom = cur.tpFrom; next.tpTo = cur.tpTo; }
      }
      // 12/16 회의록 일반 ↔ 의사록: 예시를 그대로 둔 채 둘러보면 각 종류의 예시를 보여 준다.
      // 하나라도 고치거나 비운 순간부터는(_mnUser) 예시를 섞지 않는다: 그때 남아 있던 예시 값만 한 번 비우고, 그 뒤로는 입력값을 예시와 비교하지 않고 그대로 옮긴다
      // (12/16 2차 재검증: 예시와 같은 "10:00"·"김대표"를 직접 입력하면 지워지던 문제)
      if (this.cfg.variant === 'minutes') {
        var mns = this.sampleState, mnKK = this.cfg.kindKeep || [], mnSame = function (x, y) { return JSON.stringify(x) === JSON.stringify(y); };
        var mnIsOwn = function (k) { return /^mn/.test(k) && mnKK.indexOf(k) < 0; };
        this._mnKeep = this._mnKeep || {};
        var mnFirst = !this._mnUser && Object.keys(oldSample).some(function (k) { return /^mn/.test(k) && k !== 'mnAgN' && k !== 'mnBody' && !mnSame(cur[k], oldSample[k]); });   // 회의 종류 칩만 바꾼 건 예시 둘러보기로 본다
        // 손대지 않은 예시 값은 내 값이 아니다: 지금 화면과, 예시 둘러보기 중에 보관해 둔 다른 종류 값에서 한 번 비운다
        var mnStrip = function (o, smp) {
          Object.keys(smp).forEach(function (k) { if (/^mn/.test(k) && k !== 'mnBody' && k !== 'mnAgN' && k in o && mnSame(o[k], smp[k])) o[k] = ''; });
          var left = 0; for (var mi = 1; mi <= 5; mi++) if (o['mnA' + mi + 'T'] || o['mnA' + mi + 'D'] || o['mnA' + mi + 'R']) left = mi;
          if ('mnAgN' in o && String(o.mnAgN) === String(smp.mnAgN)) o.mnAgN = String(Math.max(1, left));
        };
        this._mnKeepS = this._mnKeepS || {};
        if (mnFirst) {
          this._mnUser = true;
          mnStrip(cur, oldSample);
          Object.keys(this._mnKeep).forEach(function (kid) { if (this._mnKeepS[kid]) mnStrip(this._mnKeep[kid], this._mnKeepS[kid]); }, this);
        }
        var mnSv = {}; Object.keys(oldSample).forEach(function (k) { if (mnIsOwn(k)) mnSv[k] = cur[k]; });
        this._mnKeep[prevKindId] = mnSv; this._mnKeepS[prevKindId] = oldSample;
        if (this._mnUser) {
          var mnBack = this._mnKeep[kind.id];
          Object.keys(mns).forEach(function (k) {
            if (!/^mn/.test(k)) return;
            if (mnKK.indexOf(k) >= 0) next[k] = cur[k] !== undefined ? cur[k] : '';
            else if (k === 'mnAgN') next[k] = mnBack && mnBack.mnAgN ? mnBack.mnAgN : '1';
            else if (k === 'mnBody') next[k] = mnBack && mnBack.mnBody ? mnBack.mnBody : mns.mnBody;
            else next[k] = mnBack && mnBack[k] !== undefined ? mnBack[k] : '';
          });
          next.date = cur.date;
        } else if (this._mnKeep[kind.id] && this._mnKeep[kind.id].mnBody) next.mnBody = this._mnKeep[kind.id].mnBody;   // 예시 둘러보기 중에도 고른 회의 종류는 기억
      }
      // 12/14 내용증명 일반 ↔ 층간소음: 제목·본문·기한·유의사항·맺음과 층간소음 칸은 종류마다 보관했다가 돌아오면 되살린다
      if (this.cfg.variant === 'contentproof') {
        var cps = this.sampleState, CPK = ['subject', 'amount', 'content', 'deadline', 'special', 'lead', 'nzType', 'nzLog', 'nzDone', 'nzDoneNote', 'nzAsk', 'nzAskEtc'].concat(this.LP_KEYS);
        this._cpKeep = this._cpKeep || {};
        var cpSv = {}; CPK.forEach(function (k) { cpSv[k] = JSON.parse(JSON.stringify(cur[k] === undefined ? null : cur[k])); }); this._cpKeep[prevKindId] = cpSv;
        var cpBack = this._cpKeep[kind.id];
        if (cpBack) CPK.forEach(function (k) { if (cpBack[k] !== null) next[k] = cpBack[k]; });
        else if (this._cpCleared) CPK.forEach(function (k) {
          next[k] = k === 'amount' ? 0 : k === 'nzLog' ? [{ d: '', t1: '', t2: '', w: '', n: '' }] : k === 'lpArr' ? [{ m: '', a: 0 }]
            : k === 'lpWho' ? 'tenant' : k === 'lpWhat' ? 'end' : k === 'lpType' ? 'home' : k === 'lpDenyWhy' ? 'none' : '';
        });
        // 이름을 바꿔 왔으면 새 종류 예시의 주소·연락처·주민번호를 붙이지 않는다(내 이름 옆에 예시 아파트 주소가 붙지 않게)
        ['sr', 'rc'].forEach(function (p) {
          if (next[p + 'Name'] !== cps[p + 'Name']) ['Id', 'Addr', 'Tel'].forEach(function (f) { if (next[p + f] === cps[p + f]) next[p + f] = ''; });
        });
        if (this.cfg.nzKind && (!Array.isArray(next.nzLog) || !next.nzLog.length)) next.nzLog = [{ d: '', t1: '', t2: '', w: '', n: '' }];
        if (this.cfg.lpKind && (!Array.isArray(next.lpArr) || !next.lpArr.length)) next.lpArr = [{ m: '', a: 0 }];
        // 집주인 쪽으로 돌아왔는데 발신인·수신인이 예시 그대로면 다시 맞바꾼다
        if (this.cfg.lpKind && next.lpWho === 'landlord' && ['Name', 'Id', 'Addr', 'Tel'].every(function (f) { return (next['sr' + f] || '') === (cps['sr' + f] || '') && (next['rc' + f] || '') === (cps['rc' + f] || ''); }) && cps.srName) this.lpSwap(next);
      }
      this.applyState(next);
      if (this._lsMgBack) { var mgb = this._lsMgBack; this._lsMgBack = null; if (this.overflowing()) { Object.keys(mgb).forEach(function (k) { if (mgb[k] !== undefined) next[k] = mgb[k]; }); this.applyState(next); } }
      // 현금보관증으로 처음 연 뒤 영수증·입금표로 오면 저장된 회사 정보·도장과 다음 문서번호를 넣는다
      if (kpSwitch && rcNg === 'biz' && !bizBack) { var kpPr = this.loadProfileRaw(); if (kpPr) this.applyProfile(kpPr); this.applyNextDocNo(); }
      this.updateProfileBar();   // 입력칸을 새로 그려 내 정보 불러오기·지우기 버튼이 숨김 기본값으로 돌아가므로 다시 맞춘다(12/09)
      this.syncKindExtras();
      if (emptied) this.toast(this.docType === 'resume' ? (this.cfg.enKind ? '적어 둔 정보와 맞지 않는 영문 예시 이름·연락처는 비웠어요. 영문으로 채워 주세요.' : '적어 둔 정보와 맞지 않는 예시 이름·연락처는 비웠어요. 채워 주세요.') : '적어 둔 정보와 맞지 않는 영문 예시는 비웠어요. 영문 칸을 채워 주세요.');
      if (albaWrote) this.toast('쓴 자기소개는 종류마다 따로 보관돼요. 다시 돌아오면 그대로 있어요.');
      var nm = document.getElementById('sealName');
      if (nm && next.sealImg) nm.textContent = '도장 적용됨';
      this.rtVerbFix();   // 12/22 퇴직증명서↔퇴직확인서: 옮겨 온 문구 끝을 새 제목에 맞춤
      this.markKindBar();
      try {
        var u = new URL(window.location.href);
        if (kind.id === this.kinds[0].id) u.searchParams.delete('kind'); else u.searchParams.set('kind', kind.id);
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) {}
      if (this.overflowing && this.overflowing()) this.toast('이 종류에서는 한 장을 넘습니다. 긴 칸을 줄여 주세요.');
      if (F.track) F.track('select_kind', { doc_type: this.slug || this.docType, kind: kind.id });
    },

    resolveSample: function (sample) {
      var s = JSON.parse(JSON.stringify(sample || {}));
      // 예시 날짜·번호 규칙(오늘 기준, 사용자 기기 날짜): engine/calc.js resolveSampleDates
      F.calc.resolveSampleDates(s, new Date());
      if (Array.isArray(s.nzLog)) s.nzLog.forEach(function (r) { F.calc.resolveSampleDates(r, new Date()); });   // 12/14 층간소음 기록 날짜('{iso:-12d}')
      // 12/21 임대차 예시 계약 시작일 = 만료일 2년 전 다음 날(2년 계약)
      if (s.lpStart === 'lpEnd-2y') { var lpm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.lpEnd || ''); var lpd0 = lpm ? new Date(+lpm[1] - 2, +lpm[2] - 1, +lpm[3] + 1) : null, p2 = function (n) { return (n < 10 ? '0' : '') + n; }; s.lpStart = lpd0 ? lpd0.getFullYear() + '-' + p2(lpd0.getMonth() + 1) + '-' + p2(lpd0.getDate()) : ''; }
      // 12/23 임대차 연장·갱신 예시: 기존 종료일('{iso:+2me}')에서 기존 시작일(2년 전 다음 날)·기존 계약일(시작 1개월 전)·갱신 종료일(2년 뒤)·증액분 지급일(갱신 시작일)을 만든다
      if (s.lsRnOldFrom === 'rnAuto') { var rnm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.lsRnOldTo || ''), rp = function (n) { return (n < 10 ? '0' : '') + n; }, rf = function (d) { return d.getFullYear() + '-' + rp(d.getMonth() + 1) + '-' + rp(d.getDate()); };
        if (rnm) { var ry = +rnm[1], rmo = +rnm[2] - 1, rd = +rnm[3], rof = new Date(ry - 2, rmo, rd + 1); s.lsRnOldFrom = rf(rof); s.lsRnOldDate = rf(new Date(rof.getFullYear(), rof.getMonth() - 1, rof.getDate())); s.lsRnTo = rf(new Date(ry + 2, rmo, rd)); s.lsRnPayDate = rf(new Date(ry, rmo, rd + 1)); }
        else { s.lsRnOldFrom = ''; s.lsRnOldDate = ''; s.lsRnTo = ''; s.lsRnPayDate = ''; } }
      // 12/22 기부금 영수증 예시: 기부한 해 = 1~3월이면 작년(연말정산 발급 철), 그 밖에는 올해. 월별 12줄(금액 예시)
      if (s.dnYear === 'dnYear') { var dnd = new Date(); s.dnYear = String(dnd.getMonth() < 3 ? dnd.getFullYear() - 1 : dnd.getFullYear()); }
      if (s.items === 'dnMonths') { var dny = s.dnYear || String(new Date().getFullYear()), dna = [200000, 200000, 250000, 200000, 300000, 200000, 200000, 200000, 250000, 200000, 200000, 400000]; s.items = dna.map(function (a, i) { return { d: dny + '. ' + (i + 1) + '.', name: '', spec: '', qty: 1, price: a }; }); }
      // 12/21 임대차 내용증명 밀린 달('mon:-2' = 두 달 전, YYYY-MM)
      if (Array.isArray(s.lpArr)) s.lpArr.forEach(function (r) { var mm = /^mon:(-?\d+)$/.exec(r.m || ''); if (mm) { var d0 = new Date(), d = new Date(d0.getFullYear(), d0.getMonth() + parseInt(mm[1], 10), 1); r.m = d.getFullYear() + '-' + (d.getMonth() < 9 ? '0' : '') + (d.getMonth() + 1); } });
      if (this.docType === 'cover-letter') {
        if (!s.items || !s.items.length) s.items = [{ heading: '', body: '' }];
      } else if (this.docType === 'career') {
        if (!s.items || !s.items.length) s.items = [{ company: '', period: '', role: '', body: '' }];
      } else if (this.docType === 'payslip') {
        if (!s.earnings || !s.earnings.length) s.earnings = this.psEarnDefault();
        if (!s.deductions || (!s.deductions.length && !s.psAuto)) s.deductions = this.psDeductDefault();   // 자동 계산 예시는 빈 공제 그대로(계산한 행만)
        // 12/10 예시 공제액(4대보험·일용근로소득세·3.3%)은 귀속 연도 요율로 계산해 채운다(해가 바뀌어도 예시가 맞게)
        if (s.psAuto) { var pr0 = this.psCalcDed(s); if (pr0.deductions) s.deductions = pr0.deductions; delete s.psAuto; }
      } else if (this.docType === 'contract') {
        // 반복 행 없음 - 기본값은 sample / clearAll에서 처리
      } else if (!s.items || !s.items.length) {
        s.items = [{ name: '', spec: '', qty: 1, price: 0 }];
      }
      if (this.docType === 'resume') {
        if (!s.edu || !s.edu.length) s.edu = [{ period: '', school: '', major: '', status: '' }];
        if (!s.career || !s.career.length) s.career = [{ period: '', company: '', role: '', task: '' }];
        if (this.cfg && this.cfg.enKind) {
          if (!s.enExp || !s.enExp.length) s.enExp = [this.enBlank('enExp')];
          if (!s.enEdu || !s.enEdu.length) s.enEdu = [this.enBlank('enEdu')];
        }
      }
      s.sealImg = null;
      return s;
    },

    // 사용자 기기 날짜 기준 오늘. toISOString(UTC)을 쓰면 한국 시간 0~9시에 어제 날짜가 됐다(11/27 발견)
    today: function () {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    },

    // 크로스사이트 프리필: 제이퍼(jptcalc) 계산 결과를 ?d=<JSON>으로 받아 채움.
    // 화이트리스트 키만 허용, 값은 정제(문자 60자 컷·금액 숫자화)해 XSS/오염 차단.
    PREFILL_KEYS: {
      payslip: ['company', 'bizNo', 'ceo', 'empName', 'empDept', 'empRank', 'empNo', 'empBirth',
        'empHireDate', 'payMonth', 'payDate', 'workDaysN', 'workHoursTotal',
        'hoursOT', 'hoursNight', 'hoursHoliday', 'note', 'earnings', 'deductions'],
      loan: ['amount', 'rate', 'dueDate', 'repayMethod'],
      freelance: ['amount'],
      employment: ['payType', 'payAmount'],
    },
    // docType + variant → 프리필 타입(화이트리스트·빈문서 키). legal/contract는 variant마다 필드가 달라 구분 필수.
    prefillType: function () {
      if (this.docType === 'payslip') return 'payslip';
      if (this.docType === 'legal') return (this.cfg && this.cfg.variant === 'loan') ? 'loan' : null;
      if (this.docType === 'contract') return (this.cfg && this.cfg.variant === 'service') ? 'freelance' : 'employment';
      return null;
    },
    // 프리필용 빈 문서 템플릿 (clearAll의 타입별 기본값과 동일, 신원란 공란)
    blankFor: function (pt) {
      if (pt === 'payslip') {
        return {
          company: '', bizNo: '', ceo: '', empName: '', empDept: '', empRank: '',
          empHireDate: '', empNo: '', empBirth: '', payMonth: '', payDate: this.today(),
          workDaysN: '', workHoursTotal: '', hoursOT: '', hoursNight: '', hoursHoliday: '',
          earnings: this.psEarnDefault(), deductions: this.psDeductDefault(), note: '', sealImg: null,
        };
      }
      if (pt === 'loan') {
        return {
          amount: 0, rate: '', dueDate: '', repayMethod: '', delayRate: '', special: '', body: '', date: this.today(),
          crName: '', crId: '', crAddr: '', crTel: '', dbName: '', dbId: '', dbAddr: '', dbTel: '', sealImg: null,
        };
      }
      if (pt === 'freelance') {
        return {
          coName: '', coRegNo: '', coCeo: '', coAddr: '', coTel: '', frName: '', frRegNo: '', frAddr: '', frTel: '',
          scope: '', startDate: '', endDate: '', workplace: '', amount: 0, paySchedule: '', withhold: true, ipNote: '',
          date: this.today(), note: '', sealImg: null,
        };
      }
      if (pt === 'employment') {
        return {
          bizName: '', bizRegNo: '', bizCeo: '', bizAddr: '', bizTel: '', wName: '', wBirth: '', wAddr: '', wTel: '',
          startDate: '', endDate: '', workplace: '', jobDesc: '', workTime: '', breakTime: '', workDays: '', holiday: '',
          payType: '월급', payAmount: 0, bonus: '', allowance: '', wageDate: '', payMethod: '근로자 명의 계좌에 입금',
          insEmploy: true, insInjury: true, insPension: true, insHealth: true,
          date: this.today(), note: '', sealImg: null,
        };
      }
      return null;
    },
    pfNum: function (x) { var n = Number(x); return (isFinite(n) && n >= 0) ? Math.round(n) : 0; },
    pfStr: function (x) { return (typeof x === 'string' || typeof x === 'number') ? String(x).slice(0, 60) : ''; },
    applyPrefill: function () {
      var raw;
      try { raw = new URLSearchParams(window.location.search).get('d'); } catch (e) { return; }
      if (!raw) return;
      var data;
      try { data = JSON.parse(raw); } catch (e) { return; }
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      var pt = this.prefillType();
      var allow = pt && this.PREFILL_KEYS[pt];
      if (!allow) return;
      // 프리필 시작점 = 샘플이 아닌 '빈 문서'. 브릿지엔 PII가 없으므로(금액만 전달)
      // 신원란(회사·성명 등)은 비워 사용자가 채우게 하고, 넘어온 숫자만 덮어씀.
      var s = this.blankFor(pt) || JSON.parse(JSON.stringify(this.state));
      var self = this, maxRows = (this.cfg && this.cfg.maxRows) || 8, matched = 0;
      allow.forEach(function (k) {
        if (!Object.prototype.hasOwnProperty.call(data, k)) return;
        var v = data[k];
        if (k === 'earnings') {
          if (!Array.isArray(v)) return;
          s.earnings = v.slice(0, maxRows).map(function (r) {
            r = r || {}; return { name: self.pfStr(r.name), amount: self.pfNum(r.amount), taxfree: !!r.taxfree };
          });
          if (!s.earnings.length) s.earnings = self.psEarnDefault();
          matched++;
        } else if (k === 'deductions') {
          if (!Array.isArray(v)) return;
          s.deductions = v.slice(0, maxRows).map(function (r) {
            r = r || {}; return { name: self.pfStr(r.name), amount: self.pfNum(r.amount) };
          });
          if (!s.deductions.length) s.deductions = self.psDeductDefault();
          matched++;
        } else if (typeof v === 'number') {
          s[k] = self.pfNum(v);       // 금액 등 숫자 필드는 숫자 유지(setMoney·한글금액)
          matched++;
        } else if (typeof v === 'string') {
          s[k] = self.pfStr(v);
          matched++;
        }
      });
      // 유효 키가 하나도 안 맞으면 샘플 유지 + 가짜 prefill 이벤트 방지
      if (!matched) return;
      this.applyState(s);
      if (F.track) F.track('prefill', { doc_type: this.slug || this.docType, source: 'jptcalc' });
    },

    // 상태를 폼 + 미리보기에 일괄 반영
    applyState: function (s) {
      this.state = s;
      this.setVal('date', s.date);
      this.setVal('no', s.no);
      this.setVal('from', s.from);
      this.setVal('fromReg', s.fromReg);
      this.setVal('fromCeo', s.fromCeo);
      this.setVal('fromBiz', s.fromBiz);
      this.setVal('fromTel', s.fromTel);
      this.setVal('fromAddr', s.fromAddr);
      this.setVal('to', s.to);
      this.setVal('toReg', s.toReg);
      this.setVal('toCeo', s.toCeo);
      this.setVal('toTel', s.toTel);
      this.setVal('toAddr', s.toAddr);
      this.setVal('validity', s.validity);
      this.setVal('deliveryDate', s.deliveryDate);
      this.setVal('deliveryPlace', s.deliveryPlace);
      this.setVal('paymentTerms', s.paymentTerms);
      this.setVal('payDue', s.payDue);
      this.setVal('payHolder', s.payHolder);
      this.setVal('payAccount', s.payAccount);
      this.setMoney('prevBalance', s.prevBalance);
      this.setMoney('paidAmount', s.paidAmount);
      this.setVal('note', s.note);
      this.setVal('vat', s.vat);
      var nm = document.getElementById('sealName');
      if (nm) nm.textContent = s.sealImg ? '도장 적용됨' : '';
      var fi = document.getElementById('f-seal');
      if (fi) fi.value = '';
      // 이력서 가족 필드 (다른 docType에선 해당 입력칸이 없어 setVal이 자동 무시됨)
      this.setVal('name', s.name);
      this.setVal('birth', s.birth);
      this.setVal('tel', s.tel);
      this.setVal('email', s.email);
      this.setVal('addr', s.addr);
      this.setVal('etc', s.etc);
      // 알바 이력서 (resume variant 'alba') 필드
      this.setVal('applyPart', s.applyPart); this.setVal('availDays', s.availDays); this.setVal('availTime', s.availTime);
      this.setVal('availStart', s.availStart); this.setVal('availPeriod', s.availPeriod); this.setVal('selfIntro', s.selfIntro);
      // 12/09 첫 알바 종류: 자기소개 세 칸(종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다)
      if (this.docType === 'resume' && this.cfg && this.cfg.firstKind) ['fiMotive', 'fiStrength', 'fiPromise'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
      // 12/10 영문 이력서 종류 칸(종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다)
      if (this.docType === 'resume' && this.cfg && this.cfg.enKind) {
        ['enName', 'enLoc', 'enTel', 'enLink', 'enSummary', 'enLang', 'enCert', 'enComp'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.setCheck('enEduFirst', s.enEduFirst); this.setCheck('enRef', s.enRef);
      }
      // 증명·증서 가족 필드 (해당 입력칸 없으면 setVal 자동 무시)
      this.setVal('dept', s.dept);
      this.setVal('position', s.position);
      this.setVal('period', s.period);
      // 재직·위촉증명서(empV2) 칸
      ['hireDate', 'endDate', 'lastPay', 'duty', 'pay', 'income', 'recDate', 'recBy', 'recReason', 'rsTerms'].forEach(function (k) { this.setVal(k, s[k]); }, this);
      // 12/02 재직증명서 종류(알바 근무시간·고용·임금확인서·영문) 칸
      ['wkStart', 'wkEnd', 'breakMin', 'wkNote', 'amStart', 'amEnd', 'pmStart', 'pmEnd', 'wMonth', 'wb1', 'wa1', 'we1', 'wb2', 'wa2', 'we2', 'wb3', 'wa3', 'we3', 'dayWage', 'monthDays',
        'nameEn', 'passNo', 'posEn', 'deptEn', 'salaryEn', 'leaveFrom', 'leaveTo', 'leaveDest', 'returnDate', 'purposeEn', 'orgNameEn', 'orgAddrEn', 'orgEmail', 'signName', 'signTitle',
        'ivPurpose', 'orgFax', 'ivField', 'ivTel', 'ivDate', 'ivTime', 'ivPlace', 'ivProofEtc', 'ivWho'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 12/21 면접확인서 칸
      this.syncPick();
      this.setVal('body', s.body);
      this.setVal('purpose', s.purpose);
      this.setVal('orgName', s.orgName);
      this.setVal('orgCeo', s.orgCeo);
      this.setVal('orgReg', s.orgReg);
      this.setVal('orgTel', s.orgTel);
      this.setVal('orgAddr', s.orgAddr);
      this.setVal('docNo', s.docNo);
      this.setVal('docTitle', s.docTitle);
      this.setVal('hireDate', s.hireDate);
      this.setVal('lastDay', s.lastDay);
      this.setVal('recipient', s.recipient);
      this.setVal('handover', s.handover);
      this.setVal('recipientSub', s.recipientSub);
      this.setVal('orgTitle', s.orgTitle);
      // 종류별 추가 칸 (상장 종류의 임기·과정명 등). 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      (this.cfg.extraRows || []).forEach(function (r) { var el = document.getElementById('f-' + r.k); if (el) el.value = s[r.k] == null ? '' : s[r.k]; });
      this.setVal('title', s.title);
      this.setVal('sender', s.sender);
      this.setVal('reply', s.reply);
      this.setVal('company', s.company);
      this.setVal('slogan', s.slogan);
      this.setVal('website', s.website);
      var ln = document.getElementById('logoName'); if (ln) ln.textContent = s.logo ? '로고 적용됨' : '';
      this.updateColorSwatch();
      this.setVal('applyTo', s.applyTo);
      this.setVal('contact', s.contact);
      this.setVal('summary', s.summary);
      this.setVal('skills', s.skills);
      // 차용증·위임장 (legal) 가족 필드 (해당 입력칸 없으면 setVal 자동 무시)
      this.setMoney('amount', s.amount);
      this.setVal('rate', s.rate);
      this.setVal('dueDate', s.dueDate);
      var ld = document.getElementById('f-loanDate'); if (ld) ld.value = s.loanDate || '';
      if (this.cfg && this.cfg.variant === 'loan') this.syncLoan();
      // 12/02 합의서 이혼 종류 칸(해당 입력칸 없으면 무시). 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.cfg && this.cfg.agKind === 'divorce') {
        ['prBirth', 'agBirth', 'dvP1', 'dvP1Due', 'dvP2', 'dvP2Due', 'dvP3', 'dvP3Due', 'dvP4', 'dvP4Due', 'dvP5', 'dvP5Due', 'dvSplitDue', 'dvAliDue', 'dvAliCnt', 'dvPayMethod', 'dvDelay', 'dvPenRate'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        [1, 2, 3, 4, 5].forEach(function (n) { this.setVal('dvP' + n + 'To', s['dvP' + n + 'To'] === 'B' ? 'B' : 'A'); }, this);
        this.setMoney('dvSplitAmt', s.dvSplitAmt); this.setMoney('dvAliAmt', s.dvAliAmt);
      }
      // 12/03 합의서 형사·폭행·교통사고 종류 칸
      if (this.cfg && this.cfg.agKind === 'criminal') {
        ['prBirth', 'agBirth', 'crIncDate', 'crPlace', 'crCrime', 'crDesc', 'crCarNo', 'crInsurer', 'crInsNo', 'crPayDate', 'crPayMethod', 'npAgency', 'npCaseNo'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.setMoney('crAmt', s.crAmt);
      }
      this.setVal('repayMethod', s.repayMethod);
      this.setVal('delayRate', s.delayRate);
      this.setVal('debtReason', s.debtReason);
      this.setVal('special', s.special);
      this.setVal('crName', s.crName); this.setVal('crId', s.crId); this.setVal('crAddr', s.crAddr); this.setVal('crTel', s.crTel);
      if (this.cfg && this.cfg.lcKind) ['lcCrCeo', 'lcDbCeo', 'lcDbBank', 'lcDbAcct', 'lcBank', 'lcAcct', 'lcHolder', 'lcMgName', 'lcMgId', 'lcMgAddr', 'lcMgTel', 'lcMgProp', 'lcMgRank', 'lcUse'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
      this.setVal('dbName', s.dbName); this.setVal('dbId', s.dbId); this.setVal('dbAddr', s.dbAddr); this.setVal('dbTel', s.dbTel);
      this.setVal('agName', s.agName); this.setVal('agId', s.agId); this.setVal('agAddr', s.agAddr); this.setVal('agTel', s.agTel);
      this.setVal('relation', s.relation); this.setVal('content', s.content); this.setVal('attach', s.attach); this.setVal('lead', s.lead);
      this.setVal('prName', s.prName); this.setVal('prId', s.prId); this.setVal('prAddr', s.prAddr); this.setVal('prTel', s.prTel);
      // 위임장 종류 칸(12/01)
      ['decName', 'decBirth', 'decDate', 'bankName', 'bankAcct', 'prCeo', 'prCeoAddr', 'reAddr', 'reAmount', 'reCounter', 'reAccount', 'regCause', 'regShare', 'regPurpose', 'carNo', 'carModel', 'carVin', 'carFrom', 'carTo', 'office'].forEach(function (k) { this.setVal(k, s[k]); }, this);
      // 위임장: 법인 여부·계약/등기 구분에 따라 입력칸 구성이 달라지므로, 바뀌었으면 입력폼을 다시 그리고 값을 다시 넣는다
      if (this.cfg && this.cfg.variant === 'mandate' && !this._mdRe) {
        var mdKey = (this.cfg.mdKind || '') + '|' + (s.prCorp === 'on') + '|' + (s.reMode || '');
        if (mdKey !== this._mdKey) {
          this._mdKey = mdKey; this._mdRe = true;
          var fp = document.getElementById('formPanel');
          if (fp) { var c2 = JSON.parse(JSON.stringify(this.cfg)); c2._st = s; fp.innerHTML = F.formEngine[this.docType](c2); this.linkLabels(fp); }
          this.applyState(s); this._mdRe = false; return;
        }
      }
      // 12/03 처벌불원서·고소취하서 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.cfg && this.cfg.variant === 'nonpros') {
        ['npAgency', 'npDept', 'npCaseNo', 'npCrime', 'npIncident', 'vcName', 'vcBirth', 'vcAddr', 'vcTel', 'ofName', 'ofBirth', 'ofAddr',
          'npBody', 'npDetail', 'mrName', 'mrRel', 'mrTel', 'sbName', 'sbRel', 'sbBirth', 'npAttach'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/11 고소장 칸
      if (this.cfg && this.cfg.variant === 'complaint') {
        ['cpTo', 'cpName', 'cpId', 'cpAddr', 'cpJob', 'cpOffice', 'cpTel', 'cpTel2', 'cpEmail', 'cpAgName', 'cpAgTel', 'cxName', 'cxId', 'cxAddr', 'cxJob', 'cxOffice', 'cxTel', 'cxTel2', 'cxEmail', 'cxEtc', 'cpCrime', 'cpFacts', 'cpReason', 'cpWName', 'cpWId', 'cpWAddr', 'cpWJob', 'cpWTel', 'cpWWhat', 'cpD1N', 'cpD1W', 'cpD2N', 'cpD2W', 'cpD3N', 'cpD3W', 'cpD4N', 'cpD4W', 'cpD5N', 'cpD5W', 'cpO1N', 'cpO1W', 'cpO2N', 'cpO2W', 'cpO3N', 'cpO3W', 'cpO4N', 'cpO4W', 'cpO5N', 'cpO5W', 'cpEvEtc', 'cpRelEtc', 'cpEtc'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/09 임대차계약서 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.cfg && this.cfg.variant === 'lease') {
        ['lsLlName', 'lsLlId', 'lsLlAddr', 'lsLlTel', 'lsTnName', 'lsTnId', 'lsTnAddr', 'lsTnTel', 'lsAgName', 'lsAgId', 'lsAgAddr', 'lsAddr', 'lsLandType', 'lsLandArea', 'lsBldg', 'lsBldgArea', 'lsPart', 'lsPartArea', 'lsRel', 'lsPrevFrom', 'lsPrevTo', 'lsTaxNote', 'lsSeniorNote', 'lsMidDate', 'lsBalDate', 'lsRentDay', 'lsAcct', 'lsMgVar', 'lsMoveIn', 'lsEnd', 'lsRepairWhat', 'lsRepairByEtc', 'lsRepairFailEtc', 'lsLlBurden', 'lsTnBurden', 'lsSp1Date', 'lsSp5When', 'lsSp5Dur', 'lsSpecial', 'lsShBiz', 'lsShMgDirect', 'lsSbStName', 'lsSbStId', 'lsSbStAddr', 'lsSbStTel', 'lsSbOrigFrom', 'lsSbOrigTo'].concat(this.LS_FM.filter(function (k) { return k !== 'lsFmRent'; })).concat(['lsRnOldDate', 'lsRnOldFrom', 'lsRnOldTo', 'lsRnFrom', 'lsRnTo', 'lsRnRentDay', 'lsRnPayDate']).forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.setMoney('lsFmRent', s.lsFmRent);
        for (var shi = 1; shi <= 14; shi++) this.setMoney('lsShMg' + shi, s['lsShMg' + shi]);
        ['lsSbOrigDep', 'lsSbOrigRent', 'lsSbMg'].concat(['lsRnOldDep', 'lsRnOldRent', 'lsRnDep', 'lsRnRent']).forEach(function (k) { this.setMoney(k, s[k]); }, this);
        ['lsDep', 'lsDown', 'lsMid', 'lsRent', 'lsPrevDep', 'lsPrevRent', 'lsMgTotal', 'lsMg1', 'lsMg2', 'lsMg3', 'lsMg4', 'lsMg5', 'lsMg6', 'lsMg7', 'lsMg8'].forEach(function (k) { this.setMoney(k, s[k]); }, this);
        var sa = document.getElementById('f-lsSp3Amt'); if (sa) sa.value = (s.lsSp3Amt === '' || s.lsSp3Amt == null) ? '' : Number(s.lsSp3Amt).toLocaleString('ko-KR');   // 0은 0으로 보인다(빈칸과 다름)
        this.syncPick();
      }
      // 12/09 탄원서 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.cfg && this.cfg.variant === 'petition') {
        ['ptAgency', 'ptDept', 'ptCaseNo', 'ptCrime', 'ptOf', 'ptOfBirth', 'ptName', 'ptBirth', 'ptAddr', 'ptTel', 'ptJob', 'ptRel',
          'ptP1', 'ptP2', 'ptP3', 'ptP4', 'ptP5', 'ptP6', 'ptClose', 'ptAttEtc', 'ptListN'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/18 반성문 칸
      if (this.cfg && this.cfg.variant === 'reflection') {
        ['rfAgency', 'rfDept', 'rfCaseNo', 'rfCrime', 'rfName', 'rfBirth', 'rfAddr', 'rfTel', 'rfP1', 'rfP2', 'rfP3', 'rfP4', 'rfP5', 'rfClose', 'rfAttEtc',
          'rfDear', 'rfWho', 'rfG1', 'rfG2', 'rfG3', 'rfG4', 'rfGClose'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 목록은 RF_TEXT와 같다(검산이 이 자리의 키 이름을 본다)
        this.syncPick();
      }
      // 12/21 개인정보 동의서 칸(목록은 PV_TEXT와 같다: 검산이 이 자리의 키 이름을 본다)
      if (this.cfg && this.cfg.variant === 'privacy') {
        ['pvOrg', 'pvPurpose', 'pvContact', 'pvKBasis', 'pvADeny', 'pvDDeny', 'pvCDeny', 'pvAdI', 'pvAdT', 'pvJobRet', 'pvPhWhat', 'pvPhWhere', 'pvPhEdit', 'pvPhPay', 'pvPhT', 'pvPhOff', 'pvPhDeny',
          'pvK1p', 'pvK1i', 'pvK1t', 'pvK2p', 'pvK2i', 'pvK2t', 'pvK3p', 'pvK3i', 'pvK3t', 'pvA1p', 'pvA1i', 'pvA1t', 'pvA2p', 'pvA2i', 'pvA2t', 'pvA3p', 'pvA3i', 'pvA3t',
          'pvB1p', 'pvB1i', 'pvB1t', 'pvB2p', 'pvB2i', 'pvB2t', 'pvD1p', 'pvD1i', 'pvD1t', 'pvD2p', 'pvD2i', 'pvD2t',
          'pvC1to', 'pvC1p', 'pvC1i', 'pvC1t', 'pvC2to', 'pvC2p', 'pvC2i', 'pvC2t'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 내용증명 (content-proof) 필드
      this.setVal('subject', s.subject); this.setVal('deadline', s.deadline);
      this.setVal('srName', s.srName); this.setVal('srId', s.srId); this.setVal('srAddr', s.srAddr); this.setVal('srTel', s.srTel);
      this.setVal('rcName', s.rcName); this.setVal('rcId', s.rcId); this.setVal('rcAddr', s.rcAddr); this.setVal('rcTel', s.rcTel);
      // 12/14 내용증명 층간소음 칸. 고르는 칸(nzType·nzDone·nzAsk)은 syncPick이, 기록 행(nzLog)은 drawNz가 맞춘다
      if (this.cfg && this.cfg.variant === 'contentproof') {
        ['nzDoneNote', 'nzAskEtc'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        if (this.cfg.nzKind) { this.drawNz(); this.syncPick(); }
        if (this.cfg.lpKind) {
          ['lpAddr', 'lpStart', 'lpEnd', 'lpPayDay', 'lpMove', 'lpBank', 'content', 'special', 'lead'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
          ['lpDep', 'lpRent'].forEach(function (k) { this.setVal(k, Number(s[k]) ? Number(s[k]).toLocaleString('ko-KR') : ''); }, this);
          this.drawLpArr(); this.syncPick();
        }
      }
      // 해외여행 동의서 (travel-consent) 필드
      this.setVal('parentName', s.parentName); this.setVal('parentAddr', s.parentAddr); this.setVal('parentTel', s.parentTel); this.setVal('parentPassport', s.parentPassport);
      this.setVal('childName', s.childName); this.setVal('childBirth', s.childBirth); this.setVal('childPassport', s.childPassport);
      this.setVal('compName', s.compName); this.setVal('compRelation', s.compRelation); this.setVal('compTel', s.compTel); this.setVal('compPassport', s.compPassport);
      this.setVal('destination', s.destination); this.setVal('lodging', s.lodging);
      // 12/11 부모 동의서 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.cfg && this.cfg.variant === 'parentconsent') {
        ['pcCName', 'pcCBirth', 'pcCAddr', 'pcCTel', 'pcCSchool', 'pcPName', 'pcPRel', 'pcPBirth', 'pcPAddr', 'pcPTel', 'pcQName', 'pcQRel', 'pcQTel',
          'pcBizName', 'pcBizCeo', 'pcBizAddr', 'pcBizTel', 'pcPlace', 'pcPlaceAddr', 'pcFrom', 'pcTo', 'pcWith', 'pcReason', 'pcDay', 'pcTFrom', 'pcTTo', 'pcAct', 'pcLead', 'pcLeadTel', 'pcSpecial'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 고르는 칸(pcTwo·pcAtt·pcUse)은 syncPick이 맞춘다
        this.syncPick();
      }
      // 12/14 체험학습 칸. 고르는 칸(tpName·tpType 등)은 syncPick이 맞춘다
      if (this.cfg && this.cfg.variant === 'trip') {
        ['tpSchool', 'tpGrade', 'tpClass', 'tpNo', 'tpStu', 'tpStuTel', 'tpFrom', 'tpTo', 'tpDays', 'tpUsed', 'tpPlace', 'tpStay', 'tpTypeEtc', 'tpPurpose', 'tpPlan', 'tpTitle', 'tpWith',
          'tpPName', 'tpPRel', 'tpPTel', 'tpLName', 'tpLRel', 'tpLTel', 'tpLAddr', 'tpLWhy', 'tpContent', 'tpFeel', 'tpPc1', 'tpPc2', 'tpPc3', 'tpPc4'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        [1, 2, 3, 4].forEach(function (i) { var n = document.getElementById('tpPhName' + i); if (n) n.textContent = s['tpPh' + i] ? '사진 적용됨' : ''; });
        this.syncPick();
      }
      // 12/16 회의록 칸. 고르는 칸(mnBody·mnAgN·결과)은 syncPick이 맞춘다
      if (this.cfg && this.cfg.variant === 'minutes') {
        var mnK = ['mnTitle', 'mnOrg', 'mnStart', 'mnEnd', 'mnPlace', 'mnChair', 'mnWriter', 'mnAttend', 'mnLW', 'mnLE', 'mnAbsent', 'mnTotal', 'mnPresent', 'mnProxy', 'mnPrev', 'mnEtc', 'mnSigners', 'mnNext'];
        [1, 2, 3, 4, 5].forEach(function (i) { ['T', 'D', 'R', 'Y', 'N', 'B', 'X'].forEach(function (f) { mnK.push('mnA' + i + f); }); ['W', 'P', 'D'].forEach(function (f) { mnK.push('mnT' + i + f); }); });
        mnK.forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 프리랜서 용역계약서 (contract variant 'service') 필드
      this.setVal('coName', s.coName); this.setVal('coRegNo', s.coRegNo); this.setVal('coCeo', s.coCeo); this.setVal('coAddr', s.coAddr); this.setVal('coTel', s.coTel);
      this.setVal('frName', s.frName); this.setVal('frRegNo', s.frRegNo); this.setVal('frAddr', s.frAddr); this.setVal('frTel', s.frTel);
      this.setVal('scope', s.scope); this.setVal('paySchedule', s.paySchedule); this.setVal('ipNote', s.ipNote);
      // 경위 문서 (legal variant 'incident') 필드
      this.setVal('recipient', s.recipient); this.setVal('incDate', s.incDate); this.setVal('place', s.place);
      this.setVal('cause', s.cause); this.setVal('action', s.action); this.setVal('pledge', s.pledge);
      // 12/03 진술서 도구 사실확인서 종류 칸(해당 입력칸 없으면 무시). 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.cfg && this.cfg.factKind) ['fcId', 'fcTgtName', 'fcTgtBirth', 'fcPurpose'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
      if (this.cfg && this.cfg.flKind) this.FL_KEYS.forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 12/22 무상거주 사실확인서
      if (this.cfg && this.cfg.myKind) this.MY_KEYS.forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 12/24 명도확인서
      if (this.cfg && this.cfg.qnKind) this.QN_KEYS.forEach(function (k) { if (k !== 'qnAgree' && k !== 'qnN') this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 12/24 큐넷 제출용 경력증명서
      if (this.cfg && this.cfg.ybKind) this.YB_KEYS.forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);   // 12/22 연장보육 신청 사유서
      // 12/09 경위서 도구 사고경위서 종류 칸(해당 입력칸 없으면 무시)
      if (this.cfg && this.cfg.accKind) this.AC_KEYS.forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
      // 급여명세서 (payslip) 가족 필드 (해당 입력칸 없으면 setVal 자동 무시)
      this.setVal('bizNo', s.bizNo); this.setVal('ceo', s.ceo);
      this.setVal('empName', s.empName); this.setVal('empDept', s.empDept); this.setVal('empRank', s.empRank);
      this.setVal('empHireDate', s.empHireDate); this.setVal('empNo', s.empNo); this.setVal('empBirth', s.empBirth);
      this.setVal('payMonth', s.payMonth); this.setVal('payDate', s.payDate);
      this.setVal('workDaysN', s.workDaysN); this.setVal('workHoursTotal', s.workHoursTotal);
      this.setVal('hoursOT', s.hoursOT); this.setVal('hoursNight', s.hoursNight); this.setVal('hoursHoliday', s.hoursHoliday);
      // 12/10 급여명세서 종류(알바·일용직·프리랜서) 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.docType === 'payslip') {
        ['psWage', 'psWeekH', 'psDayH', 'psJob'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        ['psSmall', 'psInsNp', 'psInsHi', 'psInsEi'].forEach(function (k) { this.setCheck(k, s[k]); }, this);
      }
      // 근로계약서 (contract) 가족 필드
      this.setVal('bizName', s.bizName); this.setVal('bizCeo', s.bizCeo); this.setVal('bizAddr', s.bizAddr); this.setVal('bizTel', s.bizTel);
      this.setVal('bizRegNo', s.bizRegNo);
      this.setVal('wName', s.wName); this.setVal('wBirth', s.wBirth); this.setVal('wAddr', s.wAddr); this.setVal('wTel', s.wTel);
      this.setVal('startDate', s.startDate); this.setVal('endDate', s.endDate);
      this.setVal('workplace', s.workplace); this.setVal('jobDesc', s.jobDesc);
      this.setVal('workTime', s.workTime); this.setVal('breakTime', s.breakTime);
      this.setVal('workDays', s.workDays); this.setVal('holiday', s.holiday);
      this.setVal('payType', s.payType); this.setMoney('payAmount', s.payAmount);
      this.setVal('bonus', s.bonus); this.setVal('allowance', s.allowance);
      this.setVal('wageDate', s.wageDate); this.setVal('payMethod', s.payMethod);
      this.setCheck('insEmploy', s.insEmploy); this.setCheck('insInjury', s.insInjury);
      this.setCheck('insPension', s.insPension); this.setCheck('insHealth', s.insHealth);
      // 12/03 근로계약서 알바·일용직 종류 칸(해당 입력칸 없으면 무시). 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.docType === 'contract' && !(this.cfg && this.cfg.variant === 'service')) {
        ['pDay1','pS1','pE1','pBs1','pBe1','pDay2','pS2','pE2','pBs2','pBe2','pDay3','pS3','pE3','pBs3','pBe3','pDay4','pS4','pE4','pBs4','pBe4','pDay5','pS5','pE5','pBs5','pBe5','pDay6','pS6','pE6','pBs6','pBe6','pHol','pOtRate','dDayH','dWeekH','dBr1','dBr2','dBr3','dNeedDays','insNote'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        // 옛 지급방법 값(근로자 명의 예금통장에 입금)은 2025판 문구 선택지로 맞춘다
        if (s.payMethod && s.payMethod !== '근로자 명의 계좌에 입금' && s.payMethod !== '근로자에게 직접(현금)지급') { s.payMethod = /직접/.test(s.payMethod) ? '근로자에게 직접(현금)지급' : '근로자 명의 계좌에 입금'; this.setVal('payMethod', s.payMethod); }
        this.syncPick();
      }
      this.setCheck('withhold', s.withhold);   // 프리랜서 용역계약서 원천징수 체크박스 동기화
      // 지출결의서 (expense) 가족 필드 (dept·no·date·note는 위에서 처리)
      this.setVal('writer', s.writer); this.setVal('approvers', s.approvers);
      // 12/09 입금표·현금보관증(영수증 도구 종류) 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.docType === 'business-invoice' && this.cfg && (this.cfg.depKind || this.cfg.kpKind)) {
        ['depDate', 'kpOwnName', 'kpOwnBirth', 'kpOwnAddr', 'kpOwnTel', 'kpName', 'kpBirth', 'kpAddr', 'kpTel', 'kpPurpose', 'kpRetDate', 'kpRetAcct'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.setMoney('kpAmt', s.kpAmt);
        var pbl = document.getElementById('f-prevBalance'); if (pbl && this.cfg.depKind) pbl.value = (s.prevBalance === '' || s.prevBalance == null) ? '' : Number(s.prevBalance).toLocaleString('ko-KR');   // 입금 전 잔액 0은 0으로 보인다
        this.syncPick();
      }
      // 12/23 현금수령증 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.docType === 'business-invoice' && this.cfg && this.cfg.crKind) {
        ['crDate', 'crWhyEtc', 'crItem', 'crPeriod', 'crPName', 'crPTel', 'crPAddr', 'crName', 'crBirth', 'crTel', 'crAddr', 'crAgName', 'crAgRel'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        ['crAmt', 'crGross', 'crDed', 'crCash', 'crTotal', 'crPrev'].forEach(function (k) { this.setMoney(k, s[k]); }, this);
        this.syncPick();
      }
      // 12/17 납품확인서 칸
      if (this.docType === 'business-invoice' && this.cfg && this.cfg.nbKind) {
        ['nbToWho', 'nbPlace', 'nbRef', 'nbIssue', 'nbChkDate'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/23 비교견적서 칸(고르는 칸은 syncPick)
      if (this.docType === 'business-invoice' && this.cfg && this.cfg.cmKind) {
        this.CM_TEXT().forEach(function (k) { var x = s[k] == null ? '' : s[k]; this.setVal(k, /^cmR\d+p[123]$/.test(k) && x ? Number(x).toLocaleString('ko-KR') : x); }, this);
        [1, 2, 3].forEach(function (v) { this.setVal('cmX' + v, s['cmX' + v] || 'ex'); }, this);
        this.syncPick();
      }
      // 12/18 공사·인테리어 견적서 칸
      if (this.docType === 'business-invoice' && this.cfg && this.cfg.ciKind) {
        ['ciName', 'ciPlace', 'ciStart', 'ciEnd', 'ciLic', 'ciOver', 'ciProfit', 'ciPay1', 'ciPay1When', 'ciPay2', 'ciPay2When', 'ciPay3', 'ciPay3When', 'ciAcct'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/22 기부금 영수증 칸(고르는 칸은 syncPick, 근거법령·코드는 select)
      if (this.docType === 'business-invoice' && this.cfg && this.cfg.dnKind) {
        ['dnDonor', 'dnDonorId', 'dnDonorAddr', 'dnOrg', 'dnOrgNo', 'dnOrgAddr', 'dnLaw', 'dnLawEtc', 'dnBrName', 'dnBrNo', 'dnBrAddr', 'dnViaName', 'dnViaNo', 'dnViaAddr', 'dnCode', 'dnYear', 'dnRecv'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/17 인수증 칸
      if (this.docType === 'business-invoice' && this.cfg && this.cfg.tkKind) {
        ['tkFromName', 'tkFromTel', 'tkToName', 'tkToDept', 'tkToTel', 'tkPlace', 'tkRef', 'tkCarNo', 'tkCarModel', 'tkCarKm', 'tkCarFuel', 'tkIssue'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        this.syncPick();
      }
      // 12/09 품의서 종류 칸. 종류를 바꿀 때 이전 값이 남지 않게 빈 값도 넣는다
      if (this.docType === 'expense' && this.cfg && this.cfg.pmKind) {
        ['pmSubject', 'pmPurpose', 'pmDue', 'pmAttach', 'pmTo', 'pmCoop', 'pmBgtItem'].forEach(function (k) { this.setVal(k, s[k] == null ? '' : s[k]); }, this);
        var bl = document.getElementById('f-pmBgtLeft'); if (bl) bl.value = (s.pmBgtLeft === '' || s.pmBgtLeft == null) ? '' : Number(s.pmBgtLeft).toLocaleString('ko-KR');   // 0은 0으로 보인다
        this.syncPick();
      }
      // 인수인계서 (handover) 가족 필드
      this.setVal('hoFrom', s.hoFrom); this.setVal('hoFromDept', s.hoFromDept); this.setVal('hoFromPos', s.hoFromPos);
      this.setVal('hoTo', s.hoTo); this.setVal('hoToDept', s.hoToDept); this.setVal('hoToPos', s.hoToPos);
      this.setVal('hoDate', s.hoDate); this.setVal('hoPeriod', s.hoPeriod); this.setVal('hoConfirm', s.hoConfirm);
      this.drawEarn();
      this.drawDeduct();
      if (this.docType === 'payslip') this.psHint();
      this.drawQ();
      this.drawExp();
      var pn = document.getElementById('photoName');
      if (pn) pn.textContent = s.photo ? '사진 적용됨' : '';
      this.drawRows();
      this.drawEdu();
      this.drawCareer();
      this.drawAct();
      this.drawEnRows();
      if (this.cfg && this.cfg.variant === 'award') this.syncAwChips();
      this.renderDoc();
    },

    loadSample: function () {
      if (F.track) F.track('load_sample', { doc_type: this.slug || this.docType });
      if (this.cfg && this.cfg.variant === 'privacy' && this.kinds) this.sampleState = this.resolveSample(this.kindSample(this.kindOf(this.kind)));   // 상황 예시로 바꿔 둔 예시를 종류 예시로 되돌린다
      var next = JSON.parse(JSON.stringify(this.sampleState));
      if (this.cfg && this.cfg.variant === 'petition') { this._ptToPicked = false; this._ptKeep = {}; }
      this._lsKeep = null; this._lsCleared = false;   // 임대차계약서 묶음별 보관·비움 표시도 버린다
      this._pcCleared = false; this._pcKeep = {};   // 부모 동의서: 예시를 다시 부르면 종류를 바꿀 때 예시를 채운다
      this._tpCleared = false; this._tpKeep = {};   // 체험학습도 같다
      this._mnCleared = false; this._mnUser = false; this._mnKeep = {};   // 회의록도 같다
      this._rfCleared = false;   // 반성문도 같다
      this._qnCleared = false; this._qnKeep = null; this._rgKeep = null;   // 12/24 경력증명서·큐넷 제출용도 같다
      this._wsCleared = false; this._flKeep = null; this._myKeep = null;   // 12/22 진술서 도구(무상거주 사실확인서·12/24 명도확인서)도 같다
      this._ybCleared = false; this._ybKeep = null;   // 12/22 사유서 도구(연장보육 신청 사유서)도 같다
      this._pvCleared = false; this._pvTouched = {};   // 개인정보 동의서도 같다
      this._cpCleared = false; this._cpKeep = {};   // 내용증명 일반·층간소음도 같다
      this._esCleared = false; this._esKeep = {};   // 견적서·공사 견적서(12/18)
      this._lnCleared = false; this._lcKeep = null;   // 차용증·금전소비대차 계약서도 같다(12/18)
      this._stCleared = false; this._stKeep = {};   // 거래명세서·납품확인서도 같다(12/17 재검증: 예시를 불렀는데 다른 종류에서 옛 품목이 되살아나던 문제)
      [1, 2, 3, 4].forEach(function (i) { var f = document.getElementById('f-tpPhF' + i); if (f) f.value = ''; });
      this._acKeep = null;   // 사고경위서에 적어 둔 칸도 버린다(예시를 다시 불렀는데 다른 종류에서 옛 값이 되살아나지 않게)
      // 상장 계열: 지금 고른 종류의 예시로 채우되, 사용자가 고른 모양(테두리·서체·방향)은 유지
      if (this.cfg && this.cfg.variant === 'award' && this.state) {
        ['awStyle', 'awFont', 'awOrient'].forEach(function (k) { if (this.state[k]) next[k] = this.state[k]; }, this);
      }
      this.applyState(next);
    },

    // 첫 실입력 1회만 계측 (전환 퍼널: 방문 → 입력 시작 → 다운로드)
    markInput: function () {
      if (this._inputTracked) return;
      this._inputTracked = true;
      if (F.track) F.track('start_input', { doc_type: this.slug || this.docType });
    },

    clearAll: function () {
      if (this.cfg && this.cfg.cmKind) {   // 12/23 비교견적서: 업체 수·부가세 구분은 그대로, 적는 칸만 비운다
        var cz = { items: [], date: '', cmSign: '', cmAtt: '', cmPick: '', cmN: this.state.cmN || '3', cmRows: '3' };
        this.CM_TEXT().forEach(function (k) { cz[k] = ''; });
        [1, 2, 3].forEach(function (v) { cz['cmX' + v] = this.state['cmX' + v] || 'ex'; }, this);
        this._esCleared = true; this._esKeep = {};   // 비운 뒤 다른 견적서 종류로 가도 예시를 채우지 않는다
        this.applyState(cz); this.renderDoc(); return;
      }
      if (this.docType === 'cover-letter') {
        this.applyState({ name: '', applyTo: '', items: [{ heading: '', body: '' }] });
        return;
      }
      if (this.docType === 'career') {
        this.applyState({ name: '', contact: '', summary: '', skills: '', items: [{ company: '', period: '', role: '', body: '' }] });
        return;
      }
      if (this.docType === 'card') {
        this.applyState({
          company: '', slogan: '', name: '', position: '', dept: '',
          tel: '', email: '', website: '', addr: '', logo: null, cardColor: this.cfg.accent,
        });
        return;
      }
      if (this.docType === 'notice') {
        this.applyState({
          orgName: '', docNo: '', date: this.today(), title: '', body: '', sender: '', reply: '', sealImg: null,
        });
        return;
      }
      if (this.docType === 'certificate') {
        this.applyState({
          name: '', birth: '', addr: '', dept: '', position: '', period: '', body: '', purpose: '',
          hireDate: '', endDate: '', duty: '', pay: '', income: '', contractType: '', hcReason: '', lastPay: '', noPayAfter: '',
          recDate: '', recBy: '', recReason: '', rsTerms: '', rsAck: '', rsStyle: 'request', rsTitle: '사직서',
          docNo: '', date: this.today(), orgName: '', orgCeo: '', orgReg: '', orgTel: '', orgAddr: '',
          hireDate: '', lastDay: '', recipient: '', handover: '',
          recipientSub: '', orgTitle: '', docTitle: '', sealImg: null,
          aRole: '', aTerm: '', aCourse: '', aPeriod: '', aHours: '', aBirth: '', workType: '', grade: '', batch: '',
          // 상장 계열: 비워도 모양(테두리·서체·방향)은 유지
          awStyle: (this.state || {}).awStyle || (this.sampleState || {}).awStyle, awFont: (this.state || {}).awFont, awOrient: (this.state || {}).awOrient,
          // 12/21 면접확인서: 문서·제출처는 지금 고른 그대로, 적는 칸만 비운다
          ivDoc: (this.state || {}).ivDoc, ivUse: (this.state || {}).ivUse,
          rtTitle: (this.state || {}).rtTitle, rtReason: '',   // 12/22 퇴직확인서: 고른 제목은 그대로
          ivPurpose: '', orgFax: '', ivField: '', ivRoute: '', ivTel: '', ivDate: '', ivTime: '', ivPlace: '', ivWho: '', ivProof: '', ivProofEtc: '',
          // 12/24 큐넷 제출용 경력증명서: 적는 칸과 동의 표시는 비우고 줄은 하나로
          qnId: '', qnTel: '', qnN: '1', qnSubDate: '', qnAgree: '',
          qnF1: '', qnT1: '', qnD1: '', qnW1: '', qnF2: '', qnT2: '', qnD2: '', qnW2: '', qnF3: '', qnT3: '', qnD3: '', qnW3: '', qnF4: '', qnT4: '', qnD4: '', qnW4: '', qnF5: '', qnT5: '', qnD5: '', qnW5: '',
          qnF6: '', qnT6: '', qnD6: '', qnW6: '', qnF7: '', qnT7: '', qnD7: '', qnW7: '', qnF8: '', qnT8: '', qnD8: '', qnW8: '', qnF9: '', qnT9: '', qnD9: '', qnW9: '',
        });
        this._qnCleared = true; this._qnKeep = null; this._rgKeep = null;   // 12/24 비운 뒤 다른 종류로 가도 예시·보관한 칸을 붙이지 않는다
        return;
      }
      if (this.docType === 'payslip') {
        this.applyState({
          company: '', bizNo: '', ceo: '', empName: '', empDept: '', empRank: '',
          empHireDate: '', empNo: '', empBirth: '', payMonth: '', payDate: this.today(),
          workDaysN: '', workHoursTotal: '', hoursOT: '', hoursNight: '', hoursHoliday: '',
          earnings: this.psEarnDefault(), deductions: this.psDeductDefault(), note: '', sealImg: null,
          // 종류 칸: 숫자는 비우고, 체크(5인 미만·적용 보험)는 지금 고른 그대로 둔다(1일 소정근로시간은 8시간 기본)
          psWage: '', psWeekH: '', psJob: '', psDayH: this.cfg && this.cfg.psKind === 'daily' ? '8' : '',
          psSmall: this.state.psSmall, psInsNp: this.state.psInsNp, psInsHi: this.state.psInsHi, psInsEi: this.state.psInsEi,
        });
        return;
      }
      if (this.docType === 'expense') {
        this.applyState({
          date: this.today(), no: '', dept: '', writer: '', approvers: '담당,팀장,대표',
          items: [{ name: '', spec: '', qty: 1, price: 0 }], note: '', sealImg: null,
          pmType: this.state.pmType || '품의서', pmSubject: '', pmPurpose: '', pmDue: '', pmAttach: '', pmTo: '', pmCoop: '',
          pmBudget: this.state.pmBudget || '', pmBgtItem: '', pmBgtLeft: '',
        });
        return;
      }
      if (this.docType === 'handover') {
        this.applyState({
          hoFrom: '', hoFromDept: '', hoFromPos: '', hoTo: '', hoToDept: '', hoToPos: '',
          hoDate: this.today(), hoPeriod: '', no: '', hoConfirm: '',
          items: [{ name: '', spec: '', qty: 1, price: 0 }], note: '', sealImg: null,
        });
        return;
      }
      if (this.docType === 'contract') {
        if (this.cfg.variant === 'service') {
          this.applyState({
            coName: '', coRegNo: '', coCeo: '', coAddr: '', coTel: '', frName: '', frRegNo: '', frAddr: '', frTel: '',
            scope: '', startDate: '', endDate: '', workplace: '', amount: 0, paySchedule: '', withhold: true, ipNote: '',
            date: this.today(), note: '', sealImg: null,
          });
          return;
        }
        var ek = this.cfg.ecKind || '', blank = {
          bizName: '', bizRegNo: '', bizCeo: '', bizAddr: '', bizTel: '', wName: '', wBirth: '', wAddr: '', wTel: '',
          startDate: '', endDate: '', workplace: '', jobDesc: '', workTime: '', breakTime: '', workDays: '', holiday: '',
          payType: ek === 'part' ? '시급' : ek === 'daily' ? '일급' : '월급', payAmount: 0, bonus: '', allowance: '', wageDate: '', payMethod: '근로자 명의 계좌에 입금',
          insEmploy: true, insInjury: true, insPension: true, insHealth: true, insNote: '',
          date: this.today(), note: '', sealImg: null,
          pHol: '', pOtRate: '', pRestWaive: '', dDayH: '', dWeekH: '', dBr1: '', dBr2: '', dBr3: '', dNeedDays: '', dSite: this.state.dSite || 'build',
        };
        [1, 2, 3, 4, 5, 6].forEach(function (n) { ['pDay', 'pS', 'pE', 'pBs', 'pBe'].forEach(function (k) { blank[k + n] = ''; }); });
        this.applyState(blank);
        return;
      }
      if (this.docType === 'resume') {
        this.applyState({
          name: '', birth: '', tel: '', email: '', addr: '', photo: null,
          edu: [{ period: '', school: '', major: '', status: '' }],
          career: [{ period: '', company: '', role: '', task: '' }],
          etc: '', date: this.today(),
          applyPart: '', availDays: '', availTime: '', availStart: '', availPeriod: '', selfIntro: '',
          acts: [{ period: '', act: '', role: '' }], fiMotive: '', fiStrength: '', fiPromise: '', fiParent: '',
          enName: '', enLoc: '', enTel: '', enLink: '', enSummary: '', enLang: '', enCert: '', enComp: '',
          enExp: [this.enBlank('enExp')], enEdu: [this.enBlank('enEdu')], enEduFirst: this.state.enEduFirst, enRef: this.state.enRef,
        });
        return;
      }
      if (this.docType === 'legal') {
        if (this.cfg.variant === 'mandate') {
          this.applyState({
            agName: '', agId: '', agAddr: '', agTel: '', relation: '', content: '',
            period: '', attach: '', date: this.today(), prName: '', prId: '', prAddr: '', prTel: '', sealImg: null,
            // 종류별 칸(12/01). 계약/등기 구분과 법인 여부는 지금 화면 그대로 둔다
            prCeo: '', prCeoAddr: '', reMode: this.state.reMode, prCorp: this.state.prCorp, reType: '', reAddr: '', reAmount: '', reCounter: '', reRights: '', reAccount: '',
            regCause: '', regPurpose: '', regShare: '', regSub: this.state.regSub, carNo: '', carModel: '', carVin: '', carTasks: '', carFrom: '', carTo: '', office: '', famRel: '', decName: '', decBirth: '', decDate: '', bankName: '', bankAcct: '', inhTasks: '',
          });
        } else if (this.cfg.variant === 'pledge') {
          this.applyState({
            amount: 0, debtReason: '', dueDate: '', repayMethod: '', delayRate: '', body: '', special: '', date: this.today(),
            crName: '', crId: '', crAddr: '', crTel: '', dbName: '', dbId: '', dbAddr: '', dbTel: '', sealImg: null,
          });
        } else if (this.cfg.variant === 'agreement' && this.cfg.agKind === 'divorce') {
          this.applyState({
            lead: '', special: '', date: this.today(),
            prName: '', prId: '', prBirth: '', prAddr: '', prTel: '', agName: '', agId: '', agBirth: '', agAddr: '', agTel: '', sealImg: null,
            dvChild: '', dvP1: '', dvP1To: 'A', dvP1Due: '', dvP2: '', dvP2To: 'A', dvP2Due: '', dvP3: '', dvP3To: 'A', dvP3Due: '', dvP4: '', dvP4To: 'A', dvP4Due: '', dvP5: '', dvP5To: 'A', dvP5Due: '',
            dvSplitAmt: 0, dvSplitPayer: 'A', dvSplitDue: '', dvAliAmt: 0, dvAliPayer: 'A', dvAliPay: 'lump', dvAliDue: '', dvAliCnt: '',
            dvPayMethod: '', dvPen: '', dvPenType: 'nps', dvPenHolder: 'A', dvPenRate: '', dvDelay: '', dvExec: 'on', dvNoInterf: '',
          });
        } else if (this.cfg.variant === 'agreement' && this.cfg.agKind === 'criminal') {
          this.applyState({
            lead: '', special: '', date: this.today(),
            prName: '', prBirth: '', prAddr: '', prTel: '', agName: '', agBirth: '', agAddr: '', agTel: '', sealImg: null,
            crIncDate: '', crPlace: '', crCrime: '', crDesc: '', crCarNo: '', crInsurer: '', crInsNo: '',
            crAmt: 0, crPaid: 'done', crPayDate: '', crPayMethod: '', crInsRel: '', crInsDirect: '',
            crNoPunish: 'on', crCivil: 'on', crReserve: '', crNonPros: '', npTo: this.state.npTo || 'police', npAgency: '', npCaseNo: '',
          });
        } else if (this.cfg.variant === 'agreement') {
          this.applyState({
            content: '', lead: '', special: '', date: this.today(),
            prName: '', prId: '', prAddr: '', prTel: '', agName: '', agId: '', agAddr: '', agTel: '', sealImg: null,
          });
        } else if (this.cfg.variant === 'nonpros') {
          // 제출처·제출 방법은 지금 고른 그대로 둔다(칸 이름·안내가 그 선택에 맞춰져 있음)
          this.applyState({
            npTo: this.state.npTo || 'police', npAgency: '', npDept: '', npCaseNo: '', npCrime: '', npIncident: '',
            vcName: '', vcBirth: '', vcAddr: '', vcTel: '', ofName: '', ofBirth: '', ofAddr: '',
            npReason: 'agree', npBody: '', npDetail: '', npMinor: '', mrName: '', mrRel: '', mrTel: '',
            npSub: this.state.npSub || 'self', sbName: '', sbRel: '', sbBirth: '', npAttach: '', date: this.today(), sealImg: null,
          });
        } else if (this.cfg.variant === 'petition') {
          // 제출처는 지금 고른 그대로 둔다(칸 이름·안내가 그 선택에 맞춰져 있음). 다른 종류에 보관해 둔 본문도 버린다
          this._ptKeep = {};
          this.applyState({
            ptTo: this.state.ptTo || 'court', ptAgency: '', ptDept: '', ptCaseNo: '', ptCrime: '', ptOf: '', ptOfBirth: '',
            ptName: '', ptBirth: '', ptAddr: '', ptTel: '', ptJob: '', ptRel: '', ptRole: '',
            ptP1: '', ptP2: '', ptP3: '', ptP4: '', ptP5: '', ptP6: '', ptClose: '', ptAtt: '', ptAttEtc: '', ptList: '', ptListN: '',
            date: this.today(), sealImg: null,
          });
        } else if (this.cfg.variant === 'complaint') {
          // 내는 곳·증거·관련사건 선택은 다시 고르게 비우고, 대리인은 본인 고소로
          var cpE = { cpAgType: 'none', cpEv: '', cpDup: '', cpRel: '', cpCivil: '', date: this.today(), sealImg: null };
          ['cpTo', 'cpName', 'cpId', 'cpAddr', 'cpJob', 'cpOffice', 'cpTel', 'cpTel2', 'cpEmail', 'cpAgName', 'cpAgTel', 'cxName', 'cxId', 'cxAddr', 'cxJob', 'cxOffice', 'cxTel', 'cxTel2', 'cxEmail', 'cxEtc', 'cpCrime', 'cpFacts', 'cpReason', 'cpWName', 'cpWId', 'cpWAddr', 'cpWJob', 'cpWTel', 'cpWWhat', 'cpD1N', 'cpD1W', 'cpD2N', 'cpD2W', 'cpD3N', 'cpD3W', 'cpD4N', 'cpD4W', 'cpD5N', 'cpD5W', 'cpO1N', 'cpO1W', 'cpO2N', 'cpO2W', 'cpO3N', 'cpO3W', 'cpO4N', 'cpO4W', 'cpO5N', 'cpO5W', 'cpEvEtc', 'cpRelEtc', 'cpEtc'].forEach(function (k) { cpE[k] = ''; });
          [1, 2, 3, 4, 5].forEach(function (i) { cpE['cpD' + i + 'S'] = ''; cpE['cpO' + i + 'S'] = ''; });
          this.applyState(cpE);
        } else if (this.cfg.variant === 'lease') {
          this._lsKeep = null; this._lsCleared = true;   // 묶음별 보관을 버리고, 종류를 바꿔도 예시를 채우지 않게 표시
          // 직거래·중개 선택은 지금 고른 그대로(조항 구성이 그 선택에 맞춰져 있음). 표준 특약은 다시 기본(넣기)으로
          this.applyState({
            lsLlName: '', lsLlId: '', lsLlAddr: '', lsLlTel: '', lsTnName: '', lsTnId: '', lsTnAddr: '', lsTnTel: '', lsAgName: '', lsAgId: '', lsAgAddr: '', lsAddr: '', lsLandType: '', lsLandArea: '', lsBldg: '', lsBldgArea: '', lsPart: '', lsPartArea: '', lsRel: '', lsPrevFrom: '', lsPrevTo: '', lsTaxNote: '', lsSeniorNote: '', lsMidDate: '', lsBalDate: '', lsRentDay: '', lsAcct: '', lsMgVar: '', lsMoveIn: '', lsEnd: '', lsRepairWhat: '', lsRepairByEtc: '', lsRepairFailEtc: '', lsLlBurden: '', lsTnBurden: '', lsSp1Date: '', lsSp5When: '', lsSp5Dur: '', lsSpecial: '', lsDep: 0, lsDown: 0, lsMid: 0, lsRent: 0, lsPrevDep: 0, lsPrevRent: 0, lsMgTotal: 0, lsMg1: 0, lsMg2: 0, lsMg3: 0, lsMg4: 0, lsMg5: 0, lsMg6: 0, lsMg7: 0, lsMg8: 0,
            lsBroker: this.state.lsBroker || 'direct', lsAgSide: 'none', lsType: 'new', lsTax: '', lsSenior: '', lsMgType: 'fixed',
            lsRepair: 'none', lsRepairBy: 'bal', lsRepairFail: 'deduct', lsSp1: 'on', lsSp3: 'on', lsSp3Amt: '', lsSp4: '', lsSp5: '', lsSp6: '',
            lsAnnex1: 'on', lsAnnex2: 'off', lsUse: 'home', lsCost: 'tn', date: this.today(),
            lsFmWhy: '', lsFmAddr: '', lsFmLot: '', lsFmJimok: '', lsFmArea: '', lsFmPart: '', lsFmPartArea: '', lsFmTree: '', lsFmFac: '', lsFmHut: '', lsFmLong: '',
            lsFmPay: 'cash', lsFmRent: 0, lsFmGoods: '', lsFmPayDay: '', lsFmFrom: '', lsFmTo: '',
            lsShBiz: '', lsShRegion: '', lsShVat: '', lsShMgDirect: '', lsShSp1: '', lsShSp2: '', lsShSp3: '', lsShSp4: '',
            lsShMg1: 0, lsShMg2: 0, lsShMg3: 0, lsShMg4: 0, lsShMg5: 0, lsShMg6: 0, lsShMg7: 0, lsShMg8: 0, lsShMg9: 0, lsShMg10: 0, lsShMg11: 0, lsShMg12: 0, lsShMg13: 0, lsShMg14: 0,
            lsSbType: this.state.lsSbType || 'home', lsSbPay: this.state.lsSbPay || 'paid', lsSbPublic: '', lsSbConsent: '', lsSbWhole: '', lsSbAnnex: 'on', lsSbStName: '', lsSbStId: '', lsSbStAddr: '', lsSbStTel: '', lsSbOrigFrom: '', lsSbOrigTo: '', lsSbOrigDep: 0, lsSbOrigRent: 0, lsSbMg: 0,
            lsRnTitle: this.state.lsRnTitle || 'renew', lsRnBld: this.state.lsRnBld || 'home', lsRnWay: this.state.lsRnWay || 'agree', lsRnKeep: 'on',
            lsRnOldDate: '', lsRnOldFrom: '', lsRnOldTo: '', lsRnOldDep: 0, lsRnOldRent: 0, lsRnFrom: '', lsRnTo: '', lsRnDep: 0, lsRnRent: 0, lsRnRentDay: '', lsRnPayDate: '',
          });
        } else if (this.cfg.variant === 'contentproof') {
          this._cpCleared = true; this._cpKeep = {};   // 비운 뒤 종류를 바꿔도 새 종류 예시(층간소음 기록 등)를 채우지 않는다
          this.applyState({
            subject: '', amount: 0, content: '', deadline: '', special: '', lead: '', date: this.today(),
            srName: '', srId: '', srAddr: '', srTel: '', rcName: '', rcId: '', rcAddr: '', rcTel: '', sealImg: null,
            nzType: '', nzLog: [{ d: '', t1: '', t2: '', w: '', n: '' }], nzDone: '', nzDoneNote: '', nzAsk: '', nzAskEtc: '',
            // 12/21 임대차: 고르는 칸(보내는 사람·용건·건물)은 지금 고른 그대로, 적는 칸만 비운다
            lpWho: this.state.lpWho || 'tenant', lpWhat: this.state.lpWhat || 'end', lpType: this.state.lpType || 'home', lpDenyWhy: 'none',
            lpAddr: '', lpStart: '', lpEnd: '', lpDep: 0, lpRent: 0, lpPayDay: '', lpArr: [{ m: '', a: 0 }], lpMove: '', lpBank: '',
          });
        } else if (this.cfg.variant === 'incident') {
          this._wsCleared = true;   // 12/22 진술서 도구: 비운 뒤 무상거주 사실확인서로 가도 예시 확인자를 채우지 않는다
          this._flKeep = null; this._myKeep = null;   // 12/22 지운 뒤 무상거주 사실확인서(12/24 명도확인서)로 가면 보관해 둔 칸이 되살아나지 않게
          this._ybCleared = true; this._ybKeep = null;   // 12/22 사유서 도구: 비운 뒤 연장보육 신청 사유서로 가도 예시 아동·사유를 채우지 않는다
          this._acKeep = null;   // 경위서에서 지웠는데 사고경위서로 가면 보관해 둔 예시 차량·관련자가 되살아나지 않게(12/09 재검증)
          this.applyState({
            dept: '', position: '', name: '', tel: '', addr: '', recipient: '', incDate: '', place: '',
            content: '', cause: '', action: '', pledge: '', attach: '', lead: '', date: this.today(), sealImg: null,
            fcId: '', fcTgtName: '', fcTgtBirth: '', fcPurpose: '', fcAtt: '',
            acType: '', acCar1: '', acCar2: '', acIns: '', acR1: '', acN1: '', acC1: '', acH1: '', acR2: '', acN2: '', acC2: '', acH2: '',
            acR3: '', acN3: '', acC3: '', acH3: '', acDmg: '', acPrev: '', acChk: '', acChkName: '',
            // 12/22 무상거주 사실확인서: 적는 칸과 관계·동의 표시는 비우고, 확인자 구분(소유자·전월세 계약자)은 지금 고른 그대로
            flNo: '', flFrom: '', flTo: '', flRel: '', flRelEtc: '', flCType: this.state.flCType || 'owner', flCName: '', flCBirth: '', flCRel: '', flCTel: '', flReason: '', flAgree: '', flBranch: '',
            // 12/24 명도확인서: 적는 칸은 비우고, 공동 매수인·인도 내용 칸을 켠 것은 지금 그대로
            myCourt: '', myCase: '', myProp: '', myTnName: '', myTnAddr: '', myDay: '', myJoint: this.state.myJoint || '', myB2Name: '', myB2Addr: '', myB2Tel: '', myExtra: this.state.myExtra || '', myKey: '', myLeft: '', myBill: '',
            // 12/22 연장보육 신청 사유서: 적는 칸과 사유 표시는 비우고, 서명 구분(본인·대리)은 지금 고른 그대로
            ybRel: '', ybHome: '', ybC1Name: '', ybC1Birth: '', ybC2Name: '', ybC2Birth: '', ybF: '', ybM: '', ybG: '', ybPj1: '', ybPj2: '', ybPj3: '', ybPj4: '', ybPj5: '', ybPc11: '', ybPc12: '', ybPc15: '',
            ybDue: '', ybNo: '', ybNoDeny: '', ybNoNone: '', ybNoEtc: '', ybWho: this.state.ybWho || 'self', ybAgName: '', ybAgRel: '',
          });
        } else if (this.cfg.variant === 'privacy') {
          var pvE = { pvNotice: '', pvSens: '', pvShare: '', pvAd: '', pvChild: '', pvEx: '', date: '' };
          this.PV_TEXT.forEach(function (k) { pvE[k] = ''; });
          this.applyState(pvE);
          this._pvCleared = true;
        } else if (this.cfg.variant === 'reflection') {
          // 제출처·인정 여부는 지금 고른 그대로 둔다(칸 이름·안내가 그 선택에 맞춰져 있음)
          var rfE = { rfTo: this.state.rfTo || 'court', rfAdmit: this.state.rfAdmit || 'yes', rfAtt: '', rfParent: '', date: this.today(), sealImg: null };
          this.RF_TEXT.forEach(function (k) { rfE[k] = ''; });
          this.applyState(rfE);
          this._rfCleared = true;
        } else if (this.cfg.variant === 'minutes') {
          var mnE = { mnBody: this.state.mnBody || 'board', mnAgN: '1', date: this.today() };
          Object.keys(this.baseSample || {}).concat(Object.keys(this.sampleState || {})).forEach(function (k) { if (/^mn/.test(k) && !(k in mnE)) mnE[k] = ''; });
          this.applyState(mnE);
          this._mnCleared = true; this._mnUser = true; this._mnKeep = {};
        } else if (this.cfg.variant === 'trip') {
          var tpE = { tpName: 'out', tpAbroad: '', tpType: '', tpLead: 'same', tpCall: '', tpOath: '', tpApprove: '', tpBlank: '', tpPh1: null, tpPh2: null, tpPh3: null, tpPh4: null, date: this.today() };
          Object.keys(this.baseSample || {}).concat(Object.keys(this.sampleState || {})).forEach(function (k) { if (/^tp/.test(k) && !(k in tpE)) tpE[k] = ''; });
          this.applyState(tpE);
          this._tpCleared = true; this._tpKeep = {};
          [1, 2, 3, 4].forEach(function (i) { var f = document.getElementById('f-tpPhF' + i); if (f) f.value = ''; });   // 같은 사진을 다시 골라도 들어가게
        } else if (this.cfg.variant === 'parentconsent') {
          var pcE = { pcTwo: '', pcAtt: '', pcUse: '', date: this.today(), sealImg: null };
          Object.keys(this.baseSample || {}).forEach(function (k) { if (/^pc/.test(k) && !(k in pcE)) pcE[k] = ''; });
          this.applyState(pcE);
          this._pcCleared = true; this._pcKeep = {};   // 비운 뒤 종류를 바꿔도 새 종류 예시(사업장·숙소 등)를 채우지 않는다
        } else if (this.cfg.variant === 'travelconsent') {
          this.applyState({
            parentName: '', relation: '', parentAddr: '', parentTel: '', parentPassport: '',
            childName: '', childBirth: '', childPassport: '',
            compName: '', compRelation: '', compTel: '', compPassport: '',
            destination: '', startDate: '', endDate: '', purpose: '', lodging: '',
            content: '', special: '', date: this.today(), sealImg: null,
          });
        } else {
          // 12/18 차용증: 비운 뒤 종류를 바꿔도 새 종류 예시(이자·특약 등)를 채우지 않는다. 금전소비대차 계약서의 고르는 칸(개인·회사, 지급 방법, 저당권, 특약, 대리인)은 지금 고른 그대로
          if (this.cfg.variant === 'loan') { this._lnCleared = true; this._lcKeep = null; }
          var lnE = {
            amount: 0, rate: '', dueDate: '', repayMethod: '', delayRate: '', special: '', body: '', date: this.today(),
            crName: '', crId: '', crAddr: '', crTel: '', dbName: '', dbId: '', dbAddr: '', dbTel: '', sealImg: null,
          };
          // 고르는 칸(갚는 방식·상환일·이자 내는 때·추가 조항)은 지금 고른 그대로 둔다(12/18: 비운 뒤 상환일·이자 칸이 'end'로 보이는데 상태는 빈 값이던 문제)
          ['repayType', 'payDay', 'intPay', 'accel', 'sched', 'hasGuar'].forEach(function (k) { if (this.state[k] !== undefined) lnE[k] = this.state[k]; }, this);
          if (!lnE.payDay) lnE.payDay = 'end'; if (!lnE.intPay) lnE.intPay = 'end';
          if (this.cfg.lcKind) this.LC_KEYS.forEach(function (k) { lnE[k] = /^(lcCrType|lcDbType|lcPay|lcMort|lcSp|lcAgent)$/.test(k) ? (this.state[k] || '') : ''; }, this);
          this.applyState(lnE);
        }
        return;
      }
      if (this.slug === 'statement') { this._stCleared = true; this._stKeep = {}; }
      if (this.slug === 'estimate') { this._esCleared = true; this._esKeep = {}; }   // 12/18 견적서↔공사 견적서도 같다   // 12/17 재검증: 비운 뒤 거래명세서↔납품확인서를 오가도 예시를 다시 채우지 않는다
      this.applyState({
        date: this.today(), no: '', from: '', fromReg: '', fromCeo: '', fromBiz: '', fromTel: '', fromAddr: '',
        to: '', toReg: '', toCeo: '', toTel: '', toAddr: '', validity: '',
        deliveryDate: '', deliveryPlace: '', paymentTerms: '',
        payDue: '', payHolder: '', payAccount: '', prevBalance: '', paidAmount: '',
        items: [{ name: '', spec: '', qty: 1, price: 0 }], vat: '0.1', note: '', sealImg: null,
        depDate: this.cfg.depKind ? this.today() : '', depMethod: '',
        kpOwnName: '', kpOwnBirth: '', kpOwnAddr: '', kpOwnTel: '', kpName: '', kpBirth: '', kpAddr: '', kpTel: '', kpAmt: 0, kpPurpose: '',
        kpRetType: this.state.kpRetType || 'date', kpRetDate: '', kpRetMethod: this.state.kpRetMethod || 'cash', kpRetAcct: '',
        kpTerms: this.state.kpTerms != null ? this.state.kpTerms : 'nouse|return', kpOwnSign: this.state.kpOwnSign || '',
        // 12/23 현금수령증: 글·금액 칸은 비우고, 고르는 칸(제목·명목·받은 방법·나눠 받기·대리인)은 지금 고른 그대로
        crTitle: this.state.crTitle || 'recv', crAmt: 0, crDate: this.cfg.crKind ? this.today() : '', crWhy: this.state.crWhy || '', crWhyEtc: '', crItem: '', crPeriod: '', crGross: 0, crDed: 0,
        crHow: this.state.crHow || 'cash', crCash: 0, crPart: this.state.crPart || '', crTotal: 0, crPrev: 0, crPName: '', crPTel: '', crPAddr: '',
        crName: '', crBirth: '', crTel: '', crAddr: '', crAgent: this.state.crAgent || '', crAgName: '', crAgRel: '',
        // 12/22 기부금 영수증: 글 칸은 비우고, 고르는 칸(개인·법인, 근거법령, 코드, 금전·현물, 지점·모집처, 신청인)은 지금 고른 그대로
        dnDonorType: this.state.dnDonorType || 'person', dnDonor: '', dnDonorId: '', dnDonorAddr: '', dnOrg: '', dnOrgNo: '', dnOrgAddr: '',
        dnLaw: this.state.dnLaw || '405', dnLawEtc: '', dnBranch: this.state.dnBranch || '', dnBrName: '', dnBrNo: '', dnBrAddr: '',
        dnVia: this.state.dnVia || '', dnViaName: '', dnViaNo: '', dnViaAddr: '', dnCode: this.state.dnCode || '41', dnType: this.state.dnType || 'money',
        dnYear: this.state.dnYear || '', dnRecv: '', dnApply: this.state.dnApply || '',
        // 12/17 인수증: 글 칸은 비우고, 고르는 칸(넘겨받은 것·금액 칸·검수 결과·유보 문구·인계자 서명)은 지금 고른 그대로
        tkWhat: this.state.tkWhat || 'goods', tkFromName: '', tkFromTel: '', tkToName: '', tkToDept: '', tkToTel: '', tkPlace: '', tkRef: '',
        tkCarNo: '', tkCarModel: '', tkCarKm: '', tkCarFuel: '', tkPrice: this.state.tkPrice || '', tkCheck: this.state.tkCheck || '', tkIssue: '',
        tkHidden: this.state.tkHidden || '', tkFromSign: this.state.tkFromSign || '',
        // 12/17 납품확인서: 글 칸은 비우고, 고르는 칸(문서 이름·물품/용역·금액 칸·부가세·검수 결과)은 지금 고른 그대로
        nbTitle: this.state.nbTitle || 'confirm', nbWhat: this.state.nbWhat || 'goods', nbToWho: '', nbPlace: '', nbRef: '',
        nbPrice: this.state.nbPrice || '', nbVat: this.state.nbVat || '', nbCheck: this.state.nbCheck || '', nbIssue: '', nbChkDate: '',
        // 12/18 공사 견적서: 글 칸은 비우고, 고르는 칸(자재비·인건비 나눠 적기·하자 보수·포함되지 않은 것)은 지금 고른 그대로
        ciName: '', ciPlace: '', ciStart: '', ciEnd: '', ciLic: '', ciOver: '', ciProfit: '', ciPay1: '', ciPay1When: '', ciPay2: '', ciPay2When: '', ciPay3: '', ciPay3When: '', ciAcct: '',
        ciSplit: this.state.ciSplit || '', ciWarr: this.state.ciWarr || '', ciExcl: this.state.ciExcl || '',
      });
    },

    // ----- 반복 사용: 내 회사 정보 + 문서번호 (localStorage, 이 브라우저에만 저장) -----
    PROFILE_KEY: 'formda_profile_v1',
    SEAL_KEY: 'formda_seal_v1',
    PROFILE_FIELDS: ['from', 'fromReg', 'fromCeo', 'fromBiz', 'fromTel', 'fromAddr'],
    store: function (k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    remove: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    fetch: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    loadProfileRaw: function () { try { return JSON.parse(this.fetch(this.PROFILE_KEY) || 'null'); } catch (e) { return null; } },

    saveProfile: function () {
      if (F.track) F.track('save_profile', { doc_type: this.slug || this.docType });
      var s = this.state, p = {};
      this.PROFILE_FIELDS.forEach(function (k) { p[k] = s[k] || ''; });
      // 12/17 재검증: 납품확인서에는 업태/종목 칸이 없다. 그 화면에서 저장하면 전에 저장한 업태를 지우지 않고 그대로 둔다
      if (this.cfg && this.cfg.nbKind && !s.fromBiz) { var op = this.loadProfileRaw(); p.fromBiz = (op && op.fromBiz) || ''; }
      // 12/18 공사 견적서의 건설업 등록번호도 저장한다. 다른 문서 화면에서 저장하면 전에 저장한 등록번호를 그대로 둔다
      var opc = this.loadProfileRaw(); p.ciLic = this.cfg && this.cfg.ciKind ? (s.ciLic || '') : ((opc && opc.ciLic) || '');
      var textOk = this.store(this.PROFILE_KEY, JSON.stringify(p));
      // 도장 이미지는 용량이 커 쿼터를 초과할 수 있으므로 별도 키에 저장한다.
      // 이미지 저장이 실패해도 텍스트 회사정보 저장은 유지되도록 분리.
      var sealOk = true;
      if (s.sealImg) sealOk = this.store(this.SEAL_KEY, s.sealImg);
      else this.remove(this.SEAL_KEY);
      if (textOk && sealOk) this.flashProfile('내 회사 정보를 저장했어요');
      else if (textOk) this.flashProfile('회사 정보는 저장했어요 (도장 이미지는 용량이 커 저장하지 못했어요)');
      else this.flashProfile('저장에 실패했어요');
      this.updateProfileBar();
    },
    applyProfile: function (p) {
      var self = this;
      this.PROFILE_FIELDS.forEach(function (k) { if (p[k] != null) { self.state[k] = p[k]; self.setVal(k, p[k]); } });
      if (this.cfg && this.cfg.ciKind && p.ciLic) { this.state.ciLic = p.ciLic; this.setVal('ciLic', p.ciLic); }
      // 도장은 별도 키에서(구버전 프로필의 p.sealImg도 하위호환으로 수용)
      var seal = this.fetch(this.SEAL_KEY) || p.sealImg;
      if (seal) {
        this.state.sealImg = seal;
        var nm = document.getElementById('sealName'); if (nm) nm.textContent = '저장된 도장 적용됨';
      }
      this.renderDoc();
    },
    loadProfile: function () { var p = this.loadProfileRaw(); if (p) { this.applyProfile(p); this.flashProfile('저장된 정보를 불러왔어요'); } },
    clearProfile: function () { this.remove(this.PROFILE_KEY); this.remove(this.SEAL_KEY); this.flashProfile('저장된 정보를 지웠어요'); this.updateProfileBar(); },
    flashProfile: function (msg) {
      var el = document.getElementById('profileStatus'); if (!el) return;
      el.textContent = msg; clearTimeout(this._pf);
      this._pf = setTimeout(function () { el.textContent = ''; }, 2600);
    },
    updateProfileBar: function () {
      var has = !!this.loadProfileRaw();
      var load = document.getElementById('profileLoadBtn'), clr = document.getElementById('profileClearBtn');
      if (load) load.style.display = has ? '' : 'none';
      if (clr) clr.style.display = has ? '' : 'none';
    },
    docnoKey: function () { return 'formda_docno_' + this.slug + (this.cfg && this.cfg.nbKind ? '_delivery' : this.cfg && this.cfg.ciKind ? '_construction' : ''); },   // 12/17 납품확인서 번호는 거래명세서와 따로 잇는다
    nextDocNo: function (s) { return String(s).replace(/(\d+)(\D*)$/, function (_, d, tail) { return String(Number(d) + 1).padStart(d.length, '0') + tail; }); },
    applyNextDocNo: function () {
      if (this.cfg && (this.cfg.kpKind || this.cfg.crKind || this.cfg.tkKind || this.cfg.dnKind)) return;   // 12/22 기부금 영수증 일련번호는 단체가 직접 매긴다(영수증 번호와 섞지 않음). 현금보관증·인수증은 번호를 쓰지 않는다(영수증·입금표 번호를 이어 붙이지 않음)
      var last = this.fetch(this.docnoKey());
      // 저장된 번호가 'YYYY-'로 시작하는데 올해가 아니면(해가 바뀜, 또는 예전 예시 '2027-001'을 저장) 이어 붙이지 않고 예시 번호(올해-001)를 쓴다
      var ly = /^(\d{4})-/.exec(String(last || ''));
      if (ly && Number(ly[1]) !== new Date().getFullYear()) return;
      if (last) { var nx = this.nextDocNo(last); this.state.no = nx; this.setVal('no', nx); this.renderDoc(); }
    },
    recordDocNo: function () { if (this.state.no) this.store(this.docnoKey(), this.state.no); },

    setVal: function (id, v) {
      var el = document.getElementById('f-' + id);
      if (el != null && v != null) el.value = v;
    },

    setMoney: function (id, v) {
      var el = document.getElementById('f-' + id);
      if (el) el.value = v ? Number(v).toLocaleString('ko-KR') : '';
    },

    setCheck: function (id, v) {
      var el = document.getElementById('f-' + id);
      if (el) el.checked = !!v;
    },
    onCheck: function (key, checked) { this.markInput(); this.state[key] = !!checked; this.renderDoc(); },

    // 버튼으로 칸 값 고르기(재직증명서 용도·위촉 계약 형태). 같은 버튼을 다시 누르면 비운다(계약 형태만)
    // 12/24 큐넷 제출용 경력증명서: 경력 줄 늘이기·줄이기(1~9줄). 뺀 줄의 값은 비운다
    qnRows: function (d) {
      this.markInput();
      var n = Math.max(1, Math.min(9, (parseInt(this.state.qnN, 10) || 1) + d));
      if (d < 0 && n < (parseInt(this.state.qnN, 10) || 1)) { var j = n + 1; ['F', 'T', 'D', 'W'].forEach(function (x) { this.state['qn' + x + j] = ''; this.setVal('qn' + x + j, ''); }, this); }
      this.state.qnN = String(n); this.renderDoc(); this.qnSync();
    },
    // 줄 보이기, 줄마다 "N년 M개월", 종료일이 시작일보다 앞이거나 시작일만·종료일만 있으면 경고
    qnSync: function () {
      if (!this.cfg || !this.cfg.qnKind || !document.getElementById('qnRow1')) return;
      var st = this.state, n = Math.max(1, Math.min(9, parseInt(st.qnN, 10) || 1)), iso = function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(String(x || '')); }, bad = [], half = [];
      for (var i = 1; i <= 9; i++) {
        var r = document.getElementById('qnRow' + i); if (r) r.style.display = i <= n ? '' : 'none';
        var f = st['qnF' + i], t = st['qnT' + i], sp = document.getElementById('qnSpan' + i), txt = '';
        if (i <= n && iso(f) && iso(t)) { if (t < f) bad.push(i); else txt = this.qnSpanText(f, t); }
        else if (i <= n && (iso(f) !== iso(t))) half.push(i);
        if (sp) sp.textContent = txt ? '· ' + txt : '';
      }
      var a = document.getElementById('qnAdd'), dl = document.getElementById('qnDel');
      if (a) a.style.display = n >= 9 ? 'none' : ''; if (dl) dl.style.display = n <= 1 ? 'none' : '';
      var w = document.getElementById('qnWarn'), msg = [];
      if (bad.length) msg.push('경력 ' + bad.join(', ') + '번 줄은 종료일이 시작일보다 앞입니다. 날짜를 확인해 주세요.');
      if (half.length) msg.push('경력 ' + half.join(', ') + '번 줄은 시작일과 종료일 중 하나만 있어 "년 개월"이 비어 있습니다.');
      if (iso(st.date) && st.qnF1 && iso(st.qnF1) && st.date < st.qnF1) msg.push('증명일이 첫 재직 시작일보다 앞입니다.');
      if (w) { w.innerHTML = msg.join('<br>'); w.style.display = msg.length ? '' : 'none'; }
    },
    // 문서와 같은 근속 계산(첫날 포함)
    qnSpanText: function (from, to) {
      var f = from.split('-'), t0 = to.split('-'), nd = new Date(+t0[0], +t0[1] - 1, +t0[2] + 1), t = [nd.getFullYear(), nd.getMonth() + 1, nd.getDate()];
      var m = (t[0] - +f[0]) * 12 + (t[1] - +f[1]) - (t[2] < +f[2] ? 1 : 0); if (m < 0) return '';
      var y = Math.floor(m / 12), r = m % 12;
      return (y ? y + '년' : '') + (y && r ? ' ' : '') + (r ? r + '개월' : '') || '1개월 미만';
    },
    // 12/24 명도확인서: 명도일이 작성일보다 뒤면(아직 안 넘겨받았는데 쓰는 경우) 경고
    myWarn: function () {
      var w = document.getElementById('myDayWarn'), st = this.state; if (!w) return;
      w.style.display = /^\d{4}-\d{2}-\d{2}$/.test(String(st.myDay || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(st.date || '')) && st.myDay > st.date ? '' : 'none';
    },
    pickVal: function (id, v) {
      this.markInput();
      if (this._reqWarned) for (var rq in this._reqWarned) { if (rq.split('|').indexOf(id) >= 0) { delete this._reqWarned[rq]; var rqe = document.getElementById('f-' + rq.split('|')[0]); if (rqe) rqe.classList.remove('need'); } }   // 칩으로 필수 칸(고소장 죄명 등)을 채우면 빨간 표시를 지운다
      if ((id === 'contractType' || id === 'rsAck' || id === 'hcReason' || id === 'noPayAfter' || id === 'prCorp' || id === 'regSub' || id === 'mdOff' || id === 'nhis' || id === 'empTypeEn' || id === 'dvChild' || id === 'dvExec' || id === 'dvNoInterf' || id === 'dvPen' || id === 'npMinor' || id === 'crNoPunish' || id === 'crCivil' || id === 'crReserve' || id === 'crInsDirect' || id === 'crNonPros' || id === 'crInsRel' || id === 'pRestWaive' || id === 'pmBudget' || id === 'ptList' || id === 'depMethod' || id === 'kpOwnSign' || id === 'flRel' || id === 'flAgree' || id === 'myJoint' || id === 'myExtra' || id === 'dnBranch' || id === 'dnVia' || id === 'dnApply' || id === 'tkPrice' || id === 'tkCheck' || id === 'nbPrice' || id === 'nbVat' || id === 'lcMort' || id === 'lcAgent' || id === 'ciSplit' || id === 'tkHidden' || id === 'tkFromSign' || id === 'fiParent' || id === 'acType' || id === 'acChk' || id === 'cpCivil' || id === 'lsFmLong' || id === 'pcTwo' || id === 'pcAtt' || id === 'pcUse' || id === 'tpAbroad' || id === 'tpType' || id === 'tpCall' || id === 'tpOath' || id === 'tpApprove' || id === 'tpBlank' || id === 'rfParent' || id === 'cmSign' || id === 'cmAtt' || id === 'cmPick' || id === 'crPart' || id === 'crAgent' || id === 'lsRnKeep' || id === 'pvNotice' || id === 'pvSens' || id === 'pvShare' || id === 'pvAd' || id === 'pvChild' || /^cp[DO][1-5]S$/.test(id) || /^mnA[1-5]S$/.test(id)) && this.state[id] === v) v = '';   // 다시 누르면 해제
      if (id === 'lcCrType' || id === 'lcDbType') this.lcTypeSample(id, v);
      if (id === 'pvEx') { this.pvPreset(v); return; }   // 12/21 개인정보 동의서 상황 예시
      if (this.cfg && this.cfg.variant === 'privacy') (this._pvTouched || (this._pvTouched = {}))[id] = 1;
      var prev = this.state[id], ov0 = this.overflowPages();
      this.state[id] = v; this.setVal(id, v); this.renderDoc();
      // 버튼으로 칸·확인란을 넣다가 한 장을 넘기면 되돌린다(입력칸의 onField와 같은 규칙). 이미 넘친 상태에서 줄이는 선택은 허용
      if (this.overflowing() && this.overflowGrew(ov0)) {
        this.state[id] = prev; this.setVal(id, prev == null ? '' : prev); this.renderDoc();
        this.toast(this.cfg && this.cfg.variant === 'resignation' ? '문서 한 장 분량을 넘어 넣을 수 없어요. 인수인계나 합의 사항을 줄이면 넣을 수 있어요.' : '문서 한 장 분량을 넘어 바꿀 수 없어요. 다른 칸을 줄이면 바꿀 수 있어요.');
      }
      this.syncPick();
      // 12/22 퇴직확인서: 퇴사증명서를 고르면 확인 문구 끝을 "증명합니다"로, 다른 제목은 "확인합니다"로(문구 끝이 이 형태일 때만)
      if (id === 'rtTitle') this.rtVerbFix();
      // 12/22 기부금 영수증: 금전(연월일·금액) ↔ 현물(품명·수량·단가). 현물→금전은 금액(수량×단가)을 그대로 금액 칸에, 금전→현물은 수량 1·단가=금액으로
      if (id === 'dnType' && this.state.dnType !== prev) {
        var dnG = this.state.dnType === 'goods';
        (this.state.items || []).forEach(function (it) { if (!dnG) it.price = (Number(it.qty) || 0) * (Number(it.price) || 0) || 0; it.qty = 1; });
        this.renderDoc(); this.drawRows();
      }
      // 12/22 무상거주 사실확인서: 친척 괄호(외삼촌)가 기타 괄호로 옮겨 가지 않게, 전월세 계약자면 건물주 동의 표시는 건물주가 따로 하므로 지운다
      if (id === 'flRel' && this.state.flRel !== prev && this.state.flRelEtc) { this.state.flRelEtc = ''; this.setVal('flRelEtc', ''); this.renderDoc(); }
      if (id === 'flCType' && v === 'tenant' && prev !== 'tenant' && this.state.flAgree) { this.state.flAgree = ''; this.renderDoc(); this.syncPick(); }
      // 기부자 개인↔법인: 41(종교단체 기부금)은 개인 전용 코드라 법인이면 40(일반기부금)으로, 다시 개인이면 41로
      if (id === 'dnDonorType' && this.state.dnDonorType !== prev) {
        if (this.state.dnDonorType === 'corp' && this.state.dnCode === '41') { this.state.dnCode = '40'; this.setVal('dnCode', '40'); this.renderDoc(); }
        else if (this.state.dnDonorType !== 'corp' && this.state.dnCode === '40' && this.state.dnLaw === '405') { this.state.dnCode = '41'; this.setVal('dnCode', '41'); this.renderDoc(); }
        // 기부자 칸이 예시 그대로면 법인용 예시로 바꾸고, 돌아오면 개인 예시로(직접 쓴 값은 그대로 둔다). 주민등록번호가 사업자등록번호 자리에 남지 않게
        var dex = this.sampleState || {}, dco = this.state.dnDonorType === 'corp', CP = { dnDonor: '폼다 주식회사', dnDonorId: '123-81-12345', dnDonorAddr: '서울시 ○○구 ○○로 200, 5층' };
        ['dnDonor', 'dnDonorId', 'dnDonorAddr'].forEach(function (k) {
          var from = dco ? dex[k] : CP[k], to = dco ? CP[k] : dex[k];
          if (from != null && to != null && this.state[k] === from) { this.state[k] = to; this.setVal(k, to); }
        }, this);
        this.renderDoc();
      }
      if (id === 'prCorp' && this.state.prCorp !== prev) {
        // 주민번호↔법인등록번호, 관계↔소속은 뜻이 달라 비운다. 이름·첨부가 예시 그대로면 법인용 예시로 바꾼다
        var ex = this.sampleState || {}, on = this.state.prCorp === 'on';
        this.state.prId = ''; this.state.relation = '';
        if (on && (this.state.prName === ex.prName || !this.state.prName)) { this.state.prName = '폼다 주식회사'; this.state.prCeo = this.state.prCeo || '김폼다'; }
        if (!on && this.state.prName === '폼다 주식회사') { this.state.prName = ex.prName || ''; this.state.prCeo = ''; }
        var at = String(this.state.attach || '');
        if (on && at && at === String(ex.attach || '')) this.state.attach = '법인인감증명서 1부';
        if (!on && at === '법인인감증명서 1부') this.state.attach = ex.attach || '';
      }
      if (id === 'prCorp' || id === 'reMode') this.applyState(this.state);   // 입력칸 구성이 바뀌는 선택(위임장)
      // 12/17 납품확인서: 물품·용역을 바꾸면 품목이 예시 그대로일 때만 새 예시로(장소·계약도 예시 그대로면 함께), 단가 칸을 켜고 끄면 표를 다시 그린다
      if (this.cfg && this.cfg.nbKind && (id === 'nbWhat' || id === 'nbPrice') && this.state[id] !== prev) {
        if (id === 'nbWhat') {
          var nex = this.cfg.nbEx || {}, nCur = JSON.stringify((this.state.items || []).map(function (r) { return [r.name || '', r.spec || '', Number(r.qty) || 0, r.unit || '', Number(r.price) || 0]; }));
          var nIsEx = Object.keys(nex).some(function (g) { return JSON.stringify(nex[g].map(function (r) { return [r.name, r.spec, r.qty, r.unit, r.price || 0]; })) === nCur; });
          var nov = this.overflowPages(), nKeep = JSON.parse(JSON.stringify(this.state));
          if (nIsEx && nex[this.state.nbWhat]) {
            this.state.items = JSON.parse(JSON.stringify(nex[this.state.nbWhat]));
            var nxf = this.cfg.nbExF || {}, nnow = new Date(), nst = this.state;
            ['nbPlace', 'nbRef'].forEach(function (f) {
              var exV = Object.keys(nxf).map(function (g) { return F.calc.sampleText(nxf[g][f] || '', nnow); });
              if (nxf[nst.nbWhat] && exV.indexOf(String(nst[f] || '')) >= 0) { nst[f] = F.calc.sampleText(nxf[nst.nbWhat][f] || '', nnow); this.setVal(f, nst[f]); }
            }, this);
          }
          this.renderDoc();
          if (this.overflowing() && this.overflowGrew(nov)) { this.state = nKeep; this.applyState(nKeep); }
        }
        this.drawRows();
      }
      // 12/21 임대차: 유의사항·계좌가 예시 그대로면 보내는 사람·용건에 맞는 예시로 바꾼다
      // 12/21 임대차 내용증명: 보내는 사람을 바꾸면 용건을 그쪽 첫 칸으로, 발신인·수신인이 예시 그대로면 서로 바꾼다
      if (this.cfg && this.cfg.lpKind && id === 'lpWho' && this.state.lpWho !== prev) {
        var lpS = this.state, lpEx = this.sampleState || {}, lpW = F.docRender.LP_WHAT[lpS.lpWho === 'landlord' ? 'landlord' : 'tenant'].map(function (x) { return x[0]; });
        if (lpW.indexOf(lpS.lpWhat) < 0) lpS.lpWhat = lpW[0];
        var lpF = ['Name', 'Id', 'Addr', 'Tel'], lpExA = lpF.every(function (f) { return (lpS['sr' + f] || '') === (lpEx['sr' + f] || '') && (lpS['rc' + f] || '') === (lpEx['rc' + f] || ''); });
        var lpExB = lpF.every(function (f) { return (lpS['sr' + f] || '') === (lpEx['rc' + f] || '') && (lpS['rc' + f] || '') === (lpEx['sr' + f] || ''); });
        if ((lpExA || lpExB) && lpEx.srName) lpF.forEach(function (f) { var t = lpS['sr' + f]; lpS['sr' + f] = lpS['rc' + f]; lpS['rc' + f] = t; this.setVal('sr' + f, lpS['sr' + f] || ''); this.setVal('rc' + f, lpS['rc' + f] || ''); }, this);
        var lpOv = this.overflowPages(); this.renderDoc(); this.syncPick();
        if (this.overflowing() && this.overflowGrew(lpOv)) this.toast('이 통지로 바꾸면 한 장을 넘어요. 긴 칸을 줄여 주세요.');
      }
      // 12/21 임대차: 유의사항·계좌가 예시 그대로면 보내는 사람·용건에 맞는 예시로 바꾼다
      if (this.cfg && this.cfg.lpKind && (id === 'lpWho' || id === 'lpWhat') && this.state[id] !== prev) { this.lpSampleFix(this.state); this.renderDoc(); this.syncPick(); }
      if (this.cfg && this.cfg.ciKind && id === 'ciSplit' && this.state[id] !== prev) {
        // 나눠 적던 금액을 잃지 않게: 끄면 자재비+인건비를 단가로, 켜면 단가만 있던 줄은 자재비로 옮겨 합계가 그대로 남는다
        var on = this.state.ciSplit === 'on';
        (this.state.items || []).forEach(function (it) {
          var m = Number(it.mat) || 0, l = Number(it.lab) || 0, pr = Number(it.price) || 0;
          if (!on && (m || l)) it.price = m + l;
          // 꺼 둔 동안 단가를 고쳤으면 인건비는 두고 차액을 자재비로(인건비보다 작아지면 전부 자재비로)
          if (on && pr !== m + l) { if (!pr) { it.mat = 0; it.lab = 0; } else if (pr >= l) it.mat = pr - l; else { it.mat = pr; it.lab = 0; } }
        });
        this.drawRows(); this.renderDoc();
      }   // 12/18 공사 견적서: 자재비·인건비 칸을 켜고 끄면 입력 표를 다시 그린다
      // 12/17 인수증: 넘겨받은 것을 바꾸면 품목이 다른 종류의 예시 그대로일 때만 새 종류 예시로 바꾸고, 표 머리를 다시 그린다. 단가 칸을 켜고 끄면 표를 다시 그린다
      if (this.cfg && this.cfg.tkKind && (id === 'tkWhat' || id === 'tkPrice') && this.state[id] !== prev) {
        if (id === 'tkWhat') {
          var tex = this.cfg.tkEx || {}, curIt = JSON.stringify((this.state.items || []).map(function (r) { return [r.name || '', r.spec || '', Number(r.qty) || 0, r.unit || '', Number(r.price) || 0]; }));
          var isEx = Object.keys(tex).some(function (g) { return JSON.stringify(tex[g].map(function (r) { return [r.name, r.spec, r.qty, r.unit, r.price || 0]; })) === curIt; });   // 단가를 적었으면 예시가 아니다
          var ov1 = this.overflowPages(), keepSt = JSON.parse(JSON.stringify(this.state));
          if (isEx && tex[this.state.tkWhat]) this.state.items = JSON.parse(JSON.stringify(tex[this.state.tkWhat]));
          // 넘긴 쪽·장소·관련 계약도 어느 종류의 예시 그대로면 새 종류 예시로(차량 인수증에 "사무용품 주문"이 남지 않게)
          var txf = this.cfg.tkExF || {}, now = new Date(), stx = this.state;
          ['tkFromName', 'tkPlace', 'tkRef'].forEach(function (f) {
            var exV = Object.keys(txf).map(function (g) { return F.calc.sampleText(txf[g][f] || '', now); });
            if (isEx && txf[stx.tkWhat] && exV.indexOf(String(stx[f] || '')) >= 0) {   // 품목을 고쳤으면 넘긴 쪽·장소·계약도 그대로(물품 품목에 서류 예시가 섞이지 않게)
              stx[f] = F.calc.sampleText(txf[stx.tkWhat][f] || '', now); this.setVal(f, stx[f]); }
          }, this);
          this.renderDoc();
          if (this.overflowing() && this.overflowGrew(ov1)) { this.state = keepSt; this.applyState(keepSt); }
        }
        this.drawRows();
      }
      // 합의서 형사 종류: 처벌불원서 별지를 붙이면 합의서의 처벌불원 조항도 켠다(별지만 있고 조항이 없으면 서로 어긋남)
      if (id === 'crNonPros' && this.state.crNonPros === 'on' && this.state.crNoPunish !== 'on') { this.state.crNoPunish = 'on'; this.renderDoc(); this.syncPick(); this.toast('처벌불원서를 붙여서 합의서의 처벌불원 조항도 켰어요.'); }
      // 처벌불원서: 제출처(경찰서·공소청·법원)를 바꿨는데 기관 이름이 이전 단계 것이면 기관·부서·번호를 비운다
      // (그대로 두면 "○○경찰서 귀중", 법원 사건번호가 "접수번호"로 찍히는 등 어긋난 문서가 된다)
      // 탄원서: 제출처를 바꿨는데 기관 이름이 이전 단계 것이면 기관·담당·번호를 비운다
      if (id === 'ptTo') this._ptToPicked = true;   // 종류를 바꿔도 사용자가 고른 단계는 유지(setKind)
      // 관계 칸이 예시 그대로면 호칭(피고인·피의자)도 단계에 맞춘다
      if (id === 'ptTo' && /^(피의자|피고인)/.test(String(this.state.ptRel || ''))) {
        var ofw2 = this.state.ptTo === 'court' ? '피고인' : '피의자', nr = this.state.ptRel.replace(/^(피의자|피고인)/, ofw2);
        if (nr !== this.state.ptRel) { this.state.ptRel = nr; this.setVal('ptRel', nr); this.renderDoc(); }
      }
      if (id === 'ptTo' && this.state.ptTo !== prev && prev) {
        var PT_AG = { police: /(경찰서|지구대|파출소)$/, spo: /(공소청|지청)$/, court: /(법원|지원|지법)$/ }, pav = String(this.state.ptAgency || '').trim();
        if (pav && PT_AG[this.state.ptTo] && !PT_AG[this.state.ptTo].test(pav)) {
          this.state.ptAgency = ''; this.state.ptDept = ''; this.state.ptCaseNo = '';
          this.applyState(this.state);
          this.toast('내는 곳이 바뀌어 기관 이름·담당·번호 칸을 비웠어요. 새로 적어 주세요.');
        }
      }
      // 12/18 반성문: 제출처를 바꿨을 때 기관 이름이 다른 단계 기관이면 기관·담당·번호를 비운다.
      // 기관 칸이 비어 있으면 예시 그대로인 담당·번호만 비운다(법원 예시 재판부·사건번호가 경찰 문서에 섞이지 않게)
      if (id === 'rfTo' && this.state.rfTo !== prev && prev) {
        var rak = F.docRender.rfAgKind(this.state.rfAgency), rex = this.sampleState || {};
        if (rak && rak !== this.state.rfTo) {
          this.state.rfAgency = ''; this.state.rfDept = ''; this.state.rfCaseNo = '';
          this.applyState(this.state);
          this.toast('내는 곳이 바뀌어 기관 이름·담당·번호 칸을 비웠어요. 새로 적어 주세요.');
        } else if (this.state.rfTo !== rex.rfTo) {
          // 기관 칸이 비었거나 새 단계와 맞는(또는 판정 못 한) 이름이면, 예시 그대로인 담당·번호만 비운다(법원 예시 재판부·사건번호가 경찰 문서에 남지 않게)
          var rch = false;
          ['rfDept', 'rfCaseNo'].forEach(function (k) { if (this.state[k] && this.state[k] === rex[k]) { this.state[k] = ''; rch = true; } }, this);
          if (rch) this.applyState(this.state);
        }
      }
      if (id === 'npTo' && this.state.npTo !== prev && prev) {
        var NP_AG = { police: /(경찰서|지구대|파출소)$/, spo: /(공소청|지청)$/, court: /(법원|지원|지법)$/ }, agv = String(this.state.npAgency || '').trim();
        if (agv && NP_AG[this.state.npTo] && !NP_AG[this.state.npTo].test(agv)) {
          this.state.npAgency = ''; this.state.npDept = ''; this.state.npCaseNo = '';
          this.applyState(this.state);
          this.toast('내는 곳이 바뀌어 기관 이름·부서·번호 칸을 비웠어요. 새로 적어 주세요.');
        }
      }
    },
    // 영문 재직증명서: 한글 이름·대표자·회사 주소를 로마자로(텍스트 도구 엔진을 그때 불러온다). 이미 적은 영문 칸도 덮어쓴다
    empRomanize: function () {
      var self = this;
      var run = function () {
        var T = window.FormdaText; if (!T) { self.toast('영문 변환을 불러오지 못했어요. 직접 입력해 주세요.'); return; }
        var nm = function (v) {
          v = String(v || '').replace(/\s+/g, ''); if (!/^[가-힣]{2,5}$/.test(v)) return '';
          var two = { '남궁': 'NAMGOONG', '황보': 'HWANGBO', '제갈': 'JEGAL', '선우': 'SUNWOO', '독고': 'DOKGO', '사공': 'SAGONG' }, sur, given;
          if (two[v.slice(0, 2)] && v.length >= 3) { sur = two[v.slice(0, 2)]; given = v.slice(2); } else { sur = T.surname(v[0]).main.toUpperCase(); given = v.slice(1); }
          return sur + ' ' + T.romanizeWord(given).toUpperCase();
        };
        var st = self.state, done = [];
        var n1 = nm(st.name); if (n1) { st.nameEn = n1; done.push('이름'); }
        var n2 = nm(st.orgCeo); if (n2) { st.signName = n2.split(' ').map(function (w) { return w.charAt(0) + w.slice(1).toLowerCase(); }).reverse().join(' '); done.push('서명자'); }   // 서명자는 이름 성 순서(예: Formda Kim)
        if (/[가-힣]/.test(st.orgAddr || '')) { var a = T.romanizeAddress(st.orgAddr); if (a) { st.orgAddrEn = a + (/Korea/.test(a) ? '' : ', Republic of Korea'); done.push('회사 주소'); } }
        self.markInput(); self.applyState(st);
        var miss = n1 ? '' : ' 이름은 한글 2~5자일 때만 바꿀 수 있어 그대로 두었어요.';
        self.toast(done.length ? '채웠어요: ' + done.join(', ') + '. 여권·회사 영문 표기와 다르면 고쳐 주세요. 회사 영문명은 직접 적어 주세요.' + miss : '바꿀 한글 이름·주소가 없어요. 재직증명서 종류에서 먼저 적거나 직접 입력해 주세요.');
      };
      if (window.FormdaText) return run();
      var sc = document.createElement('script'); sc.src = '/engine/text-engine.js'; sc.onload = run; sc.onerror = run; document.head.appendChild(sc);
    },
    // 여러 개 고르는 버튼(위임장 맡길 권한·자동차 업무): 값은 '|'로 잇는다
    pickMulti: function (id, v) {
      this.markInput();
      var cur = String(this.state[id] || '').split('|').filter(Boolean), k = cur.indexOf(v), prev = this.state[id], ov0 = this.overflowPages();
      if (k >= 0) cur.splice(k, 1); else cur.push(v);
      this.state[id] = cur.join('|'); this.renderDoc();
      if (this.overflowing() && this.overflowGrew(ov0)) { this.state[id] = prev; this.renderDoc(); this.toast('문서 한 장 분량을 넘어 더 넣을 수 없어요.'); }
      this.syncPick();
    },
    // 문서가 A4를 넘친 높이(px, 넘치지 않으면 0 이하). 여러 장이면 가장 많이 넘친 장
    overflowAmount: function () { var a = this.overflowPages(); return a.length ? Math.max.apply(null, a) : 0; },
    // 장별로 넘친 높이 배열
    overflowPages: function () {
      var pg = document.querySelector('#doc .doc-page'); if (!pg) return [];
      // 모바일 입력 탭에서는 미리보기가 숨겨져 높이가 늘 같게 재졌다(12/09 재검증: 행 추가 되돌림이 안 들음) → overflowing과 같이 잠깐 띄워 잰다
      var pv = document.querySelector('.pane-preview.hide');
      if (pv) pv.classList.add('export-render');
      try {
        var pgs = document.querySelectorAll('#doc .doc-page'), out = [];
        for (var k = 0; k < pgs.length; k++) { var pb = parseFloat(getComputedStyle(pgs[k]).paddingBottom) || 0; out.push(pgs[k].scrollHeight - pb - pgs[k].clientHeight); }
        return out;
      } finally { if (pv) pv.classList.remove('export-render'); }
    },
    // 입력 전에 잰 장별 넘침(b)보다 더 넘쳤는지. 한 장짜리는 예전 규칙 그대로(넘침량이 늘면).
    // 여러 장(임대차계약서·차용증)은 넘친 장이 그 장의 이전 값보다 커질 때만: 다른 장이 넘쳐 있어도 이 장이 가려지지 않게(12/09 재검증)
    overflowGrew: function (b) {
      var a = this.overflowPages();
      if (a.length <= 1 && (b || []).length <= 1) return (a[0] == null ? 0 : a[0]) > ((b || [])[0] == null ? 0 : b[0]);
      for (var i = 0; i < a.length; i++) { var p0 = b && b[i] != null ? b[i] : -Infinity; if (a[i] > 2 && a[i] > p0) return true; }
      return false;
    },
    // 12/16 회의록: 안건 수만큼 칸 보이기, 회의 종류별 이름표·서명자 안내, 출석·표결 숫자 경고, 서명자 수 경고
    syncMinutes: function (st) {
      var $ = function (id) { return document.getElementById(id); }, show = function (id, on) { var e = $(id); if (e) e.style.display = on ? '' : 'none'; };
      var txt = function (id, t) { var e = $(id); if (e) e.textContent = t; }, wl = function (id, m) { var e = $(id); if (e) { e.textContent = m; e.style.display = m ? '' : 'none'; } };
      var R = F.docRender, n = Number(st.mnAgN) >= 1 && Number(st.mnAgN) <= 5 ? Number(st.mnAgN) : 1, res = this.cfg.mnKind === 'resolution';
      for (var i = 1; i <= 5; i++) show('mnAg' + i, i <= n);
      wl('mnTimeWarn', /^\d{1,2}:\d{2}$/.test(st.mnStart || '') && /^\d{1,2}:\d{2}$/.test(st.mnEnd || '') && st.mnEnd.padStart(5, '0') < st.mnStart.padStart(5, '0') ? '끝난 시각이 시작 시각보다 앞입니다. 시각을 확인하세요.' : '');
      if (!res) {
        var na = R.mnPeople(st.mnAttend).length;
        txt('mnAttCount', na ? '참석자 ' + na + '명. 이름 뒤 괄호에 직함이나 사유를 적어도 됩니다.' : '');
        return;
      }
      var b = st.mnBody || 'board';
      var HELP = {
        board: '상법 제391조의3: 안건, 경과요령, 결과, 반대한 사람과 반대 이유를 적고 출석한 이사와 감사가 기명날인 또는 서명합니다. 출석 칸에 적은 이름이 그대로 서명란이 됩니다.',
        gm: '상법 제373조: 의사의 경과요령과 결과를 적고 의장과 출석한 이사가 기명날인 또는 서명합니다.',
        assoc: '민법 제76조: 의사의 경과, 요령, 결과를 적고 의장과 출석한 이사가 기명날인합니다.',
        coop: '협동조합기본법 제30조: 의사의 진행 상황과 결과를 적고 의장과 총회에서 선출한 조합원 3명 이상이 기명날인하거나 서명합니다.',
        bldg: '집합건물법 제39조: 의사의 경과와 결과를 적고 의장과 구분소유자 2명 이상이 서명날인합니다. 관리단집회 결의는 구분소유자 수와 함께 의결권(규약에 특별한 규정이 없으면 지분비율, 같은 법 제37조)으로도 따지니, 의결권 수는 경과 칸에 적으세요.',
        labor: '근로자참여법 제19조·시행령 제6조: 개최 일시·장소, 출석 위원, 협의 내용과 의결된 사항, 그 밖의 토의사항을 적고 출석위원 전원이 서명하거나 날인합니다. 작성한 날부터 3년간 보존합니다.',
        etc: '종중·교회·동호회처럼 법령에 기재 사항이 정해지지 않은 회의는 정관·규약이 정한 대로 적고 서명합니다. 아파트 입주자대표회의는 시·도 준칙을 참조해 정한 단지 관리규약을 따르는데, 서울시 준칙은 안건별 찬성·반대·기권과 그렇게 의사표시한 사람, 참석한 동별 대표자 서명을 적게 합니다. 찬성·반대한 사람 이름은 경과 칸에 적으세요.'
      };
      txt('mnBodyHelp', HELP[b] || '');
      show('mnLaborBox', b === 'labor'); show('mnAttBox', b !== 'labor');
      txt('mnAttLabel', b === 'board' ? '출석한 이사·감사' : '참석자 (선택)');
      show('mnProxyBox', b !== 'board' && b !== 'labor');
      txt('mnTotLabel', { board: '재적 이사', gm: '의결권 있는 발행주식 총수', assoc: '재적 사원(회원)', coop: '재적 조합원', bldg: '구분소유자 수', labor: '재적 위원', etc: '재적 인원' }[b] || '재적');
      txt('mnPreLabel', b === 'gm' ? '출석 주식 수' : '출석');
      txt('mnPxLabel', b === 'gm' ? '그중 위임 주식' : '그중 위임(대리)');
      show('mnSignBox', b !== 'board' && b !== 'labor');
      txt('mnSignLabel', { gm: '출석한 이사 (모두 적으세요)', assoc: '출석한 이사 (모두 적으세요)', coop: '서명할 조합원 (총회에서 선출, 3명 이상)', bldg: '서명할 구분소유자 (2명 이상)', etc: '함께 서명할 사람 (선택)' }[b] || '서명할 사람');
      txt('mnSignHelp', b === 'board' ? '이사회는 출석 칸의 이사·감사가 모두 서명란에 들어갑니다.' : b === 'labor' ? '노사협의회는 출석한 근로자위원·사용자위원이 모두 서명란에 들어갑니다.' : '서명란 첫 줄은 의장입니다. 여기 적은 사람이 그 뒤에 들어갑니다.');
      show('mnBoardHelp', b === 'board');
      var xs = document.querySelectorAll('.mn-xbox'); for (var x = 0; x < xs.length; x++) xs[x].style.display = b === 'board' ? '' : 'none';
      var q = R.mnQuorumNums(st), u = b === 'gm' ? '주' : '명';
      var badN = ['mnTotal', 'mnPresent'].concat(b === 'board' || b === 'labor' ? [] : ['mnProxy']).filter(function (k) { return String(st[k] || '').trim() && R.mnNum(st[k]) == null; });
      wl('mnQWarn', badN.length ? '숫자만 적어 주세요. 숫자로 읽을 수 없는 칸은 문서에 빈칸으로 나옵니다.' : (b !== 'board' && b !== 'labor' && R.mnNum(st.mnProxy) != null && q.P != null && R.mnNum(st.mnProxy) > q.P) ? '위임(대리) 수가 출석 수보다 많습니다. 출석에는 위임을 포함해 적으세요.' : q.T != null && q.P != null && q.P > q.T ? '출석(' + q.P.toLocaleString('ko-KR') + u + ')이 재적(' + q.T.toLocaleString('ko-KR') + u + ')보다 많습니다. 숫자를 확인하세요.' : '');
      for (var j = 1; j <= 5; j++) {
        var sum = R.mnVoteSum(st, j);
        wl('mnXWarn' + j, j <= n && b === 'board' && ((R.mnNum(st['mnA' + j + 'N']) || 0) > 0 || st['mnA' + j + 'S'] === 'fail') && !String(st['mnA' + j + 'X'] || '').trim() ? '반대한 이사가 있으면 이름과 반대 이유를 적어야 합니다(상법 제391조의3). 비워 두면 문서에 반대 줄이 나오지 않습니다.' : '');
        var badV = ['Y', 'N', 'B'].some(function (f) { var v = st['mnA' + j + f]; return String(v || '').trim() && R.mnNum(v) == null; });
        var repX = st['mnA' + j + 'S'] === 'report' && sum != null;
        var unanX = st['mnA' + j + 'S'] === 'unan' && ((R.mnNum(st['mnA' + j + 'N']) || 0) > 0 || (R.mnNum(st['mnA' + j + 'B']) || 0) > 0);
        wl('mnRWarn' + j, j > n ? '' : badV ? '찬성·반대·기권 칸에는 숫자만 적어 주세요.' : repX ? '"보고 사항"을 고르면 찬성·반대·기권 숫자는 문서에 들어가지 않습니다. 표결했다면 결과를 가결·부결로 고르세요.' : unanX ? '"전원 찬성 가결"을 골랐는데 반대나 기권 수가 있습니다. 결과를 "가결"로 바꾸거나 숫자를 확인하세요.' : sum != null && !st['mnA' + j + 'S'] ? '찬성·반대·기권을 적었으면 결과(가결·부결)도 골라 주세요. 고르지 않으면 "…으로 표결하다"로만 적힙니다.' : '');
        wl('mnVWarn' + j, j <= n && sum != null && q.P != null && sum > q.P ? '찬성·반대·기권을 합한 ' + sum.toLocaleString('ko-KR') + (u === '주' ? '주가' : '명이') + ' 출석 ' + q.P.toLocaleString('ko-KR') + u + '보다 많습니다.' : '');
      }
      var mnCh = (R.mnPeople(st.mnChair)[0] || {}).n, ns = R.mnSignList(st).filter(function (p) { return p.n !== mnCh; }).length;   // 서명표와 같은 기준(이름 중복·의장 제외)
      wl('mnSignWarn', b === 'coop' && ns < 3 ? '협동조합 총회 의사록은 의장 말고도 총회에서 선출한 조합원 3명 이상이 서명해야 합니다(지금 ' + ns + '명).' : b === 'bldg' && ns < 2 ? '관리단집회 의사록은 의장 말고도 구분소유자 2명 이상이 서명날인해야 합니다(지금 ' + ns + '명).' : '');
    },
    // 12/14 체험학습: 기타·인솔자·국외 칸 보이기, 평일 수 안내, 날짜 순서, 5일 이상 통화 안내, 보고서 글자 수(나이스 직접 입력 1,000자)
    syncTrip: function (st) {
      var $ = function (id) { return document.getElementById(id); }, show = function (id, on) { var e = $(id); if (e) e.style.display = on ? '' : 'none'; };
      var k = (this.cfg && this.cfg.tpKind) || 'apply', iso = /^\d{4}-\d{2}-\d{2}$/;
      show('tpTypeEtcBox', st.tpType === 'etc');
      show('tpLeadBox', st.tpLead === 'other');
      show('tpAbroadHelp', st.tpAbroad === 'on');
      show('tpWriteBox', st.tpBlank !== 'on');
      var wd = F.docRender.tpWeekdays(st.tpFrom, st.tpTo), dh = $('tpDaysHelp');
      if (dh) dh.textContent = wd != null ? '토·일을 뺀 평일은 ' + wd + '일입니다. 공휴일·재량휴업일·방학은 학교 수업일이 아니니 빼고 적으세요. 비워 두면 문서에 일수를 적지 않습니다.' : '학교 서식에 일수 칸이 있으면 수업일 기준으로 적으세요(토·일·공휴일·재량휴업일 제외).';
      var dm = '';
      if (iso.test(st.tpFrom || '') && iso.test(st.tpTo || '') && st.tpTo < st.tpFrom) dm = '끝나는 날이 시작일보다 앞입니다. 날짜를 확인하세요.';
      var dw = $('tpDateWarn'); if (dw) { dw.textContent = dm; dw.style.display = dm ? '' : 'none'; }
      var sm = '';
      if (k === 'apply' && iso.test(st.date || '') && iso.test(st.tpFrom || '') && st.date >= st.tpFrom) sm = '신청은 체험학습을 시작하기 전에 해서 학교장 허가를 받아야 합니다. 보통 2~3일 전까지 냅니다.';
      if (k === 'report' && iso.test(st.date || '') && iso.test(st.tpTo || '') && st.date < st.tpTo) sm = '보고서는 체험학습이 끝난 뒤에 씁니다. 작성일을 확인하세요.';
      var sw = $('tpSubWarn'); if (sw) { sw.textContent = sm; sw.style.display = sm ? '' : 'none'; }
      var ch = $('tpCallHelp');
      if (ch) ch.classList.toggle('np-warnline', k === 'apply' && wd != null && wd >= 5 && st.tpCall !== 'on');
      var cn = $('tpCount');
      if (cn) { var len = String(st.tpContent || '').length + String(st.tpFeel || '').length; cn.textContent = len ? '내용과 느낀 점을 합쳐 ' + len.toLocaleString('ko-KR') + '자입니다. 나이스에 직접 입력할 때 참고하세요(경기 지침 기준 1,000자까지).' : ''; }
    },
    // 체험학습 사진: 큰 사진은 긴 변 1,400px로 줄여 넣는다(PDF가 너무 커지지 않게). 서버로 보내지 않는다
    onTripPhoto: function (input, i) {
      var file = input.files && input.files[0];
      if (!file) return;
      var self = this, reader = new FileReader();
      reader.onload = function (e) {
        var img = new Image();
        img.onload = function () {
          var M = 1400, w = img.naturalWidth, h = img.naturalHeight, sc = Math.min(1, M / Math.max(w, h)), url = e.target.result;
          if (sc < 1 || file.size > 1500000 || /png|gif|webp/i.test(file.type)) {   // 투명 바탕이 있을 수 있는 형식은 크기와 상관없이 흰 바탕으로
            try { var c = document.createElement('canvas'); c.width = Math.round(w * sc); c.height = Math.round(h * sc); var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(img, 0, 0, c.width, c.height); url = c.toDataURL('image/jpeg', 0.86); } catch (er) {}
          }
          self.markInput();
          self.state['tpPh' + i] = url;
          var n = document.getElementById('tpPhName' + i); if (n) n.textContent = '사진 적용됨: ' + file.name;
          self.renderDoc();
        };
        img.onerror = function () { self.toast('이 사진은 열 수 없어요. JPG나 PNG 사진을 골라 주세요.'); };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    },
    clearTripPhoto: function (i) {
      this.state['tpPh' + i] = null;
      var n = document.getElementById('tpPhName' + i); if (n) n.textContent = '';
      var f = document.getElementById('f-tpPhF' + i); if (f) f.value = '';
      this.renderDoc();
    },
    // 12/11 부모 동의서: 두 번째 보호자·캠프 안내 보이기, 만 나이 안내(알바는 근로기준법 제64조·제66조·제69조·제70조), 날짜 순서
    syncParentConsent: function (st) {
      var $ = function (id) { return document.getElementById(id); }, show = function (id, on) { var e = $(id); if (e) e.style.display = on ? '' : 'none'; };
      var k = (this.cfg && this.cfg.pcKind) || 'alba';
      show('pcTwoBox', st.pcTwo === 'on');
      show('pcCampHelp', st.pcUse === 'camp');
      var at = k === 'sauna' && /^\d{4}-/.test(String(st.pcDay || '')) ? st.pcDay : st.date;   // 찜질방은 출입일 기준(12/11 재검증)
      var age = F.docRender.pcAge(st.pcCBirth, at), msg = '', bad = false;
      var by = /^\d{4}-/.test(String(st.pcCBirth || '')) ? +String(st.pcCBirth).slice(0, 4) : 0, dy = /^\d{4}-/.test(String(at || '')) ? +String(at).slice(0, 4) : new Date().getFullYear();
      if (by && age == null) { msg = '생년월일이 ' + (k === 'sauna' ? '출입일' : '작성일') + '보다 뒤입니다. 생년월일을 확인하세요.'; bad = true; }
      if (age != null) {
        if (age >= 19) { msg = '만 19세 이상은 성년이라 부모 동의서가 필요 없습니다(민법 제4조). 생년월일을 확인하세요.'; bad = true; }
        else if (k === 'alba') {
          if (age < 13) { msg = '만 13세 미만은 예술공연 참가 말고는 일할 수 없습니다(근로기준법 시행령 제35조 제1항). 이 동의서로는 고용할 수 없습니다.'; bad = true; }
          else if (age < 15) { msg = '만 15세 미만은 이 동의서가 아니라 고용노동부의 취직인허증이 있어야 일할 수 있습니다(근로기준법 제64조). 친권자(학교에 다니면 학교장도) 서명을 받아 사업주와 함께 관할 지방고용노동관서에 신청하며, 취직인허증을 갖추면 이 동의서와 가족관계증명서를 갖춘 것으로 봅니다(시행령 제36조 제2항).'; bad = true; }
          else if (age < 18) msg = '중학교에 다니면 만 15세 이상이어도 취직인허증이 필요합니다(근로기준법 제64조). 18세 미만은 하루 7시간·주 35시간까지(합의하면 하루 1시간·주 5시간 연장), 오후 10시부터 오전 6시까지와 휴일 근무는 본인 동의와 고용노동부장관 인가가 있어야 합니다(제69조·제70조).';
          else msg = '만 18세 이상은 근로기준법상 이 동의서를 갖출 의무가 없습니다(제66조는 18세 미만). 다만 만 19세 미만은 미성년자라 근로계약에 부모 동의가 필요해(민법 제5조) 회사가 요구할 수 있습니다.';
        } else if (k === 'sauna' && by && dy - by >= 19) { msg = '올해 19세가 되는 해라 청소년 보호법의 청소년이 아닙니다(제2조 제1호). 찜질방 심야 출입 제한 대상이 아니라 이 동의서가 필요 없을 수 있습니다.'; bad = true; }
      }
      var aw = $('pcAgeWarn');
      if (aw) { aw.textContent = msg; aw.style.display = msg ? '' : 'none'; aw.classList.toggle('np-warnline', bad); }
      var dw = $('pcDateWarn'), dm = '', iso = /^\d{4}-\d{2}-\d{2}$/;
      if ((k === 'stay' || k === 'etc') && iso.test(st.pcFrom || '') && iso.test(st.pcTo || '') && st.pcTo < st.pcFrom) dm = (k === 'stay' ? '퇴실일이 입실일보다 앞입니다.' : '끝나는 날이 시작일보다 앞입니다.') + ' 날짜를 확인하세요.';
      if (dw) { dw.textContent = dm; dw.style.display = dm ? '' : 'none'; }
    },
    // 12/11 고소장: 대리인·증거 칸 보이기, 죄명별 안내(경찰 간이고소장 확인 질문 + 친고죄·반의사불벌죄), 중복 고소 경고
    syncComplaint: function (st) {
      var show = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; };
      show('cpAgBox', st.cpAgType === 'legal' || st.cpAgType === 'attorney');
      show('cpEvBox', st.cpEv === 'yes');
      var G = {
        '사기': ['경찰 간이고소장(사기)이 묻는 것', '수법(중고거래·차용금·투자금·사칭 등), 피해를 당한 날짜와 장소, 피해 금액, 상대의 계좌번호·아이디(닉네임). 그리고 상대가 가족·친척인지, 함께 산 적이 있는지, 오래 알던 사이인지, 지금 연락이 되는지, 전에도 비슷한 거래가 있었는지, 재산 상황이나 갚을 방법을 말하며 믿어 달라고 했는지를 확인합니다.', '친족(8촌 이내 혈족·4촌 이내 인척·배우자) 사이의 사기는 고소가 있어야 처벌할 수 있어, 범인을 알게 된 날부터 6개월 안에 고소해야 합니다(형법 제328조·제354조, 형사소송법 제230조). 함께 살지 않는 친족 사이는 전에도 그랬고, 부모·자녀 같은 직계혈족·배우자·함께 사는 친족 사이는 2024년 6월 27일 이후 저지른 일부터 이 규정이 적용됩니다.'],
        '폭행': ['경찰 간이고소장(폭행)이 묻는 것', '피해를 당한 날짜와 장소, 맞은 부위, 피해 상태(멍·출혈·골절 등), 폭행 방법(밀침·주먹·발·물건 등), 병원 치료 여부와 횟수, 함께 때렸는지(쌍방 여부), 목격자나 CCTV가 있었는지를 확인합니다.', '단순 폭행은 피해자가 처벌을 원하지 않으면 처벌할 수 없습니다(형법 제260조 제3항). 다쳐서 상해·폭행치상이 되거나 위험한 물건을 썼다면(특수폭행) 이 규정이 적용되지 않습니다(제257조·제261조·제262조). 치료를 받았다면 진단서를 증거로 내세요.'],
        '모욕': ['경찰 간이고소장(모욕·명예훼손)이 묻는 것', '피해를 당한 날짜, 장소(직접 들음·인터넷·메신저·게임 채팅 등), 상대가 한 말을 <strong>그대로</strong>, 누가 들어도 고소인을 가리키는 말이었는지, 여러 사람이 보거나 들을 수 있었는지(1:1 대화였는지)를 확인합니다.', '모욕죄는 <strong>친고죄</strong>라 범인을 알게 된 날부터 6개월이 지나면 고소할 수 없습니다(형법 제311조·제312조 제1항, 형사소송법 제230조).'],
        '명예훼손': ['경찰 간이고소장(모욕·명예훼손)이 묻는 것', '피해를 당한 날짜, 장소(직접 들음·인터넷·출판물·현수막 등), 상대가 말하거나 쓴 내용을 <strong>그대로</strong>, 그 내용이 사실인지 아닌지, 여러 사람이 보거나 들을 수 있었는지를 확인합니다.', '명예훼손죄는 피해자가 처벌을 원하지 않으면 처벌할 수 없습니다(형법 제312조 제2항). 비방할 목적으로 인터넷에 올린 글이면 정보통신망법 제70조가 적용될 수 있고, 이 죄도 피해자가 처벌을 원하지 않으면 처벌할 수 없습니다(같은 조 제3항). 돌아가신 분의 명예훼손은 친고죄입니다(형법 제312조 제1항).'],
        '협박': ['적어 두면 좋은 것', '언제, 어떤 방법(말·문자·전화·메신저)으로, 어떤 해를 끼치겠다고 했는지 상대의 표현을 그대로 적고, 녹음·캡처가 있으면 증거로 내세요.', '협박죄는 피해자가 처벌을 원하지 않으면 처벌할 수 없습니다(형법 제283조 제3항). 흉기 같은 위험한 물건을 들거나 여럿이 위력을 보이며 협박했다면(특수협박, 제284조) 이 규정이 적용되지 않습니다.'],
        '횡령': ['적어 두면 좋은 것', '무엇(돈·물건)을 언제, 어떤 약속으로 맡겼는지, 돌려 달라고 한 날짜와 상대의 대답을 차례로 적으세요.', '친족(8촌 이내 혈족·4촌 이내 인척·배우자) 사이의 횡령는 고소가 있어야 처벌할 수 있어, 범인을 알게 된 날부터 6개월 안에 고소해야 합니다(형법 제328조·제361조, 형사소송법 제230조). 함께 살지 않는 친족 사이는 전에도 그랬고, 부모·자녀 같은 직계혈족·배우자·함께 사는 친족 사이는 2024년 6월 27일 이후 저지른 일부터 이 규정이 적용됩니다.'],
      };
      var cr = String(st.cpCrime || '').trim().replace(/죄$/, ''), g = G[cr], gb = document.getElementById('cpGuideBox');
      if (gb) { gb.innerHTML = g ? '<b>' + g[0] + '</b><br>' + g[1] + '<br><span class="cp-glaw">' + g[2] + '</span>' : ''; gb.style.display = g ? '' : 'none'; }
      var dw = document.getElementById('cpDupWarn');
      if (dw) {
        var dt = st.cpDup === 'yes' ? '같은 사실로 이미 고소했다면 이중 고소로 보아 진정으로 처리될 수 있습니다(경찰수사규칙 제21조 제2항 제4호). 먼저 낸 사건의 진행 상황을 확인하세요. 전에 같은 일로 고소를 취소했다면 다시 고소할 수 없습니다(형사소송법 제232조).' : '';
        dw.textContent = dt; dw.style.display = dt ? '' : 'none';
      }
    },
    // 12/11 농지 임대차: 허용 사유 안내(농지법 제23조①, 시행령 제24조), 기간 경고(제24조의2, 막지 않음), 현금·현물 칸
    syncFarm: function (st, T, show) {
      var why = st.lsFmWhy || '', W = {
        temp: '질병, 징집, 취학, 선거로 공직에 취임, 부상으로 3개월 이상 치료, 교도소·구치소 등 수용, 3개월 이상 국외여행, 농업법인 청산, 임신 중이거나 분만 후 6개월 미만이어서 <b>잠시 농사를 짓지 못하는 사람</b>의 농지입니다(농지법 제23조 제1항 제3호, 시행령 제24조 제1항).',
        old: '<b>60세 이상</b>이고 자기 농사에 <b>5년 넘게</b> 쓴 농지입니다. 농사를 그만두었거나 지금도 농업인인 사람이, 사는 시·군 또는 붙어 있는 시·군에 가진 농지여야 합니다(농지법 제23조 제1항 제4호, 시행령 제24조 제2항).',
        inherit: '상속(유증 포함)으로 받은 농지, 8년 이상 농사짓다 이농한 사람이 이농 당시부터 가진 농지입니다(농지법 제23조 제1항 제1호, 제6조 제2항 제4호·제5호, 시행령 제4조). 농사짓지 않는 상속인·이농한 사람은 1만㎡까지만 가질 수 있어, 넘는 부분은 농지은행에 맡겨 빌려줍니다(제7조). <b>2028년 6월 17일부터</b>는 새로 상속받거나 이농한 농지를 상속·이농 사유만으로는 직접 빌려줄 수 없고 농지은행 등에 맡겨야 합니다(다른 허용 사유가 있으면 그 사유로 가능, 그 전부터 가진 농지는 종전 규정).',
        weekend: '개인이 <b>3년 이상</b> 가진 농지를 주말·체험영농을 하려는 사람에게, 또는 그런 사람에게 빌려주는 일을 업으로 하는 사람에게 빌려주는 경우입니다(농지법 제23조 제1항 제5호).',
        double: '직접 농사짓는 농지를 이모작을 위해 <b>8개월 이내</b>로 빌려주는 경우입니다(농지법 제23조 제1항 제8호). 3년 이상 기간 규정은 적용되지 않습니다.',
        etc: '국가·지방자치단체 소유 농지, 담보로 취득한 농지, 농지전용 허가·신고·협의를 마친 농지, 개발사업지구 안 1,500㎡ 미만 농지, 농업진흥지역 밖 평균경사율 15% 이상 농지, 농지이용증진사업 시행계획에 따른 임대, 농산물 생산·가공·유통·수출 시설 단지 조성 사업(장관 고시)에 필요한 자경 농지 등입니다(농지법 제23조 제1항 제1호·제2호·제9호). 해당하는지는 농지 소재지 시·구·읍·면사무소에 확인하세요.',
        bank: '농지은행(한국농어촌공사)에 맡기면 계약은 공사와 맺고 공사가 정한 계약서를 쓰므로 이 양식은 쓰지 않습니다. 임차인을 직접 데려와 함께 맡길 수도 있습니다(2028년 6월 17일부터는 임차인 선정을 공사에 맡겨야 합니다). 농업인이 아니면 연간 임차료의 5%를 위탁수수료로 냅니다. 개인이 3년 이상 가진 농지면 맡길 수 있습니다(농지법 제23조 제1항 제6호). 농지은행 고객센터 1577-7770.',
        none: '<b>허용 사유 없이 농지를 빌려주거나 무상으로 쓰게 하면 2천만원 이하의 벌금 대상입니다(농지법 제61조 제2호).</b> 신고 포상금(건당 50만원)이 걸린 위반이기도 합니다(시행령 별표 4). 계약서를 써도 적법해지지 않습니다. 3년 이상 가진 농지라면 농지은행에 맡겨 빌려줄 수 있습니다(1577-7770).',
      };
      T('lsFmWhyHelp', W[why] || '고르면 그 사유의 조건과 근거 조문을 알려 드립니다.');
      var wh = document.getElementById('lsFmWhyHelp'); if (wh) wh.classList.toggle('ls-fm-bad', why === 'none');
      T('lsBrokerHelp', st.lsBroker === 'broker' ? '계약서 맨 아래에 중개인 줄(서명, 사업자 등록번호, 사업장 주소)을 빈칸으로 넣습니다. 중개인이 직접 적고 서명합니다.' : '직거래라 계약서 맨 아래 중개인 줄은 뺍니다.');
      var goods = st.lsFmPay === 'goods';
      show('lsFmCashBox', !goods); show('lsFmGoodsBox', goods);
      var re = /^(\d{4})-(\d{2})-(\d{2})$/, a = st.lsFmFrom || '', b = st.lsFmTo || '', x = re.exec(a), pw = '', th = '';
      var plus = function (n, back) {   // 인도일 + n개월(말일 보정) - back일
        var d = new Date(+x[1], +x[2] - 1 + n, +x[3]), cut = d.getDate() !== +x[3]; if (cut) d = new Date(+x[1], +x[2] + n, 0);
        if (!cut) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (back || 0));   // 해당일이 없으면 그 달 말일이 끝나는 날(민법 제160조 제3항)
        return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      };
      if (x && re.test(b)) {
        var min = st.lsFmLong === 'on' ? 5 : 3, term = F.docRender.lsFmTerm(a, b);
        if (b <= a) pw = '끝나는 날이 인도일과 같거나 앞입니다. 날짜를 확인하세요.';
        else if (why === 'double') { if (b > plus(8)) pw = '이모작 임대는 8개월 이내여야 합니다(농지법 제23조 제1항 제8호). 끝나는 날을 ' + plus(8) + ' 이전으로 맞추세요.'; }
        else if (b < plus(min * 12, 1)) pw = why === 'temp'
          ? '기간이 ' + min + '년보다 짧습니다. 질병·징집·취학·공직취임·부상 치료·수용·농업법인 청산이 사유이면 임대인이 더 짧게 정할 수 있습니다(농지법 제24조의2 제3항, 시행령 제24조의2 제2항). 3개월 이상 국외여행이나 임신·분만은 여기에 해당하지 않아 ' + min + '년으로 정한 것으로 봅니다.'
          : '기간이 ' + min + '년보다 짧습니다. ' + (min === 5 ? '다년생 작물을 기르거나 고정식 온실·비닐하우스를 설치한 농지는 5년' : '농지 임대차 기간은 3년') + ' 이상이어야 하고, 짧게 정하면 ' + min + '년으로 정한 것으로 봅니다. 임차인은 짧게 정한 기간이 유효하다고 주장할 수 있습니다(농지법 제24조의2 제1항·제2항).' + (why === 'etc' ? ' 농지전용 허가를 받았거나 신고했지만 사업에 착수하지 않은 농지는 임대인이 더 짧게 정할 수 있고(시행령 제24조의2 제2항 제6호), 국가·지방자치단체 소유 농지에는 이 기간 규정이 적용되지 않습니다(농지법 제27조).' : '');
        if (b > a) th = term ? '계약서 제2조 기간 칸에 "(' + term + ')' + (/^\d+$/.test(term) ? '년' : '') + '"으로 들어갑니다.'
          : '년·개월 단위로 딱 떨어지지 않아 제2조 기간 칸 "(　)년"은 비워 둡니다. 끝나는 날을 인도일 하루 전 날짜로 맞추면(예: ' + a.replace(/-/g, '. ') + '. 시작이면 ' + (why === 'double' ? plus(8, 1) : plus(min * 12, 1)).replace(/-/g, '. ') + '.) 자동으로 채워집니다.';
      }
      T('lsPeriodWarn', pw); T('lsFmTermHelp', th);
    },
    // 12/16 상가 임대차: 부가세 안내, 환산보증금·지역 기준(시행령 제2조·제6조·제7조), 관리비 14항목 합계, 기간 1년(제9조, 기준 이하만)
    syncShop: function (st, T, show, N, won) {
      var bk = st.lsBroker === 'broker';
      T('lsBrokerHelp', bk ? '중개사가 쓰는 계약서에 맞춰 제11조(중개보수)·제12조(중개대상물 확인·설명서 교부)와 개업공인중개사 칸을 빈칸으로 넣습니다.'
        : '직거래라 중개 관련 조항(제11조·제12조)과 개업공인중개사 칸은 뺍니다. 나머지 조항·특약·별지는 법무부 상가건물 임대차 표준계약서 문구를 씁니다.');
      show('lsAgBox', st.lsAgSide === 'll' || st.lsAgSide === 'tn');
      var dep = N(st.lsDep), down = N(st.lsDown), mid = N(st.lsMid), rent = N(st.lsRent), bal = dep - down - mid, bh = '';
      if (dep) bh = bal < 0 ? '<b>계약금과 중도금을 더한 금액이 보증금보다 큽니다.</b> 금액을 확인하세요.'
        : bal === 0 ? '계약금' + (mid ? '·중도금' : '') + '으로 보증금을 모두 치러 잔금 줄은 "없음"으로 들어갑니다. 이 경우 제5조의 계약금 해제(잔금 전 계약금 포기·배액 상환)는 쓰기 어렵습니다.'
        : '잔금은 보증금에서 계약금' + (mid ? '·중도금' : '') + '을 뺀 <b>' + won(bal) + '</b>으로 자동으로 들어갑니다. 중도금' + (mid ? '' : '이 없으면 잔금') + '을 주기 전까지는 임차인은 계약금을 포기하고, 임대인은 계약금의 두 배를 돌려주고 계약을 해제할 수 있습니다(제5조).';
      T('lsBalHelp', bh);
      var vh = '';
      if (rent && !st.lsShVat) vh = '고르지 않으면 계약서의 불포함·포함 두 칸을 모두 비워 둡니다.';
      else if (rent) vh = st.lsShVat === 'incl'
        ? '월세 ' + won(rent) + '에 부가가치세가 들어 있습니다(공급가액 약 ' + won(Math.round(rent / 1.1)) + ' + 부가세 약 ' + won(rent - Math.round(rent / 1.1)) + '). 계약서 차임 줄의 "포함"에 체크됩니다.'
        : '계약서 차임 줄의 "불포함"에 체크됩니다. 부가가치세 별도면 보통 월세의 10%(' + won(Math.round(rent / 10)) + ')를 더해 매달 ' + won(rent + Math.round(rent / 10)) + '을 냅니다(부가가치세법 제30조). 임대인이 간이과세자이고 직전 연도 공급대가가 4,800만원 미만이면 세금계산서 대신 영수증을 발급하니(부가가치세법 제36조 제1항 제2호), 세금계산서가 필요하면 계약 전에 임대인의 사업자 유형(일반·간이)을 확인하세요.';
      T('lsShVatHelp', vh);
      var R = F.docRender.LS_SH_REGION, rg = st.lsShRegion || '', th = R[rg], conv = F.docRender.lsShConv(st), eok = function (n) { var c = Math.round(n % 100000000 / 10000000); return Math.floor(n / 100000000) + '억' + (c ? c + '천만' : '') + '원'; };   // 6억9천만원
      var RN = { seoul: '서울', dense: '과밀억제권역', busan: '부산', gijang: '부산 기장군', metro: '광역시', sejong: '세종·파주·화성', ansan: '안산·용인·김포·경기 광주', etc: '그 밖의 지역' };
      var RNOTE = {
        dense: '과밀억제권역(서울 제외): 인천(강화군·옹진군, 서구 대곡동 등 8개 동, 인천경제자유구역, 남동국가산업단지 제외), 의정부·구리·하남·고양·수원·성남·안양·부천·광명·과천·의왕·군포시, 남양주시 호평동·평내동·금곡동·일패동·이패동·삼패동·가운동·수석동·지금동·도농동, 시흥시(반월특수지역 제외)입니다(수도권정비계획법 시행령 별표 1). ',
        gijang: '부산 기장군은 환산보증금 기준은 부산과 같지만 소액임차인 기준은 "그 밖의 지역"과 같습니다(시행령 제6조 제3호·제7조 제1항 제3호는 광역시의 군을 뺌). ',
        metro: '대구·광주·대전·울산과, 인천 중 과밀억제권역이 아닌 곳입니다. 광역시의 군(인천 강화군·옹진군, 대구 군위군·달성군, 울산 울주군)은 "그 밖의 지역"을 고르세요. ',
        sejong: '세종·파주·화성은 환산보증금 기준은 5억4천만원이지만 소액임차인 기준은 "그 밖의 지역"과 같습니다(시행령 제6조 제3호에 없음). ',
      };
      var ch = '';
      if (dep || rent) {
        ch = '환산보증금 <b>' + won(conv) + '</b>' + (rent ? ' (보증금 ' + won(dep) + ' + 월 차임 ' + won(rent) + ' × 100)' : '') + '이 계약서에 들어갑니다. ';
        if (rent && st.lsShVat === 'incl') ch += '부가세가 포함된 월세 그대로 계산했습니다(부가세를 뺀 월세로 계산하면 ' + won(dep + Math.round(rent / 1.1) * 100) + '). 부가세 별도로 정한 계약에서 부가세는 환산보증금의 차임에 넣지 않는다고 본 하급심 판결이 있으니(수원지방법원 2009. 4. 29. 선고 2008나27056), 기준 금액에 걸치면 전문가에게 확인하세요. ';
        if (!th) ch += '상가건물이 있는 지역을 고르면 법의 보호 범위를 알려 드립니다.';
        else if (conv <= th[0]) {
          ch += (RNOTE[rg] || '') + RN[rg] + ' 기준 <b>' + eok(th[0]) + ' 이하</b>라 상가건물 임대차보호법이 모두 적용됩니다. 확정일자를 받으면 우선변제(제5조 제2항), 기간을 1년 미만으로 정하면 1년으로 봄(제9조), 차임·보증금 증액은 5%까지(제11조, 시행령 제4조).';
          if (dep && conv <= th[1]) ch += ' 또 소액임차인이라 경매·공매 때 보증금 중 <b>' + won(th[2]) + '</b>까지 다른 담보권자보다 먼저 받을 수 있습니다(제14조, 시행령 제6조·제7조, 건물가액의 2분의 1 한도). 경매신청 등기 전에 건물 인도와 사업자등록을 마쳐야 합니다.';
        } else ch += (RNOTE[rg] || '') + '<b>' + RN[rg] + ' 기준 ' + eok(th[0]) + '을 넘습니다.</b> 대항력(제3조), 계약갱신요구 10년(제10조), 권리금 회수기회 보호(제10조의4), 3기 연체 해지(제10조의8), 폐업 해지권(제11조의2)은 적용되지만, 확정일자 우선변제·소액 최우선변제·증액 5% 상한·최소 1년 기간은 적용되지 않습니다(제2조 제3항). 계약서 유의사항대로 확정일자를 받을 수 없으니 전세권 설정 등으로 보증금을 지키는 방법을 검토하세요.';
      } else ch = '보증금이나 월세를 넣으면 환산보증금을 계산합니다.';
      T('lsShConvHelp', ch);
      var mt = st.lsMgType || 'fixed', tot = N(st.lsMgTotal);
      show('lsMgFixed', mt === 'fixed'); show('lsMgVarBox', mt === 'var'); show('lsMgItems', mt === 'fixed' && tot >= 100000); show('lsShMgDirectBox', mt !== 'none');
      var ms = 0; for (var i = 1; i <= 14; i++) ms += N(st['lsShMg' + i]);
      T('lsMgWarn', mt === 'fixed' && tot >= 100000 && ms && ms !== tot ? '항목별 합계 ' + won(ms) + '이 총액 ' + won(tot) + '과 다릅니다.' : '');
      var pw = '', mi = st.lsMoveIn, en = st.lsEnd, dre = /^\d{4}-\d{2}-\d{2}$/;
      if (dre.test(mi || '') && dre.test(en || '')) {
        var a = mi.split('-'), one = new Date(+a[0] + 1, +a[1] - 1, +a[2] - 1), e = en.split('-'), ed = new Date(+e[0], +e[1] - 1, +e[2]);
        if (en <= mi) pw = '끝나는 날이 인도일과 같거나 앞입니다. 날짜를 확인하세요.';
        else if (ed < one && !(th && conv > th[0])) pw = '기간이 1년보다 짧습니다. 1년 미만으로 정하면 1년으로 보고, 임차인은 짧게 정한 기간이 유효하다고 주장할 수 있습니다(상가건물 임대차보호법 제9조 제1항). 환산보증금이 지역 기준을 넘는 계약에는 이 규정이 적용되지 않습니다.';
      }
      if (!pw && mid && dre.test(st.lsMidDate || '') && dre.test(st.lsBalDate || '') && st.lsMidDate > st.lsBalDate) pw = '중도금 지급일이 잔금 지급일보다 늦습니다. 날짜를 확인하세요.';
      T('lsPeriodWarn', pw);
    },
    // 12/16 전대차: 주택/상가·유상/무상에 맞춰 칸을 보이고, 동의 방식·공공임대·기간(원래 계약 안인지)·계약 전후 할 일을 안내
    syncSub: function (st, T, show, N, won) {
      var home = st.lsSbType !== 'shop', free = st.lsSbPay === 'free', cs = st.lsSbConsent || '';
      show('lsSbPublicBox', home); show('lsSbBizBox', !home); show('lsSbVatBox', !home); show('lsSbMoneyBox', !free);
      T('lsSbTypeHelp', home && free
        ? '보증금을 주고받지 않는 무상 전대라 주택임대차보호법의 보증금 보호(대항력·우선변제)를 따질 일은 없습니다. 다만 빌린 집을 다른 사람이 쓰게 하는 것이므로 임대인 동의를 받아 두세요(민법 제629조).'
        : home
        ? '주택임대차보호법에는 전대차를 따로 다루는 조항이 없습니다. 대신 원래 임차인이 대항력을 갖춘 뒤 임대인 동의를 받아 전대하고 전차인이 곧바로 전입신고를 하면, 원래 임차인의 대항력이 이어지고 전차인은 원래 임차인의 우선변제권을 대신 행사할 수 있다는 판례가 있습니다(대법원 2010. 6. 10. 선고 2009다101275).'
        : '상가건물 임대차보호법 중 전대차에도 적용되는 것은 계약갱신요구(제10조), 3기 차임 연체 해지(제10조의8), 차임 증감청구(제11조), 월차임 전환율 제한(제12조) 등입니다(제13조 제1항). 이 중 제11조·제12조는 환산보증금(보증금 + 월 차임 × 100)이 지역 기준 이하인 계약에만 적용됩니다(제2조 제1항·제3항). 대항력, 확정일자 우선변제, 권리금 회수기회 보호, 소액 최우선변제 조항은 여기에 없습니다. 임대인 동의를 받은 전차인은 원래 임차인의 갱신요구 기간 안에서 원래 임차인을 대신해 임대인에게 갱신을 요구할 수 있습니다(제13조 제2항).');
      T('lsSbPublicHelp', home && st.lsSbPublic === 'on'
        ? '<b>공공임대주택은 다른 사람에게 전대할 수 없습니다.</b> 근무·생업·질병치료 등으로 다른 지역으로 옮기는 등 시행령이 정한 경우에 공공주택사업자의 동의를 받은 때만 예외이고, 어기면 3년 이하의 징역 또는 3천만원 이하의 벌금 대상이며 입주 자격도 제한될 수 있습니다(공공주택 특별법 제49조의4, 제49조의8, 제57조의3, 시행령 제48조). 전세임대주택도 공공주택사업자가 빌려 입주자에게 전대한 주택이라 같은 규정이 적용됩니다. 계약 전에 LH·SH 등 사업자에게 먼저 문의하세요.' : '');
      var CH = {
        sign: '계약서 맨 아래에 임대인(동의) 서명 칸이 들어가고 계약서는 3통으로 만듭니다. 임대인이 직접 서명하거나 날인해야 합니다.',
        paper: '셋째 장에 전대차 동의서를 붙입니다. 임대인에게 서명이나 날인을 받아 계약서와 함께 보관하세요.',
        clause: '원래 계약서에 "임대인 동의 없이 전대할 수 있다"는 특약이 있어야 합니다. 상가 사업자등록을 할 때는 동의서 대신 그 특약이 있는 원래 임대차계약서 사본을 냅니다(부가가치세법 시행령 제11조 제3항, 법제처 찾기쉬운 생활법령정보 안내).',
        none: '<b>임대인 동의 없이 전대하면 임대인이 원래 임대차계약을 해지할 수 있습니다(민법 제629조).</b> 그러면 전차인도 임대인에게 사용할 권리를 주장하기 어렵습니다. 동의를 먼저 받으세요. 동의를 받으면 이 칸을 바꾸세요.',
      };
      T('lsSbConsentHelp', CH[cs] || '고른 방식이 계약서의 [원임대차 계약의 표시] 칸에 체크됩니다.');
      T('lsSbWholeHelp', st.lsSbWhole === 'part' ? '일부만 빌려주면 어느 부분인지 알 수 있게 적고, 도면을 붙이는 것이 좋습니다. 건물의 작은 부분만 다른 사람에게 쓰게 하는 경우에는 임대인 동의 규정(민법 제629조~제631조)이 적용되지 않는다는 조문도 있지만(제632조), 어디까지가 작은 부분인지 법에 정해진 기준이 없으니 동의를 받아 두는 것이 안전합니다.' : '');
      var dep = N(st.lsDep), down = N(st.lsDown), mid = N(st.lsMid), bal = dep - down - mid, bh = '';
      if (!free && dep) bh = bal < 0 ? '<b>계약금과 중도금을 더한 금액이 보증금보다 큽니다.</b> 금액을 확인하세요.'
        : bal === 0 ? '계약금' + (mid ? '·중도금' : '') + '으로 보증금을 모두 치러 잔금 줄은 "없음"으로 들어갑니다. 이 경우 제6조의 계약금 해제(잔금 전 계약금 포기·배액 상환)는 쓰기 어렵습니다.'
        : '잔금은 보증금에서 계약금' + (mid ? '·중도금' : '') + '을 뺀 <b>' + won(bal) + '</b>으로 자동으로 들어갑니다.';
      T('lsBalHelp', bh);
      var axh = home ? '임대인에게 받을 동의서입니다.' : '상가를 전차해 사업자등록을 할 때 전대차계약서 사본과 함께 임대인의 전차동의서를 냅니다(부가가치세법 시행령 제11조 제3항 표 제2호, 2025. 2. 28. 이후 신청분부터).';
      if (cs === 'sign') axh += ' 계약서에 임대인이 이미 동의 서명을 하므로, 동의서는 ' + (home ? '따로 요구받을 때만' : '세무서가 계약서의 동의 서명으로 갈음해 주지 않을 때를 대비해') + ' 붙이세요.';
      if (cs === 'clause') axh += ' 원래 계약에 동의 없이 전대할 수 있다는 특약이 있으면 ' + (home ? '동의서 없이도 됩니다. 빼도 됩니다.' : '사업자등록에는 동의서 대신 그 원래 계약서 사본을 내므로 빼도 됩니다.');
      T('lsSbAnnexHelp', st.lsSbAnnex === 'off' ? '' : axh + ' 작성일과 서명은 임대인이 직접 적습니다.');
      var dre = /^\d{4}-\d{2}-\d{2}$/, mi = st.lsMoveIn || '', en = st.lsEnd || '', of = st.lsSbOrigFrom || '', ot = st.lsSbOrigTo || '', pw = '';
      if (dre.test(mi) && dre.test(en) && en <= mi) pw = '끝나는 날이 인도일과 같거나 앞입니다. 날짜를 확인하세요.';
      else if (dre.test(en) && dre.test(ot) && en > ot) pw = '전대차 끝나는 날이 원래 임대차가 끝나는 날(' + ot.replace(/-/g, '. ') + '.)보다 늦습니다. 원래 임대차가 끝나면 임대인이 전차인에게 비워 달라고 할 수 있으니, 기간을 원래 계약 안으로 맞추거나 원래 계약을 먼저 연장하세요.';
      else if (dre.test(mi) && dre.test(of) && mi < of) pw = '인도일이 원래 임대차 시작일보다 앞입니다. 날짜를 확인하세요.';
      else if (dre.test(of) && dre.test(ot) && ot <= of) pw = '원래 임대차의 끝나는 날이 시작일과 같거나 앞입니다. 날짜를 확인하세요.';
      if (!pw && !free && mid && dre.test(st.lsMidDate || '') && dre.test(st.lsBalDate || '') && st.lsMidDate > st.lsBalDate) pw = '중도금 지급일이 잔금 지급일보다 늦습니다. 날짜를 확인하세요.';
      T('lsPeriodWarn', pw);
      var li = function (b, t) { return '<li><b>' + b + '</b>: ' + t + '</li>'; };
      T('lsSbAfter', (home ? [
        li('계약 전', '원래 임대차계약서에 전대를 금지하는 특약이 있는지 보고, 등기사항증명서로 소유자를 확인하세요. 전차인은 전대인이 언제 전입신고를 했고 확정일자를 받았는지도 확인하세요. 전차인 보증금의 보호는 원래 임차인의 대항력·확정일자에 기대는 구조입니다.'),
        li('인도받은 날', '전차인은 바로 전입신고를 하세요. 원래 임차인의 대항력을 이어 가려면 주민등록이 끊겼다고 볼 수 없을 만큼 짧은 기간 안에 전차인이 전입해야 합니다(대법원 2009다101275).'),
        li('임대차 신고', '부동산 거래신고법은 신고 의무자를 임대차계약당사자(임대인과 임차인, 제2조 제3호의2·제6조의2)로 정할 뿐 전대차를 따로 정하지 않습니다. 보증금 6천만원 또는 월 차임 30만원을 넘으면 계약 전에 주민센터에 신고 대상인지 물어보세요.'),
        li('간인', '계약서가 두 장 이상이므로 출력한 뒤 장마다 간인하세요.'),
      ] : [
        li('계약 전', '원래 임대차계약서에 전대를 금지하는 특약이 있는지 보고, 등기사항증명서로 소유자를 확인하세요. 업종에 맞는 건축물 용도인지 건축물대장(정부24)으로 확인하세요.'),
        li('사업자등록', '전차인은 자기 명의로 사업자등록을 신청하고, 전대차계약서 사본과 임대인의 전차동의서(원래 계약에 동의가 필요 없다는 특약이 있으면 그 계약서 사본)를 냅니다(부가가치세법 시행령 제11조 제3항 표 제2호). 같은 표 제3호는 상가건물의 일부분만 임차한 경우 그 부분의 도면을 내게 하므로, 일부만 전차했다면 도면도 준비해 세무서에 확인하세요. 무상으로 쓰는 경우 어떤 서류를 내는지는 세무서에 확인하세요.'),
        li('전부 전대하면', '원래 임차인이 그 상가에서 영업하지 않게 되면 원래 임차인 명의 사업자등록으로는 대항력·우선변제권이 유지되지 않고, 건물을 직접 쓰는 전차인이 자기 명의로 사업자등록을 해야 유지된다는 판례가 있습니다(대법원 2006. 1. 13. 선고 2005다64002).'),
        li('간인', '계약서가 두 장 이상이므로 출력한 뒤 장마다 간인하세요.'),
      ]).join(''));
    },
    LS_SB: ['lsSbType', 'lsSbPay', 'lsSbPublic', 'lsSbConsent', 'lsSbWhole', 'lsSbAnnex', 'lsSbStName', 'lsSbStId', 'lsSbStAddr', 'lsSbStTel', 'lsSbOrigFrom', 'lsSbOrigTo', 'lsSbOrigDep', 'lsSbOrigRent', 'lsSbMg'],
    LS_SH: ['lsShBiz', 'lsShRegion', 'lsShVat', 'lsShMgDirect', 'lsShSp1', 'lsShSp2', 'lsShSp3', 'lsShSp4', 'lsShMg1', 'lsShMg2', 'lsShMg3', 'lsShMg4', 'lsShMg5', 'lsShMg6', 'lsShMg7', 'lsShMg8', 'lsShMg9', 'lsShMg10', 'lsShMg11', 'lsShMg12', 'lsShMg13', 'lsShMg14'],
    LS_RN: ['lsRnTitle', 'lsRnBld', 'lsRnOldDate', 'lsRnOldFrom', 'lsRnOldTo', 'lsRnOldDep', 'lsRnOldRent', 'lsRnWay', 'lsRnKeep', 'lsRnFrom', 'lsRnTo', 'lsRnDep', 'lsRnRent', 'lsRnRentDay', 'lsRnPayDate'],   // 12/23 연장·갱신 칸
    // 12/23 임대차 연장·갱신 계약서: 갱신 방식 안내, 증감액·5% 상한·기간 경고, 갱신 뒤 할 일
    syncRenew: function (st, T, show, N, won) {
      var c = F.docRender.lsRnCalc(st), shop = c.shop, ok = /^\d{4}-\d{2}-\d{2}$/;
      T('lsRnWayHelp', c.right
        ? (shop ? '임차인이 기간이 끝나기 6개월 전부터 1개월 전까지 갱신을 요구하면, 임대인은 3기 차임 연체 같은 정당한 사유 없이 거절하지 못합니다. 처음 계약부터 합쳐 10년까지 쓸 수 있고, 보증금·차임은 5%를 넘겨 올릴 수 없습니다(상가건물 임대차보호법 제10조, 제11조, 시행령 제4조). 환산보증금이 지역 기준을 넘는 상가는 5% 상한 대신 주변 시세 등을 고려해 증감을 청구할 수 있습니다(제10조의2).'
          : '임차인이 기간이 끝나기 6개월 전부터 2개월 전까지 갱신을 요구한 경우입니다. 갱신요구권은 한 번만 쓸 수 있고, 갱신된 기간은 2년으로 보며, 보증금·차임은 5%를 넘겨 올릴 수 없습니다(주택임대차보호법 제6조의3, 제7조. 시·도 조례로 더 낮게 정한 지역은 그 비율). 갱신된 뒤에도 임차인은 언제든 해지를 통지할 수 있고, 통지가 도착하고 3개월 뒤 끝납니다(제6조의3 제4항).')
        : '서로 합의해 다시 계약하는 경우입니다. 합의로 정하는 금액에는 5% 상한이 적용되지 않고(대법원 2002. 6. 28. 선고 2002다23482 판결), ' + (shop ? '갱신요구권을 쓴 것이 아니므로 임차인은 처음 계약부터 합쳐 10년이 될 때까지 갱신요구권을 그대로 쓸 수 있습니다. ' : '갱신요구권을 쓴 것이 아니므로 임차인은 다음 만기에 갱신요구권을 한 번 쓸 수 있습니다(국토교통부 주택임대차보호법 해설). ') + '아무 말 없이 기간이 지나면 계약서를 쓰지 않아도 같은 조건으로 ' + (shop ? '1년' : '2년') + ' 갱신됩니다(' + (shop ? '상가건물 임대차보호법 제10조 제4항' : '주택임대차보호법 제6조') + ').');
      show('lsRnKeepBox', !c.right);
      show('lsRnDayBox', c.nr > 0);
      show('lsRnPayBox', c.dd !== 0 && (c.od > 0 || c.nd > 0));
      var pl = document.querySelector('label[for="f-lsRnPayDate"]'); if (pl) pl.textContent = c.dd > 0 ? '증액분 지급일' : '감액분 돌려줄 날';
      var calc = [];
      if (c.od || c.nd) calc.push('보증금 ' + (c.dd === 0 ? '변동 없음' : (c.dd > 0 ? '증액 ' : '감액 ') + won(Math.abs(c.dd)) + (c.od ? ' (' + (c.dd > 0 ? '+' : '-') + (Math.abs(c.dd) / c.od * 100).toFixed(2).replace(/\.?0+$/, '') + '%)' : '')));
      if (c.rentOn) calc.push('월 차임 ' + (c.dr === 0 ? '변동 없음' : (c.dr > 0 ? '증액 ' : '감액 ') + won(Math.abs(c.dr)) + (c.orr ? ' (' + (c.dr > 0 ? '+' : '-') + (Math.abs(c.dr) / c.orr * 100).toFixed(2).replace(/\.?0+$/, '') + '%)' : '')));
      if (c.fromAuto) calc.push('갱신 시작일 ' + c.from.split('-').map(Number).join('. ') + '. (기존 종료일 다음 날)');
      T('lsRnCalc', calc.join(' · '));
      var w = '';
      if (ok.test(st.lsRnOldFrom || '') && ok.test(st.lsRnOldTo || '') && st.lsRnOldTo <= st.lsRnOldFrom) w = '기존 계약 종료일이 시작일과 같거나 앞입니다. 날짜를 확인하세요.';
      else if (ok.test(c.from || '') && ok.test(c.to || '') && c.to <= c.from) w = '갱신 종료일이 갱신 시작일과 같거나 앞입니다. 날짜를 확인하세요.';
      else if (ok.test(st.lsRnOldTo || '') && ok.test(st.lsRnFrom || '') && st.lsRnFrom <= st.lsRnOldTo) w = '갱신 시작일이 기존 계약 종료일과 겹칩니다. 보통 기존 종료일 다음 날부터 시작합니다.';
      else if (c.conv) w = shop ? '보증금 일부를 월세로 바꾸는 경우입니다. 바꾸는 금액에 연 12%와 "한국은행 기준금리 × 4.5배" 중 낮은 비율을 곱한 1년치 금액을 12로 나눈 월세까지만 받을 수 있습니다(상가건물 임대차보호법 제12조, 시행령 제5조).'
        : '보증금 일부를 월세로 바꾸는 경우입니다. 바꾸는 금액에 연 10%와 "한국은행 기준금리 + 연 2%" 중 낮은 비율을 곱한 1년치 금액을 12로 나눈 월세까지만 받을 수 있습니다(주택임대차보호법 제7조의2, 시행령 제9조).';
      else if (c.overD) w = '보증금이 기존보다 5% 넘게 올랐습니다(기존 ' + won(c.od) + ', 5% 상한 ' + won(c.capD) + '). 갱신요구권으로 갱신할 때는 5%를 넘겨 올릴 수 없습니다(' + (shop ? '상가건물 임대차보호법 제11조, 시행령 제4조. 환산보증금이 지역 기준을 넘는 상가는 제외' : '주택임대차보호법 제7조 제2항') + ').';
      else if (c.overR) w = '월 차임이 기존보다 5% 넘게 올랐습니다(기존 ' + won(c.orr) + ', 5% 상한 ' + won(c.capR) + '). 갱신요구권으로 갱신할 때는 5%를 넘겨 올릴 수 없습니다(' + (shop ? '상가건물 임대차보호법 제11조, 시행령 제4조. 환산보증금이 지역 기준을 넘는 상가는 제외' : '주택임대차보호법 제7조 제2항') + ').';
      T('lsRnWarn', w);
      var li = function (b, t) { return '<li><b>' + b + '</b> ' + t + '</li>'; }, af = [];
      if (c.dd > 0) af.push(li('확정일자 다시 받기', '보증금을 올렸으면 이 갱신 계약서로 확정일자를 새로 받으세요. 늘어난 보증금은 새 확정일자를 받은 날부터 우선변제를 받습니다' + (shop ? '(상가는 관할 세무서).' : '(주민센터나 인터넷등기소).')));
      if (!shop) {
        var big = c.nd > 60000000 || c.nr > 300000 || c.od > 60000000 || c.orr > 300000;
        if (c.dd !== 0 || c.dr !== 0) af.push(li('임대차 신고', big ? '보증금이나 월세가 바뀐 갱신은 보증금 6천만원 또는 월세 30만원을 넘으면 계약일부터 30일 안에 신고해야 합니다(부동산 거래신고법 제6조의2, 시행령 제4조의3). 이미 신고한 계약의 금액만 바꾼 경우는 변경 신고입니다. 신고 지역은 특별자치시·특별자치도·시·자치구와 광역시·경기도의 군입니다.' : '보증금 6천만원과 월세 30만원을 넘지 않으면 신고 대상이 아닙니다.'));
        else af.push(li('임대차 신고', '보증금과 월세는 그대로 두고 기간만 늘리는 갱신은 신고하지 않아도 됩니다(부동산 거래신고법 시행령 제4조의3).'));
        af.push(li('대출·보증보험', '전세대출이나 전세보증금 반환보증을 연장할 때 은행·보증기관이 갱신 계약서를 내라고 하는 경우가 많습니다. 만기 전에 미리 확인하세요.'));
      }
      af.push(li('기존 계약서 함께 보관', '이 계약서는 바뀐 것만 적고 나머지는 기존 계약을 따르므로, 기존 계약서와 함께 보관하세요.'));
      T('lsRnAfter', af.join(''));
    },
    // 12/11 농지 임대차 칸(묶음 보관·값 채우기에 같이 쓴다)
    LS_FM: ['lsFmWhy', 'lsFmAddr', 'lsFmLot', 'lsFmJimok', 'lsFmArea', 'lsFmPart', 'lsFmPartArea', 'lsFmTree', 'lsFmFac', 'lsFmHut', 'lsFmLong', 'lsFmPay', 'lsFmRent', 'lsFmGoods', 'lsFmPayDay', 'lsFmFrom', 'lsFmTo'],
    // 12/09 임대차계약서: 고른 것에 맞춰 칸을 보이고 숨기며, 잔금 자동 계산·신고 대상·갱신 5%·기간 안내
    syncLease: function (st) {
      var $ = function (id) { return document.getElementById(id); };
      var show = function (id, on) { var e = $(id); if (e) e.style.display = on ? '' : 'none'; };
      var T = function (id, t) { var e = $(id); if (e) { e.innerHTML = t || ''; e.style.display = t ? '' : 'none'; } };
      var N = function (v) { return Math.max(0, Math.floor(Number(v) || 0)); };
      var won = function (n) { return n.toLocaleString('ko-KR') + '원'; };
      if (this.cfg.lsKind === 'farm') { this.syncFarm(st, T, show); return; }
      if (this.cfg.lsKind === 'shop') { this.syncShop(st, T, show, N, won); return; }
      if (this.cfg.lsKind === 'sub') { this.syncSub(st, T, show, N, won); return; }
      if (this.cfg.lsKind === 'renew') { this.syncRenew(st, T, show, N, won); return; }
      if (this.cfg.lsKind === 'free') {   // 무상: 반환일이 사용 시작일보다 앞이면 경고(12/09 재검증)
        var fm = st.lsMoveIn, fe = st.lsEnd, ok = /^\d{4}-\d{2}-\d{2}$/;
        T('lsPeriodWarn', ok.test(fm || '') && ok.test(fe || '') && fe <= fm ? '반환일이 사용 시작일과 같거나 앞입니다. 날짜를 확인하세요.' : '');
        return;
      }
      var bk = st.lsBroker === 'broker';
      T('lsBrokerHelp', bk ? '중개사가 쓰는 계약서에 맞춰 제12조(중개보수)·제13조(중개대상물 확인·설명서 교부)와 개업공인중개사 칸을 빈칸으로 넣습니다. 미납 세금·선순위 "있음"은 중개대상물 확인·설명서에 적는 것으로 표시됩니다.'
        : '직거래라 중개 관련 조항(제12조·제13조)과 개업공인중개사 칸은 뺍니다. 나머지 조항·특약·별지는 고르신 대로 법무부 표준계약서 문구를 씁니다.');
      show('lsAgBox', st.lsAgSide === 'll' || st.lsAgSide === 'tn');
      var ty = st.lsType || 'new';
      T('lsTypeHelp', ty === 'renew' ? '임차인이 계약갱신요구권(한 번만 쓸 수 있음)을 쓴 갱신입니다. 갱신된 기간은 2년이고, 보증금·차임은 5%를 넘겨 올릴 수 없습니다(주택임대차보호법 제6조의3, 제7조. 시·도 조례로 더 낮게 정한 지역은 그 비율).'
        : ty === 're' ? '서로 합의한 재계약은 갱신요구권을 쓴 것으로 보지 않아, 임차인은 나중에 갱신요구권을 쓸 수 있습니다(별지1).' : '');
      show('lsPrevBox', ty === 'renew');
      var pd = N(st.lsPrevDep), pr = N(st.lsPrevRent), dep = N(st.lsDep), rent = N(st.lsRent), rw = '';
      if (ty === 'renew') {
        if (pd && dep < pd && rent > pr) rw = '보증금 일부를 월세로 바꾸는 경우입니다. 바꾸는 금액에 연 10%와 "한국은행 기준금리 + 연 2%" 중 낮은 비율을 곱한 1년치 금액을 12로 나눈 월세까지만 받을 수 있습니다(주택임대차보호법 제7조의2, 시행령 제9조).';
        else if (pd && dep > Math.floor(pd * 1.05)) rw = '보증금이 갱신 전보다 5% 넘게 올랐습니다(갱신 전 ' + won(pd) + ', 5% 상한 ' + won(Math.floor(pd * 1.05)) + '). 갱신요구권으로 갱신할 때는 5%를 넘겨 올릴 수 없습니다(제7조 제2항).';
        else if (pr && rent > Math.floor(pr * 1.05)) rw = '월 차임이 갱신 전보다 5% 넘게 올랐습니다(갱신 전 ' + won(pr) + ', 5% 상한 ' + won(Math.floor(pr * 1.05)) + '). 갱신요구권으로 갱신할 때는 5%를 넘겨 올릴 수 없습니다(제7조 제2항).';
      }
      T('lsRenewWarn', rw);
      show('lsTaxNoteBox', !bk && st.lsTax === 'yes');
      show('lsSeniorNoteBox', !bk && st.lsSenior === 'yes');
      var down = N(st.lsDown), mid = N(st.lsMid), bal = dep - down - mid, bh = '';
      if (dep) bh = bal < 0 ? '<b>계약금과 중도금을 더한 금액이 보증금보다 큽니다.</b> 금액을 확인하세요.'
        : bal === 0 ? '계약금' + (mid ? '·중도금' : '') + '으로 보증금을 모두 치러 잔금 줄은 "없음"으로 들어갑니다. 이 경우 제5조의 계약금 해제(잔금 전 계약금 포기·배액 상환)는 쓰기 어렵습니다.'
        : '잔금은 보증금에서 계약금' + (mid ? '·중도금' : '') + '을 뺀 <b>' + won(bal) + '</b>으로 자동으로 들어갑니다. 계약금 비율은 법으로 정해져 있지 않습니다. 중도금' + (mid ? '' : '이 없으면 잔금') + '을 주기 전까지는 임차인은 계약금을 포기하고, 임대인은 계약금의 두 배를 돌려주고 계약을 해제할 수 있습니다(제5조).';
      T('lsBalHelp', bh);
      var rh = '';
      if (dep || rent) rh = (dep > 60000000 || rent > 300000)
        ? '<b>주택 임대차 신고 대상 금액입니다</b>(보증금 6천만원 또는 월 차임 30만원 초과). 신고 지역(특별자치시·특별자치도·시·자치구, 군은 광역시·경기도의 군)이면 계약일부터 30일 안에 임대인·임차인이 함께(계약서를 내면 한 사람이) 신고해야 하고, 계약서를 내고 신고하면 확정일자가 부여된 것으로 봅니다(부동산 거래신고법 제6조의2·제6조의5). 금액 변동 없이 기간만 늘린 갱신은 신고 대상이 아닙니다.'
        : '보증금 6천만원 이하·월 차임 30만원 이하라 주택 임대차 신고 대상이 아닙니다. 보증금을 지키려면 전입신고와 함께 확정일자를 따로 받으세요.';
      T('lsReportHelp', rh);
      var mt = st.lsMgType || 'fixed', tot = N(st.lsMgTotal);
      show('lsMgFixed', mt === 'fixed'); show('lsMgVarBox', mt === 'var'); show('lsMgItems', mt === 'fixed' && tot >= 100000);
      var ms = 0; for (var i = 1; i <= 8; i++) ms += N(st['lsMg' + i]);
      T('lsMgWarn', mt === 'fixed' && tot >= 100000 && ms && ms !== tot ? '항목별 합계 ' + won(ms) + '이 총액 ' + won(tot) + '과 다릅니다.' : '');
      var pw = '', mi = st.lsMoveIn, en = st.lsEnd;
      if (/^\d{4}-\d{2}-\d{2}$/.test(mi || '') && /^\d{4}-\d{2}-\d{2}$/.test(en || '')) {
        var a = mi.split('-'), two = new Date(+a[0] + 2, +a[1] - 1, +a[2] - 1), e = en.split('-'), ed = new Date(+e[0], +e[1] - 1, +e[2]);
        if (en <= mi) pw = '끝나는 날이 인도일과 같거나 앞입니다. 날짜를 확인하세요.';
        else if (ed < two) pw = '기간이 2년보다 짧습니다. 2년 미만으로 정해도 임차인은 2년을 주장할 수 있고, 정한 짧은 기간이 유효하다고 주장할 수도 있습니다(주택임대차보호법 제4조 제1항).';
      }
      // 중도금일이 잔금일보다 늦거나, 갱신 전 계약이 새 인도일 뒤에 끝나면 알린다(12/09 배포 전 재검증)
      var dre = /^\d{4}-\d{2}-\d{2}$/;
      if (!pw && N(st.lsMid) && dre.test(st.lsMidDate || '') && dre.test(st.lsBalDate || '') && st.lsMidDate > st.lsBalDate) pw = '중도금 지급일이 잔금 지급일보다 늦습니다. 날짜를 확인하세요.';
      if (!pw && ty !== 'new' && dre.test(st.lsPrevTo || '') && dre.test(mi || '') && st.lsPrevTo > mi) pw = '갱신 전 계약이 끝나는 날이 새 계약의 인도일보다 늦습니다. 날짜를 확인하세요.';
      T('lsPeriodWarn', pw);
      var rp = st.lsRepair === 'yes';
      show('lsRepairBox', rp); show('lsRepairByEtcBox', rp && st.lsRepairBy === 'etc'); show('lsRepairFailEtcBox', rp && st.lsRepairFail === 'etc');
      show('lsSp1Box', st.lsSp1 !== 'off'); show('lsSp3Box', st.lsSp3 !== 'off'); show('lsSp5Box', st.lsSp5 === 'yes');
      var sw = '';
      if (st.lsSp1 === 'off' || st.lsSp3 === 'off') sw = '표준계약서가 임차인 보호를 위해 넣어 둔 특약을 뺐습니다. 빼면 잔금 직후 근저당이 잡히거나 숨긴 체납 세금이 나와도 계약서로 대응하기 어려워집니다.';
      else if (st.lsTax === 'yes' && st.lsSp3 !== 'off' && !N(st.lsSp3Amt)) sw = '미납 세금을 "있음"으로 알렸는데 해제 기준 금액이 0이거나 비어 있습니다. 알린 미납 세금 금액 이상을 넣지 않으면 이미 알린 세금으로도 계약을 해제할 수 있게 읽힙니다.';
      else if (/^\d{4}-\d{2}-\d{2}$/.test(st.lsSp1Date || '') && /^\d{4}-\d{2}-\d{2}$/.test(mi || '') && st.lsSp1Date < mi) sw = '전입신고·확정일자 받기로 한 날이 집을 넘겨받는 날보다 앞입니다. 보통 인도일(잔금일)과 같은 날로 적습니다.';
      T('lsSpWarn', sw);
    },
    syncPick: function () {
      var st = this.state || {};
      // 12/09 알바 이력서: 생년월일로 만 나이·청소년 여부 안내, 18세 미만이 밤 10시~아침 6시를 적으면 경고
      var aah = document.getElementById('albaAgeHelp');
      if (aah && this.docType === 'resume') {
        // 생년월일: 2010-03-02 / 2010.3.2 / 2010/3/2 / 2010년 3월 2일 / 20100302. 없는 날짜·뒤에 다른 글자가 붙으면 판정하지 않는다
        var bt = String(st.birth || '').trim(), bm = /^(\d{4})\s*(?:[-.\/]|년)\s*(\d{1,2})\s*(?:[-.\/]|월)\s*(\d{1,2})\s*(?:일)?\.?$/.exec(bt) || /^(\d{4})(\d{2})(\d{2})$/.exec(bt);
        var td = this.today().split('-'), am = '', nightMsg = '';
        if (bm) {
          var by = +bm[1], bmo = +bm[2], bd = +bm[3], dt = new Date(by, bmo - 1, bd);
          var age = +td[0] - by - ((+td[1] * 100 + +td[2]) < (bmo * 100 + bd) ? 1 : 0);
          if (dt.getFullYear() === by && dt.getMonth() === bmo - 1 && dt.getDate() === bd && age >= 0 && age < 100) {
            if (age < 15) am = '<b>만 15세 미만</b>은 고용노동부장관이 발급한 취직인허증이 있어야 일할 수 있습니다(근로기준법 제64조).<br>';
            if (age < 18) am += '<b>만 18세 미만</b>이면 매장(사업주)이 <b>가족관계증명서와 부모님(친권자·후견인) 동의서</b>를 갖춰 두어야 해서, 채용되면 이 두 서류를 요청받습니다(근로기준법 제66조). 중학교에 다니면 18세 미만까지 취직인허증도 있어야 합니다(제64조). 하루 7시간·주 35시간까지 일할 수 있고, 합의하면 하루 1시간·주 5시간까지 늘릴 수 있습니다(제69조). 밤 10시~아침 6시와 휴일 근무는 원칙적으로 할 수 없고, 본인이 동의하고 사업주가 고용노동부장관 인가를 받은 경우에만 가능합니다(제70조). 근로계약서는 꼭 서면으로 받으세요(제67조).';
            if (+td[0] - by < 19) am += (am ? '<br>' : '') + '<b>' + (by + 19) + '년 1월 1일 전까지는 청소년</b>이라 소주방·호프처럼 주로 술을 파는 곳, 노래연습장, 숙박업(일부 제외) 등에서는 일할 수 없습니다(청소년보호법 제2조·제29조).';
            if (age < 18) {
              var night = false;
              night = F.docRender.albaNight(st.availTime);
              if (night) nightMsg = '18세 미만은 밤 10시~아침 6시에 일할 수 없는 것이 원칙입니다(근로기준법 제70조). 근무 가능 시간을 아침 6시~밤 10시 안으로 적는 편이 좋습니다.';
            }
          }
        }
        aah.innerHTML = am; aah.style.display = am ? '' : 'none';
        var anw = document.getElementById('albaNightWarn'); if (anw) { anw.textContent = nightMsg; anw.style.display = nightMsg ? '' : 'none'; }
      }
      // 12/09 사고경위서: 교통·차량을 고르면 차량 정보 칸, 확인자 서명란을 켜면 확인자 칸
      var acb = document.getElementById('acCarBox'); if (acb) acb.style.display = st.acType === 'car' ? '' : 'none';
      var acx = document.getElementById('acChkBox'); if (acx) acx.style.display = st.acChk === 'on' ? '' : 'none';
      // 합의서 이혼 종류: 위자료 나눠 주기 횟수 칸, 연금 세부 칸 열고 닫기
      var dvc = document.getElementById('dvAliCntBox');
      if (dvc) {
        dvc.style.display = st.dvAliPay === 'install' ? '' : 'none';
        var dch = document.getElementById('dvAliCntHelp'); if (dch) dch.style.display = dvc.style.display;
        var pb = document.getElementById('dvPenBox'); if (pb) pb.style.display = st.dvPen === 'split' || st.dvPen === 'none' ? '' : 'none';
        var ps = document.getElementById('dvPenSplit'); if (ps) ps.style.display = st.dvPen === 'split' ? '' : 'none';
      }
      // 근로계약서: 알바 요일별 근로시간·주 합계·4시간 휴게 예외 칸, 최저임금, 18세 미만 안내
      var ewh = document.getElementById('ecWageHelp');
      if (ewh && this.docType === 'contract') {
        var R = F.docRender, ek = (this.cfg && this.cfg.ecKind) || '';
        // 최저임금: 근로개시일(없으면 오늘)이 2027년이면 10,700원, 2026년에 시작해 2027년까지 이어지면(종료일 없음 포함) 1월부터 10,700원 안내
        var tdy = this.today(), ref0 = String(st.startDate || '') || tdy, endY = String(st.endDate || '');
        var MW = ref0 >= '2027-01-01' ? 10700 : 10320, spans27 = MW === 10320 && (!endY || endY >= '2027-01-01');
        var amt = Number(st.payAmount) || 0, wmsg = '';
        if (st.payType === '시급' && amt > 0 && amt < MW) wmsg = '<b>' + (MW === 10700 ? 2027 : 2026) + '년 최저임금(시간급 ' + MW.toLocaleString('ko-KR') + '원)보다 적습니다.</b> 최저임금에 못 미치는 임금은 그 부분이 무효이고 최저임금으로 정한 것으로 봅니다(최저임금법 제6조 제3항).' + (spans27 ? ' 계약이 2027년까지 이어지면 1월부터는 10,700원 이상이어야 합니다.' : '');
        else if (st.payType === '시급' && amt > 0 && amt < 10700 && spans27) wmsg = '<b>2027년 1월 1일부터는 최저임금이 시간급 10,700원</b>이라, 계약이 2027년까지 이어지면 1월부터 10,700원 이상을 줘야 합니다(고용노동부 고시).';
        else if (st.payType === '시급' || ek === 'part' || ek === 'daily') wmsg = '최저임금: 2026년 시간급 10,320원, 2027년 1월 1일부터 10,700원(고용노동부 고시). 일급은 하루 소정근로시간으로, 월급은 유급 주휴를 포함한 월 소정근로시간(주 40시간이면 209시간)으로 나눈 금액이 이보다 적지 않아야 합니다.';
        ewh.innerHTML = wmsg; ewh.style.display = wmsg ? '' : 'none';
        var mh = document.getElementById('ecMinorHelp');
        if (mh) mh.style.display = R && R.ecMinor && R.ecMinor(st, tdy) ? '' : 'none';
        if (ek === 'part' && R && R.ecPartInfo) {
          var info = R.ecPartInfo(st, tdy);
          for (var pn = 1; pn <= 6; pn++) { var hc = document.getElementById('pH' + pn); if (hc) { var rr = info.rows.filter(function (x) { return x.n === pn; })[0]; hc.textContent = rr && rr.work != null && rr.work >= 0 ? R.hmText(rr.work) : ''; } }
          var wh = document.getElementById('ecWeekHelp'), msg = '';
          if (info.rows.length) {
            msg = '1주 소정근로시간 합계 <b>' + R.hmText(info.week) + '</b>' + (info.week < 900 ? ' (주 15시간 미만: 주휴일·연차 미적용 대상, 4주 평균으로 판단)' : ' (주 15시간 이상: 주휴일 적용, 연차는 상시 5명 이상 사업장)');
            if (info.breakOut.length) msg += '<br><b>휴게시간이 근무시간 밖에 있는 날</b>: ' + info.breakOut.join(', ') + '. 휴게는 근로시간 도중에 줘야 하므로(근로기준법 제54조) 근로시간에서 빼지 않았습니다.';
            if (info.breakShort.length) msg += '<br><b>휴게시간이 부족한 날</b>: ' + info.breakShort.join(', ') + '. 4시간이면 30분, 8시간이면 1시간 이상 줘야 합니다.';
            if (info.week >= 900 && st.pHol === '없음') msg += '<br><b>주휴일을 "해당 없음"으로 골랐지만</b> 1주 소정근로시간이 15시간 이상입니다. 1주 소정근로일을 개근하면 주 1일 유급휴일을 줘야 합니다(근로기준법 제55조 제1항, 시행령 제30조, 상시 4명 이하 사업장도 적용).';
            if (info.minorNight.length) msg += '<br><b>18세 미만 야간근로</b>: ' + info.minorNight.join(', ') + '이 오후 10시~오전 6시에 걸립니다. 18세 미만은 이 시간과 휴일에 일을 시킬 수 없고, 본인 동의와 고용노동부장관 인가가 있어야 예외가 됩니다(근로기준법 제70조 제2항).';
            if (info.minorLong.length || info.minorWeekLong) msg += '<br><b>18세 미만 근로시간 한도 초과</b>: ' + (info.minorLong.length ? info.minorLong.join(', ') + ' 1일 7시간 초과' : '') + (info.minorWeekLong ? (info.minorLong.length ? ', ' : '') + '1주 35시간 초과' : '') + '. 합의해도 1일 1시간, 1주 5시간까지만 늘릴 수 있습니다(근로기준법 제69조).';
          }
          if (wh) { wh.innerHTML = msg; wh.style.display = msg ? '' : 'none'; }
          var rb = document.getElementById('ecRestBox'); if (rb) rb.style.display = info.four || st.pRestWaive === 'on' ? '' : 'none';
          var wd = document.getElementById('ecWaiveDate');
          if (wd) {
            wd.style.display = st.pRestWaive === 'on' && !info.waiveOk ? '' : 'none';
            wd.innerHTML = info.noStart ? '<b>근로개시일을 적지 않아 오늘 날짜로 봤습니다.</b> 2026년 12월 9일까지 일하는 날은 4시간 근무여도 30분 휴게를 줘야 하고, 이 문장은 12월 10일부터 효력이 있습니다.' : '<b>근로개시일이 2026년 12월 9일 이전</b>이라 그날까지는 4시간 근무일에도 30분 휴게를 줘야 합니다. 이 문장은 12월 10일부터 효력이 있습니다.';
          }
        }
      }
      // 합의서 형사 종류: 받은 날/지급 기한, 지급 방법 칸, 처벌불원서 별지 칸
      var cnp = document.getElementById('crNpBox');
      if (cnp) {
        cnp.style.display = st.crNonPros === 'on' ? '' : 'none';
        var cpl = document.getElementById('crPayDateLabel'); if (cpl) cpl.textContent = st.crPaid === 'due' ? '지급 기한' : '받은 날';
        var cpm = document.getElementById('crPayMethodBox'); if (cpm) cpm.style.display = st.crPaid === 'due' ? '' : 'none';
      }
      // 처벌불원서: 제출처에 따른 칸 이름·안내, 죄명 안내, 미성년·대리 제출 칸 열고 닫기
      var ngb = document.getElementById('npGuideBox');
      if (ngb) {
        var to = st.npTo || 'police', TXT = function (id, t) { var e = document.getElementById(id); if (e) e.innerHTML = t; };
        var PH = function (id, t) { var e = document.getElementById('f-' + id); if (e) e.placeholder = t; };
        TXT('npDeptLabel', to === 'court' ? '재판부 (선택)' : to === 'spo' ? '담당 검사실 (선택)' : '담당 부서·수사관 (선택)');
        TXT('npCaseLabel', to === 'court' ? '사건번호' : to === 'spo' ? '사건번호 (선택)' : '접수번호 (선택)');
        PH('npAgency', to === 'court' ? '서울○○지방법원' : to === 'spo' ? '서울○○지방공소청' : '서울○○경찰서');
        PH('npDept', to === 'court' ? '제○형사단독 / 제○형사부' : to === 'spo' ? '○○○호 검사실' : '수사과 ○○팀 / 수사관 ○○○');
        PH('npCaseNo', to === 'court' ? '2026고단1234' : to === 'spo' ? '통지서에 적힌 번호' : '2026-012345');
        TXT('npCaseHelp', to === 'court' ? '법원에서 받은 공소장·소환장이나 대법원 "나의 사건검색"에서 확인합니다. 재판 중인 사건은 사건번호를 꼭 적으세요.' : to === 'spo' ? '경찰이 사건을 공소청에 넘겼다는 통지에 적힌 번호입니다. 모르면 비워 두고 경찰 접수번호를 사건 개요에 적어도 됩니다.' : '경찰에서 받은 사건 접수 문자·통지서에 있습니다. 모르면 비워 두고 담당 수사관 이름을 적어도 됩니다.');
        TXT('npToHelp', to === 'court' ? '공소가 제기되어 재판 중이면 그 재판부가 있는 <b>법원</b>에 냅니다. 2025년 10월 10일 이후 수사가 시작된 사건은 전자소송(ecfs.scourt.go.kr) 형사공판 메뉴로도 낼 수 있습니다.' : to === 'spo' ? '경찰이 사건을 넘긴(송치) 뒤에는 <b>공소청</b>에 냅니다(2026년 10월 2일 검찰청에서 바뀜). 고소 취소·처벌불원 서면은 공소청이 접수할 수 있습니다(공소청사건사무규칙 제9조 제3항 단서).' : '아직 경찰이 조사 중이면 사건을 맡은 <b>경찰서</b>에 냅니다. 고소와 그 취소는 사법경찰관에게 합니다(형사소송법 제237조·제239조).');
        var gd = F.docRender && F.docRender.npGuide ? F.docRender.npGuide(st.npCrime) : null;
        ngb.style.display = gd ? '' : 'none';
        if (gd) { ngb.className = 'np-guide ' + gd.type; ngb.innerHTML = '<b>' + (gd.type === 'end' ? '처벌불원·고소 취소로 사건이 끝나는 죄' : gd.type === 'sent' ? '내도 사건이 끝나지 않는 죄' : '확인이 필요한 죄') + '</b>' + gd.text; }
        var mb = document.getElementById('npMinorBox'); if (mb) mb.style.display = st.npMinor === 'on' ? '' : 'none';
        var sb = document.getElementById('npSubBox'); if (sb) sb.style.display = st.npSub === 'agent' ? '' : 'none';
        TXT('npSubHelp', st.npSub === 'agent'
          ? '대신 내는 사람은 <b>위임장</b>과 작성자의 <b>인감증명서</b>(본인서명사실확인서로 대신할 수 있음, 본인서명사실 확인 등에 관한 법률 제13조)를 준비합니다. 문서 첨부란에 자동으로 들어갑니다(관계에 변호인·법무사를 적으면 빠집니다. 법원 예규도 이들은 예외로 둡니다). 경찰 고소취소장 서식 안내문은 위임장과 인감을, 법원 접수 예규(재판예규 제1856호 제2조 제3항)는 작성자의 인감증명서를 요구합니다. 공소청이나 담당 기관이 다른 서류를 요구하는지 미리 확인하세요. 반의사불벌죄의 처벌불원 결정은 작성자 본인이 해야 하고, 대리인은 제출만 맡습니다.'
          : '본인이 직접 낼 때는 <b>신분증</b>을 가져가 담당 수사관이나 법원 접수처에 냅니다. 법원은 접수 담당자가 신분증으로 본인인지 확인합니다(재판예규 제1856호 제2조 제1항).');
      }
      // 12/22 연장보육 신청 사유서: 고른 사유의 보장기간 칸·출산예정일, 미제출 사유 칸, 대리 신청인 칸 열고 닫기, 한쪽 사유만 고른 경우 경고
      if (this.cfg && this.cfg.ybKind && document.getElementById('ybPerSec')) {
        var ysp = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; return on; };
        var ysl = function (c) { return String(st['yb' + c] || '').split('|').filter(Boolean); }, yF = ysl('F'), yM = ysl('M'), yG = ysl('G');
        var yon = function (id) { return yF.indexOf(id) >= 0 || yM.indexOf(id) >= 0 || yG.indexOf(id) >= 0; }, anyPer = false;
        ((F.docRender && F.docRender.YB_ROWS) || []).forEach(function (r) { if (r.p && ysp('ybPBox' + r.id, yon(r.id))) anyPer = true; });
        ysp('ybPerHelp', anyPer);   // 출산예정일만 열렸을 때는 "기간을 적으세요" 안내를 숨긴다
        if (ysp('ybDueBox', yon('c4') || yon('c5'))) anyPer = true;
        ysp('ybPerSec', anyPer);
        var yno = String(st.ybNo || '').split('|');
        ysp('ybNoDenyBox', yno.indexOf('deny') >= 0); ysp('ybNoNoneBox', yno.indexOf('none') >= 0); ysp('ybNoEtcBox', yno.indexOf('etc') >= 0);
        ysp('ybAgBox', st.ybWho === 'agent');
        var yw = document.getElementById('ybOneWarn');
        if (yw) {
          var one = !yG.length && (yF.length > 0) !== (yM.length > 0);
          yw.textContent = one ? (yF.length ? '부' : '모') + '의 사유만 골랐습니다. 취업·구직·학업 같은 사유는 부와 모 모두 사유가 있어야 연장보육 자격이 나옵니다(예: 부 임금근로, 모 구직). ' + (yF.length ? '모' : '부') + '의 사유도 고르거나, 한부모·다자녀처럼 가구 사유가 있으면 가구 사유에서 고르세요.' : '';
          yw.style.display = one ? '' : 'none';
        }
      }
      // 12/22 무상거주 사실확인서: 친척·기타를 고르면 괄호 칸을 열고, 확인자 구분에 따라 함께 낼 서류 안내
      if (this.cfg && this.cfg.flKind && document.getElementById('flRelEtcBox')) {
        var flr = st.flRel, fe = document.getElementById('flRelEtcBox'), fl = document.getElementById('flRelEtcL'), fh = document.getElementById('flCTypeHelp');
        fe.style.display = flr === 'kin' || flr === 'etc' ? '' : 'none';
        if (fl) fl.textContent = flr === 'etc' ? '기타 관계' : '친척 관계';
        var fw = document.getElementById('flToWarn'); if (fw) fw.style.display = st.flFrom && st.flTo && st.flTo < st.flFrom ? '' : 'none';
        var fa = document.getElementById('flAgreeHelp'); if (fa) fa.innerHTML = st.flCType === 'tenant' ? '이 동의는 <b>건물 소유자 본인</b>이 하는 표시입니다. 확인자가 전월세 계약자이면 건물주에게 따로 받아야 하므로, 받기 어려우면 비워 두고 건축물대장·등기부등본이나 전월세계약서를 내세요(서식 제출서류 ②·④).'
          : '건물 소유자가 동의하면 공단 담당자가 건축물대장·등기부등본을 전산으로 확인하므로 서류를 따로 내지 않아도 됩니다(「전자정부법」 제36조, 서식 제출서류 ②). 동의 칸에도 건물주가 직접 서명하거나 도장을 찍습니다. 고르지 않으면 빈칸으로 남습니다.';
        if (fh) fh.innerHTML = st.flCType === 'tenant' ? '전세·월세로 사는 사람이 그 집에 무상으로 살게 해 준 경우입니다. <b>확정일자가 있는 전월세계약서</b>를 함께 내고, 계약서의 주소가 무상거주자의 주소와 같아야 합니다(서식 제출서류 ④).'
          : '집주인이 무상으로 살게 해 준 경우입니다. 건축물대장·등기부등본의 주소가 무상거주자의 주소와 같아야 하고, 건물주가 아래 행정정보 공동이용에 동의하면 이 서류는 내지 않아도 됩니다(서식 제출서류 ②).';
      }
      if (this.cfg && this.cfg.qnKind) this.qnSync();   // 12/24 큐넷 제출용 경력증명서: 줄 보이기·기간·경고
      // 12/24 명도확인서: 공동 매수인·인도 내용 칸 열고 닫기, 명도일이 작성일보다 뒤면 경고
      if (this.cfg && this.cfg.myKind && document.getElementById('myJointBox')) {
        document.getElementById('myJointBox').style.display = st.myJoint === 'on' ? '' : 'none';
        var mxb = document.getElementById('myExtraBox'); if (mxb) mxb.style.display = st.myExtra === 'on' ? '' : 'none';
        this.myWarn();
      }
      // 12/22 기부금 영수증: 지점·모집처·근거법령 직접 입력 칸 열고 닫기, 개인·법인 라벨, 안내
      if (this.cfg && this.cfg.dnKind && document.getElementById('dnBrBox')) {
        var DSP = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; };
        var DTX = function (id, t) { var e = document.getElementById(id); if (e) e.innerHTML = t; };
        var dcorp = st.dnDonorType === 'corp';
        DSP('dnBrBox', st.dnBranch === 'on'); DSP('dnViaBox', st.dnVia === 'on'); DSP('dnLawEtcBox', st.dnLaw === 'etc');
        DTX('dnDonorL', dcorp ? '법인명' : '성명'); DTX('dnDonorIdL', dcorp ? '사업자등록번호' : '주민등록번호'); DTX('dnDonorAddrL', dcorp ? '소재지' : '주소');
        DTX('dnDonorHelp', dcorp ? '법인 기부자에게는 법인세법 시행규칙 별지 제63호의3서식으로 발급합니다. 칸은 개인용과 같고 문서 머리의 서식 번호가 바뀝니다.'
          : '개인 기부자에게는 소득세법 시행규칙 별지 제45호의2서식으로 발급합니다. 주민등록번호는 기부자가 공제받는 데 필요해 서식에 칸이 있습니다. 폼다는 입력한 내용을 서버로 보내지 않습니다.');
        DTX('dnLawHelp', st.dnLaw === '405' ? '종교 목적으로 허가받은 비영리법인과 그 소속단체가 해당합니다. 해당하는지는 정관과 실제 활동으로 판단합니다(서면-2018-법인-3774). ' + (dcorp ? '법인 기부자의 기부금 구분 코드는 보통 40(일반기부금)입니다. 41(종교단체 기부금)은 개인 기부자용 코드입니다.' : '기부금 구분 코드는 보통 41(종교단체 기부금)입니다.')
          : '서식 뒤쪽 작성방법 1번 표에서 단체를 공제 대상으로 정한 법령을 고릅니다. 앞의 숫자는 그 표의 코드이고, 문서 근거법령 칸에는 법령 이름이 들어갑니다.');
        DTX('dnTypeHelp', st.dnType === 'goods' ? '현물은 품명·수량·단가를 적고 금액은 수량×단가로 계산됩니다. 단가는 ' + (dcorp ? '특례기부금과 특수관계 없는 곳에 한 일반기부금은 장부가액, 그 밖에는 장부가액과 시가 중 큰 금액을 적습니다(별지 제63호의3서식 작성방법 4).' : '장부가액과 시가 중 큰 금액을 적습니다(별지 제45호의2서식 작성방법 4).')
          : '돈으로 받은 기부금입니다. 연월일과 금액만 적습니다(서식 작성방법 4: 내용란은 현물일 때만 적음).');
      }
      // 12/23 현금수령증: 명목에 따라 칸 열고 닫기, 급여 실수령액·현금+이체 나누기·남은 금액 안내
      if (this.cfg && this.cfg.crKind && document.getElementById('crWageBox')) {
        var CRD = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; };
        var CRT = function (id, t) { var e = document.getElementById(id); if (e && e.innerHTML !== t) e.innerHTML = t; };
        var crc = F.docRender.crCalc(st), cw = st.crWhy || '', won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
        CRD('crEtcBox', cw === 'etc'); CRD('crItemBox', !crc.pay && cw !== 'etc'); CRD('crWageBox', crc.pay);
        CRD('crMixBox', st.crHow === 'mix'); CRD('crPartBox', st.crPart === 'on'); CRD('crAgBox', st.crAgent === 'on');
        var CRI = {
          goods: ['무엇의 대금인가요 (선택)', '예: 중고 노트북 1대'], deposit: ['관련 계약 (선택)', '예: 2027. 1. 5. ○○동 아파트 임대차계약'], mid: ['관련 계약 (선택)', '예: 2027. 1. 5. ○○동 아파트 매매계약'],
          bal: ['관련 계약 (선택)', '예: 중고 승용차(12가 3456) 매매'], guar: ['관련 계약 (선택)', '예: ○○동 원룸 월세 보증금'], loan: ['빌려준 돈 (선택)', '예: 2026. 3. 2. 빌려준 500만원 중 일부'],
          settle: ['어떤 일의 합의금인가요 (선택)', '예: 2026. 11. 3. 주차장 접촉 사고'],
        }[cw] || ['내용 (선택)', ''];
        CRT('crItemL', CRI[0]); var cie = document.getElementById('f-crItem'); if (cie && cie.placeholder !== CRI[1]) cie.placeholder = CRI[1];
        CRT('crPNameL', crc.pay ? '사업장(회사) 이름 또는 대표자' : '성명');
        var cwh = {
          wage: '급여를 현금으로 주는 것은 괜찮지만(근로기준법 제43조), 이 확인서와 별도로 임금 구성·계산 방법·공제 내역을 적은 <a href="/tools/payslip.html">임금명세서</a>를 줘야 합니다. 주지 않으면 500만원 이하 과태료입니다(제48조 제2항, 제116조). 받은 사람은 실제로 손에 받은 금액만 적고 서명하세요. 퇴직금은 55세 이후 퇴직 같은 예외가 아니면 근로자의 개인형퇴직연금(IRP) 계좌로 옮겨 주는 방법으로 지급해야 해서 이 문서의 명목에는 넣지 않았습니다(근로자퇴직급여 보장법 제9조 제2항, 시행령 제3조의2).',
          deposit: '계약금·중도금·잔금·보증금은 계약서에도 "○○원을 받았다"고 적어 두면 더 확실합니다. 주택을 빌리는 계약이면 <a href="/tools/lease-contract.html">임대차계약서</a>를 함께 쓰세요.',
          loan: '빌려준 돈을 다 돌려받았다면, 갚은 사람은 차용증을 돌려 달라고 할 수 있습니다(민법 제475조). 일부만 받았다면 "나눠 받는 돈"을 켜서 남은 금액을 적어 두세요. 처음 빌려줄 때는 <a href="/tools/loan.html">차용증</a>을 씁니다.',
          settle: '합의금을 받으면서 처벌을 원하지 않는다는 뜻이나 더 청구하지 않는다는 약속까지 남기려면 <a href="/tools/agreement.html">합의서</a>나 <a href="/tools/non-punishment.html">처벌불원서</a>를 따로 쓰세요. 이 문서는 돈을 받았다는 확인만 합니다.',
        };
        cwh.mid = cwh.bal = cwh.guar = cwh.deposit;
        CRT('crWhyHelp', cwh[cw] || '');
        var wc = '';
        if (crc.netShow) {
          wc = '실수령액 ' + won(crc.net) + (crc.amt && crc.amt !== crc.net ? ' · 이번에 받은 금액(' + won(crc.amt) + ')과 다릅니다. 실제로 받은 금액을 확인하세요.' : '');
        }
        CRT('crWageCalc', wc);
        CRT('crHowHelp', st.crHow === 'mix' ? (crc.mixBad ? '현금으로 받은 금액을 받은 금액보다 적게 적으세요.' : '계좌이체 ' + won(crc.bank) + '. 이체 기록도 함께 보관하세요.')
          : st.crHow === 'bank' ? '계좌로 받았으면 계좌이체로 그대로 적으세요. 이체 기록이 가장 확실한 증거이고, 이 문서는 무슨 돈인지를 남기는 데 씁니다.' : '현금은 기록이 남지 않으니 받은 날 바로 써서 서명하세요.');
        CRT('crPartHelp', st.crPart !== 'on' ? '' : !crc.part ? '전체 금액을 적으면 남은 금액을 계산합니다.' : crc.left < 0 ? '받은 금액이 전체 금액보다 많습니다. 금액을 확인하세요.' : crc.left === 0 ? '남은 금액 0원: 전액을 받았습니다.' : '남은 금액 ' + won(crc.left));
      }
      // 현금보관증: 반환 기일·계좌 칸 열고 닫기, 반환 기일 경고, 돌려줄 날 안내
      var krb = document.getElementById('kpRetDateBox');
      if (krb) {
        krb.style.display = st.kpRetType === 'demand' ? 'none' : '';
        var kab = document.getElementById('kpAcctBox'); if (kab) kab.style.display = st.kpRetMethod === 'account' ? '' : 'none';
        var krw = document.getElementById('kpRetWarn'); if (krw) krw.style.display = st.kpRetType !== 'demand' && st.kpRetDate && st.date && st.kpRetDate < st.date ? '' : 'none';
        var krh = document.getElementById('kpRetHelp');
        var kpNoUse = String(st.kpTerms || '').split('|').indexOf('nouse') >= 0;
        if (krh) krh.textContent = st.kpRetType === 'demand' || !st.kpRetDate ? '돌려줄 날을 정하지 않으면 맡긴 사람은 언제든 돌려 달라고 할 수 있습니다(민법 ' + (kpNoUse ? '제699조' : '제702조') + '). 문서에는 "맡긴 사람이 돌려 달라고 하면 즉시"로 들어갑니다.' : kpNoUse ? '날짜를 정해도 맡긴 사람은 그 전에 언제든 돌려 달라고 할 수 있습니다(민법 제698조).' : '아래 약속에서 "동의 없이 쓰지 않음"을 빼면 빌린 돈과 비슷하게 다뤄져(민법 제702조) 정한 날 전에는 돌려 달라기 어려울 수 있습니다.';
      }
      // 12/17 납품확인서: 문제 칸·부가세 칸 열고 닫기, 안내
      var nib = document.getElementById('nbIssueBox');
      if (nib && this.cfg && this.cfg.nbKind) {
        nib.style.display = st.nbCheck === 'part' ? '' : 'none';
        var nvb = document.getElementById('nbVatBox'); if (nvb) nvb.style.display = st.nbPrice === 'on' ? '' : 'none';
        var nsv = st.nbWhat === 'service';
        var nih = document.getElementById('nbItemsH'); if (nih) nih.textContent = nsv ? '납품한 용역 결과물' : '납품한 물품';
        var nwh = document.getElementById('nbWhatHelp'); if (nwh) nwh.textContent = nsv ? '외주 작업 결과물을 넘길 때 고릅니다. 내용·검수 기준 칸에 계약서나 과업지시서의 검수 기준을 그대로 옮겨 적으면 나중에 "다 했다·덜 했다" 다툼을 줄입니다.' : '납품한 물건의 이름·규격·수량을 발주서와 같은 이름으로 적습니다.';
        var nth = document.getElementById('nbTitleHelp'); if (nth) nth.textContent = st.nbTitle === 'slip' ? '납품서는 물건과 함께 보내는 문서입니다. 받는 쪽 확인란에 서명을 받아 돌려받으면 납품확인서처럼 쓸 수 있습니다.' : '납품확인서는 납품한 쪽이 만들어 받은 쪽에 확인 서명을 받는 문서입니다. 받은 쪽이 직접 써 주는 문서는 인수증입니다.';
        var nch = document.getElementById('nbCheckHelp');
        if (nch) nch.innerHTML = (st.nbCheck === 'before' ? '검수 전이라도 받았다는 확인부터 받아 둘 수 있습니다. ' : st.nbCheck === 'part' ? '문제가 있는 품목과 수량, 어떻게 처리하기로 했는지(교환·재납품 등)를 적으면 문서에 그대로 들어갑니다. ' : '') +
          (nsv
            ? '하도급 거래에서 디자인·소프트웨어 같은 결과물을 맡겼다면 원사업자는 받으면 검사 전이라도 즉시 수령증명서를 내줘야 하고(하도급법 제8조 제2항), 정당한 사유 없이 받은 날부터 10일 안에 검사 결과를 서면으로 알리지 않으면 합격한 것으로 봅니다(제9조 제2항). 청소·경비처럼 역무를 맡긴 경우에는 이 두 조항이 적용되지 않습니다. 하도급대금은 용역 수행을 마친 날부터 60일 안에 줘야 해서(제13조 제1항) 마친 날을 정확히 적어 두세요.'
            : '하도급 거래라면 원사업자는 물품을 받으면 검사 전이라도 즉시 수령증명서를 내줘야 하고(하도급법 제8조 제2항), 정당한 사유 없이 받은 날부터 10일 안에 검사 결과를 서면으로 알리지 않으면 합격한 것으로 봅니다(제9조 제2항). 하도급대금은 받은 날부터 60일 안에 줘야 해서(제13조 제1항) 납품일을 정확히 적어 두세요.');
      }
      // 12/17 인수증: 차량 칸·확인한 문제·유보 문구 열고 닫기, 안내
      var tcb = document.getElementById('tkCarBox');
      if (tcb && this.cfg && this.cfg.tkKind) {
        var tw = st.tkWhat || 'goods';
        tcb.style.display = tw === 'car' ? '' : 'none';
        var tib = document.getElementById('tkIssueBox'); if (tib) tib.style.display = st.tkCheck === 'issue' ? '' : 'none';
        var thb = document.getElementById('tkHiddenBox'); if (thb) thb.style.display = st.tkCheck === 'ok' ? '' : 'none';   // 유보 문구는 이상 없음일 때만 문서에 들어간다
        var tih = document.getElementById('tkItemsH'); if (tih) tih.textContent = tw === 'docs' ? '넘겨받은 서류' : tw === 'car' ? '차량과 함께 받은 것' : '넘겨받은 물품';
        var twh = document.getElementById('tkWhatHelp');
        if (twh) twh.textContent = tw === 'docs' ? '원본인지 사본인지와 부수를 적어 두면, 나중에 원본을 돌려 달라거나 받은 적 없다는 다툼을 줄일 수 있습니다.' : tw === 'car' ? '차량번호·주행거리·연료와 열쇠·서류처럼 함께 받은 것을 적습니다. 렌트·회사 차량 반납, 중고차를 넘겨받을 때 씁니다.' : '받은 물건의 이름·규격·수량을 적습니다. 주문서나 거래명세서와 대조해 보고 적으세요.';
        var tch = document.getElementById('tkCheckHelp');
        if (tch) tch.innerHTML = (st.tkCheck === 'ok' ? '"이상 없이 인수하였음"이 들어갑니다. 겉으로 확인하지 못한 하자까지 문제없다고 확인한 것처럼 읽히지 않게 위 유보 문구를 함께 넣는 것이 좋습니다. ' : st.tkCheck === 'issue' ? '부족하거나 파손된 것을 구체적으로 적으면 문서에 그대로 들어갑니다. 사진도 함께 남겨 두세요. ' : '') +
          '상인끼리 사고판 물건이면 받은 쪽은 받는 대로 바로 검사해서, 하자나 수량 부족을 찾으면 즉시 판 쪽에 알려야 합니다. 알리지 않으면 계약 해제·대금 감액·손해배상을 청구하지 못합니다. 바로 찾을 수 없는 하자도 6개월 안에 찾았다면 찾은 즉시 알려야 합니다(상법 제69조, 판 쪽이 알고 있었던 하자는 예외).';
      }
      // 품의서: 예산 칸 열고 닫기
      var pbb = document.getElementById('pmBgtBox'); if (pbb) pbb.style.display = st.pmBudget === 'on' ? '' : 'none';
      var pdw = document.getElementById('pmDueWarn');
      if (pdw) { var early = st.pmDue && st.date && st.pmDue < st.date; pdw.style.display = early ? '' : 'none'; }
      // 탄원서: 제출처에 따른 칸 이름·안내, 탄원인 처지별 안내, 연명부 칸
      var ptb = document.getElementById('ptToHelp');
      if (ptb) {
        var pto = st.ptTo || 'court', T2 = function (id, t) { var e = document.getElementById(id); if (e) e.innerHTML = t; };
        var P2 = function (id, t) { var e = document.getElementById('f-' + id); if (e) e.placeholder = t; };
        var strictK = this.cfg && this.cfg.ptKind === 'strict';
        T2('ptOfH', pto === 'court' ? '피고인' : '피의자');
        T2('ptDeptLabel', pto === 'court' ? '재판부 (선택)' : pto === 'spo' ? '담당 검사실 (선택)' : '담당 부서·수사관 (선택)');
        T2('ptCaseLabel', pto === 'court' ? '사건번호' : pto === 'spo' ? '사건번호 (선택)' : '접수번호 (선택)');
        P2('ptAgency', pto === 'court' ? '서울○○지방법원' : pto === 'spo' ? '서울○○지방공소청' : '서울○○경찰서');
        P2('ptDept', pto === 'court' ? '제○형사단독 / 제○형사부' : pto === 'spo' ? '○○○호 검사실' : '수사과 ○○팀 / 수사관 ○○○');
        P2('ptCaseNo', pto === 'court' ? '2026고단1234' : pto === 'spo' ? '통지서에 적힌 번호' : '2026-012345');
        T2('ptCaseHelp', pto === 'court' ? '사건번호는 공소장·소환장이나 대법원 "나의 사건검색"에서 확인합니다. 재판 중인 사건은 사건번호와 재판부를 적어야 기록에 제대로 붙습니다.' : '번호를 모르면 비워 두고 죄명과 피의자 이름으로 사건을 특정해도 됩니다. 사건관계인이나 가족이라면 담당 수사관에게 번호를 물어볼 수 있습니다.');
        T2('ptToHelp', pto === 'court'
          ? '기소되어 재판 중이면 재판부가 있는 <b>법원</b>에 우편이나 방문으로 냅니다. 형사 전자소송은 피고인·변호인·피해자 같은 소송관계인이 쓰는 것이라 <b>제3자 탄원인은 보통 종이</b>로 냅니다(재판장 허가를 받으면 전자 제출도 할 수 있습니다).'
          : pto === 'spo'
            ? '경찰이 사건을 넘긴(송치) 뒤에는 사건이 있는 <b>공소청</b>에 냅니다(2026년 10월 2일 검찰청에서 바뀜). 우편·방문이나 형사사법포털 "진정서/탄원서" 민원으로 낼 수 있습니다.'
            : '경찰이 조사 중이면 사건을 맡은 <b>경찰서</b> 담당 수사관에게 우편이나 방문으로 냅니다. 형사사법포털의 온라인 탄원서 제출은 적용 대상이 사건관계인과 그 가족·대리인·변호인으로 안내되어 있습니다. 구속영장 심사 전이라면 변호인에게 전해 의견서와 함께 내 달라고 부탁하세요.');
        var role = st.ptRole || '';
        T2('ptRoleHelp', strictK
          ? (role === 'victim' ? '탄원서와 별도로, 재판이 열리면 피해자는 법정에서 <b>의견을 진술</b>하게 해 달라고 신청할 수 있고, 재판장이 진술 대신 의견을 적은 서면을 내게 할 수도 있습니다(형사소송법 제294조의2, 형사소송규칙 제134조의10·제134조의11).'
            : role === 'third' ? '사건을 직접 겪지 않았다면 아는 사실만 적고, 어떤 관계로 알게 됐는지 밝히세요. 사건과의 관계를 밝히지 못한 채 서명만 모은 탄원서는 진정성을 확인하기 어려워 반영이 약할 수 있습니다.'
            : role === 'family' ? '피해자가 겪는 어려움을 곁에서 본 대로 적으세요. 피해자가 원하지 않는 내용은 넣지 않는 것이 좋습니다.' : '')
          : (role === 'victim' ? '피해자가 처벌을 원하지 않는다는 뜻은 <a href="/tools/non-punishment.html">처벌불원서</a>로 밝히는 것이 정확합니다. 피해자의 처벌불원은 양형기준의 감경 인자이고, 폭행처럼 반의사불벌죄면 사건이 끝납니다.'
            : role === 'friend' ? '알고 지낸 기간과 만난 자리를 구체적으로 적으면 관계가 분명해집니다. 직장 동료라면 재직증명서를 붙이기도 합니다.'
            : role === 'family' ? '함께 지내며 본 일과 앞으로 곁에서 할 일을 구체적으로 적으면 좋습니다. 관계를 보여 주려고 가족관계증명서를 붙이기도 합니다.' : ''));
        var rh = document.getElementById('ptRoleHelp'); if (rh) rh.style.display = rh.innerHTML ? '' : 'none';
        T2('ptVictimHelp', '성범죄 사건이라면 피해자의 이름이나 알아볼 수 있는 정보는 꼭 필요한 만큼만 적고, 인터넷에 올리지 마세요(성폭력처벌법 제24조 제2항).');
        var plb = document.getElementById('ptListBox'); if (plb) plb.style.display = st.ptList === 'on' ? '' : 'none';
        var ofw = pto === 'court' ? '피고인' : '피의자';
        T2('ptRelLabel', strictK ? '관계 (선택)' : ofw + (pto === 'court' ? '과' : '와') + '의 관계');
        if (!strictK) P2('ptRel', '예: ' + ofw + '의 이모 / 직장 동료');
        // 연명부는 한 장 15줄: 넘는 이름은 문서에 들어가지 않으므로 알린다
        var nLn = String(st.ptListN || '').split('\n').filter(function (l) { return l.trim(); }).length, lw = document.getElementById('ptListWarn');
        if (lw) { lw.style.display = st.ptList === 'on' && nLn > 15 ? '' : 'none'; lw.textContent = nLn > 15 ? '연명부 한 장에는 15명까지 들어가요. ' + (nLn - 15) + '명은 문서에 들어가지 않았어요. 연명부를 한 장 더 출력해 직접 적어 주세요.' : ''; }
      }
      if (this.cfg && this.cfg.variant === 'lease') this.syncLease(st);
      if (this.cfg && this.cfg.variant === 'complaint') this.syncComplaint(st);
      if (this.cfg && this.cfg.variant === 'parentconsent') this.syncParentConsent(st);
      if (this.cfg && this.cfg.variant === 'trip') this.syncTrip(st);
      if (this.cfg && this.cfg.variant === 'minutes') this.syncMinutes(st);
      if (this.cfg && this.cfg.variant === 'reflection') this.syncReflection(st);
      if (this.cfg && this.cfg.variant === 'privacy') this.syncPrivacy(st);
      if (this.cfg && this.cfg.ciKind) this.syncCi(st);
      if (this.cfg && this.cfg.cmKind) this.syncCompare(st);   // 12/23 비교견적서
      if (this.cfg && this.cfg.lpKind) this.syncLp(st);   // 12/21 임대차 내용증명
      if (this.cfg && this.cfg.empKind === 'interview') this.syncInterview(st);   // 12/21 면접확인서
      if (this.cfg && this.cfg.lcKind) this.syncLoan();   // 12/18 금전소비대차 계약서 칩(개인·회사, 지급, 저당권, 특약)
      var bs = document.querySelectorAll('[data-pick]');
      for (var i = 0; i < bs.length; i++) { var pk = bs[i].getAttribute('data-pick'), pv = st[pk]; if (pk === 'cpCrime') pv = String(pv || '').trim().replace(/죄$/, '');   // 고소장: "사기죄"로 직접 적어도 사기 칩에 불
        bs[i].classList.toggle('on', pv === bs[i].getAttribute('data-v')); }
      var ms = document.querySelectorAll('[data-multi]');
      for (var mi = 0; mi < ms.length; mi++) ms[mi].classList.toggle('on', String(st[ms[mi].getAttribute('data-multi')] || '').split('|').indexOf(ms[mi].getAttribute('data-v')) >= 0);
      // 위임장: 공식 서식이 따로 있는 업무 안내, 가족관계증명서 위임장이 필요한 관계인지
      var ob = document.getElementById('mdOffBox');
      if (ob) { var oc = MD_OFFICIAL[st.mdOff]; ob.innerHTML = oc || ''; ob.style.display = oc ? '' : 'none'; }
      var mw = document.getElementById('mdWarn');
      if (mw) { var bad = st.decDate && st.date && st.date < st.decDate; mw.textContent = bad ? '작성일이 사망일보다 앞입니다. 사망일 이후에 작성·발급한 위임장과 인감증명서를 요구하는 은행이 있습니다.' : ''; mw.style.display = bad ? '' : 'none'; }
      var fh = document.getElementById('famRelHelp');
      if (fh) fh.innerHTML = st.famRel === 'self' ? '<b>위임장이 필요 없습니다.</b> 배우자와 직계혈족(부모·자녀·조부모·손자녀)은 본인처럼 직접 신청할 수 있습니다(가족관계등록법 제14조). 신분증만 가지고 가세요. 인터넷(전자가족관계등록시스템)으로는 본인·배우자·부모·자녀만 발급할 수 있어 조부모·손자녀는 창구를 이용합니다(법 제14조의2).'
        : st.famRel === 'other' ? '<b>위임장이 필요합니다.</b> 형제자매나 그 밖의 사람은 이 위임장 원본과 위임인의 신분증 사본을 함께 내야 합니다.' : '';
      var h = document.getElementById('ppHint'); if (h) h.style.display = /전세/.test(st.purpose || '') ? '' : 'none';
      // 날짜 앞뒤가 바뀌었으면 입력칸 아래에 한 줄 경고(재직·위촉증명서)
      var w = document.getElementById('empWarn');
      if (w) {
        var iss = st.date || this.today(), msg = '';   // 발급일 칸이 비면 문서처럼 오늘 날짜로 본다
        var ek = this.cfg && this.cfg.empKind, off = ek === 'daycare' || ek === 'wage';
        var tm = function (t) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
        var sameT = function (a, b) { return tm(a) != null && tm(a) === tm(b); };
        var brk = parseInt(st.breakMin, 10) || 0, sp0 = (tm(st.wkStart) != null && tm(st.wkEnd) != null) ? ((tm(st.wkEnd) - tm(st.wkStart) + 1440) % 1440) : null;
        if (st.hireDate && iss && st.hireDate > iss) msg = (this.cfg && this.cfg.entrust ? '위촉 시작일' : off ? '고용 시작일' : '입사일') + '이 ' + (off ? '작성일자' : '발급일') + '보다 뒤입니다. 날짜를 확인하세요.';
        else if (off && st.endDate && iss && st.endDate < iss) msg = '고용 종료일이 작성일자보다 앞입니다. 이 서식은 지금 고용되어 있음을 확인하는 서식이니, 끝난 고용이면 경력증명서를 쓰세요.';
        else if ((ek === 'alba' || ek === 'daycare') && !String(st.wkNote || '').trim() && sameT(st.wkStart, st.wkEnd)) msg = '출근 시각과 퇴근 시각이 같습니다. 시각을 확인하세요.';
        else if (ek === 'wage' && (sameT(st.amStart, st.amEnd) || sameT(st.pmStart, st.pmEnd))) msg = '근로 시작과 끝 시각이 같습니다. 시각을 확인하세요.';
        else if (ek === 'alba' && !String(st.wkNote || '').trim() && sp0 && brk >= sp0) msg = '휴게시간이 근무시간보다 길거나 같습니다. 휴게시간을 확인하세요.';
        else if (ek === 'en' && st.returnDate && !(st.leaveFrom && st.leaveTo)) msg = '복귀일은 휴가 시작일·종료일을 함께 넣어야 문서에 들어갑니다.';
        else if (ek === 'en' && st.leaveTo && iss && st.leaveTo < iss) msg = '휴가 기간이 발급일보다 과거입니다. 다녀올 휴가 날짜인지 확인하세요.';
        else if (ek === 'en' && String(st.birth || '').trim() && !/^\d{4}-\d{2}-\d{2}$/.test(String(st.birth).trim()) && !(F.docRender && F.docRender.birthIso && F.docRender.birthIso(st.birth))) msg = '생년월일을 날짜로 읽을 수 없어 문서에서 비웠습니다. 1990-05-20처럼 넣으세요.';
        else if (st.hireDate && st.endDate && st.endDate < st.hireDate && this.cfg && this.cfg.empKind !== 'en') msg = (this.cfg && this.cfg.haechok ? '해촉일' : (this.cfg.empKind === 'daycare' || this.cfg.empKind === 'wage') ? '고용 종료일' : '위촉 종료일') + '이 시작일보다 앞입니다. 날짜를 확인하세요.';
        else if (this.cfg && this.cfg.empKind === 'en' && st.leaveFrom && st.leaveTo && st.leaveTo < st.leaveFrom) msg = '휴가 종료일이 시작일보다 앞입니다. 날짜를 확인하세요.';
        else if (this.cfg && this.cfg.empKind === 'en' && st.leaveTo && st.returnDate && st.returnDate <= st.leaveTo) msg = '복귀일이 휴가 종료일과 같거나 앞입니다. 휴가가 끝난 다음 근무일을 넣으세요.';
        else if (this.cfg && this.cfg.empKind === 'en' && (st.leaveFrom ? 1 : 0) + (st.leaveTo ? 1 : 0) === 1) msg = '휴가 시작일과 종료일을 둘 다 넣어야 휴가 문단이 들어갑니다.';
        else if (this.cfg && this.cfg.haechok && st.endDate && iss && st.endDate > iss) msg = '해촉일이 발급일보다 뒤입니다. 해촉증명서는 계약이 끝난 뒤에 발급하는 서류입니다. 날짜를 확인하세요.';
        else if (this.cfg && this.cfg.haechok && st.lastPay && st.hireDate && st.lastPay < st.hireDate) msg = '마지막 보수 지급일이 위촉 시작일보다 앞입니다. 날짜를 확인하세요.';
        w.textContent = msg; w.style.display = msg ? '' : 'none';
      }
      // 사직서: 퇴직일이 작성일 1개월 안이면 민법 660조 안내, 권고사직서에 "일신상" 문구면 경고
      var rw = document.getElementById('rsWarn');
      if (rw) {
        var pd = function (t) { var m = String(t || '').match(/(\d{4})\s*[-.년]?\s*(\d{1,2})\s*[-.월]?\s*(\d{1,2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
        // 1개월 뒤: 다음 달에 같은 날이 없으면 그 달 말일(1/31 → 2/28)
        var plus1m = function (d) { var last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate(); return new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last)); };
        var wd = pd(st.date), ld = pd(st.lastDay), rm = '';
        if (this.cfg && this.cfg.rsRec && /일신상/.test((st.body || '') + (st.recReason || ''))) rm = '권고사직서에 "일신상의 사유"라고 쓰면 개인 사정으로 그만둔 것으로 읽힐 수 있습니다. 권고에 따른 퇴직임을 적으세요.';
        else if (wd && ld && ld < wd) rm = '퇴직일이 작성일보다 앞입니다. 날짜를 확인하세요.';
        else if (!(this.cfg && this.cfg.rsRec) && wd && ld && ld < plus1m(wd))
          rm = '퇴직 희망일이 작성일부터 1개월이 안 됩니다. 회사가 수리하지 않으면 통고 후 1개월(월급제는 통고한 달의 다음 임금 기간)이 지나야 퇴직 효력이 생길 수 있으니(민법 제660조), 퇴직일을 회사와 합의해 두세요.';
        rw.textContent = rm; rw.style.display = rm ? '' : 'none';
      }
      // 고용·임금확인서: 고른 지급 형태의 칸만 보이고, 월 칸 이름에 실제 달
      var wm = document.getElementById('wageMonthly'), wd2 = document.getElementById('wageDaily');
      if (wm) wm.style.display = st.payType === '일당제' ? 'none' : '';
      if (wd2) wd2.style.display = st.payType === '일당제' ? '' : 'none';
      if (wm && F.docRender && F.docRender.wageMonths) F.docRender.wageMonths(st).forEach(function (m, i) { var lb = document.getElementById('wMonLabel' + (i + 1)); if (lb) lb.textContent = m + ' (기본급 · 각종수당 · 기타금액)'; });
      var sn = document.getElementById('rsStyleNote'); if (sn) sn.style.display = String(st.body || '').trim() ? '' : 'none';
    },
    onField: function (id, v) {
      this.markInput();
      if (this._reqWarned) for (var rk in this._reqWarned) { if (rk.split('|').indexOf(id) >= 0) { delete this._reqWarned[rk]; var ne = document.getElementById('f-' + rk.split('|')[0]); if (ne) ne.classList.remove('need'); } }
      var prev = this.state[id], wasOver = this.overflowing(), ov0 = wasOver ? this.overflowPages() : null;
      // 12/18 공사 견적서 % 칸: 숫자와 소수점 하나(둘째 자리까지)만, 100 넘으면 100. 입력칸에도 고친 값을 보여 문서와 같게 한다
      if (id === 'lpPayDay') { var lpd = String(v).replace(/[^0-9]/g, '').slice(0, 2); if (+lpd > 31) lpd = '31'; if (lpd !== v) { v = lpd; var lpe = document.getElementById('f-lpPayDay'); if (lpe) lpe.value = lpd; } }
      if (/^ci(Over|Profit|Pay[123])$/.test(id)) {
        var pv = String(v).replace(/[^0-9.]/g, ''), pd = pv.indexOf('.');
        if (pd >= 0) pv = pv.slice(0, pd + 1) + pv.slice(pd + 1).replace(/\./g, '').slice(0, 2);
        if (parseFloat(pv) > 100) pv = '100';
        if (pv !== v) { v = pv; var pe = document.getElementById('f-' + id); if (pe) pe.value = pv; }
      }
      // 12/23 비교견적서 수량·단가: 숫자만(수량은 소수점 하나), 금액 자리 수 한도
      if (/^cmR\d+(p[123]|q)$/.test(id)) {
        // 수량 5자리(소수점 포함)·단가 한도 자리: 곱과 합이 정수 정밀도(9천조) 안에 들게. 단가 앞자리 0은 뗀다(0원은 무상)
        // 전각 숫자·마침표는 반각으로. 단가는 원 단위라 소수점 아래(붙여넣은 "1,200.00" 등)는 버리고 알린다(이어 붙이면 100배가 됨)
        var craw = String(v).replace(/[\uFF10-\uFF19]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xFEE0); }).replace(/\uFF0E/g, '.');
        var cv;
        if (/q$/.test(id)) {
          cv = craw.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
          if (cv.length > 5) { cv = String(this.state[id] || ''); this.toast('수량은 소수점을 포함해 다섯 자리까지 적을 수 있어요.'); }
        } else {
          var cdot = craw.indexOf('.');
          if (cdot >= 0) { if (/[1-9]/.test(craw.slice(cdot + 1))) this.toast('단가는 원 단위로 적어요. 소수점 아래는 뺐어요.'); craw = craw.slice(0, cdot); }
          cv = craw.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, F.calc.MAX_PRICE_DIGITS);
        }
        var cme = document.getElementById('f-' + id), cshow = /q$/.test(id) || !cv ? cv : Number(cv).toLocaleString('ko-KR');
        if (cme && cme.value !== cshow) cme.value = cshow;   // 단가는 쉼표를 붙여 보이고 상태에는 숫자만
        v = cv;
      }
      this.state[id] = v;
      if (this.cfg && this.cfg.variant === 'privacy') (this._pvTouched || (this._pvTouched = {}))[id] = 1;   // 종류를 바꿔도 옮길 칸
      if (this.docType === 'payslip' && (id === 'psWage' || id === 'payMonth' || id === 'payDate' || id === 'psDayH')) this.psHint();
      if (id === 'purpose' || id === 'hireDate' || id === 'endDate' || id === 'lastPay' || id === 'date' || id === 'lastDay' || id === 'body' || id === 'recReason' || id === 'decDate' || id === 'wMonth' || id === 'breakMin' || id === 'leaveFrom' || id === 'leaveTo' || id === 'returnDate' || id === 'birth' || /^(wk|am|pm)(Start|End)$/.test(id) || id === 'wkNote' || id === 'npCrime' || id === 'ptListN' || /^p(Day|S|E|Bs|Be)\d$/.test(id) || id === 'payType' || id === 'startDate' || id === 'endDate' || id === 'wBirth' || id === 'pHol' || id === 'pmDue' || id === 'kpRetDate' || id === 'birth' || id === 'availTime' || id === 'ivDate') this.syncPick();
      this.renderDoc();
      // 캡(max-height) 걸린 본문이 넘치면 입력 거부 → 문서가 밀려 내려가지 않음
      // 단 글자를 줄이는 입력은 허용(종류 전환 등으로 이미 넘친 상태에서 지우는 것까지 막지 않게, 12/01)
      // 안 넘친 상태에서 줄 수가 늘어난 입력(짧은 줄 여러 개 붙여 넣기)도 거부한다(12/09 재검증: 글자 수가 줄어 통과하던 문제)
      var sv = String(v == null ? '' : v), sp = String(prev == null ? '' : prev), nl = function (t) { return t.split('\n').length; };
      if (this.overflowing() && (wasOver ? this.overflowGrew(ov0) : (sv.length >= sp.length || nl(sv) > nl(sp) || (this.cfg && (this.cfg.variant === 'lease' || this.cfg.variant === 'complaint' || this.cfg.variant === 'trip' || this.cfg.variant === 'minutes' || this.cfg.variant === 'privacy' || this.cfg.cmKind))))) {   // 임대차·고소장·체험학습·개인정보 동의서는 글자 수가 줄어도 넘치면 거부(붙여넣기 교체로 넘김 방지)
        this.state[id] = prev;
        this.setVal(id, prev == null ? '' : prev);
        this.renderDoc();
        this.toast(this.cfg && this.cfg.flow ? '한 번에 넣기엔 너무 긴 글이에요. 나눠서 넣거나 줄여 주세요.' : this.cfg && this.cfg.variant === 'privacy' ? '문서 두 장 분량을 넘어 더 입력할 수 없어요. 다른 칸을 줄이면 더 쓸 수 있어요.' : '문서 한 장 분량을 넘어 더 입력할 수 없어요. 다른 칸을 줄이면 더 쓸 수 있어요.');
      }
      if (this.cfg && (this.cfg.cmKind || this.cfg.crKind || this.cfg.variant === 'lease' || this.cfg.variant === 'parentconsent' || this.cfg.variant === 'trip' || this.cfg.variant === 'minutes' || this.cfg.variant === 'privacy' || (this.cfg.variant === 'reflection' && id === 'rfAgency') || (this.cfg.variant === 'complaint' && id === 'cpCrime'))) this.syncPick();
      // 12/18 반성문: 적은 기관 이름이 분명히 다른 단계 기관이면(예: 법원을 고른 채 "강남경찰서") 내는 곳을 그 단계로 바꾼다.
      // 바꾸면 호칭·받는 곳·칸 이름이 함께 맞춰지고, 예시 그대로인 담당·번호는 pickVal의 규칙대로 비워진다
      if (this.cfg && this.cfg.variant === 'reflection' && id === 'rfAgency' && this.state.rfAgency === v) {
        var rk = F.docRender.rfAgKind(v), RN = { police: '경찰서', spo: '공소청', court: '법원' };
        if (rk && rk !== (this.state.rfTo || 'court')) { this.pickVal('rfTo', rk); this.toast('기관 이름에 맞춰 내는 곳을 ' + RN[rk] + (rk === 'police' ? '로' : '으로') + ' 바꿨어요.'); }
      }   // 기간·특약 날짜 경고, 고소장 죄명 안내
    },
    // 캡 걸린 자유 텍스트 영역이 max-height를 넘쳤는지
    overflowing: function () {
      // 모바일 '입력' 탭에서는 미리보기가 display:none이라 높이가 0으로 재져 검사가 늘 통과했다(11/27 발견:
      // 휴대폰에서 길게 쓰면 PDF 아래가 잘림). 재는 동안만 화면 밖에서 렌더한다(export.js와 같은 방식).
      var pv = document.querySelector('.pane-preview.hide');
      if (pv) pv.classList.add('export-render');
      try { return this._overflowing(); } finally { if (pv) pv.classList.remove('export-render'); }
    },
    _overflowing: function () {
      var els = document.querySelectorAll('#doc .rs-cell, #doc .nt-body, #doc .aw-body, #doc .ct-letter, #doc .ct-handover, #doc .ct-body, #doc .rs-etc, #doc .qt-note, #doc .lg-content, #doc .lg-special, #doc .lg-clauses, #doc .ps-note, #doc .ec-note, #doc .ho-note, #doc .pm-purpose, #doc .kp-note, #doc .tk-issue, #doc .tp-plan');
      for (var i = 0; i < els.length; i++) {
        if (els[i].scrollHeight > els[i].clientHeight + 2) return true;
      }
      // 경위 문서(시말서 등)는 칸이 3~4개라 칸별 캡 안에서도 합계가 A4를 넘어 날짜·서명이 잘린다 → 페이지 전체도 검사
      var pg = document.querySelector('#doc .doc-page');
      if (pg && (pg.querySelector('.lg-incident') || pg.querySelector('.rs-page') || pg.querySelector('.kp-page') || pg.querySelector('.dn-page') || pg.querySelector('.ls-farm') || pg.querySelector('.lg-pc') || pg.querySelector('.lg-trip') || pg.querySelector('.lg-reflection') || pg.querySelector('.lg-privacy')) && pg.scrollHeight > pg.clientHeight + 2) return true;
      // 12/21 개인정보 동의서 둘째 장도 아래 여백까지 검사(서명·귀하가 둘째 장에 있다)
      var pv2 = document.querySelectorAll('#doc .doc-page .pv-p2');
      for (var q = 0; q < pv2.length; q++) { var p2 = pv2[q].closest('.doc-page'); if (p2 && p2.scrollHeight > p2.clientHeight + 2) return true; }   // 농지임대차(12/11): 아래 여백까지 밀리면 서명표 끝이 종이 끝에 닿아 잘린다
      // 모든 문서: 칸별 캡 안이어도 합계가 A4 아래 끝을 넘으면 맨 아래 줄(날짜·서명·안내)이 PDF에서 잘린다(11/27 점검:
      // 청구서·발주서 비고, 합의서). scrollHeight에는 아래 여백(padding-bottom)이 포함되므로 빼고 실제 잘림만 본다.
      var pages = document.querySelectorAll('#doc .doc-page');
      for (var j = 0; j < pages.length; j++) {
        var pb = parseFloat(getComputedStyle(pages[j]).paddingBottom) || 0;
        if (pages[j].scrollHeight - pb > pages[j].clientHeight + 2) return true;
      }
      return false;
    },

    onMoney: function (id, el) {
      this.markInput();
      var c = F.calc.cleanInt(el.value, F.calc.MAX_PRICE_DIGITS);
      if (this.cfg && this.cfg.variant === 'lease' && String(el.value).replace(/[^\d]/g, '').length > F.calc.MAX_PRICE_DIGITS) this.toast('금액은 99억 9,999만 9,999원까지 적을 수 있어요. 넘는 자리는 잘렸으니 확인해 주세요.');
      var isLs = this.cfg && this.cfg.variant === 'lease', mPrev = this.state[id], mWas = isLs && this.overflowing(), mOv0 = isLs ? this.overflowPages() : null;
      // 정산란(전잔액·입금액)은 비운 칸을 0과 구분해 문서에 빈칸으로 둔다
      this.state[id] = (!c.digits && (id === 'prevBalance' || id === 'paidAmount' || id === 'pmBgtLeft' || id === 'lsSp3Amt')) ? '' : c.value;
      el.value = c.digits ? c.value.toLocaleString('ko-KR') : '';
      this.renderDoc();
      if (id === 'payAmount' && this.docType === 'contract') this.syncPick();
      if (this.cfg && this.cfg.crKind) this.syncPick();   // 12/23 현금수령증: 실수령액·이체 금액·남은 금액 안내
      // 임대차계약서: 금액에 따라 줄·표가 생긴다(중도금 줄, 관리비 항목 표) → 넘치면 되돌린다(12/09 재검증)
      if (isLs && this.overflowing() && (!mWas || this.overflowGrew(mOv0))) {
        this.state[id] = mPrev;
        el.value = (mPrev === '' || mPrev == null) ? '' : (id === 'lsSp3Amt' || Number(mPrev)) ? Number(mPrev).toLocaleString('ko-KR') : '';
        this.renderDoc();
        this.toast('문서 한 장 분량을 넘어 바꿀 수 없어요. 특약이나 내용 칸을 줄이면 바꿀 수 있어요.');
      }
      if (isLs) this.syncPick();   // 잔금 자동 계산·신고 대상·5% 안내
    },

    // 12/22 기부금 영수증: 줄 채우기(월별 12줄·1년 합계 한 줄·빈 줄), 금액은 비운다
    dnFill: function (mode) {
      this.markInput();
      var y = String(this.state.dnYear || '').replace(/\D/g, '').slice(0, 4) || String(new Date().getFullYear());
      var gd = this.state.dnType === 'goods', row = function (d) { return { d: d, name: '', spec: '', qty: gd ? 1 : 1, price: 0 }; }, rows = [];
      if (mode === 'month') for (var m = 1; m <= 12; m++) rows.push(row(y + '. ' + m + '.'));
      else if (mode === 'year') rows.push(row(y + '. 1. 1. ~ ' + y + '. 12. 31.'));
      else rows.push(row(''));
      var prev = this.state.items, ov0 = this.overflowPages();
      this.state.items = rows; this.renderDoc();
      if (this.overflowing() && this.overflowGrew(ov0)) { this.state.items = prev; this.renderDoc(); this.toast('문서 한 장 분량을 넘어 줄을 채울 수 없어요. 위 칸의 글을 줄이면 채울 수 있어요.'); }
      this.drawRows();
    },
    dnSync: function () {
      var e = document.getElementById('dnSum'); if (!e) return;
      var gd = this.state.dnType === 'goods', t = (this.state.items || []).reduce(function (a, it) { return a + F.docRender.dnAmt(it, gd); }, 0);
      e.textContent = t ? '합계 ' + t.toLocaleString('ko-KR') + '원 (확인용입니다. 법정 서식에는 합계 칸이 없어 문서에는 들어가지 않습니다)' : '';
    },
    drawRows: function () {
      var host = document.getElementById('rows');
      // 12/17 인수증: 넘겨받은 것·단가 칸에 따라 표 머리도 다시 그린다
      var tkt = this.cfg && this.cfg.tkKind && document.getElementById('tkTable');
      if (tkt) { tkt.innerHTML = F.formEngine.takeHead(this.state) + '<tbody id="rows">' + F.formEngine.takeRows(this.state.items) + '</tbody>'; host = null; }
      var dnt = this.cfg && this.cfg.dnKind && document.getElementById('dnTable');
      if (dnt) { dnt.innerHTML = F.formEngine.dnHead(this.state) + '<tbody id="rows">' + F.formEngine.dnRows(this.state.items) + '</tbody>'; host = null; }
      var nbt = this.cfg && this.cfg.nbKind && document.getElementById('nbTable');
      if (nbt) { nbt.innerHTML = F.formEngine.nbHead(this.state) + '<tbody id="rows">' + F.formEngine.nbRows(this.state.items) + '</tbody>'; host = null; }
      var cit = this.cfg && this.cfg.ciKind && document.getElementById('ciTable');
      if (cit) { cit.innerHTML = F.formEngine.ciHead(this.state) + '<tbody id="rows">' + F.formEngine.ciRows(this.state.items) + '</tbody>'; host = null; }
      if (host) {
        host.innerHTML = (this.docType === 'business-invoice' && this.cfg && this.cfg.depKind)
          ? F.formEngine.depositRows(this.state.items)   // 입금표: 내역·비고·금액
          : (this.docType === 'expense' && !(this.cfg && this.cfg.pmKind))
          ? F.formEngine.expenseRows(this.state.items)   // 지출결의서: 계정과목·적요·금액
          : (this.docType === 'handover')
            ? F.formEngine.handoverRows(this.state.items) // 인수인계서: 업무·인계내용
            : F.formEngine.itemRows(this.state.items);
      }
      this.updateAddBtn();
    },

    updateAddBtn: function () {
      var btn = document.getElementById('addRowBtn');
      if (btn) btn.disabled = this.state.items.length >= this.MAX_ITEMS;
      var note = document.getElementById('rowLimit');
      if (note) note.style.display = this.state.items.length >= this.MAX_ITEMS ? 'block' : 'none';
    },

    addRow: function () {
      if (this.state.items.length >= this.MAX_ITEMS) return;
      var ov0 = this.overflowPages();
      this.state.items.push({ name: '', spec: '', qty: 1, price: 0 });
      this.renderDoc();
      // 위 칸 글이 길어 빈 줄을 줄여 한 장에 맞춘 상태면, 행을 더하면 아래(날짜·서명)가 잘린다 → 되돌린다(12/09)
      if (this.overflowing() && this.overflowGrew(ov0)) {
        this.state.items.pop(); this.renderDoc();
        this.toast('문서 한 장 분량을 넘어 행을 더 넣을 수 없어요. 위 칸의 글을 줄이면 더 넣을 수 있어요.');
      }
      this.drawRows();
    },

    delRow: function (i) {
      this.state.items.splice(i, 1);
      if (!this.state.items.length) this.state.items.push({ name: '', spec: '', qty: 1, price: 0 });
      this.drawRows();
      this.renderDoc();
    },

    // ----- 이력서 학력·경력 행 -----
    drawEdu: function () {
      var h = document.getElementById('eduRows');
      if (!h) return;
      h.innerHTML = F.formEngine.eduRows(this.state.edu || []);
      var b = document.getElementById('addEduBtn');
      if (b) b.disabled = (this.state.edu || []).length >= (this.cfg.maxEdu || 4);
    },
    drawCareer: function () {
      var h = document.getElementById('careerRows');
      if (!h) return;
      h.innerHTML = F.formEngine.careerRows(this.state.career || []);
      var b = document.getElementById('addCareerBtn');
      if (b) b.disabled = (this.state.career || []).length >= (this.cfg.maxCareer || 5);
    },
    // ----- 12/10 영문 이력서 경력·학력 덩어리 -----
    EN_MAX: { enExp: 8, enEdu: 4 },
    enBlank: function (key) { return key === 'enExp' ? { company: '', loc: '', title: '', start: '', end: '', cur: false, bullets: '' } : { school: '', loc: '', degree: '', end: '', note: '' }; },
    drawEnRows: function () {
      if (!(this.cfg && this.cfg.enKind)) return;
      ['enExp', 'enEdu'].forEach(function (key) {
        var h = document.getElementById(key + 'Rows'); if (!h) return;
        if (!this.state[key] || !this.state[key].length) this.state[key] = [this.enBlank(key)];
        h.innerHTML = F.formEngine[key + 'Rows'](this.state[key]);
        var b = document.getElementById(key === 'enExp' ? 'addEnExpBtn' : 'addEnEduBtn');
        if (b) b.disabled = this.state[key].length >= this.EN_MAX[key];
      }, this);
    },
    addEnExp: function () { this.addEnRow('enExp'); },
    addEnEdu: function () { this.addEnRow('enEdu'); },
    addEnRow: function (key) {
      if ((this.state[key] || []).length >= this.EN_MAX[key]) return;
      this.markInput(); this.state[key].push(this.enBlank(key)); this.drawEnRows(); this.renderDoc();
    },
    delEnRow: function (key, i) {
      this.markInput(); this.state[key].splice(i, 1); this.drawEnRows(); this.renderDoc();
    },
    onEnRow: function (key, i, f, v) {
      this.markInput();
      var it = this.state[key][i]; if (!it) return;
      it[f] = f === 'cur' ? !!v : v;
      if (f === 'cur') this.drawEnRows();   // 끝 연·월은 지우지 않고 둔다(지금 다님을 다시 끄면 되살아남, 문서에는 Present)
      this.renderDoc();
    },
    // 영문 칸에 한글이 섞였는지, 몇 장인지 알려 준다(renderDoc 뒤)
    enCheck: function () {
      var st = this.state || {}, bad = [];
      var lab = { enName: '이름', enLoc: '사는 곳', enTel: '전화', email: '이메일', enLink: '링크', enSummary: '요약', enLang: '언어', enCert: '자격', enComp: '컴퓨터' };
      var hg = /[\u1100-\u11FF\u3131-\u318E\uAC00-\uD7A3]/;
      Object.keys(lab).forEach(function (k) { if (hg.test(String(st[k] || ''))) bad.push(lab[k]); });
      (st.enExp || []).forEach(function (it, i) { if (['company', 'loc', 'title', 'bullets', 'start', 'end'].some(function (f) { return hg.test(String(it[f] || '')); })) bad.push('경력 ' + (i + 1)); });
      (st.enEdu || []).forEach(function (it, i) { if (['school', 'loc', 'degree', 'note', 'end'].some(function (f) { return hg.test(String(it[f] || '')); })) bad.push('학력 ' + (i + 1)); });
      var w = document.getElementById('enHangul');
      if (w) { w.style.display = bad.length ? '' : 'none'; w.textContent = bad.length ? '영문 이력서에 한글이 들어 있어요: ' + bad.join(', ') + '. 해외 회사 담당자는 한글을 읽지 못할 수 있으니 영어로 바꿔 주세요.' : ''; }
      var n = document.querySelectorAll('#doc .doc-page').length, pg = document.getElementById('enPages');
      if (pg) {
        pg.className = 'field-help' + (n > 2 ? ' warn' : '');
        pg.textContent = n <= 1 ? '지금 1장입니다.' : n === 2 ? '지금 2장입니다. 미국은 1장이 기본이고 경력 10년 이상이나 석사 이상이면 2장까지(MIT), 영국은 2장 이내, 호주는 약 2장이 기준입니다.' : '지금 ' + n + '장입니다. 미국·영국 기준으로는 깁니다(호주는 약 2장, 경력에 따라 더 길 수 있음). 오래된 경력이나 덜 중요한 줄을 줄여 보세요.';
      }
    },
    // 12/09 첫 알바 종류: 경험·활동 행(최대 cfg.maxAct)
    drawAct: function () {
      var h = document.getElementById('actRows');
      if (!h) return;
      if (!this.state.acts || !this.state.acts.length) this.state.acts = [{ period: '', act: '', role: '' }];
      h.innerHTML = F.formEngine.actRows(this.state.acts);
      var b = document.getElementById('addActBtn');
      if (b) b.disabled = this.state.acts.length >= (this.cfg.maxAct || 3);
    },
    addAct: function () {
      if ((this.state.acts || []).length >= (this.cfg.maxAct || 3)) return;
      this.state.acts.push({ period: '', act: '', role: '' });
      this.drawAct(); this.renderDoc();
    },
    delAct: function (i) {
      this.state.acts.splice(i, 1);
      this.drawAct(); this.renderDoc();
    },
    onAct: function (i, f, v, el) {
      var prev = this.state.acts[i][f];
      this.state.acts[i][f] = v; this.renderDoc();
      if (el && this.overflowing() && String(v || '').length >= String(prev || '').length) { this.state.acts[i][f] = prev; el.value = prev || ''; this.renderDoc(); this.toast('문서 한 장 분량을 넘어 더 입력할 수 없어요. 다른 칸을 줄이면 더 쓸 수 있어요.'); }
    },
    addEdu: function () {
      if ((this.state.edu || []).length >= (this.cfg.maxEdu || 4)) return;
      var ov0 = this.overflowPages();
      this.state.edu.push({ period: '', school: '', major: '', status: '' });
      this.drawEdu(); this.renderDoc();
      // 빈 행이 늘어 한 장을 넘기면 되돌린다(12/09 재검증: 첫 알바는 학력 빈 행을 1줄만 잡아 둔다)
      if (this.overflowing() && this.overflowGrew(ov0)) { this.state.edu.pop(); this.drawEdu(); this.renderDoc(); this.toast('문서 한 장 분량을 넘어 더 넣을 수 없어요. 다른 칸을 줄이면 넣을 수 있어요.'); }
    },
    delEdu: function (i) {
      this.state.edu.splice(i, 1);
      if (!this.state.edu.length) this.state.edu.push({ period: '', school: '', major: '', status: '' });
      this.drawEdu(); this.renderDoc();
    },
    onEdu: function (i, f, v) { this.state.edu[i][f] = v; this.renderDoc(); },
    addCareer: function () {
      if ((this.state.career || []).length >= (this.cfg.maxCareer || 5)) return;
      this.state.career.push({ period: '', company: '', role: '', task: '' });
      this.drawCareer(); this.renderDoc();
    },
    delCareer: function (i) {
      this.state.career.splice(i, 1);
      if (!this.state.career.length) this.state.career.push({ period: '', company: '', role: '', task: '' });
      this.drawCareer(); this.renderDoc();
    },
    onCareer: function (i, f, v, el) {
      var prev = this.state.career[i][f];
      this.state.career[i][f] = v; this.renderDoc();
      // 담당업무 칸(최대 3줄)이나 페이지가 넘치면 직전 값으로 되돌린다 (작성자 줄이 잘리지 않게)
      if (el && this.overflowing()) { this.state.career[i][f] = prev; el.value = prev || ''; this.renderDoc(); this.toast('문서 한 장 분량을 넘어 더 입력할 수 없어요. 다른 칸을 줄이면 더 쓸 수 있어요.'); }
    },
    onPhoto: function (input) {
      var file = input.files && input.files[0];
      if (!file) return;
      var self = this, reader = new FileReader();
      reader.onload = function (e) {
        self.state.photo = e.target.result;
        var n = document.getElementById('photoName'); if (n) n.textContent = '사진 적용됨: ' + file.name;
        self.renderDoc();
      };
      reader.readAsDataURL(file);
    },
    clearPhoto: function () {
      this.state.photo = null;
      var n = document.getElementById('photoName'); if (n) n.textContent = '';
      var i = document.getElementById('f-photo'); if (i) i.value = '';
      this.renderDoc();
    },
    // ----- 명함 로고·색상 -----
    onLogo: function (input) {
      var file = input.files && input.files[0];
      if (!file) return;
      var self = this, reader = new FileReader();
      reader.onload = function (e) {
        self.state.logo = e.target.result;
        var n = document.getElementById('logoName'); if (n) n.textContent = '로고 적용됨: ' + file.name;
        self.renderDoc();
      };
      reader.readAsDataURL(file);
    },
    clearLogo: function () {
      this.state.logo = null;
      var n = document.getElementById('logoName'); if (n) n.textContent = '';
      var i = document.getElementById('f-logo'); if (i) i.value = '';
      this.renderDoc();
    },
    setCardColor: function (c) {
      this.state.cardColor = c;
      this.renderDoc();
      this.updateColorSwatch();
    },
    updateColorSwatch: function () {
      var sws = document.querySelectorAll('.cd-sw');
      for (var i = 0; i < sws.length; i++) {
        sws[i].classList.toggle('on', sws[i].getAttribute('data-color') === this.state.cardColor);
      }
    },
    // ----- 자기소개서 문항 + 멀티페이지 -----
    drawQ: function () {
      var h = document.getElementById('qRows');
      if (!h) return;
      h.innerHTML = F.formEngine.qRows(this.state.items || []);
    },
    addQ: function () {
      this.state.items.push({ heading: '', body: '' });
      this.drawQ(); this.renderDoc();
    },
    delQ: function (i) {
      this.state.items.splice(i, 1);
      if (!this.state.items.length) this.state.items.push({ heading: '', body: '' });
      this.drawQ(); this.renderDoc();
    },
    onQHead: function (i, v) { this.state.items[i].heading = v; this.renderDoc(); },
    onQBody: function (i, v) {
      this.state.items[i].body = v;
      var c = document.getElementById('qc-' + i); if (c) c.textContent = F.formEngine.qcLabel(v);
      this.renderDoc();
    },
    // 경력기술서 경력 항목
    // 12/14 내용증명 층간소음 기록 행(날짜·시작·끝·소음 종류·지속시간이나 횟수)
    LP_SP: { rent: '기한까지 이행하지 않으면 차임 지급 청구나 건물 인도 청구 소송 등 법적 절차를 진행할 수 있음을 알려 드립니다.',
      deny: '기간이 끝난 뒤에도 비워 주지 않으면 건물 인도 청구 소송 등 법적 절차를 진행할 수 있음을 알려 드립니다.' },
    LP_BANK_L: '폼다은행 987-654-321098 (예금주 김철수)',
    lpSampleFix: function (st) {
      var ex = this.sampleState || {}, who = F.docRender.lpWho(st), what = F.docRender.lpWhat(st), set = function (k, v) { st[k] = v; this.setVal(k, v); }.bind(this);
      var sp = [ex.special, this.LP_SP.rent, this.LP_SP.deny];
      if (ex.special && st.special && sp.indexOf(st.special) >= 0) set('special', who === 'tenant' ? ex.special : what === 'deny' ? this.LP_SP.deny : this.LP_SP.rent);
      if (ex.lpBank && st.lpBank && [ex.lpBank, this.LP_BANK_L].indexOf(st.lpBank) >= 0) set('lpBank', who === 'tenant' ? ex.lpBank : this.LP_BANK_L);
    },
    // 발신인·수신인이 예시를 맞바꾼 그대로인지(집주인으로 바꾼 상태)
    lpSwapped: function (st, ex) {
      return !!ex.srName && ['Name', 'Id', 'Addr', 'Tel'].every(function (f) { return (st['sr' + f] || '') === (ex['rc' + f] || '') && (st['rc' + f] || '') === (ex['sr' + f] || ''); });
    },
    lpSwap: function (st) { ['Name', 'Id', 'Addr', 'Tel'].forEach(function (f) { var t = st['sr' + f]; st['sr' + f] = st['rc' + f]; st['rc' + f] = t; }); },
    // 12/21 면접확인서: 문서(확인서/대체서약서)·제출처에 따라 칸·안내를 바꾸고, 날짜 앞뒤를 알린다
    // 12/22 퇴직증명서 도구: 문구 끝이 "…하였음을 확인/증명합니다."이면 제목에 맞춘다(퇴직증명서·퇴사증명서는 증명, 퇴직확인서·퇴사확인서는 확인). 직접 쓴 다른 끝은 그대로
    rtVerbFix: function () {
      if (!this.kinds || !this.kinds.some(function (k) { return k.doc && k.doc.rtKind; })) return;
      var b = this.state.body || '';
      if (!/하였음을 (확인|증명)합니다\.$/.test(b)) return;
      var verb = this.cfg.rtKind && F.docRender.rtTitle(this.state) !== '퇴사증명서' ? '확인' : '증명';
      var nb = b.replace(/(확인|증명)합니다\.$/, verb + '합니다.');
      if (nb !== b) { this.state.body = nb; this.setVal('body', nb); this.renderDoc(); }
    },
    syncInterview: function (st) {
      var show = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; };
      var txt = function (id, t) { var e = document.getElementById(id); if (e) e.innerHTML = t; };
      var pledge = st.ivDoc === 'pledge', etc = st.ivUse === 'etc';
      show('ivPurposeBox', etc); show('ivRegBox', !pledge); show('ivFaxBox', !pledge); show('ivTelBox', pledge); show('ivProofSec', pledge);
      show('ivCeoBox', !pledge); show('ivWhoBox', !pledge);
      txt('ivOrgH', pledge ? '면접 본 회사' : '사업장 (면접 본 회사)');
      txt('ivWhoH', pledge ? '서약자 (구직자)와 면접' : '지원자 (구직자)와 면접');
      txt('ivSignH', pledge ? '서약' : '확인');
      var ol = document.querySelector('label[for="f-orgName"]'); if (ol) ol.textContent = pledge ? '회사명' : '사업장명';
      var tl = document.querySelector('label[for="f-orgTel"]'); if (tl) tl.textContent = pledge ? '회사 연락처' : '사업장 전화번호';
      txt('ivDocHelp', pledge
        ? '면접을 봤는데 회사가 면접확인서를 써 주지 않았을 때 <b>본인이 작성하고 서명</b>하는 서약서입니다.'
        : '면접 본 <b>회사가 작성하고 서명하는</b> 서류입니다. 지원자가 칸을 채워 출력해 가면 면접관이나 인사담당자가 확인하고 서명(또는 도장)합니다.');
      txt('ivUseHelp', etc
        ? (pledge ? '제출처가 <b>대체서약서 양식을 정해 두었는지</b> 먼저 확인하세요. 경기도 청년 면접수당은 정해 둔 양식만 받고, 면접 증빙도 2종을 요구했습니다(2025년 공고 양식 기준).' : '학교·지자체 수당 등 제출처가 정한 양식이 있으면 그 양식을 우선 쓰세요. 경기도 청년 면접수당은 회사 자체 양식도 받되 면접자 정보·면접일·회사 정보·서명은 꼭 들어가야 하고, 면접전형이 보이는 채용공고문을 함께 내야 했습니다(2025년 공고 양식 기준).')
        : (pledge ? '회사가 면접확인서를 써 주지 않았다면 이 대체서약서와 아래 증빙자료 중 하나 이상을 함께 고용센터에 냅니다(고용노동부 상담 답변). 인정 여부는 관할 고용센터 실업인정 담당자가 판단합니다.'
          : '실업인정 때 면접 사실을 증명하는 서류입니다. 고용노동부 상담 답변은 이 확인서와 채용담당자 명함을 내라고 하고, 서식은 첨부 서류로 구인공고와 명함을 적고 있습니다. 문서는 고용24 서식자료실의 「실업급여 수급자 면접확인서」(2026. 5. 28. 등록) 칸을 그대로 따랐습니다.'));
      txt('ivRouteHelp', st.ivRoute === 'friend' ? '구인공고 없이 지인 소개로 면접을 봤다면 면접확인서와 명함을 함께 냅니다. 실제로 사람을 뽑지 않는 사업장의 명함만으로는 원칙적으로 인정되지 않습니다(고용노동부 상담 답변).'
        : st.ivRoute === 'w24' ? '고용24로 지원한 건은 지원 증빙을 따로 내지 않아도 됩니다. 다만 온라인 실업인정 때 고용24 구직활동 불러오기로 활동 내역을 넣어 전송해야 합니다(고용노동부 상담 답변).' : '');
      txt('ivSignHelp', pledge ? '서약자 칸에는 본인이 직접 서명합니다.' : '면접관이나 인사담당자가 서명하거나 도장을 찍습니다. 회사 직인 이미지를 올리면 (서명 또는 인) 자리에 찍힙니다.');
      txt('ivProofHelp', etc ? '제출처가 요구하는 증빙의 종류와 개수를 확인하세요. 경기도 청년 면접수당은 면접 대상자임을 보여 주는 자료와 면접 당일 응시를 보여 주는 자료 2종을 요구했습니다(2025년 공고 양식 기준).' : '고른 자료를 출력하거나 캡처해 서약서와 함께 내세요.');
      var w = '', hasD = /^\d{4}-\d{2}-\d{2}$/.test(st.date || ''), today = hasD ? st.date : this.today();
      if (/^\d{4}-\d{2}-\d{2}$/.test(st.ivDate || '') && st.ivDate > today) w = '면접일이 ' + (hasD ? '작성일' : '오늘') + '보다 뒤입니다. 면접을 본 뒤에 작성하는 서류입니다.';
      var we = document.getElementById('ivWarn'); if (we) { we.textContent = w; we.style.display = w ? '' : 'none'; }
    },
    // 12/21 임대차 내용증명 밀린 달(YYYY-MM, 금액)
    drawLpArr: function () {
      var h = document.getElementById('lpArrRows'); if (!h) return;
      if (!Array.isArray(this.state.lpArr) || !this.state.lpArr.length) this.state.lpArr = [{ m: '', a: 0 }];
      h.innerHTML = F.formEngine.lpArrRows(this.state.lpArr);
      var b = document.getElementById('lpArrAdd'); if (b) b.disabled = this.state.lpArr.length >= F.docRender.LP_ARR_MAX;
    },
    addLpArr: function () {
      this.markInput();
      var a = this.state.lpArr; if (a.length >= F.docRender.LP_ARR_MAX) return;
      // 다음 달과 같은 월세를 미리 채운다
      var last = a[a.length - 1] || {}, mm = /^(\d{4})-(\d{2})$/.exec(last.m || ''), nx = '';
      if (mm) { var d = new Date(+mm[1], +mm[2], 1); nx = d.getFullYear() + '-' + (d.getMonth() < 9 ? '0' : '') + (d.getMonth() + 1); }
      var ov0 = this.overflowPages();
      a.push({ m: nx, a: Number(this.state.lpRent) || 0 });
      this.drawLpArr(); this.renderDoc();
      if (this.overflowing() && this.overflowGrew(ov0)) { a.pop(); this.drawLpArr(); this.renderDoc(); this.toast('문서 한 장 분량을 넘어 더 넣을 수 없어요.'); }
    },
    delLpArr: function (i) {
      this.markInput();
      this.state.lpArr.splice(i, 1);
      this.drawLpArr(); this.renderDoc();
    },
    onLpArr: function (i, f, el) {
      this.markInput();
      var r = this.state.lpArr[i]; if (!r) return;
      if (f === 'a') { var c = F.calc.cleanInt(el.value, F.calc.MAX_PRICE_DIGITS); r.a = c.value; el.value = c.digits ? c.value.toLocaleString('ko-KR') : ''; }
      else r.m = el.value;
      this.renderDoc();
    },
    syncLp: function (st) {
      var R = F.docRender, show = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; };
      var txt = function (id, t) { var e = document.getElementById(id); if (e) e.innerHTML = t; };
      var lab = function (fid, t) { var e = document.querySelector('label[for="f-' + fid + '"]'); if (e) e.textContent = t; };
      var who = R.lpWho(st), what = R.lpWhat(st), shop = st.lpType === 'shop', T = who === 'tenant', I = R.lpInfo(st);
      var place = shop ? '점포' : '집', placeO = shop ? '점포를' : '집을', LL = shop ? '임대인' : '집주인', TT = shop ? '임차인' : '세입자', TTg = shop ? '임차인이' : '세입자가', law = shop ? '상가건물 임대차보호법' : '주택임대차보호법';
      var kd = function (iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일' : ''; };
      var won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
      show('lpWhatT', T); show('lpWhatL', !T);
      // 칩 켜짐 표시: 보내는 사람이 바뀌어 용건 값이 다른 쪽이면 첫 칸이 켜진 것으로 보이게
      if (st.lpWhat !== what) st.lpWhat = what;   // syncPick 칩 표시 앞에서 불리므로 여기서 맞추면 칩도 맞는다
      var e1 = document.getElementById('cpSrH'), e2 = document.getElementById('cpRcH');
      if (e1) e1.textContent = '발신인 (' + (T ? '임차인' : '임대인') + ')'; if (e2) e2.textContent = '수신인 (' + (T ? '임대인' : '임차인') + ')';
      var WH = { end: '계약을 갱신하지 않고 만료일에 보증금을 돌려 달라고 미리 알리는 통지입니다.', cancel: shop ? '임대인이 만료 6개월 전부터 1개월 전까지 아무 통지를 하지 않아 같은 조건으로 1년 갱신된(묵시적 갱신) 계약을 끝내는 통지입니다. 계약갱신요구로 갱신된 상가 계약은 이 방법으로 해지할 수 없습니다(상가건물 임대차보호법 제10조 제5항).' : '기간이 끝난 뒤 같은 조건으로 자동 갱신(묵시적 갱신)됐거나 계약갱신요구로 갱신된 계약을 끝내는 통지입니다.', over: '계약은 끝났는데 보증금을 아직 못 받았을 때 반환을 청구하는 통지입니다.',
        rent: '밀린 월세를 기한까지 내 달라고 요청하는 통지입니다.', term: '밀린 월세가 법이 정한 만큼 쌓여 계약을 해지하는 통지입니다.', deny: '기간이 끝나면 계약을 갱신하지 않겠다고 알리는 통지입니다.' };
      txt('lpWhatHelp', WH[what]);
      txt('lpRcHelp', T ? LL + ' 주소를 모르면 등기사항증명서(등기부)의 소유자 주소를 확인합니다.' : '보통 임대한 ' + place + ' 주소로 보냅니다.');
      txt('lpTypeHelp', shop ? '상가는 환산보증금이 지역별 기준을 넘으면 묵시적 갱신(제10조 제4항·제5항), 보증금을 돌려받을 때까지 임대차 존속(제9조 제2항), 임차권등기명령(제6조) 조항이 적용되지 않습니다. 월세 3기 연체 해지와 갱신 요구는 금액과 상관없이 적용됩니다(상가건물 임대차보호법 제2조 제1항 단서·제3항).' : '');
      show('lpArrSec', !T && (what === 'rent' || what === 'term'));
      show('lpDenySec', what === 'deny'); show('lpDenyLive', !shop);
      show('lpMoveBox', what === 'end');
      show('lpDlBox', what === 'over' || what === 'rent' || what === 'term');
      show('lpBankBox', T || what === 'rent');
      lab('deadline', what === 'over' ? '반환 기한' : what === 'rent' ? '지급 기한' : placeO + ' 비워 줄 기한');
      lab('lpBank', T ? '돌려받을 계좌' : '월세 받을 계좌');
      var sj = document.getElementById('f-subject'); if (sj) sj.placeholder = R.LP_SUBJ[what];
      var arrBtn = document.querySelector('#lpDenySec [data-v="arrear"]'); if (arrBtn) arrBtn.textContent = '밀린 월세가 ' + I.k + '기분 금액에 이른 적이 있음';
      // 통지 기간(만료일 기준)
      var end = st.lpEnd, endOk = /^\d{4}-\d{2}-\d{2}$/.test(end || ''), d6 = R.lpMonths(end, -6), d2 = R.lpMonths(end, -2), d1 = R.lpMonths(end, -1);
      var today = /^\d{4}-\d{2}-\d{2}$/.test(st.date || '') ? st.date : '';
      var margin = ' 날짜 계산은 하루 차이가 날 수 있으니 며칠 여유를 두고 보내세요.';
      var when = '';
      if (endOk && what === 'end') when = shop ? '상가는 임대인이 만료 6개월 전부터 1개월 전까지 갱신 거절이나 조건 변경을 알리지 않으면 1년 갱신된 것으로 봅니다(상가건물 임대차보호법 제10조 제4항, 환산보증금이 지역별 기준 이하인 계약). 갱신하지 않을 생각이면 미리 알려 두세요.'
        : '세입자는 만료 2개월 전(' + kd(d2) + ')까지 갱신하지 않겠다는 뜻이 집주인에게 도달해야 같은 조건 갱신을 막을 수 있습니다(주택임대차보호법 제6조 제1항).' + margin;
      if (endOk && what === 'deny') when = LL + '의 갱신 거절은 만료 6개월 전(' + kd(d6) + ')부터 ' + (shop ? '1개월 전(' + kd(d1) + ')' : '2개월 전(' + kd(d2) + ')') + '까지 ' + TT + '에게 도달해야 합니다(' + law + ' ' + (shop ? '제10조 제4항, 환산보증금이 지역별 기준 이하인 계약' : '제6조 제1항') + ').' + margin;
      if (what === 'cancel') when = LL + '이 이 통지를 받은 날부터 3개월이 지나면 해지됩니다(' + (shop ? '상가건물 임대차보호법 제10조 제5항' : '주택임대차보호법 제6조의2, 계약갱신요구로 갱신된 경우도 같습니다. 제6조의3 제4항') + '). 받은 날을 남기려면 배달증명을 함께 신청하세요.';
      if (what === 'over') when = '임대차가 끝난 뒤 보증금을 못 받으면 법원에 임차권등기명령을 신청할 수 있고, 등기를 마치면 ' + (shop ? '점포를 비우거나 사업자등록을 옮겨도' : '이사해도') + ' 대항력과 우선변제권을 취득하거나 유지합니다(' + (shop ? '상가건물 임대차보호법 제6조, 환산보증금이 지역별 기준 이하인 계약' : '주택임대차보호법 제3조의3') + '). 신청 비용도 ' + LL + '에게 청구할 수 있습니다(같은 조 제8항).';
      txt('lpWhen', when);
      txt('lpArrHelp', '밀린 달마다 금액을 적으면 합계가 문서에 표로 들어갑니다(' + R.LP_ARR_MAX + '줄까지). 연체액이 ' + (shop ? '3기' : '2기') + '의 차임액에 이르면 ' + LL + '은 계약을 해지할 수 있습니다(' + (shop ? '상가건물 임대차보호법 제10조의8' : '민법 제640조') + '). 꼭 연달아 밀릴 필요는 없고 밀린 금액의 합으로 봅니다.' +
        (I.rows.length ? ' 지금 합계 <b>' + won(I.sum) + '</b>' + (I.rent ? ', ' + I.k + '기 차임액 ' + won(I.need) + (I.reach ? '에 이르렀습니다.' : '에 아직 이르지 않았습니다.') : '.') : ''));
      txt('lpDenyHelp', TTg + ' 계약갱신을 요구하면 ' + LL + '은 법이 정한 사유가 있을 때만 거절할 수 있습니다(' + (shop ? '상가건물 임대차보호법 제10조 제1항' : '주택임대차보호법 제6조의3 제1항') + '). 다만 ' + TTg + ' 갱신요구권을 이미 다 쓴 경우(' + (shop ? '처음 계약부터 전체 10년, 제10조 제2항' : '1회, 제6조의3 제2항') + ')는 그렇지 않습니다. ' +
        (shop ? '' : '"직접 살 예정"은 집주인 본인과 직계존속·직계비속이 실제로 살려는 경우이고, 거절한 뒤 갱신됐을 기간 안에 정당한 사유 없이 다른 사람에게 세를 주면 손해를 배상해야 합니다(같은 조 제5항). ') + '사유가 없으면 "적지 않음"을 고르세요.');
      // 경고
      var w = '';
      if ((what === 'end' || what === 'deny') && endOk && today && today > end) w = '계약 만료일이 이미 지났습니다.' + (T ? ' 「끝났는데 보증금을 안 돌려줌」을 고르세요.' : '');
      else if (what === 'end' && !shop && endOk && today && today > d2) w = '작성일이 만료 2개월 전(' + kd(d2) + ')보다 늦습니다. 집주인도 갱신 거절을 알리지 않았다면 만료일에 같은 조건으로 갱신된 것으로 봅니다(주택임대차보호법 제6조 제1항). 그 뒤에는 언제든 해지를 통지할 수 있고, 받은 날부터 3개월 뒤 효력이 생깁니다(제6조의2). 만료일이 지나면 「갱신된 계약 해지 통지」를 고르세요.';
      else if (what === 'deny' && endOk && today && today < d6) w = '아직 만료 6개월 전(' + kd(d6) + ')이 되지 않았습니다. 너무 일찍 보내면 법이 정한 기간 안의 통지로 인정되지 않을 수 있어요.';
      else if (what === 'deny' && endOk && today && today > (shop ? d1 : d2)) w = '만료 ' + (shop ? '1' : '2') + '개월 전(' + kd(shop ? d1 : d2) + ')이 지났습니다. 이 기간 안에 알리지 않으면 같은 조건으로 갱신된 것으로 봅니다(' + law + ' ' + (shop ? '제10조 제4항' : '제6조 제1항') + ').';
      else if (what === 'cancel' && endOk && today && today <= end) w = '계약 만료일(' + kd(end) + ')이 아직 지나지 않아 갱신 전입니다. 갱신하지 않으려면 「계약 만료, 보증금 반환 요청」을 고르고, 이 통지는 갱신된 뒤에 보내세요.';
      else if (what === 'over' && endOk && today && today < end) w = '계약 만료일이 아직 지나지 않았습니다. 만료 전이면 「계약 만료, 보증금 반환 요청」을 고르세요.';
      else if (what === 'term' && !I.rent) w = '월세를 적어 주세요. 연체액이 몇 기의 차임액에 이르렀는지 이 금액으로 판단합니다.';
      else if (what === 'term' && !I.reach) w = '밀린 금액 ' + won(I.sum) + '이 아직 ' + I.k + '기의 차임액(' + won(I.need) + ')에 이르지 않았습니다. ' + (shop ? '상가건물 임대차보호법 제10조의8' : '민법 제640조') + '는 연체액이 ' + I.k + '기의 차임액에 이르렀을 때 해지할 수 있다고 정합니다. 지금은 「밀린 월세 지급 요청」으로 보내세요.';
      txt('lpWarn', w);
      var lw = document.getElementById('lpWarn'); if (lw) lw.style.color = w ? '#b45309' : '';
    },
    drawNz: function () {
      var h = document.getElementById('nzRows'); if (!h) return;
      if (!Array.isArray(this.state.nzLog) || !this.state.nzLog.length) this.state.nzLog = [{ d: '', t1: '', t2: '', w: '', n: '' }];
      h.innerHTML = F.formEngine.nzLogRows(this.state.nzLog);
      var b = document.getElementById('nzAddBtn'); if (b) b.disabled = this.state.nzLog.length >= F.formEngine.NZ_MAX;
    },
    addNz: function () {
      this.markInput();
      if (this.state.nzLog.length >= F.formEngine.NZ_MAX) return;
      var ov0 = this.overflowPages();
      this.state.nzLog.push({ d: '', t1: '', t2: '', w: '', n: '' });
      this.drawNz(); this.renderDoc();
      var ins = document.querySelectorAll('#nzRows .nz-row'); if (ins.length) { var f = ins[ins.length - 1].querySelector('input'); if (f) f.focus(); }
      if (this.overflowing() && this.overflowGrew(ov0)) { this.state.nzLog.pop(); this.drawNz(); this.renderDoc(); this.toast('문서 한 장 분량을 넘어 더 넣을 수 없어요.'); }
    },
    delNz: function (i) {
      this.markInput();
      // 4줄→3줄이 되면 기록표가 첫 장으로 돌아와 넘칠 수 있다(12/14 재검증: 서명이 잘린 채 저장됨) → 넘치면 되돌린다
      var ov0 = this.overflowPages(), gone = this.state.nzLog.splice(i, 1)[0];
      this.drawNz(); this.renderDoc();
      if (this.overflowing() && this.overflowGrew(ov0)) {
        this.state.nzLog.splice(i, 0, gone); this.drawNz(); this.renderDoc();
        this.toast('이 기록을 지우면 기록표가 첫 장으로 돌아와 한 장을 넘어요. 사실관계나 요청 칸을 줄인 뒤 지워 주세요.');
      }
    },
    onNz: function (i, f, v) {
      this.markInput();
      var r = this.state.nzLog[i]; if (!r) return;
      var prev = r[f], ov0 = this.overflowPages();
      r[f] = v; this.renderDoc();
      if (this.overflowing() && this.overflowGrew(ov0)) {
        r[f] = prev; this.renderDoc();
        var el = document.querySelectorAll('#nzRows .nz-row')[i]; if (el) this.drawNz();
        this.toast(String(v || '').length < String(prev || '').length ? '이렇게 바꾸면 문서 한 장 분량을 넘어요. 사실관계나 요청 칸을 먼저 줄여 주세요.' : '문서 한 장 분량을 넘어 더 쓸 수 없어요. 다른 칸을 줄이면 쓸 수 있어요.');
      }
    },
    drawExp: function () {
      var h = document.getElementById('expRows');
      if (h) h.innerHTML = F.formEngine.careerExpRows(this.state.items || []);
    },
    addExp: function () { this.state.items.push({ company: '', period: '', role: '', body: '' }); this.drawExp(); this.renderDoc(); },
    delExp: function (i) {
      this.state.items.splice(i, 1);
      if (!this.state.items.length) this.state.items.push({ company: '', period: '', role: '', body: '' });
      this.drawExp(); this.renderDoc();
    },
    onExp: function (i, field, v) {
      this.state.items[i][field] = v;
      if (field === 'body') { var c = document.getElementById('qc-' + i); if (c) c.textContent = F.formEngine.qcLabel(v); }
      this.renderDoc();
    },
    // ----- 급여명세서 지급·공제 항목 -----
    psEarnDefault: function () {
      var k = (this.cfg && this.cfg.psKind) || '';
      return [{ name: k === 'freelance' ? '용역비' : k === 'daily' ? '기본급(일급)' : '기본급', amount: 0, taxfree: false }];
    },
    psDeductDefault: function () {
      var k = (this.cfg && this.cfg.psKind) || '';
      var n = k === 'freelance' ? ['소득세(3%)', '지방소득세(0.3%)'] : k === 'daily' ? ['고용보험', '소득세', '지방소득세'] : ['국민연금', '건강보험', '장기요양보험', '고용보험', '소득세', '지방소득세'];
      return n.map(function (x) { return { name: x, amount: 0 }; });
    },
    drawEarn: function () {
      var h = document.getElementById('earnRows');
      if (!h) return;
      h.innerHTML = F.formEngine.payslipEarnRows(this.state.earnings || []);
      var b = document.getElementById('addEarnBtn');
      if (b) b.disabled = (this.state.earnings || []).length >= (this.cfg.maxRows || 8);
    },
    drawDeduct: function () {
      var h = document.getElementById('deductRows');
      if (!h) return;
      h.innerHTML = F.formEngine.payslipDeductRows(this.state.deductions || []);
      var b = document.getElementById('addDeductBtn');
      if (b) b.disabled = (this.state.deductions || []).length >= (this.cfg.maxRows || 8);
    },
    addEarn: function () {
      if ((this.state.earnings || []).length >= (this.cfg.maxRows || 8)) return;
      this.state.earnings.push({ name: '', amount: 0, taxfree: false });
      this.drawEarn(); this.renderDoc();
    },
    delEarn: function (i) {
      this.state.earnings.splice(i, 1);
      if (!this.state.earnings.length) this.state.earnings.push({ name: '', amount: 0, taxfree: false });
      this.drawEarn(); this.renderDoc();
    },
    onEarn: function (i, v) { this.state.earnings[i].name = v; this.renderDoc(); },
    onEarnAmt: function (i, el) {
      var c = F.calc.cleanInt(el.value, F.calc.MAX_PRICE_DIGITS);
      this.state.earnings[i].amount = c.value;
      el.value = c.digits ? c.value.toLocaleString('ko-KR') : '';
      this.renderDoc();
    },
    onEarnTax: function (i, checked) { this.state.earnings[i].taxfree = !!checked; this.renderDoc(); },
    addDeduct: function () {
      if ((this.state.deductions || []).length >= (this.cfg.maxRows || 8)) return;
      this.state.deductions.push({ name: '', amount: 0 });
      this.drawDeduct(); this.renderDoc();
    },
    delDeduct: function (i) {
      this.state.deductions.splice(i, 1);
      if (!this.state.deductions.length) this.state.deductions.push({ name: '', amount: 0 });
      this.drawDeduct(); this.renderDoc();
    },
    onDeduct: function (i, v) { this.state.deductions[i].name = v; this.renderDoc(); },
    onDeductAmt: function (i, el) {
      var c = F.calc.cleanInt(el.value, F.calc.MAX_PRICE_DIGITS);
      this.state.deductions[i].amount = c.value;
      el.value = c.digits ? c.value.toLocaleString('ko-KR') : '';
      this.renderDoc();
    },
    // ----- 12/10 급여명세서 계산(종류 공통) -----
    // 귀속 연도: 귀속 연월 → 지급일 → 오늘 순으로 4자리 연도를 찾는다
    psYear: function (s) {
      var m = String(s.payMonth || '').match(/(20\d\d)/) || String(s.payDate || '').match(/(20\d\d)/);
      return m ? Number(m[1]) : new Date().getFullYear();
    },
    // 근로자 부담 요율. 2027: 국민연금 5%(국민연금법 부칙 법률 제20903호 제4조, 확정), 건강 3.595%(2026.9 건정심 동결, 현행 시행령 그대로).
    // 장기요양(위원회 13.90% 의결)·고용(1.0% 입법예고)은 12/10 기준 시행령 공포 전이라 현행 요율. 공포되면 여기만 고친다.
    // 2026년보다 앞선 귀속분도 2026 요율(이전 요율은 넣지 않았다).
    PS_RATES: { 2026: { np: 0.0475, hi: 0.03595, ltc: 0.1314, ei: 0.009 }, 2027: { np: 0.05, hi: 0.03595, ltc: 0.1314, ei: 0.009 } },
    psRate: function (y) { return this.PS_RATES[Math.min(Math.max(y, 2026), 2027)]; },
    // 최저임금(시간급): 2026 10,320원, 2027 10,700원(2026.8.5. 고시)
    PS_MW: { 2026: 10320, 2027: 10700 },
    psNum: function (v) { var t = String(v == null ? '' : v); if (/-/.test(t)) return 0; return Number(t.replace(/[^\d.]/g, '')) || 0; },   // 음수는 0
    psF10: function (x) { return Math.floor(x / 10 + 1e-7) * 10; },   // 10원 미만 버림(부동소수점 오차만 보정, 반올림하지 않음)
    // 공제 계산: 반환 { deductions, err }. 기존 공제 중 계산 대상이 아닌 행(노조비 등)은 뒤에 보존
    psCalcDed: function (s, opt) {
      var kind = (this.cfg && this.cfg.psKind) || '', f10 = this.psF10, self = this;
      var base = (s.earnings || []).reduce(function (a, it) { return a + (it.taxfree ? 0 : (Number(it.amount) || 0)); }, 0);
      if (base <= 0) return { err: '먼저 지급 항목(과세 금액)을 입력한 뒤 눌러 주세요.' };
      var out = [];
      if (kind === 'freelance') {
        var it3 = f10(base * 0.03);
        out = [{ name: '소득세(3%)', amount: it3 }, { name: '지방소득세(0.3%)', amount: f10(it3 * 0.1) }];
      } else {
        var r = this.psRate(this.psYear(s)), all = !kind;
        if (all || s.psInsNp) out.push({ name: '국민연금', amount: f10(Math.min(Math.max(Math.floor(base / 1000) * 1000, 410000), 6590000) * r.np) });   // 기준소득월액은 천원 미만 버림, 상·하한(2026.7~2027.6: 659만·41만)
        if (all || s.psInsHi) { var hi = f10(base * r.hi); out.push({ name: '건강보험', amount: hi }, { name: '장기요양보험', amount: f10(hi * r.ltc) }); }
        if (all || s.psInsEi) out.push({ name: '고용보험', amount: f10(base * r.ei) });
        var nIns = out.length;
        if (kind === 'alba' && !nIns) return opt && opt.checkedOnly ? { deductions: s.deductions || [], none: true } : { err: '적용할 4대보험을 하나 이상 체크해 주세요.', soft: true };
        if (kind === 'daily') {
          var d = this.psNum(s.workDaysN);
          if (!d) return { err: '근무일수를 먼저 입력해 주세요(일용근로소득세는 하루 단위로 계산합니다).' };
          // (하루 일급 − 15만원) × 6% × 45%를 근무일수만큼. 일급이 날마다 같다고 보고 과세 지급액 ÷ 근무일수로 하루 금액을 잡는다
          var t = f10(Math.max(0, base / d - 150000) * 0.027 * d);
          if (t < 1000) t = 0;   // 소액부징수(소득세법 제86조)
          out.push({ name: '소득세', amount: t }, { name: '지방소득세', amount: f10(t * 0.1) });
        }
      }
      // 기존 줄을 제자리에서 바꾼다(순서 유지). 이 계산이 맡는 이름(managed)의 줄은 새 값으로 바꾸거나(계산에 없으면) 지우고, 그 밖의 줄(노조비·"건강보험(연말정산분)" 등)은 그대로 둔다
      var managed = {}, removed = [];
      (kind === 'freelance' || kind === 'daily' ? ['np', 'hi', 'ltc', 'ei', 'it', 'lit'] : ['np', 'hi', 'ltc', 'ei']).forEach(function (k) { managed[k] = 1; });
      var comp = {}, placed = {}, res = [];
      out.forEach(function (it) { comp[self.psKey(it.name)] = it; });
      (s.deductions || []).forEach(function (it) {
        var k = self.psKey(it.name);
        if (k && managed[k]) {
          if (comp[k] && !placed[k]) { res.push(comp[k]); placed[k] = 1; }
          else if (Number(it.amount) > 0) removed.push(it.name);   // 체크하지 않은 보험·같은 항목 두 번째 줄: 지우고 알린다
        }
        else if (it.name || it.amount) res.push(it);
      });
      out.forEach(function (it, i) {   // 기존에 없던 계산 줄은 바로 앞 계산 줄 뒤에(처음이면 첫 계산 줄 앞, 없으면 맨 앞)
        if (placed[self.psKey(it.name)]) return;
        var at = 0;
        if (i > 0) at = res.indexOf(out[i - 1]) + 1;
        else { for (var j = 0; j < res.length; j++) if (out.indexOf(res[j]) >= 0) { at = j; break; } }
        res.splice(at, 0, it); placed[self.psKey(it.name)] = 1;
      });
      var max = (this.cfg && this.cfg.maxRows) || 8;
      if (res.length > max) return { err: '공제 항목은 최대 ' + max + '줄이라 계산 결과를 넣을 자리가 없습니다. 쓰지 않는 공제 줄을 지운 뒤 다시 눌러 주세요.' };
      return { deductions: res, removed: removed };
    },
    // 공제 줄 이름 → 계산 항목. "건강보험료"처럼 "료"가 붙어도 같은 보험, 괄호 설명이 붙은 줄(연말정산분 등)은 사용자 줄로 본다
    psKey: function (name) {
      var n = String(name || '').replace(/\s/g, '').replace(/\(?\d+(\.\d+)?%\)?$/, '');   // "국민연금(4.75%)"·"소득세 3%"처럼 요율만 붙은 이름은 같은 항목
      if (/^국민연금(보험)?료?$/.test(n)) return 'np';
      if (/^건강보험료?$/.test(n)) return 'hi';
      if (/^(노인)?장기요양(보험)?료?$/.test(n)) return 'ltc';
      if (/^고용보험료?$/.test(n)) return 'ei';
      if (/^(사업|근로)?소득세$/.test(n)) return 'it';
      if (/^지방소득세$/.test(n)) return 'lit';
      return '';
    },
    autoInsurance: function () {
      var res = this.psCalcDed(this.state);
      if (res.err) { if (res.soft) this.toast(res.err); else alert(res.err); return; }
      this.markInput();
      this.state.deductions = res.deductions;
      if (res.removed.length) this.toast('계산에 맞춰 지운 줄: ' + res.removed.join(', ') + ' (체크하지 않은 보험이거나 같은 항목이 두 줄)');
      this.drawDeduct(); this.renderDoc();
    },
    // 알바·일용직: 시급·일급으로 지급 항목과 계산방법을 채운다(노동부 임금명세서 작성례 형식)
    psFillEarn: function () {
      var s = this.state, kind = (this.cfg && this.cfg.psKind) || '', w = this.psNum(s.psWage), small = !!s.psSmall;
      var won = function (n) { return Math.floor(n).toLocaleString('ko-KR') + '원'; };
      var wonU = function (n) { return n.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '원'; };   // 시급·일급(소수 입력 그대로)
      var hstr = function (h) { return String(h).replace(/\.0+$/, ''); };
      if (!w) { alert(kind === 'daily' ? '일급을 먼저 입력해 주세요.' : '시급을 먼저 입력해 주세요.'); return; }
      var rows = [], lines = [], add = function (name, amt, line) { amt = Math.floor(amt + 1e-6); if (amt > 0) { rows.push({ name: name, amount: amt, taxfree: false }); lines.push(line + ' = ' + won(amt)); } };
      var pr = small ? 1 : 1.5, prs = small ? '' : '×1.5';
      if (kind === 'daily') {
        var d = this.psNum(s.workDaysN), dh = this.psNum(s.psDayH) || 8, ot = this.psNum(s.hoursOT);
        if (!d) { alert('근무일수를 먼저 입력해 주세요.'); return; }
        if (String(s.psDayH == null ? '' : s.psDayH).trim() !== '' && !this.psNum(s.psDayH)) { alert('1일 소정근로시간을 1시간 이상으로 입력해 주세요.'); return; }
        add('기본급(일급)', w * d, '(일급) ' + wonU(w) + '×' + d + '일');
        var hw = Math.floor(w / dh);
        add('연장근로수당', hw * ot * pr, '(연장근로) ' + hstr(ot) + '시간×' + won(hw) + prs);
      } else {
        var bh = this.psNum(s.workHoursTotal), wh = this.psNum(s.psWeekH), o = this.psNum(s.hoursOT), n = this.psNum(s.hoursNight), hd = this.psNum(s.hoursHoliday);
        if (!bh) { alert('근로시간을 먼저 입력해 주세요.'); return; }
        add('기본급', bh * w, '(기본급) ' + hstr(bh) + '시간×' + wonU(w));
        add('주휴수당', wh * w, '(주휴수당) ' + hstr(wh) + '시간×' + wonU(w));
        add('연장근로수당', o * w * pr, '(연장근로) ' + hstr(o) + '시간×' + wonU(w) + prs);
        if (!small) add('야간근로수당', n * w * 0.5, '(야간근로 가산) ' + hstr(n) + '시간×' + wonU(w) + '×0.5');
        add('휴일근로수당', hd * w * pr, '(휴일근로) ' + hstr(hd) + '시간×' + wonU(w) + prs);
      }
      // 같은 수당 줄(괄호 설명이 붙어도)은 제자리에서 새 값으로 바꾸고, 다른 지급 항목(식대 등)은 그대로 둔다
      var eMan = kind === 'daily' ? ['기본급', '연장근로수당'] : ['기본급', '주휴수당', '연장근로수당', '휴일근로수당'].concat(small ? [] : ['야간근로수당']);   // 이 종류가 계산하는 수당만 맡는다
      var ek = function (nm) { var n = String(nm || '').replace(/\s/g, '').replace(/\(.*\)$/, ''); return eMan.indexOf(n) >= 0 ? n : ''; };
      var byK = {}, usedK = {}, merged = [];
      rows.forEach(function (it) { byK[ek(it.name)] = it; });
      (s.earnings || []).forEach(function (it) {
        var k = ek(it.name);
        if (k) { if (byK[k] && !usedK[k]) { merged.push(byK[k]); usedK[k] = 1; } }
        else if (it.name || it.amount) merged.push(it);
      });
      rows.forEach(function (it, i) {
        if (usedK[ek(it.name)]) return;
        var at = 0;
        if (i > 0) at = merged.indexOf(rows[i - 1]) + 1;
        else { for (var j = 0; j < merged.length; j++) if (rows.indexOf(merged[j]) >= 0) { at = j; break; } }
        merged.splice(at, 0, it); usedK[ek(it.name)] = 1;
      });
      var maxE = (this.cfg && this.cfg.maxRows) || 8;
      if (merged.length > maxE) { alert('지급 항목은 최대 ' + maxE + '줄이라 계산 결과를 넣을 자리가 없습니다. 쓰지 않는 지급 줄을 지운 뒤 다시 눌러 주세요.'); return; }
      this.markInput();
      s.earnings = merged;
      // 계산방법: 비어 있거나 이전에 자동으로 채운 글이면 새로 쓴다. 직접 쓴 글은 지키고 알린다
      var note = lines.join(' / ') + (small && kind !== 'daily' && (this.psNum(s.hoursOT) || this.psNum(s.hoursHoliday)) ? ' (5인 미만 사업장, 가산 없음)' : small && kind === 'daily' && this.psNum(s.hoursOT) ? ' (5인 미만 사업장, 가산 없음)' : '');
      var cur = String(s.note || '').trim();
      if (!cur || cur === this._psAutoNote || cur === String((this.sampleState || {}).note || '').trim()) { s.note = note; this.setVal('note', note); this._psAutoNote = note; }
      else this.toast('비고에 쓴 글은 그대로 두었어요. 계산방법: ' + note);
      // 지급액이 바뀌었으니 공제(체크한 4대보험·일용근로소득세)도 같이 다시 계산한다. 계산할 수 없으면(체크 없음·줄 넘침) 공제는 그대로
      // 공제도 4대보험 자동 계산과 같은 규칙으로 다시 계산한다(지운 줄은 알린다)
      var dr = this.psCalcDed(s, { checkedOnly: true });
      if (dr.err) this.toast('지급 항목은 채웠어요. 공제는 다시 계산하지 못했습니다: ' + dr.err);
      else if (dr.none) this.toast('지급 항목은 채웠어요. 체크한 4대보험이 없어 공제는 그대로 두었습니다.');
      else { s.deductions = dr.deductions; this.drawDeduct(); if (dr.removed.length) this.toast('계산에 맞춰 지운 공제 줄: ' + dr.removed.join(', ') + ' (체크하지 않은 보험이거나 같은 항목이 두 줄)'); }
      this.drawEarn(); this.renderDoc(); this.psHint();
    },
    // 최저임금 안내(알바 시급, 일용직은 일급 ÷ 1일 소정근로시간)
    psHint: function () {
      var el = document.getElementById('psMwHint'); if (!el) return;
      var s = this.state || {}, kind = (this.cfg && this.cfg.psKind) || '', y0 = this.psYear(s), y = Math.min(Math.max(y0, 2026), 2027), mw = this.PS_MW[y];
      if (y0 > 2027) { el.textContent = y0 + '년 귀속분은 최저임금·4대보험 요율이 아직 정해지지 않아 2027년 값으로 계산합니다. 확정되면 그 값과 비교해 주세요.'; el.classList.remove('warn'); return; }
      if (y0 < 2026) { el.textContent = '2026년보다 앞선 귀속분은 그해 최저임금과 비교해 주세요(4대보험 자동 계산도 2026년 요율로 합니다).'; el.classList.remove('warn'); return; }
      var w = this.psNum(s.psWage), hw = kind === 'daily' ? w / (this.psNum(s.psDayH) || 8) : w;
      if (w && hw < mw) { el.innerHTML = '<b>' + y + '년 최저임금(시간당 ' + mw.toLocaleString('ko-KR') + '원)보다 낮습니다.</b>' + (kind === 'daily' ? ' 일급 ÷ 1일 소정근로시간 = 시간당 ' + Math.floor(hw).toLocaleString('ko-KR') + '원.' : '') + ' 최저임금법 위반이 될 수 있어요.'; el.classList.add('warn'); }
      else { el.textContent = y + '년 최저임금은 시간당 ' + mw.toLocaleString('ko-KR') + '원입니다(최저임금위원회 결정, 고용노동부 고시).'; el.classList.remove('warn'); }
    },

    // 본문(.cl-flow 블록)을 A4 페이지 높이(1011px)로 패킹해 여러 .doc-page로 분할
    paginateFlow: function () {
      var doc = document.getElementById('doc');
      var flow = doc.querySelector('.cl-flow');
      if (!flow) return;
      var kids = Array.prototype.slice.call(flow.children);
      if (!kids.length) return;
      // 12/10 모바일 입력 탭에서는 미리보기가 숨어 높이가 0으로 잡혀 한 장에 몰렸다(자기소개서·경력기술서 포함).
      // 잴 때만 내보내기와 같은 화면 밖 렌더(export-render)로 펼쳐 둔다
      var pane = document.querySelector('.pane-preview'), tmpShow = !!(pane && pane.classList.contains('hide') && !pane.classList.contains('export-render'));
      if (tmpShow) pane.classList.add('export-render');
      try { this._paginate(doc, kids); } finally { if (tmpShow) pane.classList.remove('export-render'); }
    },
    _paginate: function (doc, kids) {
      var CONTENT_H = 1011, MAX_PAGES = 20;
      // 12/11 영문 이력서: 2쪽부터 맨 위에 이름·쪽 번호 줄(MIT 점검표 "also on the second page"). 그 높이(30px)만큼 다음 장 자리를 비워 둔다
      var EN_TOP = this.cfg && this.cfg.enKind ? 30 : 0;
      function hasCls(el, cls) { return (' ' + (el.className || '') + ' ').indexOf(' ' + cls + ' ') !== -1; }
      // offsetHeight는 정수로 반올림돼 줄이 많으면 몇 px씩 덜 잡혀 마지막 줄이 아래 여백을 넘었다(12/10).
      // 미리보기 축소(transform) 비율을 되돌린 소수 높이로 잰다
      var fw = kids[0].parentNode, fr = fw.getBoundingClientRect().width, scale = fr ? fw.offsetWidth / fr : 1;
      function heightOf(el) {
        var st = window.getComputedStyle(el), h = el.getBoundingClientRect().height * scale;
        return (h || el.offsetHeight) + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
      }
      // 제목(cl-q 문항/섹션 라벨, cl-exp 경력 항목)이 페이지 경계에서 본문과 분리되지 않도록,
      // 제목부터 다음 제목 전까지의 본문 단락(cl-p)을 한 그룹으로 묶어 페이지네이션한다.
      var boundaries = [0];
      for (var i = 1; i < kids.length; i++) {
        if (hasCls(kids[i], 'cl-exp') || hasCls(kids[i], 'cl-q')) boundaries.push(i);
      }
      var groups = boundaries.map(function (start, idx) {
        var end = idx + 1 < boundaries.length ? boundaries[idx + 1] : kids.length;
        return kids.slice(start, end);
      });
      var pages = [[]], curH = 0;
      for (var g = 0; g < groups.length; g++) {
        var group = groups[g], gH = 0;
        for (var j = 0; j < group.length; j++) gH += heightOf(group[j]);
        // 한 덩어리가 한 장보다 길면(영문 이력서 경력 한 건의 업무 줄이 아주 많을 때) 자식 단위로 나눠 잘리지 않게 한다(12/10)
        // 영문 이력서 경력(en-hd + 업무 줄)은 남은 자리에 제목+두 줄이 들어가면 줄 단위로 이어 써서 앞 장이 크게 비지 않게 한다
        var enSplit = hasCls(group[0], 'en-hd') && group.length > 2 && curH + gH > CONTENT_H && pages[pages.length - 1].length &&
          curH + heightOf(group[0]) + heightOf(group[1]) + heightOf(group[2]) <= CONTENT_H;
        if ((gH > CONTENT_H - EN_TOP && group.length > 1) || enSplit) {
          for (var q = 0; q < group.length; q++) {
            var cH = heightOf(group[q]);
            if (curH + cH > CONTENT_H && pages[pages.length - 1].length && pages.length < MAX_PAGES) { pages.push([]); curH = EN_TOP; }
            pages[pages.length - 1].push(group[q].outerHTML); curH += cH;
          }
          continue;
        }
        if (curH + gH > CONTENT_H && pages[pages.length - 1].length) {
          // 상한 미만이면 새 페이지로 분할. 상한 도달 시엔 내용을 버리지 않고
          // 마지막 페이지에 계속 쌓아 소실을 방지한다(비정상적으로 긴 문서 방어).
          if (pages.length < MAX_PAGES) { pages.push([]); curH = EN_TOP; }
        }
        for (var k = 0; k < group.length; k++) pages[pages.length - 1].push(group[k].outerHTML);
        curH += gH;
      }
      var html = '';
      for (var p = 0; p < pages.length; p++) {
        var hd = '';
        if (EN_TOP && p > 0) { var nm = String((this.state || {}).enName || '').trim(), e = F.calc.esc; hd = '<div class="en-pghd"><b>' + (nm ? e(nm) : 'YOUR NAME') + '</b><span>Page ' + (p + 1) + '</span></div>'; }
        html += '<div class="doc-page"><div class="doc-fit"><div class="cl-flow">' + hd + pages[p].join('') + '</div></div></div>';
      }
      var sizer = doc.querySelector('.doc-sizer');
      if (sizer) sizer.innerHTML = '<div class="doc-pages">' + html + '</div>';
    },

    onName: function (i, v) { this.itemText(i, 'name', v); },

    onSpec: function (i, v) { this.itemText(i, 'spec', v); },
    // 12/17 인수증 단위처럼 품목 행의 글 칸
    onItemF: function (i, f, v) { this.itemText(i, f, v); },
    // 12/17 재검증: 인수증·납품확인서 표는 품명·규격이 줄을 바꿔 길어진다. 한 장을 넘기면 입력을 되돌린다
    itemText: function (i, f, v) {
      var it = this.state.items[i], prev = it[f], guard = this.cfg && (this.cfg.tkKind || this.cfg.nbKind || this.cfg.ciKind || this.cfg.dnKind), ov0 = guard ? this.overflowPages() : null;
      it[f] = v;
      this.renderDoc();
      if (guard && this.overflowing() && this.overflowGrew(ov0)) {
        it[f] = prev; this.renderDoc();
        var el = document.activeElement; if (el && el.tagName === 'INPUT') el.value = prev == null ? '' : prev;
        this.toast('문서 한 장 분량을 넘어 더 입력할 수 없어요. 다른 칸을 줄이면 더 쓸 수 있어요.');
      }
    },

    onQty: function (i, el) {
      var c = F.calc.cleanInt(el.value, 5);
      var n = Math.min(c.value, F.calc.MAX_QTY);
      // 거래명세서는 반품을 마이너스 수량(-2)으로 적으므로 앞의 '-'를 살린다
      var neg = !!this.cfg.taxColumns && /^\s*-/.test(el.value);
      if (neg && n) n = -n;
      this.state.items[i].qty = n;
      el.value = c.digits ? String(n) : (neg ? '-' : '');
      this.renderDoc();
    },

    // 12/18 공사 견적서 수량: 면적(18.5㎡)·길이(3.2m)가 있어 소수 둘째 자리까지 받는다. 금액은 줄마다 원 단위 반올림
    onCiQty: function (i, el) {
      var v = String(el.value).replace(/[^0-9.]/g, ''), d = v.indexOf('.');
      if (d >= 0) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, '').slice(0, 2);
      var ip = d >= 0 ? v.slice(0, d) : v;
      if (ip.length > 5) { ip = ip.slice(0, 5); v = d >= 0 ? ip + v.slice(d) : ip; }
      var n = Math.min(parseFloat(v) || 0, F.calc.MAX_QTY);
      this.state.items[i].qty = n;
      if (el.value !== v) el.value = v;
      this.renderDoc();
    },
    // 12/18 공사 견적서 자재비·인건비·단가
    onCiMoney: function (i, f, el) {
      var c = F.calc.cleanInt(el.value, F.calc.MAX_PRICE_DIGITS);
      this.state.items[i][f] = c.value;
      el.value = c.digits ? c.value.toLocaleString('ko-KR') : '';
      this.renderDoc();
    },
    onPrice: function (i, el) {
      var c = F.calc.cleanInt(el.value, F.calc.MAX_PRICE_DIGITS);
      this.state.items[i].price = c.value;
      el.value = c.digits ? c.value.toLocaleString('ko-KR') : '';
      this.renderDoc();
    },

    onSeal: function (input) {
      var file = input.files && input.files[0];
      if (!file) return;
      var self = this;
      var reader = new FileReader();
      reader.onload = function (e) {
        self.state.sealImg = e.target.result;
        var nm = document.getElementById('sealName');
        if (nm) nm.textContent = '도장 적용됨: ' + file.name;
        self.renderDoc();
      };
      reader.readAsDataURL(file);
    },

    clearSeal: function () {
      this.state.sealImg = null;
      var nm = document.getElementById('sealName');
      if (nm) nm.textContent = '';
      var input = document.getElementById('f-seal');
      if (input) input.value = '';
      this.renderDoc();
    },

    // 이력서: 여러 줄 칸 때문에 A4를 넘치면 빈 채움 행(rs-er)을 뒤에서부터 빼서 맞춘다
    // 11/27: 견적서 계열(qt-er 빈 줄)도 같은 방식 - 비고 등이 길어져 종이 끝(아래 여백 제외)을 넘으면 빈 줄을 뒤에서부터 뺀다.
    //        모바일 입력 탭에서는 미리보기가 숨겨져 높이 0으로 재지므로 재는 동안만 화면 밖 렌더(export-render).
    // 12/18 금전소비대차 계약서: 조항이 길어 첫 장 아래를 넘으면 촘촘한 배치(lg-compact → lc-dense)로 바꿔 다시 잰다.
    // 내려받기·인쇄도 이 화면(#doc)을 그대로 쓰므로 같은 배치가 나간다. 그래도 넘치면 입력 쪽 넘침 검사가 되돌린다
    // 12/21 개인정보 동의서: 넘치면 간격을 줄이고(pv-dense), 그래도 넘치면 글씨를 한 단계 줄인다(pv-dense2). 내려받기도 같은 #doc
    pvFit: function () {
      var pg = document.querySelector('#doc .doc-page'), lp = pg && pg.querySelector('.lg-privacy');
      if (!lp) return;
      var pv = document.querySelector('.pane-preview.hide');
      if (pv) pv.classList.add('export-render');
      try {
        var over = function (g) { return g.scrollHeight > g.clientHeight + 2; };
        if (over(pg)) lp.classList.add('pv-dense');
        if (over(pg)) lp.classList.add('pv-dense2');
        if (!over(pg)) return;
        // 촘촘하게 해도 넘치면 두 장: 첫 장에 들어갈 때까지 뒤 구획을 둘째 장으로 넘긴다(서명·귀하는 둘째 장)
        var total = +lp.getAttribute('data-secs') || 0, docEl = document.getElementById('doc');
        for (var k = total - 1; k >= 0; k--) {
          this.state._pvSplit = k;
          docEl.innerHTML = '<div class="doc-sizer">' + F.docRender[this.docType](this.state, this.cfg) + '</div>';
          var p1 = docEl.querySelector('.doc-page');
          if (p1 && !over(p1)) break;
        }
      } finally { delete this.state._pvSplit; if (pv) pv.classList.remove('export-render'); }
    },
    lcFit: function () {
      var pg = document.querySelector('#doc .doc-page'), lp = pg && pg.querySelector('.lc-page');
      if (!lp) return;
      var pv = document.querySelector('.pane-preview.hide');
      if (pv) pv.classList.add('export-render');
      try {
        var over = function () { var pb = parseFloat(getComputedStyle(pg).paddingBottom) || 0; return pg.scrollHeight - pb > pg.clientHeight + 2; };
        var cls = lp.querySelector('.lg-clauses');
        if (over() && !lp.classList.contains('lg-compact')) { lp.classList.add('lg-compact'); if (cls) cls.classList.add('lg-cl-tight'); }
        if (over() && !lp.classList.contains('lc-dense')) lp.classList.add('lc-dense');
        if (over()) lp.classList.add('lc-dense2');
      } finally { if (pv) pv.classList.remove('export-render'); }
    },
    trimFillerRows: function () {
      var pg = document.querySelector('#doc .doc-page');
      if (!pg) return;
      var rs = !!pg.querySelector('.rs-page'), qt = !rs && !!pg.querySelector('.qt-er');
      if (!rs && !qt) return;
      var pv = document.querySelector('.pane-preview.hide');
      if (pv) pv.classList.add('export-render');
      try {
        var pb = qt ? (parseFloat(getComputedStyle(pg).paddingBottom) || 0) : 0;
        while (pg.scrollHeight - pb > pg.clientHeight + 2) {
          var er = pg.querySelectorAll(rs ? '.rs-er' : '.qt-er');
          if (!er.length) break;
          er[er.length - 1].parentNode.removeChild(er[er.length - 1]);
        }
      } finally { if (pv) pv.classList.remove('export-render'); }
    },
    // 차용증 추가 조항(기한이익상실 기본 켜짐, 연대보증인)
    onLoanOpt: function (k) {
      this.markInput(); var st = this.state, keep = { accel: st.accel, sched: st.sched, hasGuar: st.hasGuar }, ov0 = this.overflowPages();
      if (k === 'accel') st.accel = (st.accel === false || st.accel === 'off') ? true : false;
      else if (k === 'sched') st.sched = (st.sched === false || st.sched === 'off') ? true : false;
      else st.hasGuar = !(st.hasGuar === true || st.hasGuar === 'on');
      this.renderDoc();
      // 12/18 금전소비대차 계약서는 저당권·대리인까지 겹치면 한 장을 넘을 수 있다 → 넘치면 되돌린다
      if (this.overflowing() && this.overflowGrew(ov0)) { Object.assign(st, keep); this.renderDoc(); this.toast('문서 한 장 분량을 넘어 바꿀 수 없어요. 다른 칸을 줄이면 바꿀 수 있어요.'); }
      this.syncLoan(); if (k === 'sched') this.fitPreview(true);
    },
    // 차용증 갚는 방식(한 번에 / 매달 나눠): 칩 표시·나눠 갚기 칸 열기·변제기일 칸 숨기기
    onLoanRepay: function (t) {
      this.markInput(); var prev = this.state.repayType, ov0 = this.overflowPages(); this.state.repayType = t; this.renderDoc();
      if (this.overflowing() && this.overflowGrew(ov0)) { this.state.repayType = prev; this.renderDoc(); this.toast('문서 한 장 분량을 넘어 바꿀 수 없어요. 다른 칸을 줄이면 바꿀 수 있어요.'); }
      this.syncLoan(); this.fitPreview(true);
    },
    syncLoan: function () {
      var box = document.getElementById('loanMonthly'); if (!box) return;
      var st = this.state || {}, mon = st.repayType === 'monthly';
      var bs = document.querySelectorAll('.loan-type [data-lt]');
      for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-lt') === (mon ? 'monthly' : 'lump'));
      box.style.display = mon ? '' : 'none';
      var due = document.getElementById('f-dueDate'); if (due && due.parentNode) due.parentNode.style.display = mon ? 'none' : '';
      var set = function (id, v) { var el = document.getElementById(id); if (el) el.value = v == null ? '' : v; };
      set('f-firstMonth', st.firstMonth); set('f-payDay', st.payDay || 'end'); set('f-payCount', st.payCount);
      set('f-intPay', st.intPay || 'end');
      var rsv = String(st.rate == null ? '' : st.rate).trim(), hasInt = parseFloat(rsv) > 0;
      var ipf = document.getElementById('loanIntPay'); if (ipf) ipf.style.display = (!mon && hasInt) ? '' : 'none';
      var accelOn = !(st.accel === false || st.accel === 'off'), guarOn = st.hasGuar === true || st.hasGuar === 'on';
      var ob = document.querySelectorAll('.loan-opt [data-lo]');
      var schedOn = !(st.sched === false || st.sched === 'off');
      for (var j = 0; j < ob.length; j++) {
        var lo = ob[j].getAttribute('data-lo');
        ob[j].classList.toggle('on', lo === 'accel' ? accelOn : lo === 'sched' ? schedOn : guarOn);
        if (lo === 'sched') ob[j].style.display = mon ? '' : 'none';   // 나눠 갚기일 때만 보임
      }
      var gb = document.getElementById('loanGuar'); if (gb) gb.style.display = guarOn ? '' : 'none';
      set('f-gtName', st.gtName); set('f-gtId', st.gtId); set('f-gtAddr', st.gtAddr); set('f-gtTel', st.gtTel); set('f-gtUntil', st.gtUntil);
      var gm = document.getElementById('f-gtMax'); if (gm) gm.value = st.gtMax ? Number(st.gtMax).toLocaleString('ko-KR') : '';
      if (this.cfg && this.cfg.lcKind) this.syncLc(st);
    },
    // 12/18 재검증: 회사를 고를 때 이름·번호 칸이 손대지 않은 예시(개인 이름·주민번호)면 회사 예시(상호·사업자등록번호·대표자)로, 개인으로 돌아가면 다시 개인 예시로 바꾼다
    lcTypeSample: function (id, v) {
      var p = id === 'lcCrType' ? 'cr' : 'db', st = this.state, smp = this.sampleState || {};
      var C = p === 'cr' ? { Name: '폼다상사', Id: '123-45-67890', ceo: '홍길동' } : { Name: '새봄유통', Id: '210-81-12345', ceo: '김철수' };
      var ceoK = p === 'cr' ? 'lcCrCeo' : 'lcDbCeo';
      if (v === 'corp' && st[id] !== 'corp') {
        if (st[p + 'Id'] && st[p + 'Id'] === smp[p + 'Id']) { st[p + 'Id'] = C.Id; this.setVal(p + 'Id', C.Id); }
        if (st[p + 'Name'] && st[p + 'Name'] === smp[p + 'Name']) { st[p + 'Name'] = C.Name; this.setVal(p + 'Name', C.Name); if (!st[ceoK]) { st[ceoK] = C.ceo; this.setVal(ceoK, C.ceo); } }
      } else if (v !== 'corp' && st[id] === 'corp') {
        if (st[p + 'Id'] === C.Id) { st[p + 'Id'] = smp[p + 'Id'] || ''; this.setVal(p + 'Id', st[p + 'Id']); }
        if (st[p + 'Name'] === C.Name) { st[p + 'Name'] = smp[p + 'Name'] || ''; this.setVal(p + 'Name', st[p + 'Name']); if (st[ceoK] === C.ceo) { st[ceoK] = ''; this.setVal(ceoK, ''); } }
      }
    },
    // 12/18 공사·인테리어 견적서: 공사 일수, 대금 지급 금액, 등록 업체 안내(문서에는 안 찍힘)
    syncCi: function (st) {
      var R = F.docRender, t = R.ciTotals(st), won = function (n) { return Number(n).toLocaleString('ko-KR') + '원'; };
      var dh = document.getElementById('ciDaysHelp');
      if (dh) { var d = R.ciDays(st.ciStart, st.ciEnd); dh.textContent = d ? '공사 기간 ' + d + '일(착공일과 완료일을 모두 셉니다).' : (st.ciStart && st.ciEnd ? '완료 예정일이 착공 예정일보다 빠릅니다.' : ''); }
      [1, 2, 3].forEach(function (k) {
        var el = document.getElementById('ciPayAmt' + k); if (!el) return;
        var p = t.pays.filter(function (x) { return x.k === k; })[0]; el.textContent = p ? won(p.amt) : '';
      });
      var ph = document.getElementById('ciPayHelp');
      if (ph) ph.textContent = t.pays.length && t.rateSum !== 100 ? '비율 합이 ' + t.rateSum + '%입니다. 100%가 되게 맞춰 주세요. 지금은 회차마다 합계 × 비율로 적힙니다.' : '';
      var w = document.getElementById('ciWarn');
      if (w) w.textContent = t.total >= 15000000
        ? '견적 합계가 1,500만원 이상입니다. 실내건축 같은 전문공사는 1건 공사예정금액이 1,500만원 이상이면 건설업에 등록한 업체만 시공할 수 있습니다(건설산업기본법 제9조 제1항, 시행령 제8조). 공사를 나눠 계약해도 금액을 합치고, 고객이 대는 자재값도 넣어 셉니다. 가스시설·난방공사는 금액과 상관없이 등록 업체만 할 수 있습니다.'
        : '';
    },
    // 12/18 금전소비대차 계약서: 개인·회사 라벨, 지급 방법, 저당권·특약·대리인 칸 열고 닫기
    syncLc: function (st) {
      var show = function (id, on) { var el = document.getElementById(id); if (el) el.style.display = on ? '' : 'none'; };
      var lab = function (fid, t) { var el = document.querySelector('label[for="f-' + fid + '"]'); if (el) el.textContent = t; };
      [['cr', 'lcCrType', 'lcCrCeoBox'], ['db', 'lcDbType', 'lcDbCeoBox']].forEach(function (x) {
        var corp = st[x[1]] === 'corp';
        lab(x[0] + 'Name', corp ? '상호 (회사 이름)' : '성명');
        lab(x[0] + 'Id', corp ? '사업자등록번호' : '주민등록번호');
        lab(x[0] + 'Addr', corp ? '본점 주소 (사업장 주소)' : '주소');
        var CPH = { cr: ['폼다상사', '123-45-67890', '홍길동', '600101-1******'], db: ['새봄유통', '210-81-12345', '김철수', '900101-1******'] }[x[0]];
        var ne = document.getElementById('f-' + x[0] + 'Name'), ie = document.getElementById('f-' + x[0] + 'Id');
        if (ne) ne.placeholder = corp ? CPH[0] : CPH[2]; if (ie) ie.placeholder = corp ? CPH[1] : CPH[3];
        show(x[2], corp);
      });
      var later = st.lcPay === 'later';
      var ph = document.getElementById('lcPayHelp');
      if (ph) ph.textContent = later
        ? '계약을 먼저 맺고 정한 날 차용인 계좌로 보내는 방식입니다. 이자는 차용인이 돈을 받은 날부터 붙습니다(민법 제600조).'
        : '계약서를 쓰는 날 돈을 건네는 방식입니다. 문서 제1조 아래에 받은 사람이 확인 서명하는 자리가 생깁니다.';
      var dl = document.getElementById('loanDateLabel'); if (dl) dl.textContent = later ? '보내 줄 날 (선택)' : '빌려주는 날 (선택)';
      var dh = document.getElementById('loanDateHelp');
      if (dh) { if (dh._base == null) dh._base = dh.innerHTML; dh.innerHTML = later ? '비우면 문서에 날짜를 빈칸(　년　월　일)으로 두어 손으로 적을 수 있습니다. 실제로 보낸 날과 같게 적어야 이체 기록과 맞춰 보기 쉽습니다.' : dh._base; }
      show('lcDbAcctBox', later);
      show('lcMortBox', st.lcMort === 'own' || st.lcMort === 'third');
      show('lcMgPerson', st.lcMort === 'third');
      var sp = String(st.lcSp || '').split('|');
      show('lcUseBox', sp.indexOf('use') >= 0);
      var hp = [];
      if (sp.indexOf('notary') >= 0) hp.push('공정증서: 공증인이 작성한 금전 지급 공정증서에 강제집행을 승낙한다는 문구가 있으면 소송 없이 강제집행을 신청할 수 있습니다(민사집행법 제56조 제4호). 이 조항은 공증을 받으러 함께 가기로 약속하는 문장입니다.');
      if (sp.indexOf('court') >= 0) hp.push('관할법원: 당사자는 서면 합의로 제1심 관할법원을 정할 수 있습니다(민사소송법 제29조).');
      var sh = document.getElementById('lcSpHelp'); if (sh) { sh.textContent = hp.join(' '); sh.style.display = hp.length ? '' : 'none'; }
    },
    // 가족 간 차용 증여세 기준 미리 보기(문서에는 안 찍힘). 상증법 41조의4①2호·시행령 31조의4②(기준 1천만원)·
    // 시행규칙 10조의5 → 법인세법 시행규칙 43조②(적정 이자율 연 4.6%), 11/26 원문 확인
    updateGiftCheck: function () {
      var box = document.getElementById('giftCheck'); if (!box) return;
      var won = function (n) { n = Math.floor(n); var e = Math.floor(n / 100000000), m = Math.floor((n % 100000000) / 10000), r = n % 10000, out = [];
        if (e) out.push(e + '억'); if (m) out.push(m.toLocaleString('ko-KR') + '만'); if (r && !e) out.push(r.toLocaleString('ko-KR'));
        return (out.join(' ') || '0') + '원'; };
      var amt = Number(this.state.amount) || 0;
      var rs = String(this.state.rate == null ? '' : this.state.rate).trim(); var r = rs === '' ? 0 : parseFloat(rs);
      if (!amt) { box.innerHTML = '<b>증여세 기준 미리 보기</b><p>차용 금액을 넣으면 가족 간 이자 기준에 걸리는지 바로 계산해 드립니다.</p>'; return; }
      if (!isFinite(r) || r < 0) { box.innerHTML = '<b>증여세 기준 미리 보기</b><p>이자율을 숫자로 넣어 주세요.</p>'; return; }
      var FAIR = 4.6, LIMIT = 10000000;
      // 매달 나눠 갚으면 원금이 줄어 실제 이자도 줄어든다 → 상환 일정표 첫 1년(1~12회) 이자 합을 실제 이자로 본다
      var sched = (this.state.repayType === 'monthly' && F.docRender.loanScheduleOf) ? F.docRender.loanScheduleOf(this.state) : null;
      var fair = Math.floor(amt * 46 / 1000);   // 4.6%를 정수로 계산(부동소수 오차 방지)
      var real = sched ? sched.rows.slice(0, 12).reduce(function (t, x) { return t + x.interest; }, 0) : Math.floor(Math.round(amt * r * 1000) / 100000);
      var gap = Math.max(0, fair - real), ok = gap < LIMIT;
      var line = '1년 적정 이자 ' + won(fair) + '(연 4.6%) − 실제 이자 ' + won(real) + (sched ? '(일정표 첫 1년 합, 연 ' : '(연 ') + (rs === '' ? '0' : rs) + '%) = 차액 <b>' + won(gap) + '</b>';
      var cap = (!sched && r < FAIR) ? LIMIT / ((FAIR - r) / 100) : Infinity;
      var verdict = gap <= 0
        ? '이자율이 연 4.6% 이상이라 이자 차이로 생기는 증여 문제는 없습니다.'
        : ok ? '1년 차액이 1,000만원보다 적어, 이자를 적게 받는 부분은 증여로 보지 않는 범위입니다.'
             : '1년 차액이 1,000만원 이상이라, 차액 ' + won(gap) + '을 매년 증여받은 것으로 볼 수 있습니다. 이자율을 올리거나 빌리는 금액을 줄이는 것을 검토하세요.';
      box.className = 'gift-check ' + (ok ? 'ok' : 'warn');
      box.innerHTML = '<b>증여세 기준 미리 보기</b>' +
        '<p class="gc-calc">' + line + '</p><p class="gc-verdict">' + verdict + '</p>' +
        (isFinite(cap) ? '<p class="gc-cap">이 이자율이면 원금 약 <b>' + won(Math.floor(cap / 10000) * 10000) + '</b>까지 기준 안입니다.</p>' : '') +
        (r > 20 ? '<p class="gc-verdict" style="color:#b91c1c">연 20%를 넘는 이자는 이자제한법상 넘는 부분이 무효입니다.</p>' : '') +
        '<ul class="gc-notes"><li>1년 안에 여러 번 빌리면 합쳐서 계산합니다.</li><li>이자 기준과 별개로, 원금을 실제로 갚지 않으면 원금 자체를 증여로 볼 수 있습니다.</li><li>참고용 계산입니다. 큰 금액은 세무사와 확인하세요.</li></ul>';
    },
    renderDoc: function () {
      if (this.cfg && this.cfg.giftCheck) this.updateGiftCheck();
      if (this.cfg && this.cfg.variant === 'loan') { var ipf = document.getElementById('loanIntPay'); if (ipf) { var rv = String(this.state.rate == null ? '' : this.state.rate).trim(); ipf.style.display = (this.state.repayType !== 'monthly' && parseFloat(rv) > 0) ? '' : 'none'; } }
      var html = F.docRender[this.docType](this.state, this.cfg);
      document.getElementById('doc').innerHTML = '<div class="doc-sizer">' + html + '</div>';
      this.trimFillerRows();
      if (this.cfg.lcKind) this.lcFit();
      if (this.cfg.variant === 'privacy') this.pvFit();
      if (this.cfg.lpKind) this.syncLp(this.state);   // 12/21 임대차 내용증명: 금액·날짜·밀린 달이 바뀔 때마다 안내를 다시 적는다
      if (this.cfg.dnKind) this.dnSync();   // 12/22 기부금 영수증: 합계 안내
      if (this.cfg.flKind) { var fw = document.getElementById('flToWarn'), fs = this.state; if (fw) fw.style.display = fs.flFrom && fs.flTo && fs.flTo < fs.flFrom ? '' : 'none'; }   // 12/22 무상거주: 기간 역전 경고(날짜 칸 입력마다)
      if (this.cfg.myKind) this.myWarn();   // 12/24 명도확인서: 명도일·작성일 순서 경고
      if (this.cfg.qnKind) this.qnSync();   // 12/24 큐넷 경력증명서: 날짜 칸 입력마다 기간·경고
      if (this.cfg.ciKind) this.syncCi(this.state);   // 12/18 공사 견적서: 금액이 바뀔 때마다 대금 지급 금액·등록 업체 안내를 다시 적는다
      if (this.cfg.flow) this.paginateFlow();
      if (this.cfg.enKind) this.enCheck();
      this.fitPreview();
    },

    // A4 페이지(794x1123)를 미리보기 박스에 맞춰 스케일 (× 사용자 줌)
    // 데스크톱: 높이에 맞춰 한 장이 통째로 보이게. 모바일: 폭에 맞춰.
    fitPreview: function (remeasure) {
      var host = document.getElementById('doc');
      if (!host) return;
      var sizer = host.querySelector('.doc-sizer');
      var pages = host.querySelector('.doc-pages');
      if (!sizer || !pages) return;
      // 페이지 실제 크기를 읽어 적용 (A4=794×1123, 명함 등 다른 크기도 자동 대응)
      var pageNode = host.querySelector('.doc-page');
      var pw = (pageNode && pageNode.offsetWidth) || 794;
      var ph = (pageNode && pageNode.offsetHeight) || 1123;
      this._pw = pw;
      // 기준 배율은 리사이즈 때만 재측정. 재렌더 때마다 측정하면 스크롤바 등장→폭 축소→더 작아짐 루프 발생.
      if (remeasure || this._base == null) {
        var mobile = window.innerWidth <= 980;
        var prevOv = host.style.overflow;
        host.style.overflow = 'hidden';   // 측정 동안 스크롤바 영향 제거
        var availW = host.clientWidth - (mobile ? 0 : 36);
        var availH = host.clientHeight - 36;
        host.style.overflow = prevOv;
        if (availW <= 0) return;
        // 세로 문서(A4)는 폭에 맞춰 채워 좌우 회색 여백을 없애고(넘치는 세로는 스크롤),
        // 가로 문서(명함)는 통째로 보이되 패널을 꽉 채워 과하게 커지지 않게 상한을 둔다.
        var base = (ph > pw)
          ? (availW / pw)
          : Math.min(availW / pw, availH / ph, 1.15);
        if (!(base > 0)) base = availW / pw;
        this._base = base;
      }
      var scale = this._base * (this.userZoom || 1);
      pages.style.transformOrigin = 'top left';
      pages.style.transform = 'scale(' + scale + ')';
      sizer.style.width = ((this._pw || 794) * scale) + 'px';
      sizer.style.height = (pages.offsetHeight * scale) + 'px';
      var lbl = document.getElementById('zoomLabel');
      if (lbl) lbl.textContent = Math.round((this.userZoom || 1) * 100) + '%';
    },

    zoomIn: function () { this.userZoom = Math.min((this.userZoom || 1) + 0.1, 2.5); this.fitPreview(); },
    zoomOut: function () { this.userZoom = Math.max((this.userZoom || 1) - 0.1, 0.5); this.fitPreview(); },
    zoomReset: function () { this.userZoom = 1; this.fitPreview(); },

    // ----- 내보내기 -----
    // 내려받기 파일 이름. 상장은 여러 명 것을 연달아 받으므로 '상 이름_받는 사람'으로 (예: 우수상_홍길동)
    dlName: function () {
      var base = this.cfg.fileName;
      if (this.cfg.variant === 'resignation' && !this.cfg.rsRec && /^(사직원|퇴직원)$/.test(this.state.rsTitle || '')) base = this.state.rsTitle;
      if (this.cfg.variant === 'nonpros' && F.docRender.npTitle) base = F.docRender.npTitle(this.state, this.cfg);
      if (this.cfg.ecKind === 'daily' && this.state.dSite === 'gen') base = '일용근로자_근로계약서';
      if (this.cfg.empKind === 'interview' && this.state.ivDoc === 'pledge') base = '면접_대체서약서';   // 12/21
      if (this.cfg.rtKind) base = F.docRender.rtTitle(this.state);   // 12/22 고른 제목 그대로
      if (this.cfg.pmKind && /^(품의서|지출품의서|구매품의서)$/.test(this.state.pmType || '')) base = this.state.pmType;
      if (this.cfg.variant === 'trip') { base = (this.state.tpName === 'field' ? '현장' : '교외') + '체험학습_' + (this.cfg.tpKind === 'report' ? '결과보고서' : '신청서'); var tsn = String(this.state.tpStu || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); if (tsn) base += '_' + tsn; }   // 12/14 체험학습: 고른 제목 단어 + 학생 이름
      if (this.cfg.variant === 'minutes') { base = this.cfg.mnKind === 'resolution' ? ({ board: '이사회_의사록', gm: '주주총회_의사록', assoc: '총회_의사록', coop: '총회_의사록', bldg: '관리단집회_의사록', labor: '노사협의회_회의록', etc: '회의록' })[this.state.mnBody] || '의사록' : '회의록'; if (/^\d{4}-\d{2}-\d{2}$/.test(this.state.date || '')) base += '_' + this.state.date.replace(/-/g, ''); }   // 12/16 회의록: 회의 종류 + 날짜
      if (this.cfg.variant === 'reflection') { var rfn = String(this.state.rfName || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); if (rfn) base += '_' + rfn; }   // 12/18 반성문_이름
      if (this.cfg.variant === 'privacy') { base = this.cfg.pvKind === 'photo' ? '사진영상_촬영동의서' : (this.cfg.pvKind === 'job' ? '채용_개인정보동의서' : this.cfg.pvKind === 'child' ? '아동_개인정보동의서' : this.state.pvShare === 'on' && F.docRender.pvHasShare(this.state) ? '개인정보_수집이용_제3자제공_동의서' : '개인정보_수집이용_동의서'); var pvo = String(this.state.pvOrg || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); if (pvo && pvo.indexOf('○') < 0) base += '_' + pvo; }   // 12/21
      if (this.cfg.variant === 'award') {
        var title = String(this.state.docTitle || '').replace(/\s+/g, '') || base;
        var n = String(this.state.batch || '').split('\n').filter(function (l) { return l.trim(); }).length;
        var who = n ? Math.min(n, 60) + '명' : String(this.state.name || '').trim().replace(/\s+/g, '');
        base = title + (who ? '_' + who : '');
      }
      if (this.docType === 'card') { var cdn = String(this.state.name || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); if (cdn) base += '_' + cdn; }   // 12/22 명함_이름(앞뒤·여러 사람 파일이 겹치지 않게)
      if (this.cfg.nbKind && this.state.nbTitle === 'slip') base = '납품서';   // 12/17 납품확인서 종류에서 이름을 납품서로 고른 경우
      base = base.replace(/[\\\/:*?"<>|]/g, '').trim() || this.cfg.fileName;
      if (this.cfg.tkKind) { var tkn = String(this.state.tkFromName || '').replace(/\s+\([^)]*\)\s*$/, '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return (this.state.tkWhat === 'docs' ? '서류인수증' : this.state.tkWhat === 'car' ? '차량인수증' : base) + (tkn ? '_' + tkn : ''); }   // 12/17 인수증: 번호 없음, 넘긴 쪽 이름(괄호 담당자 뺌)
      if (this.cfg.ybKind) { var ybn = String(this.state.ybC1Name || this.state.name || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (ybn ? '_' + ybn : ''); }   // 12/22 연장보육신청사유서_아동
      if (this.cfg.qnKind) { var qnn = String(this.state.name || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (qnn ? '_' + qnn : ''); }   // 12/24 경력증명서_큐넷제출용_이름
      if (this.cfg.myKind) { var myn = String(this.state.myTnName || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (myn ? '_' + myn : ''); }   // 12/24 명도확인서_임차인
      if (this.cfg.flKind) { var fln = String(this.state.name || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (fln ? '_' + fln : ''); }   // 12/22 무상거주사실확인서_신청인
      if (this.cfg.cmKind) { var cmt = String(this.state.cmTitle || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (cmt ? '_' + cmt : ''); }   // 12/23 견적비교표_건명
      if (this.cfg.dnKind) { var dnn = String(this.state.dnDonor || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (dnn ? '_' + dnn : ''); }   // 12/22 기부금영수증_기부자
      if (this.cfg.crKind) { var crn = String(this.state.crName || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return (this.state.crWhy === 'wage' ? '급여' : '') + base + (crn ? '_' + crn : ''); }   // 12/23 현금수령증_받은 사람
      if (this.cfg.kpKind) { var kon = String(this.state.kpOwnName || '').trim().replace(/\s+/g, '').replace(/[\\\/:*?"<>|]/g, '').slice(0, 20); return base + (kon ? '_' + kon : ''); }   // 현금보관증: 번호 칸 없음, 맡긴 사람 이름
      return base + (this.state.no ? '_' + this.state.no : '');
    },
    // 필수 칸(cfg.required = [[키, 안내문]])이 비었으면 첫 클릭은 그 칸으로 안내하고 멈춘다. 같은 칸으로 한 번 더 누르면 그대로 저장.
    checkRequired: function () {
      var req = this.cfg && this.cfg.required; if (!req) return true;
      for (var i = 0; i < req.length; i++) {
        var k = req[i][0], st0 = this.state, ks = String(k).split('|');   // 'a|b' = 그중 하나라도 채우면 통과
        if (ks.some(function (x) { return String(st0[x] == null ? '' : st0[x]).trim(); })) continue;
        this._reqWarned = this._reqWarned || {};
        if (this._reqWarned[k]) continue;   // 이미 안내한 칸은 비운 채 저장해도 된다(다음 필수 칸은 계속 검사)
        this._reqWarned[k] = true;
        // 탭이 보이는 모바일에서만 입력 탭으로 전환(PC에서 호출하면 미리보기에 hide가 붙는다)
        var tabs = document.querySelector('.tabs');
        if (this.showPane && tabs && getComputedStyle(tabs).display !== 'none') this.showPane('input');
        var el = document.getElementById('f-' + ks[0]);
        if (el) { el.classList.add('need'); el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }
        this.toast(req[i][1] + ' (비운 채로 저장하려면 한 번 더 누르세요)');
        return false;
      }
      return true;
    },
    toast: function (msg) {
      var t = document.getElementById('fdToast');
      if (!t) { t = document.createElement('div'); t.id = 'fdToast'; t.className = 'fd-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = msg; t.classList.add('on'); clearTimeout(this._tt);
      this._tt = setTimeout(function () { t.classList.remove('on'); }, 3200);
    },
    // 12/18 반성문: 입력 화면에 넣는 칸(applyState·clearAll 공용)
    RF_TEXT: ['rfAgency', 'rfDept', 'rfCaseNo', 'rfCrime', 'rfName', 'rfBirth', 'rfAddr', 'rfTel', 'rfP1', 'rfP2', 'rfP3', 'rfP4', 'rfP5', 'rfClose', 'rfAttEtc',
      'rfDear', 'rfWho', 'rfG1', 'rfG2', 'rfG3', 'rfG4', 'rfGClose'],
    // 반성문: 제출처에 따른 칸 이름·안내, 인정 여부 안내
    // 12/21 개인정보 동의서: 입력 화면에 넣는 칸(applyState·clearAll 공용)
    PV_TEXT: ['pvOrg', 'pvPurpose', 'pvContact', 'pvKBasis', 'pvADeny', 'pvDDeny', 'pvCDeny', 'pvAdI', 'pvAdT', 'pvJobRet', 'pvPhWhat', 'pvPhWhere', 'pvPhEdit', 'pvPhPay', 'pvPhT', 'pvPhOff', 'pvPhDeny',
      'pvK1p', 'pvK1i', 'pvK1t', 'pvK2p', 'pvK2i', 'pvK2t', 'pvK3p', 'pvK3i', 'pvK3t', 'pvA1p', 'pvA1i', 'pvA1t', 'pvA2p', 'pvA2i', 'pvA2t', 'pvA3p', 'pvA3i', 'pvA3t',
      'pvB1p', 'pvB1i', 'pvB1t', 'pvB2p', 'pvB2i', 'pvB2t', 'pvD1p', 'pvD1i', 'pvD1t', 'pvD2p', 'pvD2i', 'pvD2t',
      'pvC1to', 'pvC1p', 'pvC1i', 'pvC1t', 'pvC2to', 'pvC2p', 'pvC2i', 'pvC2t'],
    // 일반 종류의 상황 예시: 목적·표·켜는 칸을 그 상황 예시로 바꾼다(받는 곳·연락처·날짜는 그대로). 넘치면 되돌린다
    PV_PRESET: {
      event: { pvPurpose: '{Y+1} 봄 걷기 행사 참가 신청과 운영', pvA1p: '참가 신청 확인·행사 안내 연락', pvA1i: '이름, 휴대전화번호', pvA1t: '행사 종료 후 6개월', pvADeny: '참가 신청을 처리할 수 없습니다',
        pvB1p: '행사 만족도 조사', pvB1i: '이메일', pvB1t: '조사 종료 후 3개월',
        pvShare: 'on', pvC1to: '○○보험(주)', pvC1p: '행사 참가자 상해보험 가입', pvC1i: '이름, 생년월일', pvC1t: '보험 계약 종료 후 ○년 (보험사가 정한 기간)', pvCDeny: '보험에 가입되지 않아 행사에 참가할 수 없습니다' },
      survey: { pvPurpose: '고객 만족도 설문과 경품 발송', pvA1p: '설문 응답 분석', pvA1i: '연령대, 이용 지역, 설문 응답', pvA1t: '분석 완료 후 1개월', pvADeny: '설문에 참여할 수 없습니다',
        pvB1p: '경품 발송 (응모를 원하는 분만)', pvB1i: '이름, 휴대전화번호', pvB1t: '경품 발송 후 3개월' },
      'class': { pvPurpose: '{Y+1} 봄 문화강좌 수강 신청과 운영', pvA1p: '수강 신청 확인·수업 안내 연락', pvA1i: '이름, 휴대전화번호', pvA1t: '강좌 종료 후 1년', pvADeny: '수강 신청을 처리할 수 없습니다',
        pvB1p: '수업 만족도 조사', pvB1i: '이메일', pvB1t: '조사 종료 후 3개월' },
      club: { pvPurpose: '동호회 회원 명부 작성과 모임 연락', pvA1p: '회원 명부 작성·모임 연락', pvA1i: '이름, 휴대전화번호', pvA1t: '탈퇴 시까지', pvADeny: '회원 명부에 올릴 수 없습니다' },
    },
    // ===== 12/23 비교견적서(견적 비교표) =====
    CM_TEXT: function () {
      var k = ['cmTitle', 'cmDept', 'cmBy', 'cmWhy'];
      for (var v = 1; v <= 3; v++) k.push('cmV' + v, 'cmD' + v, 'cmK1' + v, 'cmK2' + v, 'cmK3' + v, 'cmK4' + v);
      for (var i = 1; i <= 8; i++) ['n', 's', 'q', 'u', 'p1', 'p2', 'p3'].forEach(function (x) { k.push('cmR' + i + x); });
      return k;
    },
    cmAddRow: function () {
      var n = Math.min(8, (parseInt(this.state.cmRows, 10) || 3) + 1);
      this.state.cmRows = String(n); this.syncCompare(this.state);
      var e = document.getElementById('f-cmR' + n + 'n'); if (e) e.focus();
    },
    syncCompare: function (st) {
      var N = st.cmN === '2' ? 2 : 3, panel = document.getElementById('formPanel');
      if (!document.getElementById('cmVBox1')) return;
      if (panel) panel.classList.toggle('cm-two', N === 2);
      var show = function (el, on) { if (el) el.style.display = on ? '' : 'none'; };
      show(document.getElementById('cmVBox3'), N === 3); show(document.getElementById('cmPickB3'), N === 3);
      document.querySelectorAll('#formPanel .cm-v3').forEach(function (e) { show(e, N === 3); });
      // 보이는 품목 줄: 정한 줄 수와 값이 든 마지막 줄 중 큰 쪽
      var last = 0;
      for (var i = 1; i <= 8; i++) if (['n', 's', 'q', 'u', 'p1', 'p2', 'p3'].some(function (x) { return String(st['cmR' + i + x] || '').trim(); })) last = i;
      var rows = Math.max(parseInt(st.cmRows, 10) || 3, last);
      for (var j = 1; j <= 8; j++) show(document.getElementById('cmRow' + j), j <= rows);
      show(document.getElementById('cmAddRow'), rows < 8);
      var nm = function (v) { return String(st['cmV' + v] || '').trim() || '업체 ' + v; };
      for (var v = 1; v <= 3; v++) {
        var b = document.getElementById('cmPickB' + v); if (b) b.textContent = nm(v);
        document.querySelectorAll('#formPanel .cm-v' + v + ' label.cm-vl').forEach(function (l) { l.textContent = nm(v) + (l.getAttribute('data-k') === 'p' ? ' 단가' : ''); });
      }
      // 화면 읽기 프로그램용 이름: 줄마다 같은 "수량"·"가나전자 단가"가 반복되지 않게 몇 번째 품목·어떤 조건인지 붙인다
      var aria = function (id, t) { var e = document.getElementById('f-' + id); if (e) e.setAttribute('aria-label', t); };
      for (var ai = 1; ai <= 8; ai++) {
        aria('cmR' + ai + 's', '품목 ' + ai + ' 규격'); aria('cmR' + ai + 'q', '품목 ' + ai + ' 수량'); aria('cmR' + ai + 'u', '품목 ' + ai + ' 단위');
        for (var av = 1; av <= 3; av++) aria('cmR' + ai + 'p' + av, '품목 ' + ai + ' ' + nm(av) + ' 단가');
      }
      [['K1', '납기'], ['K2', '결제 조건'], ['K3', '견적 유효기간'], ['K4', 'A/S·보증']].forEach(function (cd) { for (var av = 1; av <= 3; av++) aria('cm' + cd[0] + av, cd[1] + ' ' + nm(av)); });
      if (st.cmPick === '3' && N === 2) { st.cmPick = ''; this.syncPick(); return; }
      var sm = F.docRender.cmSummary(st), h = document.getElementById('cmPickHelp'), out = [];
      if (sm.low) out.push('부가세 포함 합계가 가장 낮은 곳은 <b>' + (F.calc.esc(sm.low.name) || '업체 ' + sm.low.v) + '</b> (' + sm.low.total.toLocaleString('ko-KR') + '원)입니다.');
      var miss = sm.vs.filter(function (o) { return o.miss && o.any; });   // 단가를 하나도 안 적은 업체는 알리지 않는다
      if (miss.length) out.push('단가가 빈 품목이 있어 최저가 비교에서 뺀 업체: ' + miss.map(function (o) { return F.calc.esc(o.name) || '업체 ' + o.v; }).join(', ') + '.');
      if (st.cmPick && sm.low && String(sm.low.v) !== String(st.cmPick) && !String(st.cmWhy || '').trim()) out.push('<span style="color:#b91c1c">최저가가 아닌 업체를 골랐어요. 선정 사유를 적어 두세요(납기·품질·A/S 등).</span>');
      if (h) h.innerHTML = out.join(' ');
    },
    pvPreset: function (id) {
      var P = this.PV_PRESET[id]; if (!P) return;
      var keep = JSON.parse(JSON.stringify(this.state)), ov0 = this.overflowPages(), now = new Date(), st = this.state;
      ['pvNotice', 'pvKBasis', 'pvADeny', 'pvSens', 'pvShare', 'pvCDeny', 'pvDDeny', 'pvAd', 'pvAdI', 'pvAdT'].concat(this.PV_TEXT.filter(function (k) { return /^pv[KABCD]\d/.test(k); }))
        .forEach(function (k) { st[k] = ''; });
      Object.keys(P).forEach(function (k) { st[k] = F.calc.sampleText(P[k], now); });
      st.pvEx = id;
      // 12/21 재검증: 상황 예시도 예시다. 종류를 바꾸면 새 종류 예시로 바뀌게, 지우기 표시와 고친 칸 표시를 풀고 지금 예시로 삼는다
      var kSam = JSON.parse(JSON.stringify(this.sampleState)), kT = JSON.parse(JSON.stringify(this._pvTouched || {})), kC = this._pvCleared, T = this._pvTouched || (this._pvTouched = {}), S = this.sampleState;
      Object.keys(st).forEach(function (k) { if (/^pv/.test(k) && k !== 'pvOrg' && k !== 'pvContact') { delete T[k]; S[k] = st[k]; } });
      this._pvCleared = false;
      this.applyState(st);
      if (this.overflowing() && this.overflowGrew(ov0)) { this.state = keep; this.sampleState = kSam; this._pvTouched = kT; this._pvCleared = kC; this.applyState(keep); this.toast('문서 분량을 넘어 예시로 바꿀 수 없어요.'); }
    },
    syncPrivacy: function (st) {
      var box = function (id, on) { var e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none'; };
      if (!document.getElementById('pvWarnRrn')) return;
      box('pvNoticeBox', st.pvNotice === 'on'); box('pvSensBox', st.pvSens === 'on'); box('pvShareBox', st.pvShare === 'on'); box('pvAdBox', st.pvAd === 'on');
      var w = F.docRender.pvScan(st, this.cfg || {});
      var W = function (id, on, t) { var e = document.getElementById(id); if (e) { e.style.display = on ? '' : 'none'; e.innerHTML = on ? t : ''; } };
      W('pvWarnRrn', w.rrn, '항목에 주민등록번호가 있어요. 주민등록번호는 동의를 받아도 처리할 수 없고, 법령에 근거가 있을 때만 처리합니다(개인정보 보호법 제24조의2). 그런 경우라면 동의서가 아니라 근거 법령을 알리는 안내로 처리하세요.');
      W('pvWarnForever', w.forever, '보유 기간이 끝이 없게 적혀 있어요. 목적을 이루면 지체 없이 파기해야 하므로(제21조) "행사 종료 후 1년"처럼 날짜나 기준으로 적으세요.');
      W('pvWarnSens', w.sens, '일반 표에 건강·종교 같은 민감정보나 여권·운전면허·외국인등록번호 같은 고유식별정보가 있어요. 이런 정보는 "더 넣을 칸"의 민감정보·고유식별정보 칸으로 옮겨 따로 동의를 받으세요(제23조·제24조).');
      W('pvWarnJob', w.job, '상시 30명 이상 사업장은 직무 수행에 필요하지 않은 신체 조건(키·체중 등), 출신 지역, 혼인 여부, 재산, 가족의 학력·직업·재산을 요구할 수 없습니다(채용절차법 제4조의3).');
      var eh = document.getElementById('pvExHelp');
      if (eh) eh.innerHTML = st.pvEx === 'club'
        ? '친목 동호회·동창회가 회원 명부를 만드는 데에는 수집·이용 동의 규정이 적용되지 않아(개인정보 보호법 제58조 제3항) 이 동의서 없이도 됩니다. 명부를 다른 곳에 넘기거나, 민감정보를 받거나, 회원 사진을 밖에 올릴 때는 동의를 받고, 그 회원이 만 14세 미만이면 법정대리인에게 받으세요.'
        : '누르면 목적·항목·기간 칸이 그 상황의 예시로 바뀝니다. 실제로 받는 것에 맞게 고쳐 쓰세요.';
    },
    syncReflection: function (st) {
      var T = function (id, t) { var e = document.getElementById(id); if (e) e.innerHTML = t; };
      var P = function (id, t) { var e = document.getElementById('f-' + id); if (e) e.placeholder = t; };
      if (!document.getElementById('rfToHelp')) return;
      var to = st.rfTo || 'court', of = to === 'court' ? '피고인' : '피의자';
      T('rfWhoH', of + ' (쓰는 사람)');
      T('rfDeptLabel', to === 'court' ? '재판부 (선택)' : to === 'spo' ? '담당 검사실 (선택)' : '담당 부서·수사관 (선택)');
      T('rfCaseLabel', to === 'court' ? '사건번호' : to === 'spo' ? '사건번호 (선택)' : '접수번호 (선택)');
      P('rfAgency', to === 'court' ? '서울○○지방법원' : to === 'spo' ? '서울○○지방공소청' : '서울○○경찰서');
      P('rfDept', to === 'court' ? '제○형사단독 / 제○형사부' : to === 'spo' ? '○○○호 검사실' : '수사과 ○○팀 / 수사관 ○○○');
      P('rfCaseNo', to === 'court' ? '2026고단1234' : to === 'spo' ? '통지서에 적힌 번호' : '2026-012345');
      T('rfCaseHelp', to === 'court' ? '공소장 부본이나 소환장에 적힌 사건번호를 적습니다. 모르면 법원 형사과나 변호인에게 확인하세요. 사건번호와 재판부를 적어야 기록에 제대로 붙습니다.' : '번호를 모르면 비워 두고 죄명으로 사건을 특정해도 됩니다. 담당 수사관에게 번호를 물어볼 수 있습니다.');
      var rak2 = F.docRender.rfAgKind(st.rfAgency), aw = document.getElementById('rfAgWarn');
      if (aw) { var NM = { police: ['경찰서로', '경찰서 (수사 중)'], spo: ['공소청으로', '공소청 (송치 후)'], court: ['법원으로', '법원 (재판 중)'] }; aw.style.display = rak2 && rak2 !== to ? '' : 'none'; aw.textContent = rak2 && rak2 !== to ? '기관 이름이 ' + NM[rak2][0] + ' 보여요. 위에서 "' + NM[rak2][1] + '"을 고르면 호칭과 받는 곳이 맞게 바뀝니다.' : ''; }
      T('rfToHelp', to === 'court'
        ? '재판 중이면 재판부가 있는 <b>법원</b>에 우편이나 방문으로 냅니다. 형사 전자소송 대상 사건이면 포털에서도 낼 수 있습니다. 내는 시기를 정한 규정은 찾지 못했지만, 재판부가 읽고 판단할 수 있게 <b>변론이 끝나기(결심) 전</b>에 여유 있게 내는 것이 안전합니다.'
        : to === 'spo'
          ? '경찰이 사건을 넘긴(송치) 뒤에는 사건이 있는 <b>공소청</b>에 냅니다(2026년 10월 2일 검찰청에서 바뀜). 내는 방법은 담당 검사실에 확인하세요.'
          : '경찰이 조사 중이면 사건을 맡은 <b>경찰서</b> 담당 수사관에게 직접 내거나 우편으로 보냅니다.');
      var part = st.rfAdmit === 'part';
      T('rfAdmitHelp', part
        ? '다투는 부분이 있으면 첫 문장과 맺음 문장에 잘못을 인정하는 표준 문장을 넣지 않습니다. 본문에도 <b>인정하는 부분만</b> 쓰고, 내기 전에 변호인과 상의하세요.'
        : '첫 문장("잘못을 인정하고 반성한다")과 맺음 문장("다시는 같은 잘못을 저지르지 않겠습니다")에 인정하는 표준 문장이 들어갑니다. 다투는 부분이 있으면 오른쪽을 고르세요.');
      T('rfP1Label', part ? '무엇을 잘못했나요? (인정하는 부분만)' : '무엇을 잘못했나요?');
    },
    // 임대차계약서: 종류를 바꿔 한 장을 넘긴 채로 저장하면 아래가 잘린 계약서가 나온다 → 줄일 때까지 저장을 막는다(12/09)
    lsOverBlock: function () {
      if (!(this.cfg && (this.cfg.cmKind || this.cfg.variant === 'lease' || this.cfg.variant === 'complaint' || this.cfg.variant === 'parentconsent' || this.cfg.variant === 'trip' || this.cfg.variant === 'minutes' || this.cfg.variant === 'reflection' || this.cfg.variant === 'privacy')) || !this.overflowing()) return false;
      this.toast(this.cfg.variant === 'lease' ? '문서가 A4 한 장을 넘어 아래가 잘립니다. 특약이나 내용 칸을 줄인 뒤 저장해 주세요.' : this.cfg.variant === 'privacy' ? '문서가 A4 두 장을 넘어 아래가 잘립니다. 긴 칸을 줄인 뒤 저장해 주세요.' : '문서가 A4 한 장을 넘어 아래가 잘립니다. 긴 칸을 줄인 뒤 저장해 주세요.');
      return true;
    },
    downloadPDF: function (btn) { if (!this.checkRequired()) return; if (this.lsOverBlock()) return; this.recordDocNo(); if (F.track) F.track('download_pdf', { doc_type: this.slug || this.docType }); this.trackCreate(); F.exporter.downloadPDF(this.dlName(), btn, (this.cfg.variant === 'award' && this.state.awOrient === 'land') ? [297, 210] : this.cfg.pageSize); },
    downloadPNG: function (btn) { if (!this.checkRequired()) return; if (this.lsOverBlock()) return; this.recordDocNo(); if (F.track) F.track('download_png', { doc_type: this.slug || this.docType }); this.trackCreate(); F.exporter.downloadPNG(this.dlName(), btn); },
    trackCreate: function () { if (F.trackCreate) F.trackCreate(this.slug || this.docType); },

    // ----- 모바일 탭 -----
    showPane: function (p) {
      document.querySelector('.pane-input').classList.toggle('hide', p !== 'input');
      document.querySelector('.pane-preview').classList.toggle('hide', p !== 'preview');
      document.getElementById('tabInput').classList.toggle('on', p === 'input');
      document.getElementById('tabPreview').classList.toggle('on', p === 'preview');
      if (p === 'preview') this.fitPreview(true);
    },

    bindResize: function () {
      var self = this;
      function sync() {
        var pi = document.querySelector('.pane-input');
        var pp = document.querySelector('.pane-preview');
        if (window.innerWidth > 980) {
          // 데스크톱: 두 패널 동시 표시
          pi.classList.remove('hide');
          pp.classList.remove('hide');
        } else if (!pi.classList.contains('hide') && !pp.classList.contains('hide')) {
          // 모바일 초기/데스크톱→모바일 전환: 둘 다 보이는 상태면 입력 탭만 (둘 다 뜨는 버그 방지)
          self.showPane('input');
        }
        self.placeDesign();
        self.fitPreview(true);
      }
      window.addEventListener('resize', sync);
      window.addEventListener('orientationchange', sync);
      if (window.visualViewport) window.visualViewport.addEventListener('resize', sync);
      sync();
    },
  };

  F.app = app;

  function boot() {
    if (root.FORMDA_TOOL) app.init(root.FORMDA_TOOL);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : this);
