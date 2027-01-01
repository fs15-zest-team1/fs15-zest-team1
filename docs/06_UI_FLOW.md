# Zest 화면 라우트 및 UX 플로우 계약 (`06_UI_FLOW`)

- **디자인 정본**: Figma `Zest — Design Handoff` (`IA v1.1` · `UI Flow v1.1` · 대표 화면 42개 `SCR-*`, 미채택 `SCR-AUTH-005` 제외)
- **단일 책임**: `apps/web` URL 경로 체계, 역할별 내비게이션·리다이렉트, URL을 유지하는 오버레이(Drawer/Modal)·인라인 화면 규칙, 공통 로딩·SSE·이탈 방지 UX의 유일한 정본입니다. (`returnTo`, 면접 피드백 `deepLinkPath`의 경로 기준)
- **비고**: 비즈니스 상태 규칙(종료 잠금·삭제된 경험·Stale)은 [`docs/01_SPEC.md`](./01_SPEC.md) 4장, 에러 코드별 UI 패턴은 [`docs/03_API_CONTRACT.md`](./03_API_CONTRACT.md) 2.2절을 따릅니다. 별도 대시보드 화면은 두지 않고 지원 현황은 지원함에서, 다가오는 일정은 내 일정에서 표시합니다(대상 기준은 `01_SPEC.md` 4.5).

---

## 1. URL 라우트 맵 및 역할별 접근 규칙

- **역할별 기본 홈**: `GUEST` → `/` · `USER` → `/applications` *(별도 `/dashboard` 페이지 미사용)* · `ADMIN` → `/admin/ai-logs` (`/admin` 진입 시 `/admin/ai-logs`로 리다이렉트)
- **역할별 내비게이션**:
  - `GUEST` 공개 헤더: `채용 공고`(`/jobs`) · *(P2)* `커뮤니티`(`/community`) · `로그인`(`/login`)
  - `USER` 사이드바: `채용 공고`(`/jobs`) · `내 경험`(`/experiences`) · `지원함`(`/applications`) · `내 일정`(`/calendar`) · `모의 면접`(`/interviews`) · *(P2)* `커뮤니티`(`/community`) + 하단 `내 계정` 메뉴(계정 설정 Modal `SCR-AUTH-002` · 로그아웃)
  - `ADMIN` 사이드바: `표준 역량 태그`(`/admin/tags`) · `AI 운영`(`/admin/ai-logs`) · *(P2)* `신고 관리`(`/admin/reports`) + 하단 `관리자 계정` 메뉴(로그아웃)
- **권한 불일치 리다이렉트**:
  - `GUEST`가 `USER`/`ADMIN` 전용 경로 진입 시 → `/login?returnTo=<현재 내부 상대경로>` (유효 복귀 대상이 없으면 로그인 후 역할별 기본 홈 이동)
  - `USER`가 `/admin/*` 진입 시 → `/applications` + 권한 안내 토스트
  - `ADMIN`이 개인 취업 워크스페이스(`USER` 전용) 진입 시 → `/admin/ai-logs`
- **비고**: 개발·헬스체크용 `/health`(`apps/web/src/app/health/page.tsx`) 및 미채택 P2 카카오·네이버 로그인(`SCR-AUTH-005`)은 서비스 라우트에서 제외합니다.

| 영역 | 경로 (Next.js App Router) | 허용 역할 | Figma 화면 ID | 화면 역할 및 연동 참조 |
| :---: | :--- | :---: | :--- | :--- |
| **공개/인증** | `/` | 전체 | `SCR-AUTH-004` | 랜딩 페이지 + 공개 채용 공고 미리보기 |
| **공개/인증** | `/login` | `GUEST` | `SCR-AUTH-001` | Google · GitHub 소셜 로그인 (`?returnTo=` 내부 상대 경로만 허용, 무효/미지정 시 역할별 기본 홈 이동) |
| **공개/인증** | `/jobs` | 전체 | `SCR-JOB-001`<br>`SCR-JOB-006`*(P2)* | 공개 채용 공고 목록(비회원 공개 헤더 / 회원 사이드바 셸) + *P2* 공공 피드·외부 채용 사이트 링크 |
| **공개/인증** | `/jobs/[externalJobId]` | 전체 | `SCR-JOB-005` | 공개 채용 공고 상세 (`지원함에 추가` 시 비회원은 `/login?returnTo=`, 회원은 `/applications/[appId]` 이동) |
| **경험/스펙** | `/experiences` | `USER` | `SCR-EXP-001`<br>`SCR-EXP-007`*(P1)* | 내 경험 보관함 목록·검색·태그 필터 + 상단 `내 스펙` 탭(`?tab=specs`, *P1* 자격증·어학 만료일 관리) |
| **경험/스펙** | `/experiences/new` | `USER` | `SCR-EXP-003~005`<br>`SCR-EXP-006`*(P2)* | 경험 등록·검수 (`직접 작성` / `AI STAR 인터뷰` / `GitHub 추출` / *P2* `포트폴리오 텍스트`; `?connectCoverLetterId=&returnTo=`로 자소서 문항 복귀 `E2E-04`) |
| **경험/스펙** | `/experiences/[id]/edit` | `USER` | `SCR-EXP-002` | 저장된 STAR 경험 상세 조회·편집·삭제 (`MockInterview` 보완 `deepLinkPath` 타겟) |
| **지원/공고** | `/applications` | `USER` | `SCR-APP-001` | 지원함 (`USER` 기본 홈 · 칸반 ↔ 리스트 뷰, 단계별 집계, 빈 지원함 온보딩 CTA) |
| **지원/공고** | `/applications/new` | `USER` | `SCR-JOB-004` | 개인 공고 등록 (`URL 입력` / `본문 붙여넣기` / `수동 등록` 탭 및 AI 파싱 결과 검수 저장) |
| **지원/공고** | `/applications/[appId]` | `USER` | `SCR-APP-002` | 지원 건 상세 허브 (상태 변경·이력 메모, 공고·일정 요약, 자소서·갭 분석·모의 면접 진입) |
| **지원/공고** | `/applications/[appId]/job` | `USER` | `SCR-JOB-002` | 개인 공고 상세 조회·수정 및 연동 삭제 (확인 창에서 지원 건 동시 삭제와 하위 기록 접근 불가를 안내하고, 삭제 성공 시 지원함으로 이동) |
| **지원/공고** | `/applications/[appId]/gap-analysis` | `USER` | `SCR-JOB-003` | 역량 갭 분석 (6대 역량 레이더, 요건별 충족 근거·방어 가이드, 활용 경험 선택 연결) |
| **지원/공고** | `/applications/[appId]/schedules` | `USER` | `SCR-APP-003` | 지원 건별 전형 일정 (`다가오는 일정` / `일시 미정` / `지난 일정`) |
| **자소서** | `/applications/[appId]/cover-letters`<br>`/applications/[appId]/cover-letters/[clId]` | `USER` | `SCR-CL-001`<br>`SCR-CL-003`<br>`SCR-CL-004`*(P1)* | 문항별 자기소개서 작성(문항 탭 전환·추가, SSE 초안 미리보기·적용, 문단 근거·작성 당시 경험 대조, *P1* 불일치·과장 점검; `[clId]`는 `deepLinkPath` 타겟) |
| **내 일정** | `/calendar` | `USER` | `SCR-APP-005` | 통합 내 일정 (월간 캘린더 확정 일정 + 임박 일정 D-day + 일시 미정 분리 패널 + *P1* 스펙 만료일) |
| **모의면접** | `/interviews` | `USER` | `SCR-INT-001` | 모의 면접 준비 (공고·경험·자소서·갭 자료 선택, 최신이 아닌 갭 분석은 재분석 안내 후 사용 여부 선택, 진행 중인 면접 이어하기, `?applicationId=` 프리필 지원) |
| **모의면접** | `/interviews/[sessionId]` | `USER` | `SCR-INT-002~003`<br>`SCR-INT-004`*(P1)* | 실시간 AI 모의 면접 진행(SSE, *P1* 음성 입력 보조) 및 종료 후 종합 피드백·보완 리포트 |
| **커뮤니티 (P2)** | `/community` | 전체 | `SCR-COM-001` | 익명 커뮤니티 3종 게시판(`FREE`/`QNA`/`REVIEW`) 목록 |
| **커뮤니티 (P2)** | `/community/new` · `/community/[postId]/edit` | `USER` | `SCR-COM-003` | 익명 게시글 작성 및 작성자 본인 수정 |
| **커뮤니티 (P2)** | `/community/[postId]` | 전체(열람)<br>`USER`(참여) | `SCR-COM-002` | 익명 게시글·1-depth 댓글 상세 (`글쓴이`/`익명N`) |
| **관리자 콘솔** | `/admin/tags` | `ADMIN` | `SCR-ADM-001` | 표준 역량 태그 사전 목록 및 활성 관리 (`FR-ADM-01`) |
| **관리자 콘솔** | `/admin/ai-logs` | `ADMIN` | `SCR-ADM-003~004` | AI 운영 (`운영 현황` 집계 탭 ↔ `오류 로그` 탭 + 사용자별 일일 쿼터 조회·조정 · `FR-ADM-02`) |
| **관리자 콘솔** | `/admin/reports` *(P2)* | `ADMIN` | `SCR-ADM-005` | 커뮤니티 신고 내역 목록 (`FR-ADM-03`) |

### 갭 분석 결과 활용 (`SCR-JOB-003`)

- **분석 중 지원 상태 변경** — 새 결과를 표시하거나 분석을 자동으로 다시 요청하지 않습니다. `APPLICATION_CLOSED`이면 지원 상태를 다시 조회하고 이전 결과가 있을 때만 읽기 전용으로 표시합니다. `NOT_FOUND`이면 이전 결과도 숨기고 지원함으로 돌아가는 링크를 제공합니다. 사용 횟수는 [기능 명세 4.3](./01_SPEC.md)의 기준을 따릅니다.
- **경험 등록** — 경험이 없으면 `/experiences/new`에 현재 갭 분석 경로를 `returnTo`로 전달합니다. 등록 후 같은 지원 건으로 돌아오며 분석은 사용자가 요청할 때 시작합니다.
- **현재 자소서 연동 전** — 활성 지원 건에서 추천 경험이나 직접 선택한 경험을 확인하면 선택 영역으로 포커스를 옮깁니다. 경험 제목을 복사할 수 있으며 자소서로 이동하거나 경험을 저장하지 않습니다.
- **자소서 연동 후** — 경험을 확인하고 자소서 이동을 선택하면 `/applications/[appId]/cover-letters?experienceIds=id1,id2`로 이동합니다. 현재 회원의 미삭제 경험 ID만 선택 순서대로 중복 없이 전달합니다. 경험 제목·본문과 분석 결과는 주소에 넣지 않습니다. 선택이 없으면 전달하지 않습니다.
- **연동 후 문항에서 확인** — 주소의 ID는 임시 후보입니다. 자소서에서 해당 지원 건의 접근 권한과 경험 소유·삭제 여부를 다시 확인합니다. 사용자가 문항에서 확인한 뒤 기존 본문과 출처를 유지하고 새 경험만 추가합니다. 화면 진입과 새로고침만으로 저장하지 않습니다.
- **면접** — 면접 준비 화면에서 갭 분석을 사용하려는 경우 `isStale`이 참이면 변경 사실을 안내하고 사용자가 확인한 뒤 반영합니다. 확인을 위해 자동으로 재분석하지 않습니다.

---

## 2. URL을 변경하지 않는 오버레이(Drawer · Modal) 및 인라인 전환 규칙

| 진입 위치 | 동작 (Figma 화면 ID) | URL 및 상태 처리 원칙 |
| :--- | :--- | :--- |
| `USER` 사이드바 `내 계정` | 내 계정 설정 (`SCR-AUTH-002`) | 현재 URL을 유지한 채 버튼 위에 **메뉴**(`계정 설정` · `로그아웃`)를 띄우고, `계정 설정`은 화면 중앙 **Modal**에서 프로필(닉네임)·희망 직군·GitHub ID 수정(GitHub ID는 Google 로그인만 수정 가능, GitHub 로그인은 읽기 전용), AI 사전 동의 조회·철회, 회원 탈퇴 처리 |
| AI 호출 화면 전체 | `AI_CONSENT_REQUIRED` 사전 동의 (`SCR-AUTH-003`) | 현재 URL을 유지하고 인라인 **동의 Modal** 완료 후 원 요청 재개 (미동의 시 수동 작성 경로 유지) |
| `/applications` | 칸반 ↔ 리스트 뷰 전환 (`SCR-APP-001`) | 별도 경로 이동 없이 현재 화면 내 뷰 상태로 전환 (동일 집계 공유) |
| `/experiences` *(P1 `?tab=specs`)* | 내 스펙 등록·수정·삭제 확인 (`SCR-EXP-007`) | 현재 URL을 유지한 채 목록 위 **Modal**에서 생성·수정·삭제 확인(복구 불가 안내 포함) 처리 |
| `/experiences/new` · `/experiences/[id]/edit` | 표준 역량 태그 선택(`SCR-EXP-002·003`) · 경험 삭제 확인(`SCR-EXP-002`) · GitHub 중복 저장소 확인(`SCR-EXP-005`) | 현재 URL을 유지하는 **Modal**로 처리 (AI 태그 추천 실패 시에도 동일 태그 선택 Modal 연결, 자소서 연결 경험 삭제 시 `[삭제된 경험]` 보존 안내 포함, GitHub 중복 확인 후 계속 검수 시 결과 상단 안내 유지) |
| `/applications/[appId]/schedules` *(및 상세)* | 전형 일정 등록·편집 (`SCR-APP-004`) | 현재 화면 위 **Modal**에서 생성·수정·삭제 후 목록 및 `/calendar` 즉시 반영 |
| `/calendar` · `/applications/[appId]/schedules` *(P2)* | 외부 캘린더 `.ics` 내보내기 (`SCR-APP-006`) | 현재 화면 위 **Modal**에서 확정 일정(`scheduled_at IS NOT NULL`) 파일 다운로드 |
| `/applications/[appId]/cover-letters/[clId]` | 경험 선택(`SCR-CL-002`) · 재생성 확인 · 근거 대조(`SCR-CL-003`) · *P1* 점검(`SCR-CL-004`) | 경험 선택은 우측 **Drawer**, 전면 재생성은 **확인 Modal**, 문단 근거·작성 당시 경험 대조 및 *P1* 점검은 에디터 내 뷰 전환으로 처리하며 기존 본문을 보존. 새 초안은 미리보기로 표시하고 `이 초안 적용`을 눌러야 본문에 반영하며, 근거 대조의 `경험 상세 보기`는 최신 경험으로 연결 *(신규 경험 추가 `E2E-04`는 `/experiences/new?connectCoverLetterId=<clId>&returnTo=...` 경유 후 현재 문항으로 복귀)* |
| `/interviews/[sessionId]` | 면접 진행 → 피드백 리포트 (`SCR-INT-002` → `003`) | 별도 `/report` 하위 경로 없이 동일 세션 URL에서 `status`에 따라 리포트 뷰로 전환 |
| `/community/[postId]` *(P2)* | 댓글 수정·삭제 확인 · 콘텐츠 신고 (`SCR-COM-004`) | 댓글 작성·수정은 상세 내 인라인, 삭제 확인 및 타인 게시글·댓글 신고는 **Modal**로 처리 |
| `/admin/tags` · `/admin/reports` *(P2)* | 태그 추가·수정(`SCR-ADM-002`) · 신고 검토·처리(`SCR-ADM-006`) | 태그 추가·수정은 **Modal**, 신고 원문 검토 및 숨김/기각 처리는 우측 **Drawer**(숨김 전 확인 Modal 포함)로 처리 |

---

## 3. 공통 화면 상태 · SSE 스트리밍 · 이탈 방지 UX

| 상태 구분 | 공통 UI 처리 기준 |
| :--- | :--- |
| **초기 조회 로딩** | 페이지/패널 단위 스켈레톤 표시 (`Next.js 16` `<Suspense>` 경계 준수) |
| **단건 변경 / 비스트리밍 AI 요청** | 트리거 버튼 로딩 스피너 + 중복 클릭 방지(`disabled`), 기존 폼 입력값 유지 |
| **SSE 실시간 스트리밍 (`DRAFT`, `MOCK_INTERVIEW_TURN`)** | 1. 스트리밍 중 에디터 직접 입력 및 중복 전송 잠금(`중단` 버튼 활성화)<br>2. 사용자 중단 또는 `event: error` 시 **수신된 `chunk` 텍스트 버퍼를 유지**하고 수동 편집·재시도 제공<br>3. 스트리밍 중 페이지 이탈 시 확인 경고 노출 |
| **미저장 편집 이탈 경고** | 자소서 에디터, 경험 작성·검수 폼, 공고 검수 폼, 커뮤니티 글 작성 폼에서 `isDirty === true` 상태이거나 적용하지 않은 AI 초안이 있을 때 이동/닫기 시 확인 모달 표시 |
| **빈 상태 (Empty State)** | 데이터 0건과 검색·필터 결과 0건을 구분하여 다음 핵심 행동 CTA 제공 (예: 빈 지원함에서 `공고 탐색`·`개인 공고 등록`·`경험 등록`, 빈 경험 보관함에서 `경험 등록`·3종 진입 경로, 검색·필터 결과 0건에서 `검색 조건 초기화`, 경험 0건 갭 분석 진입 시 `경험 등록` CTA) |
