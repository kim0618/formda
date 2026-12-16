---
description: 폼다 네이버 블로그(blog.naver.com/jaybuilds) 1편 작성부터 Aside 예약발행까지 - 키워드 하위 검색어 조사, 원고, 그림, 별도 에이전트 재검증, 자동 검사, 예약·목록 확인. 사용자가 "글 작성해", "폼다 네이버 작성해", "다음꺼 쓰자"라고 할 때
---

# /formda-naver

폼다 네이버 블로그 글 1편을 **예약 목록에 올라간 상태까지** 끝낸다. 사용자는 예약 목록에서 확인만 한다.
원칙: **고칠 게 사용자 눈에 띄기 전에 여기서 걸러진다.** 아래 단계 중 하나라도 건너뛰면 그 글은 끝난 게 아니다.

폴더: `~/formda/blog/naver/<MMDD>_<fNNN>/` (meta.json, body.txt, cap1~3.svg/png, cap4.png)
도구(전부 `~/formda/blog/naver/`):
- `check_post.py <폴더>`: 원고 자동 검사
- `build_publish.py <폴더> [--dry]`: 검사 → 예약 스크립트 생성 → 문법 검사
- `capture_tool.mjs <slug> <폴더>`: 캡처 4(폼다 도구 화면)
- `preview_reserved.py <폴더>`: 예약된 글을 꺼내 독자 화면(뷰어 CSS)으로 그려 `<폴더>/preview/pv*.png` 생성

## 0. 큐에서 다음 글 고르기
- **맨 먼저** `python3 ~/formda/blog/naver/queue_left.py` 실행. 남은 칸이 **3개 이하**(종료 코드 2)면 원고를 쓰기 전에 멈추고 사용자에게 먼저 알린다: "큐가 N개 남았습니다(날짜·주제 목록). 이번 글을 쓸까요, 새 큐부터 잡을까요?" 사용자 답을 듣고 진행한다(12/10 사용자 지시). 새 큐는 사용자가 정하라고 할 때만 잡는다.
- 큐: `~/formda/blog/queue.md`(12/2 큐 f127~f144). 이미 예약된 날짜는 Aside 예약 목록에서 확인(아래 6단계 목록 스크립트).
- 같은 도구로 이전에 쓴 네이버 글 제목을 확인해 축이 겹치지 않게 한다(큐에 적힌 "피할 글" 날짜).

## 1. 하위 검색어 조사 (`/keyword formda` 방식)
- 헤드 검색어를 씨앗으로 자동완성 확장 → 키워드사운드 12개월 검색량. 결과는 `~/tools/kwsound/runs/formda-<날짜>-<주제>/`.
- 하위 검색어 6~8개를 고른다(뜻·차이·예시·양식 다운로드·상황형). 폼다 사이트 가이드가 이미 가져가는 검색어(예: "작성방법")는 축을 피한다.
- 고른 검색어는 **표현 그대로** 소제목·FAQ 질문·예시 제목에 넣는다.

## 2. 원고 (body.txt, meta.json)
형식(최근 글 기준):
- 짧은 줄, 빈 줄로 문단 구분. `■ 소제목` 7~9개. 도입에서 "이 글에서 볼 것은 N가지" 목록.
- `----- [캡처 N 삽입] 설명 -----` 줄로 그림 자리 표시(1~3 SVG, 4는 폼다 도구 화면). 캡처 4 바로 뒤 마지막 줄은 `👉 <도구명> 만들기: https://formda.kr/tools/<slug>?utm_source=naverblog_formda&utm_campaign=<fNNN>&utm_content=bottom`.
- **칸 모양 예시**(발생 일시:, 경위: 같은 줄)는 반드시 `[인용]` / `[/인용]` 줄로 감싼다 → 세로선 인용구로 들어간다. 인용구 안에 캡처 표시 금지.
- 사람 사례는 "나이 직업 이름씨" + 구체 상황, 결과까지. 한 사례 안에서 논리 빈틈 없이(무엇을 안 적었기에 무엇을 다시 물었는지).
- FAQ `Q.` 3개, `■ 참고한 곳`(법령은 law.go.kr), 마지막 당부 소제목.
- 칸 이름은 **폼다 도구 라벨 그대로**(`~/formda/data/registry.js`의 해당 도구 fields label). 그림·본문·도구가 같은 이름을 쓴다.
- 법 조문: 원문(`~/jptcalc/scripts/law-render.mjs`)으로 확인한 것만. 적용 범위(상시 N명 이상 등)를 같이 적고, 조문이 직접 말하지 않는 해석은 "조문이 ~를 직접 말하지는 않습니다"로 구분.
- 금지: em dash, 유료·가격 언급(워터마크 없이 저장은 가능), 틀 반복 문장("여기가 이 글의 핵심입니다", "아래에서 확인하실 수 있어요"), 예시 날짜가 서로·발행일과 어긋나는 것.
- meta.json: `{"fno","date":"YYYY-MM-DD","time":"09:00","category"(사업·거래/금전·채권/직장·근로/생활·가족/커리어/문서상식·법률),"title","tags":[8개],"tool"}`. 제목은 헤드 검색어로 시작.

## 3. 그림
- cap1~3: SVG 680x440(폼다 색 #4f46e5 계열, 하단 "폼다 · formda.kr"). 그림 글자는 본문에서 나온 것만. **본문 예시를 옮긴 그림은 예시 줄을 빠짐없이** 옮긴다.
- PNG: `LD_LIBRARY_PATH=$HOME/.local/emulib ~/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome --headless --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=680,440 --screenshot=<폴더>/capN.png file://<폴더>/capN.svg` → 1360x880.
- cap4: `LD_LIBRARY_PATH=$HOME/.local/emulib node ~/formda/blog/naver/capture_tool.mjs <slug> <폴더>` ("예시로" 클릭 후 입력+미리보기 전체). 입력 칸만 자르지 않는다(예시 내용이 잘림). 제휴 카드·광고는 도구가 숨기고, 광고 문구가 남으면 실패한다.
- 그림은 Read로 직접 열어 본다. 글자 잘림·겹침·본문과 다른 숫자가 없어야 한다.

## 4. 별도 에이전트 재검증 (작성 맥락 없이)
Agent(general-purpose)에 원고·meta·SVG 경로만 주고 아래를 **전부** 보게 한다. 결과에서 틀린 것·티 나는 것만 고친다.
1. 법령: 인용한 조문을 원문으로 다시 열어 문구·적용 범위(시행령 별표 포함) 대조, 과잉 해석 여부.
2. 칸 이름: registry.js 해당 도구 라벨과 본문·그림이 같은지.
3. 사이트 겹침: `~/formda/data/guides.js` 해당 가이드, **그리고 도구 페이지(registry.js 해당 도구의 prerender·faq·sample, form-engine.js 입력 칸 도움말)**와 예시 숫자·FAQ·문장이 겹치는지. 예시는 도구 샘플과 다른 숫자로 쓴다(12/10 f135: 알바 예시가 도구 샘플과 같아 교체).
4. 내부 일관성: 사례의 논리, 예시 시각·날짜 순서, 날짜끼리 충돌, 예시 블록마다 날짜가 다 있는지, 그림과 본문 줄 수·숫자 일치.
5. 하위 검색어: 1단계에서 고른 검색어가 표현 그대로 들어갔는지.
6. 문체: 틀 반복 문장, AI 티 나는 대구·나열, 같은 어미 연속, 최근 예약 글(예약 목록 제목)과 구조가 판박이인지.
7. 그림 자리: 캡처가 설명하는 내용 바로 뒤에 있는지.

## 5. 자동 검사 → 드라이런 → 예약
```
cd ~/formda/blog/naver
python3 build_publish.py <폴더> --dry      # check_post.py 먼저 돌고, 실패하면 publish.js를 만들지 않는다
cp <폴더>/publish.js /mnt/c/Users/jinsung/aside_tmp/<fNNN>.js
cd /mnt/c/Users/jinsung && <aside.exe> repl --agent claude-code --title "<fNNN> 드라이런" --file 'C:\Users\jinsung\aside_tmp\<fNNN>.js'
```
- aside.exe: `/mnt/c/Users/jinsung/AppData/Local/Aside/CLI/versions/win-x64/2.26.1208.708/aside.exe`(버전 폴더 바뀌면 `ls`로 찾기). stdin 파이프 금지(1MB에서 vsock 오류).
- 드라이런 출력에서 `검사 OK`, `줄 수 원고/편집기` 같음, 구성(이미지·인용구 순서), 링크 2개, 발행설정(카테고리·태그 8·날짜·09:00·pre true) 확인.
- 통과하면 `--dry` 없이 다시 만들어 실행. 스크립트 안 검사가 하나라도 실패하면 예약 버튼을 누르지 않는다.
- 실행이 `Element is not visible` 같은 일시 오류로 멈추면(12/10 f135 1회) 예약 전 단계라 한 번 더 실행한다. 출력의 `예약 후 URL`이 글쓰기 주소(`Redirect=Write`)를 벗어나 `blog.naver.com/jaybuilds`가 돼야 예약된 것이다(12/15 f143: 주소가 글쓰기 그대로 남은 첫 실행은 예약·임시저장 둘 다 없었음, 스크립트가 이제 30초까지 기다리고 `예약 완료`/`예약 실패 의심`을 찍는다), 다시 돌린 뒤에는 반드시 예약 목록에서 같은 날짜 중복이 없는지 본다.
- check_post.py가 잡는 것: 그림 속 시각·날짜·숫자가 본문에 없음, 본문 인용구 예시를 옮긴 그림의 빠진 줄, 캡처 번호·파일·크기·SVG가 PNG보다 새것, em dash, 유료 표현, 인용구 짝, 메타 형식, UTM.

## 6. 예약 목록 확인, 화면 확인 후 보고
- `python3 ~/formda/blog/naver/preview_reserved.py <폴더>` → `preview/pv*.png`를 **전부 Read로 본다**. 그림 위치·잘림, 인용구 세로선, 문단 사이 빈 줄, 마지막 링크를 눈으로 확인. 문제가 있으면 고쳐서 다시 예약한다.
- 예약 목록(편집기 `button[class*=reserve_btn]` → `li[class*=item__]`)을 읽어 제목·날짜·시각이 있고 같은 날짜에 중복이 없는지 확인.
- 이미 예약된 글을 고칠 때: 제목이 같으면 **옛 예약을 먼저 삭제**(`button[class*=delete_button]` evaluate click, 확인창 없음) 후 새로 예약, 제목이 다르면 새로 예약 후 옛 것 삭제.
- 보고: 제목, 예약 일시, 하위 검색어 반영 목록, 재검증에서 고친 것, 검사 결과. 남은 문제가 있으면 "보고할 것"이 아니라 고치고 다시 예약한다.
- 보고 맨 끝에 **"사용자 확인 필요"** 칸을 반드시 둔다(12/10 사용자 지시: 사용자는 내용 검사를 안 하고 예약 목록만 본다). 넣는 것:
  - 공식 원문을 못 열고 2차 자료로만 확인한 주장(어느 문장, 무엇을 못 확인했는지, 확인할 곳)
  - 재검증 에이전트와 내 판단이 갈려 내가 정한 것
  - 사용자 결정이 필요한 것(외부 요인, 예약 목록 이상 등)
  - 없으면 "확인할 것 없음, 예약 목록만 보시면 됩니다"라고 한 줄로 적는다. 칸을 생략하지 않는다.

## 알아 둘 것
- 붙여넣기는 합성 paste 이벤트(DataTransfer)로 한다. 시스템 클립보드 Ctrl+V는 Aside 창이 뒤에 있으면 실패하고 사용자 클립보드를 덮어쓴다.
- Aside repl에서 스크린샷은 실패한다(CDP 시간초과). 그래서 화면 확인은 preview_reserved.py(편집기 HTML + 네이버에 올라간 실제 이미지 + 발행 글 뷰어 CSS)로 한다.
- 실패한 실행은 임시저장을 남긴다 → 다음 실행 때 복구 팝업이 뜨고 스크립트가 취소한다(정상).
