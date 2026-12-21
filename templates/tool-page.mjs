// 도구 페이지 템플릿 (좌 입력 / 우 A4 미리보기 + 프리렌더 본문)
import { av } from './asset-version.mjs';
import { head, header, footer, trustBadge, steps, orgNode } from './shell.mjs';
import { site, categoryBySlug, toolsBySlug } from '../data/registry.js';
import { guidesByTool } from '../data/guides.js';

// 스텁(준비중) 도구 페이지 - noindex, 죽은 링크 방지용 안내 페이지
export function stubToolPage(tool) {
  const cat = categoryBySlug[tool.category];
  return `${head({
    title: `${tool.title} - 준비중 | ${site.name}`,
    description: `${tool.navTitle} 자동작성 도구는 곧 추가됩니다.`,
    canonical: `/tools/${tool.slug}.html`,
    robots: 'noindex,follow',
  })}
${header(tool.category)}
<main class="wrap">
  <div class="crumb"><a href="/">홈</a> › <a href="/category/${cat.slug}.html">${cat.label}</a> › ${tool.navTitle}</div>
  <div class="stub-page">
    <span class="stub-badge">준비중</span>
    <h1>${tool.navTitle} 작성기</h1>
    <p>${tool.navTitle} 자동작성 도구를 준비하고 있어요. 견적서처럼 입력하면 바로 완성되는 ${tool.navTitle}로 곧 찾아옵니다.</p>
    <div class="hero-cta" style="justify-content:center">
      <a class="btn-cta primary" href="/tools/estimate.html">지금은 견적서 만들기</a>
      <a class="btn-cta ghost" href="/category/${cat.slug}.html">${cat.label} 전체 보기</a>
    </div>
  </div>
</main>
${footer()}
`;
}

// 미리보기 아래 블록(2026-12-01 개편): 도구에 맞는 제휴 카드 하나(없으면 블록 없음).
// 워터마크는 전면 폐지(tokens.css), 저장 직후 프리미엄 기능 출시 알림 팝업은 engine/pay.js.
// 제휴 카드는 제이퍼 제휴 카드와 같은 모양: 아이콘 타일·제목·설명·'광고' 알약·›, 아래 한 줄 고지.
const AFF_ICON = {
  briefcase: '<path d="M10 6V5a2 2 0 0 1 2-2h0a2 2 0 0 1 2 2v1"/><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 12h18"/>',
  receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 13.9 7 22l5-3 5 3-1.5-8.1"/>',
  house: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/>',
  scale: '<path d="M12 3v18M7 21h10"/><path d="M4 7h16"/><path d="m4 7-2.5 6a3 3 0 0 0 5 0z"/><path d="m20 7-2.5 6a3 3 0 0 0 5 0z"/>',
};
// 도구 slug → 제휴. 링크는 텐핑에서 페이지별로 발급('소문 URL 추가하기'), 받기 전에는 표시만 확인용.
const ALBAMON = { icon: 'briefcase', title: '직원 구할 땐 알바몬', desc: '알바몬 기업회원 · 가입 시 쿠폰 증정', disc: '※ 가입 시 폼다가 텐핑을 통해 수수료를 받습니다.' };
// 링크프라이스 바로빌(전자세금계산서 14%, PC 결제만 인정, 쿠키 20일). 폼다 사이트 A100710911로 12/1 승인. 카드가 PC에서만 보여 조건과 맞음
const BAROBILL = { icon: 'receipt', title: '세금계산서 발행은 바로빌', desc: '바로빌 · 전자세금계산서 발행 서비스', href: 'https://lase.kr/click.php?m=barobill&a=A100710911&l=0000', disc: '※ 결제 시 폼다가 링크프라이스를 통해 수수료를 받습니다.' };
const USIMSA = { icon: 'globe', title: '출국 전 데이터는 eSIM으로', desc: '유심사 · 해외여행 데이터 eSIM', disc: '※ 결제 시 폼다가 텐핑을 통해 수수료를 받습니다.' };
// 애드팟(12/10 홍보 URL 발급, cpa\\adpot_links_formda.md). 모든 캠페인 광고 소재 사전검수(카톡 adpot633) 승인 뒤 배포.
// 자격증 KnD4(CPJ, 24세 이상, 제목에 광고주 브랜드 금지): 구직·이직 문서. 알바 이력서·글자 수 세기는 24세 조건 때문에 제외
const CERT = { icon: 'award', desc: '자격증 50여 종 · 24세 이상', disc: '※ 가입 시 폼다가 애드팟을 통해 수수료를 받습니다.' };
// 모두이사 f7S5(CPA, 가격 명시·경쟁사 비교 금지, 원룸·용달 불가). 제이퍼에서 12/3 검수 통과한 문구 그대로
const MOVE = { icon: 'house', title: '포장이사 무료 방문견적', desc: '모두이사 · 원룸·용달 제외', disc: '※ 신청 시 폼다가 애드팟을 통해 수수료를 받습니다.' };
const AFF = {
  // 거래 서류를 만드는 사업자 = 세금계산서도 발행
  'estimate': BAROBILL, 'statement': BAROBILL, 'receipt': BAROBILL, 'invoice': BAROBILL, 'order': BAROBILL,
  // 텐핑 알바몬 기업회원가입(42,000원, 2026-12-31 종료). 사장님·인사 담당이 쓰는 문서에만. 링크는 문서별로 따로 발급(cpa\\tenping_links3.md)
  'employment-contract': { ...ALBAMON, href: 'https://iryan.kr/t8hg0mjghf' },
  'payslip': { ...ALBAMON, href: 'https://iryan.kr/t8hg0mjghg' },
  'resignation-certificate': { ...ALBAMON, title: '빈자리 채울 직원, 알바몬에서', href: 'https://iryan.kr/t8hg0mjn68' },
  'employment': { ...ALBAMON, href: 'https://iryan.kr/t8hg0mjvw4' },
  'career-certificate': { ...ALBAMON, href: 'https://iryan.kr/t8hg0mjghh' },
  // 텐핑 유심사 eSIM(최대 13%, 클릭 후 20일, 네이버페이 미적립). 아이를 해외에 보내는 부모·여권 만드는 사람 = 곧 출국. 링크 cpa\\tenping_links4.md(12/2)
  'travel-consent': { ...USIMSA, title: '아이 해외 데이터는 eSIM으로', href: 'https://iryan.kr/t8hg15krm9' },
  'name-roman': { ...USIMSA, href: 'https://iryan.kr/t8hg15krna' },
  'resume': { ...CERT, title: '이력서에 넣을 자격증, 무료 수강', href: 'https://pednqhhh.adpt.kr' },
  'cover-letter': { ...CERT, title: '지원 전 자격증, 무료로 준비', href: 'https://vodnqhhs.adpt.kr' },
  'career': { ...CERT, title: '이직 준비, 자격증 무료 수강', href: 'https://gadnqhhl.adpt.kr' },
  'resignation': { ...CERT, title: '퇴사 후 준비, 자격증 무료 수강', href: 'https://tadnqhhn.adpt.kr' },
  'handover': { ...CERT, title: '퇴사 후 준비, 자격증 무료 수강', href: 'https://zednqhsb.adpt.kr' },
  'lease-contract': { ...MOVE, href: 'https://cidnqhhq.adpt.kr' },
  // 개인회생파산 제일법무사 wLjf(CPA 40,000원, 35세 이상·채무 2천만 원 이상, 무직자·기초수급자 불가).
  // 금지어: 무료·국가·지원·정부. 지불각서 = 갚기로 약속하는 채무자가 쓰는 문서(차용증은 가족 간 대여가 많아 제외)
  // 텐핑 엘리하이(초등 인강, 38,500원, 상담 후 유료 결제, 예비초~초등 학부모 대상, 12/17 발급 cpa\\task_1217.md).
  // 광고주 필수: 체험 기간 '10일' 명시, 광고성 내용·수수료 문구. 금지: 할인가, 마감임박, 엘리하이 키즈와 혼용
  'field-trip': { icon: 'book', title: '초등 인강 10일 무료체험', desc: '엘리하이 · 예비초~초등 학부모 대상', disc: '※ 광고성 내용을 포함하며, 결제 시 폼다가 텐핑을 통해 수수료를 받을 수 있습니다.', href: 'https://poery.me/t8hhqzqt8m' },
  'payment-pledge': { icon: 'scale', title: '갚기 어려운 빚, 개인회생 상담', desc: '제일법무사 · 채무 2천만 원 이상', disc: '※ 신청 시 폼다가 애드팟을 통해 수수료를 받습니다.', href: 'https://kednqhsd.adpt.kr' },
};
export function affHTML(tool) {
  const a = AFF[tool.slug];
  if (!a) return '';
  const ico = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AFF_ICON[a.icon] || AFF_ICON.briefcase}</svg>`;
  return `<div class="fd-aff">
      <a class="fd-aff-card" href="${a.href}" target="_blank" rel="noopener noreferrer sponsored" onclick="Formda.track && Formda.track('affiliate_click', { doc_type: '${tool.slug}' })">
        <span class="fd-aff-ico">${ico}</span>
        <span class="fd-aff-txt"><b>${a.title}</b><span>${a.desc}</span></span>
      </a>
      <p class="fd-aff-disc">${a.disc}</p>
    </div>`;
}
function pricingBlock(tool) {
  const aff = affHTML(tool);
  if (!aff) return '';
  return `<div class="fd-pricing no-print" data-doc="${tool.slug}">${aff}</div>`;
}

export function toolPage(tool) {
  const cat = categoryBySlug[tool.category];
  const canonical = `/tools/${tool.slug}.html`;

  // window.FORMDA_TOOL: 엔진이 읽는 도구 설정 (도구별 데이터만 직렬화)
  const toolConfig = {
    slug: tool.slug,
    category: tool.category,   // 저장 뒤 프리미엄 팝업은 business 분류에서만(engine/pay.js)
    docType: tool.docType,
    doc: tool.doc,
    sample: tool.sample,
    ...(tool.kinds ? { kinds: tool.kinds.map(k => ({ id: k.id, doc: k.doc, sample: k.sample })) } : {}),
  };
  // 종류 선택 버튼(같은 URL 안). 첫 번째가 기본, ?kind=id 로 미리 선택
  const kindBar = tool.kinds
    ? `<div class="kind-bar no-print" id="kindBar"><div class="kind-h">${tool.kindsLabel || '종류 고르기'}</div><div class="kind-list">${
        tool.kinds.map((k, i) => `<button type="button" data-kind="${k.id}" class="${i === 0 ? 'on' : ''}" aria-pressed="${i === 0}" onclick="Formda.app.setKind('${k.id}')">${k.label}</button>`).join('')
      }</div></div>`
    : '';

  return `${head({
    title: tool.seoTitle,
    description: tool.seoDescription,
    canonical,
    keywords: (tool.keywords || []).join(', '),
    // 문서 전용 웹폰트(상장 명조·궁서풍): 사용자 PC 글꼴과 상관없이 미리보기·저장 모양을 같게
    extraHead: tool.docFonts ? `<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin /><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${tool.docFonts}&display=swap" />` : '',
  })}
${header(tool.category)}

<main class="wrap">
  <div class="crumb"><a href="/">홈</a> › <a href="/category/${cat.slug}.html">${cat.label}</a> › ${tool.navTitle}</div>
  <h1 class="title">${tool.navTitle} 작성기</h1>
  <p class="use-lead"><b>${tool.use}</b>${tool.example ? ` <span class="use-eg">예: ${tool.example}</span>` : ''}</p>
  <p class="subtitle">입력만 하면 ${tool.navTitle} PDF·PNG로 바로 완성됩니다. 가입 없이 무료, 워터마크 없이 저장됩니다.</p>
  ${trustBadge()}
  ${steps()}

  <div class="tabs no-print">
    <button id="tabInput" class="on" onclick="Formda.app.showPane('input')">입력</button>
    <button id="tabPreview" onclick="Formda.app.showPane('preview')">미리보기</button>
  </div>

  <div class="editor">
  <div class="cols">
    <section class="pane-input">
      <div class="pane-head">
        <span class="pv-label">입력</span>
        <div class="head-actions no-print">
          <button class="mini-btn sample" type="button" onclick="Formda.app.loadSample()">✨ 예시로 10초 만에 확인하기</button>
          <button class="mini-btn danger" type="button" onclick="Formda.app.clearAll()">전체 비우기</button>
        </div>
      </div>
      ${kindBar}
      ${tool.doc && tool.doc.variant === 'award' ? '<div class="design-strip no-print" id="designHost"></div>' : ''}
      <div class="form-scroll"><div id="formPanel"><!-- 입력폼: 엔진이 렌더 --></div></div>
    </section>

    <section class="pane-preview">
      <div class="pane-head">
        <span class="pv-label">미리보기</span>
        <div class="head-actions no-print">
          <span class="sg-label" title="저장한 PDF·PNG에 로고나 사이트 주소가 붙지 않습니다">워터마크 없이 저장</span>
          <div class="save-group" role="group" aria-label="워터마크 없이 저장">
            <button class="sg-btn" type="button" onclick="Formda.app.downloadPNG(this)">PNG</button>
            <button class="sg-btn sg-pdf" type="button" onclick="Formda.app.downloadPDF(this)">PDF</button>
          </div>
          <div class="zoom">
            <button type="button" onclick="Formda.app.zoomOut()" aria-label="축소">−</button>
            <button type="button" class="zoom-pct" onclick="Formda.app.zoomReset()" aria-label="맞춤"><span id="zoomLabel">100%</span></button>
            <button type="button" onclick="Formda.app.zoomIn()" aria-label="확대">+</button>
          </div>
        </div>
      </div>
      <div class="preview-wrap">
        <div class="doc-viewport" id="doc"><!-- 미리보기: 엔진이 A4 페이지로 렌더 --></div>
        ${pricingBlock(tool)}
      </div>
    </section>
  </div>
  </div>

  ${legalNoteHTML(tool)}
  ${guideHTML(tool)}
</main>

<!-- 모바일 하단 고정 다운로드 바 -->
<div class="mobile-bar no-print">
  <button class="btn btn-ghost" onclick="Formda.app.downloadPNG(this)">PNG</button>
  <button class="btn btn-primary btn-pdf" onclick="Formda.app.downloadPDF(this)">PDF 저장 · 워터마크 없음</button>
</div>

${footer()}

<script>window.FORMDA_TOOL = ${JSON.stringify(toolConfig)};</script>
<script src="${av('/engine/calc.js')}"></script>
<script src="${av('/engine/doc-render.js')}"></script>
<script src="${av('/engine/form-engine.js')}"></script>
<script src="${av('/engine/export.js')}"></script>
<script src="${av('/engine/app.js')}"></script>
<script src="${av('/engine/pay.js')}" defer></script>
${jsonLd(tool)}
`;
}

// 가이드 카드 라인 아이콘 (이모지 대신 직접 그린 SVG)
const GUIDE_ICONS = {
  checklist: '<rect x="4.5" y="3" width="15" height="18" rx="2.5"/><path d="m7.5 9 1.4 1.4L11.4 8"/><path d="M13.5 9.2h3"/><path d="m7.5 15 1.4 1.4 2.5-2.4"/><path d="M13.5 15.2h3"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><rect x="8" y="6.3" width="8" height="3.4" rx="1"/><path d="M9 13.5h.01M12 13.5h.01M15 13.5h.01M9 16.8h.01M12 16.8h.01M15 16.8h.01"/>',
  tip: '<path d="M9.5 18.5h5"/><path d="M10.2 21.5h3.6"/><path d="M12 2.5a6.3 6.3 0 0 0-3.9 11.3c.7.6 1 1.2 1 2.2h5.8c0-1 .3-1.6 1-2.2A6.3 6.3 0 0 0 12 2.5z"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.3 1.7c0 1.6-2.4 1.9-2.4 3.4"/><path d="M11.5 17.4h.02"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h4"/>',
};
function guideIco(key) {
  const p = GUIDE_ICONS[key] || GUIDE_ICONS.doc;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
}

// 저장·요금 안내 공통 FAQ (전 도구 동일). 무료/워터마크 경계를 정직하게 명시하되,
// 2026-12-01부터 워터마크 전면 폐지: 모든 저장본에 로고·사이트 주소가 붙지 않는다.
const SAVE_FAQ = [
  { q: '저장은 무료인가요?', a: '네. 가입이나 결제 없이 완성한 문서를 PDF·PNG로 무료 저장할 수 있습니다. 문서 내용과 작성 기능에는 제한이 없습니다.' },
  { q: 'PDF와 PNG 둘 다 무료인가요?', a: '네, 두 형식 모두 무료입니다. 인쇄용은 PDF, 카톡·메일 첨부용은 PNG로 저장하시면 됩니다.' },
  { q: '저장한 문서에 워터마크가 붙나요?', a: '아니요. 무료로 저장한 PDF·PNG에도 폼다 로고나 사이트 주소가 붙지 않습니다. 작성한 내용 그대로 저장됩니다.' },
]
  .map((f) => `<div class="g-faq-item"><p class="faq-q">Q. ${f.q}</p><p>${f.a}</p></div>`)
  .join('\n');

// 민감 문서(법률·노무) 안내: 법률 자문이 아님을 명시해 분쟁 리스크를 차단한다.
// 법률형(차용증·합의서·내용증명·지불각서·위임장·프리랜서계약서) vs 노무형(근로계약서)로 문구 구분.
const LEGAL_NOTE_LABOR = new Set(['employment-contract']);
const LEGAL_NOTE_LEGAL = new Set(['loan', 'agreement', 'content-proof', 'payment-pledge', 'mandate', 'freelance-contract', 'apology-letter', 'incident-report', 'reason-statement', 'written-statement', 'non-punishment', 'petition', 'reflection-letter', 'privacy-consent', 'lease-contract', 'criminal-complaint', 'parent-consent']);
function legalNoteHTML(tool) {
  const isLabor = LEGAL_NOTE_LABOR.has(tool.slug);
  const isLegal = LEGAL_NOTE_LEGAL.has(tool.slug);
  if (!isLabor && !isLegal) return '';
  const body = tool.slug === 'criminal-complaint'
    ? '이 도구는 경찰 고소장 표준서식 양식을 제공할 뿐, 법률 자문이 아닙니다. 고소가 받아들여질지와 수사 결과는 사건 내용과 증거에 따라 달라지니, 중요한 사안은 변호사 등 전문가의 검토를 받으시길 권합니다.'
    : tool.slug === 'privacy-consent'
    ? '이 도구는 개인정보 동의서 양식을 제공할 뿐, 법률 자문이 아닙니다. 받을 수 있는 항목과 보유 기간, 동의가 필요한지는 하는 일과 관련 법령에 따라 달라지니, 판단이 어려우면 개인정보보호위원회 안내서나 개인정보 침해 신고센터(국번 없이 118)에 확인하세요.'
    : tool.slug === 'parent-consent'
    ? '이 도구는 부모(친권자) 동의서 양식을 제공할 뿐, 법률 자문이 아닙니다. 회사·숙소·업소마다 요구하는 서식과 함께 낼 서류가 다를 수 있으니, 내기 전에 받는 곳에 확인하세요.'
    : isLabor
    ? '이 도구는 표준 근로계약서 양식을 제공할 뿐, 노무 자문이 아닙니다. 근로조건·수당·계약 형태는 근로기준법과 개별 사정에 따라 달라질 수 있으니, 중요한 계약은 공인노무사나 고용노동부 상담을 함께 확인하시기 바랍니다.'
    : `이 도구는 일반적인 ${tool.navTitle} 양식을 제공할 뿐, 법률 자문이 아닙니다. 문서의 법적 효력과 분쟁 결과는 금액·조건·개별 상황에 따라 달라질 수 있으니, 중요한 사안은 변호사 등 전문가의 검토를 받으시길 권합니다.`;
  return `<div class="legal-note no-print"><span class="ln-ico">⚖️</span><p><b>법적 효력 안내</b> · ${body}</p></div>`;
}

// 프리렌더 본문 (정적 = 네이버 색인 + 애드센스). 제목+리드+섹션 카드로 분리.
function guideHTML(tool) {
  const p = tool.prerender;
  const cards = (p.sections || [])
    .map((s) => `<article class="g-card"><div class="g-card-head"><span class="g-ico">${guideIco(s.icon)}</span><h3>${s.h}</h3></div>\n${s.html}</article>`)
    .join('\n');
  const faq = (p.faq || [])
    .map((f) => `<div class="g-faq-item"><p class="faq-q">Q. ${f.q}</p><p>${f.a}</p></div>`)
    .join('\n');
  return `<section class="guide" style="--accent:${tool.accent || '#4f46e5'}">
    <h2 class="guide-title">${tool.navTitle} 작성 가이드</h2>
    <p class="guide-lead">${p.intro}</p>
    <div class="guide-cards">
      ${cards}
      <article class="g-card g-faq"><div class="g-card-head"><span class="g-ico">${guideIco('faq')}</span><h3>자주 묻는 질문</h3></div>${faq}${SAVE_FAQ}</article>
    </div>
    ${relatedHTML(tool)}
  </section>`;
}

function relatedHTML(tool) {
  const cat = categoryBySlug[tool.category];
  const toolPills = (tool.related || [])
    .map((slug) => toolsBySlug[slug])
    .filter(Boolean) // 아직 없는 도구는 죽은 링크 방지 위해 제외
    .map((t) => `<a class="sibling-link" href="/tools/${t.slug}.html">${t.navTitle}</a>`);
  toolPills.push(`<a class="sibling-link" href="/category/${cat.slug}.html">${cat.label} 전체 ›</a>`);
  // 도구 → 관련 가이드 내부링크
  const guidePills = (guidesByTool[tool.slug] || [])
    .map((g) => `<a class="sibling-link" href="/guides/${g.slug}.html">${g.navTitle || g.title}</a>`);
  // 도구 → 제이퍼(jptcalc) 관련 계산기 (크로스사이트, 새 탭)
  const calcPills = (tool.calcLinks || [])
    .map((c) => `<a class="sibling-link" href="${c.href}" target="_blank" rel="noopener">${c.label}</a>`);
  const group = (title, items) => items.length
    ? `<div class="sibling-group"><div class="sibling-title">${title}</div><div class="sibling-list">${items.join('')}</div></div>`
    : '';
  return `<div class="sibling-section">${group('관련 문서 도구', toolPills)}${group('관련 가이드', guidePills)}${group('관련 계산기', calcPills)}</div>`;
}

// HowTo 1단계(입력) 안내를 문서 유형/도구별로 정확히. 하드코딩 "품목·금액"이
// 차용증·위임장처럼 품목이 없는 문서에까지 붙던 오류를 방지.
const HOWTO_INPUT_SLUG = {
  employment: '회사·근로자 정보와 재직 사항을 입력합니다.',
  resignation: '소속·직위와 퇴직 사유·퇴직 예정일을 입력합니다.',
  award: '종류와 테두리를 고르고, 받는 사람·문구와 주는 곳을 입력합니다.',
  loan: '채권자·채무자 정보와 차용 금액·이자율·변제기일을 입력합니다.',
  mandate: '위임인·수임인 정보와 위임할 내용을 입력합니다.',
  'alba-resume': '인적사항과 근무 가능 요일·시간, 아르바이트 경력을 입력합니다.',
  'apology-letter': '작성자 정보와 발생 일시·경위·원인, 재발 방지 다짐을 입력합니다.',
  'incident-report': '작성자 정보와 발생 일시·장소, 시간순 경위·원인, 조치 및 결과를 입력합니다.',
  'reason-statement': '작성자 정보와 해당 일시·구분, 사유와 처리 요청을 입력합니다.',
  'termination-certificate': '위촉받은 사람 정보와 위촉 업무, 위촉 시작일·해촉일, 발급 회사 정보를 입력합니다.',
  'written-statement': '진술인 정보와 사건 일시·장소, 직접 본 사실과 확인하지 못한 부분을 나눠 입력합니다.',
  'non-punishment': '내는 곳(경찰서·공소청·법원)과 사건번호·죄명, 피해자와 상대방 정보, 처벌을 원하지 않는 이유를 입력합니다.',
  'petition': '내는 곳(경찰서·공소청·법원)과 사건번호, 피고인과 탄원인 정보를 입력하고 단락마다 질문에 답하듯 탄원 내용을 씁니다.',
  'privacy-consent': '어떤 동의서인지 고르고, 받는 곳과 목적을 적은 뒤 필수·선택 항목마다 목적·항목·보유 기간을 입력합니다. 민감정보·제3자 제공·홍보·만 14세 미만 칸은 필요할 때만 켭니다.',
  'reflection-letter': '어디에 내는 반성문인지 고르고, 사건번호와 쓰는 사람 정보(학교·가정용은 받는 사람과 이름)를 입력한 뒤 단락마다 질문에 답하듯 본문을 씁니다.',
  'lease-contract': '직거래인지, 당사자와 빌려줄 집·상가·농지 정보, 보증금·월세·임차료, 기간과 특약을 입력합니다.',
  'meeting-minutes': '일반 회의록인지 의사록인지 고르고, 회의명·일시·장소·참석자, 안건별 논의와 결정(의사록은 출석 수와 찬성·반대·기권), 할 일을 입력합니다.',
  'field-trip': '신청서인지 결과 보고서인지 고르고, 학생 학년·반·번호와 이름, 기간·장소·학습 형태, 계획이나 체험 내용, 보호자·인솔자를 입력합니다.',
  'parent-consent': '어디에 낼 동의서인지 고르고, 자녀와 보호자(친권자) 정보, 사업장·숙소·활동 정보를 입력합니다.',
  'criminal-complaint': '내는 경찰서, 고소인과 피고소인(아는 것만), 죄명과 범죄사실, 증거와 관련 사건 여부를 입력합니다.',
};
const HOWTO_INPUT_TYPE = {
  'business-invoice': '공급자·공급받는자 정보와 품목·수량·단가를 입력합니다.',
  'resume': '인적사항·학력·경력 등 이력서 항목을 입력합니다.',
  'cover-letter': '지원 회사·직무와 자기소개 문항 내용을 입력합니다.',
  'career': '경력사항과 담당 업무·성과를 입력합니다.',
  'certificate': '문서에 들어갈 인적사항과 내용을 입력합니다.',
  'notice': '기관 정보와 안내할 내용을 입력합니다.',
  'card': '이름·직함·연락처 등 명함 정보를 입력합니다.',
  'legal': '당사자 정보와 문서 내용을 입력합니다.',
  'payslip': '회사·근로자 정보와 지급·공제 항목을 입력합니다.',
  'contract': '사업주·근로자 정보와 근로시간·임금 등 근로조건을 입력합니다.',
  'expense': '부서·작성자·결재선과 지출 내역을 입력합니다.',
  'handover': '인계자·인수자와 인수인계할 업무 항목을 입력합니다.',
};
function howtoInputText(tool) {
  return HOWTO_INPUT_SLUG[tool.slug] || HOWTO_INPUT_TYPE[tool.docType] || '필요한 정보를 입력합니다.';
}

// 구조화 데이터 (SEO 리치결과 + GEO/AI 인용): FAQ · WebApplication(무료) · HowTo · Breadcrumb
function jsonLd(tool) {
  const cat = categoryBySlug[tool.category];
  const base = site.domain;
  const url = base + `/tools/${tool.slug}.html`;

  const faq = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: (tool.prerender.faq || []).map((f) => ({
      '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  const app = {
    '@context': 'https://schema.org', '@type': 'WebApplication',
    name: `폼다 ${tool.navTitle} 작성기`, url,
    applicationCategory: 'BusinessApplication', operatingSystem: 'All',
    inLanguage: 'ko', description: tool.seoDescription,
    // 프리미엄 출시 시 무료+유료 티어로 갱신
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
    publisher: orgNode(),
  };
  const howto = {
    '@context': 'https://schema.org', '@type': 'HowTo',
    name: `${tool.navTitle} 만드는 방법`, inLanguage: 'ko',
    totalTime: 'PT2M', image: base + '/assets/og.png',
    step: [
      { '@type': 'HowToStep', position: 1, name: '정보 입력', text: howtoInputText(tool) },
      { '@type': 'HowToStep', position: 2, name: '실시간 미리보기', text: `입력하는 즉시 A4 ${tool.navTitle} 문서에 그대로 반영됩니다.` },
      { '@type': 'HowToStep', position: 3, name: 'PDF·PNG 저장', text: '완성된 문서를 PDF나 PNG로 저장합니다.' },
    ],
  };
  const crumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: base + '/' },
      { '@type': 'ListItem', position: 2, name: cat.label, item: base + `/category/${cat.slug}.html` },
      { '@type': 'ListItem', position: 3, name: tool.navTitle },
    ],
  };
  return [faq, app, howto, crumb]
    .map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n');
}
