// 폼다 엔진 - 계산 모듈 (금액·부가세·한글금액·콤마·이스케이프)
// 브라우저: window.Formda.calc / Node 테스트: module.exports (vm/require 양쪽 지원)
(function (root) {
  'use strict';

  var MAX_PRICE_DIGITS = 10; // 단가 최대 10자리(약 99억) - 숫자 폭주 방지
  var MAX_QTY = 99999;

  // 음수도 양수와 같은 규칙으로 반올림 (Math.round(-12.5) = -12 비대칭 방지: 반품 행 세액이 정상 행과 맞게)
  function rnd(n) { return n < 0 ? -Math.round(-n) : Math.round(n); }

  function won(n) {
    return Math.round(n).toLocaleString('ko-KR') + ' 원';
  }

  function comma(n) {
    return Math.round(n).toLocaleString('ko-KR');
  }

  // 입력값에서 숫자만 추출 + 자릿수 제한
  function cleanInt(str, maxDigits) {
    var v = String(str).replace(/[^\d]/g, '').slice(0, maxDigits || MAX_PRICE_DIGITS);
    return { digits: v, value: parseInt(v || '0', 10) };
  }

  // 한글 금액 (조·경 단위까지)
  function korAmount(n) {
    n = Math.floor(n);
    if (n <= 0) return '영';
    var d = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    var pos = ['', '십', '백', '천'];
    var big = ['', '만', '억', '조', '경'];
    var res = '', g = 0;
    while (n > 0) {
      var grp = n % 10000;
      if (grp > 0) {
        var s = '', p = 0, x = grp;
        while (x > 0) {
          var dig = x % 10;
          // 금액 증서는 1도 '일'로 적는다(일천만, 일백만): 앞에 숫자를 끼워 넣는 변조를 막는 관행(11/27)
          if (dig > 0) s = d[dig] + pos[p] + s;
          x = Math.floor(x / 10);
          p++;
        }
        res = s + big[g] + res;
      }
      n = Math.floor(n / 10000);
      g++;
    }
    return res;
  }

  // 품목 + 부가세 모드 -> 공급가액/부가세/합계
  // vatMode: '0.1'(10% 별도) | 'incl'(10% 포함) | '0'(없음)
  // perRow=true(거래명세서 등 행별 세액 컬럼 노출): 합계를 행별 반올림값의 합으로 계산해
  //   화면의 세액 컬럼 합과 합계 세액이 정확히 일치하도록 함.
  function totals(items, vatMode, perRow) {
    var gross = items.reduce(function (s, it) {
      return s + (it.qty || 0) * (it.price || 0);
    }, 0);
    var supply = gross, vat = 0, total = 0;
    if (vatMode === '0.1') {
      if (perRow) {
        vat = items.reduce(function (s, it) {
          return s + rnd((it.qty || 0) * (it.price || 0) * 0.1);
        }, 0);
      } else {
        vat = rnd(gross * 0.1);
      }
      supply = gross;
      total = supply + vat;
    } else if (vatMode === 'incl') {
      total = gross;
      if (perRow) {
        supply = items.reduce(function (s, it) {
          return s + rnd((it.qty || 0) * (it.price || 0) / 1.1);
        }, 0);
      } else {
        supply = total / 1.1;
      }
      vat = total - supply;
    } else {
      total = gross;
      supply = gross;
    }
    return { supply: supply, vat: vat, total: total };
  }

  // HTML 이스케이프 (사용자 입력이 미리보기 마크업을 깨지 않도록)
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }


  // ===== 예시값 날짜 규칙 (11/27) =====
  // 예시가 지난 날짜·작년 번호가 되지 않게 오늘(base) 기준으로 계산한다. 앱(app.resolveSample)과 빌드 썸네일이 같이 쓴다.
  // 값 전체: 'today' | 'today+Nm'(N개월 뒤 말일) | 'today+Nd'(N일 뒤) | 'month+N'(N개월 뒤 1일) | firstMonth:'next'
  // 문장 속: {Y} {Y+1} 올해·내년, {FMT:±N(d|m|me)} — d=일, m=개월(같은 날, 말일 넘으면 말일), me=그 달 말일
  //   FMT: iso 2026-12-11 · k 2026년 12월 11일 · kw 2026년 12월 11일(금, 주말이면 다음 월요일) · md 12월 11일
  //        dot 2026. 12. 11. · ym 2026년 12월 · iso25 그 달 25일
  var WD = '일월화수목금토';
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function shiftDate(base, n, unit) {
    var y = base.getFullYear(), m = base.getMonth(), day = base.getDate();
    if (unit === 'd') return new Date(y, m, day + n);
    if (unit === 'me') return new Date(y, m + n + 1, 0);
    var last = new Date(y, m + n + 1, 0).getDate();
    return new Date(y, m + n, Math.min(day, last));
  }
  function fmtDate(fmt, d) {
    if (fmt === 'kw') { var w = d.getDay(); if (w === 6) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 2); else if (w === 0) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
    var Y = d.getFullYear(), M = d.getMonth() + 1, D = d.getDate();
    switch (fmt) {
      case 'iso': return ymd(d);
      case 'k': return Y + '년 ' + M + '월 ' + D + '일';
      case 'kw': return Y + '년 ' + M + '월 ' + D + '일(' + WD.charAt(d.getDay()) + ')';
      case 'md': return M + '월 ' + D + '일';
      case 'dot': return Y + '. ' + M + '. ' + D + '.';
      case 'ym': return Y + '년 ' + M + '월';
      case 'iso25': return Y + '-' + p2(M) + '-25';
    }
    return ymd(d);
  }
  function sampleText(str, base) {
    return String(str)
      .replace(/\{Y\+(\d+)\}/g, function (_, n) { return String(base.getFullYear() + parseInt(n, 10)); })
      .split('{Y}').join(String(base.getFullYear()))
      .replace(/\{(iso25|iso|kw|k|md|dot|ym):([+-]\d+)(d|me|m)\}/g, function (_, fmt, n, unit) { return fmtDate(fmt, shiftDate(base, parseInt(n, 10), unit)); });
  }
  function resolveSampleDates(s, base) {
    var t = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    Object.keys(s).forEach(function (k) {
      var v = s[k], m;
      if (typeof v !== 'string') return;
      if (v === 'today') s[k] = ymd(t);
      else if ((m = /^today\+(\d+)m$/.exec(v))) s[k] = ymd(shiftDate(t, parseInt(m[1], 10), 'me'));
      else if ((m = /^today\+(\d+)d$/.exec(v))) s[k] = ymd(shiftDate(t, parseInt(m[1], 10), 'd'));
      else if ((m = /^month\+(\d+)$/.exec(v))) s[k] = ymd(new Date(t.getFullYear(), t.getMonth() + parseInt(m[1], 10), 1));
      else if (k === 'firstMonth' && v === 'next') s[k] = ymd(new Date(t.getFullYear(), t.getMonth() + 1, 1)).slice(0, 7);
      else if (v.indexOf('{') >= 0) s[k] = sampleText(v, t);
    });
    return s;
  }

  var api = {
    MAX_PRICE_DIGITS: MAX_PRICE_DIGITS,
    MAX_QTY: MAX_QTY,
    won: won,
    comma: comma,
    rnd: rnd,
    cleanInt: cleanInt,
    korAmount: korAmount,
    totals: totals,
    esc: esc,
    sampleText: sampleText,
    resolveSampleDates: resolveSampleDates,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.Formda = root.Formda || {};
  root.Formda.calc = api;
})(typeof window !== 'undefined' ? window : this);
