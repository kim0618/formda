// 폼다 저장 뒤 프리미엄 출시 알림 팝업 (도구 페이지). 2026-12-01 개편: 결제 painted-door(건당 1,000원·월 4,900원)와
// 워터마크 전면 폐지, 저장이 끝나면 출시 알림 팝업(이메일 선택, Web3Forms). track.js(F.track/F.postLead)에 의존.
(function (root) {
  'use strict';
  root.Formda = root.Formda || {};
  var F = root.Formda;
  var CFG = root.FORMDA_CFG || {};
  var TOOL = root.FORMDA_TOOL || {};
  var docType = TOOL.slug || TOOL.docType || '';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // 2026-12-01 개편: 사업자등록 전이라 결제 없이 "워터마크 없이 저장"을 무료로 푼다.
  // 저장은 즉시 하고, 저장이 끝난 뒤 프리미엄 기능 출시 알림(이메일, 선택) 팝업을 띄운다.
  // 팝업 노출 규칙(브라우저 기억, 로그인 없음): 신청 완료 = 다시 안 뜸 / "하루 동안 열지 않기" = 24시간 / 그냥 닫기 = 이번 방문 동안 안 뜸.
  // 키 이름 v2(12/1): 시안 확인 중 저장된 '하루 동안 열지 않기' 기록을 무시하고 다시 띄우기 위해 이름을 바꿈
  var K_DONE = 'fd_premium_lead_v2', K_SNOOZE = 'fd_premium_snooze_until_v2', K_SESSION = 'fd_premium_closed_v2';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function shouldShow() {
    // 프리미엄 기능(거래처·번호·품목)은 사업 서류용이라 business 분류 도구에서만 띄운다(12/1). 개인·구직 서류 사용자는 방해하지 않음
    if (TOOL.category !== 'business') return false;
    if (lsGet(K_DONE)) return false;
    if (ssGet(K_SESSION)) return false;
    var until = +(lsGet(K_SNOOZE) || 0);
    return !(until && Date.now() < until);
  }

  // 일반 사용자가 바로 알아듣게: 기능 이름(쉬운 말) + 무엇이 편해지는지 한 줄 (12/1 사용자 요청)
  var FEATS = [
    { ico: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>', t: '거래처 주소록', d: '자주 보내는 곳을 저장해 두고, 고르기만 하면 회사명·주소가 채워져요' },
    { ico: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>', t: '지난 문서 다시 쓰기', d: '만든 문서를 보관해 두고, 날짜만 바꿔 바로 다시 저장해요' },
    { ico: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', t: '번호·품목 자동 입력', d: '문서번호가 순서대로 붙고, 자주 쓰는 품목은 한 번에 불러와요' },
  ];

  var overlay = null;

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'fd-modal-overlay';
    overlay.innerHTML =
      '<div class="fd-modal" role="dialog" aria-modal="true" aria-labelledby="fdModalTitle">' +
      '<button class="fd-modal-x" type="button" aria-label="닫기">&times;</button>' +
      '<div class="fd-modal-body"></div></div>';
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('.fd-modal-x').addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay && overlay.classList.contains('on')) close();
    });
    document.body.appendChild(overlay);
  }

  function openPremium() {
    if (!overlay) build();
    if (F.track) F.track('view_premium_popup', { doc_type: docType });
    var body = overlay.querySelector('.fd-modal-body');
    body.innerHTML =
      '<div class="fd-modal-badge ok">저장 완료</div>' +
      '<h3 id="fdModalTitle">문서를 저장했어요</h3>' +
      '<p class="fd-modal-note">문서 작성과 저장은 앞으로도 무료예요. 같은 문서를 자주 만드는 분을 위해 <b>프리미엄 기능(유료 예정)</b>을 준비하고 있어요.</p>' +
      '<ul class="fd-feat-list">' + FEATS.map(function (f) {
        return '<li><span class="fd-feat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + f.ico + '</svg></span><span><b>' + esc(f.t) + '</b><em>' + esc(f.d) + '</em></span></li>';
      }).join('') + '</ul>' +
      '<p class="fd-modal-note">출시되면 가장 먼저 알려 드릴까요? <span class="fd-opt">(선택)</span></p>' +
      '<form class="fd-modal-form">' +
      '<input type="email" name="email" required placeholder="이메일 주소" autocomplete="email">' +
      '<button type="submit" class="btn btn-primary">출시 알림 받기</button></form>' +
      '<div class="fd-modal-done" hidden></div>' +
      '<label class="fd-snooze"><input type="checkbox" name="snooze"> 하루 동안 열지 않기</label>';

    var form = body.querySelector('.fd-modal-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (form.email.value || '').trim();
      if (!email) return;
      var btn = form.querySelector('button');
      btn.disabled = true; btn.textContent = '신청 중...';
      if (F.track) F.track('submit_email', { doc_type: docType, plan: 'premium_alert' });
      var done = function (ok) {
        form.style.display = 'none';
        var el = body.querySelector('.fd-modal-done');
        el.hidden = false;
        el.classList.toggle('err', !ok);
        el.textContent = ok
          ? '신청 완료! 출시되면 이메일로 알려 드릴게요. 감사합니다.'
          : '전송에 실패했어요. jptcalc@naver.com으로 이메일을 보내 주시면 꼭 챙길게요.';
        if (ok) { lsSet(K_DONE, '1'); var sz = body.querySelector('.fd-snooze'); if (sz) sz.hidden = true; }
      };
      if (F.postLead) {
        F.postLead({
          type: 'email_signup', plan: 'premium_alert', period: '', doc_type: docType, email: email,
          subject: '[폼다] 프리미엄 출시 알림 신청 / ' + docType,
        }).then(done).catch(function () { done(false); });
      } else { done(true); }
    });

    overlay.classList.add('on');
    document.body.classList.add('fd-modal-open');
  }

  function close() {
    if (!overlay) return;
    var sz = overlay.querySelector('input[name=snooze]');
    if (sz && sz.checked) { lsSet(K_SNOOZE, String(Date.now() + 24 * 3600 * 1000)); if (F.track) F.track('premium_popup_snooze', { doc_type: docType }); }
    ssSet(K_SESSION, '1');
    overlay.classList.remove('on');
    document.body.classList.remove('fd-modal-open');
  }

  // 저장 뒤 팝업: 워터마크는 전면 폐지됐으므로 일반 저장(F.exporter.downloadPDF/PNG)이 끝나면 띄운다.
  // app.js를 건드리지 않고 exporter를 감싼다(pay.js는 defer라 export.js·app.js 다음에 실행).
  function hookExporter() {
    var ex = F.exporter;
    if (!ex || ex._fdHooked || !window.FORMDA_TOOL) return;
    ['downloadPDF', 'downloadPNG'].forEach(function (name) {
      var orig = ex[name];
      if (typeof orig !== 'function') return;
      ex[name] = async function () {
        var r = await orig.apply(this, arguments);
        if (shouldShow()) setTimeout(openPremium, 500);
        return r;
      };
    });
    ex._fdHooked = true;
  }

  // 가격 옵션이 화면에 노출되면 view_pricing 1회
  function watchPricing() {
    var el = document.querySelector('.fd-pricing');
    if (!el || !F.track) return;
    var fired = false;
    function fire() { if (!fired) { fired = true; F.track('view_pricing', { doc_type: docType }); } }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) { fire(); io.disconnect(); } });
      }, { threshold: 0.4 });
      io.observe(el);
    } else { fire(); }
  }

  F.pay = { openPremium: openPremium, close: close };
  hookExporter();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchPricing);
  else watchPricing();
})(typeof window !== 'undefined' ? window : this);
