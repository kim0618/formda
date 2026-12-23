# 스킬 실행 로그 (skill-log)

> **git 추적 파일.** PC를 두 대 이상 쓰기 때문에 존재한다.
> `~/skill-log.json`(홈 디렉토리)은 PC 간 동기화가 안 되므로, **다른 PC에서 무엇을 돌렸는지 아는 유일한 근거가 이 파일이다.**
>
> - `~/.claude/log-skill.sh`(PostToolUse 훅)가 스킬 호출 시 **자동으로** 행을 추가한다. 수동 편집 불필요.
> - ⚠️ 이 로그는 **"스킬을 호출했다"만** 기록한다. 호출 후 중간에 멈춰도 행이 남으므로, **산출물이 실제로 만들어졌는지는 각 스킬의 전용 대장**을 봐라 (예: `/insta` → `.claude/insta-data/run_log.md`).
> - 커밋은 사용자가 직접. 일일 커밋에 함께 실려 다른 PC로 전파된다.
> - 두 PC가 같은 구간에 append하면 머지 충돌이 날 수 있다. 해결은 **양쪽 행 모두 남기기**.
> - 2026-07-29 신설. 그 이전 행은 `~/skill-log.json`에서 이관한 것이며 전부 이 PC(DESKTOP-C4EV6UM) 기록이다.

| 날짜 | 시각 | 스킬 | PC |
|---|---|---|---|
| 2026-07-03 | 09:26 | formda-guide | DESKTOP-C4EV6UM |
| 2026-10-26 | 09:28 | usb-server-preflight | DESKTOP-C4EV6UM |
| 2026-11-20 | 15:35 | formda-tistory-publish | DESKTOP-C4EV6UM |
| 2026-11-20 | 16:02 | formda-tistory-verify | DESKTOP-C4EV6UM |
| 2026-11-23 | 08:56 | formda-tistory | DESKTOP-C4EV6UM |
| 2026-11-23 | 13:53 | formda-tistory-publish | DESKTOP-C4EV6UM |
| 2026-11-23 | 14:41 | formda-tistory-verify | DESKTOP-C4EV6UM |
| 2026-11-23 | 17:16 | formda-guide | DESKTOP-C4EV6UM |
| 2026-11-24 | 09:08 | formda-tistory-publish | DESKTOP-C4EV6UM |
| 2026-11-24 | 13:34 | formda-tistory-verify | DESKTOP-C4EV6UM |
| 2026-11-25 | 09:09 | formda-guide | DESKTOP-C4EV6UM |
| 2026-12-01 | 09:17 | formda-guide | DESKTOP-C4EV6UM |
| 2026-12-02 | 09:18 | keyword | DESKTOP-C4EV6UM |
| 2026-12-02 | 10:03 | formda-tistory | DESKTOP-C4EV6UM |
| 2026-12-03 | 09:37 | formda-guide | DESKTOP-C4EV6UM |
| 2026-12-09 | 09:31 | formda-guide | DESKTOP-C4EV6UM |
| 2026-12-09 | 16:32 | formda-tistory-verify | DESKTOP-C4EV6UM |
| 2026-12-10 | 12:08 | formda-tistory-publish | DESKTOP-C4EV6UM |
| 2026-12-10 | 13:39 | formda-naver | DESKTOP-C4EV6UM |
| 2026-12-11 | 11:19 | formda-guide | DESKTOP-C4EV6UM |
| 2026-12-15 | 09:24 | formda-guide | DESKTOP-C4EV6UM |
| 2026-12-16 | 10:42 | keyword | DESKTOP-C4EV6UM |
| 2026-12-17 | 15:12 | formda-tistory | DESKTOP-C4EV6UM |
| 2026-12-17 | 16:15 | formda-tistory-verify | DESKTOP-C4EV6UM |
| 2026-12-18 | 14:52 | formda-tistory-publish | DESKTOP-C4EV6UM |
| 2026-12-22 | 11:27 | formda-tistory | DESKTOP-C4EV6UM |
| 2026-12-22 | 12:22 | formda-tistory-verify | DESKTOP-C4EV6UM |
| 2026-12-22 | 14:35 | formda-tistory-publish | DESKTOP-C4EV6UM |
| 2026-12-22 | 15:44 | keyword | DESKTOP-C4EV6UM |
