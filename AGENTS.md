# AGENTS.md — Zest 개발 및 AI 에이전트 작업 기준

> **Zest** 리포지토리에서 작업하는 모든 개발자와 AI 코딩 에이전트의 최상단 진입 문서입니다.
> 각 규칙은 단 하나의 SSOT 문서에만 상세 정의되어 있으니, 작업 영역에 맞는 기준 문서를 먼저 확인하세요.

---

## 1. 프로젝트 및 확정 기술 스택

- **서비스**: `Zest` — IT 직군 특화 AI 취업 준비 통합 플랫폼 (`경험 자산화 → 공고 분석 → 역량 갭 진단 → 근거 기반 자소서 → 지원·일정 관리 → 직무별 AI 모의 면접 → 보완 루프`)
- **일정 / 인원**: `2026.12.09 ~ 2027.01.26` (7주) / 풀스택 5명 (`P0` 핵심 → `P1` 고도화 → `P2` 세부 범위 유동 구현)
- **일정 · 이슈 관리**: 주간 일정과 작업 상태는 **Linear**에서 관리합니다. 계약 문서(`01`·`02`·`03`·`06`) 본문은 **확정 기준**이며, 미확정 사항은 [`docs/04_DECISIONS.md`](./docs/04_DECISIONS.md)에서만 관리합니다.

| 영역 | 기술 |
| :--- | :--- |
| **언어 / 모노레포** | `TypeScript` (`strict`) · `pnpm Workspace` · `Turborepo` |
| **프론트엔드** | `Next.js` · `Tailwind CSS` · `TanStack Query` · `graphql-request` · `GraphQL Code Generator` |
| **백엔드 / API** | `NestJS` (`Express` 어댑터) · `GraphQL Code-First` (`POST /graphql`) · `REST + SSE` (`POST /api/stream/...`) |
| **DB / 검증** | `PostgreSQL 18.3` · `Drizzle ORM` · `drizzle-kit` · `Zod` (`packages/shared/src/ai-schemas.ts`) |
| **AI 모델** | `Claude Haiku 5.5` (`ANTHROPIC_MODEL`, 기본 `claude-haiku-5-5`, 하드코딩 금지) |
| **컨테이너 / CI** | `Docker` · `Docker Compose` (`docker-compose.yml` 로컬 DB, `docker-compose.prod.yml`·`Caddyfile`·`apps/{api,web}/Dockerfile` `turbo prune` 멀티 스테이지 구성) · GitHub Actions CI |

### 모노레포 워크스페이스 구조
- `apps/web` — Next.js 페이지, Tailwind UI, GraphQL 연산 문서, Codegen 타입(`src/gql/`), SSE 수신 *(세부 규칙: [`apps/web/AGENTS.md`](./apps/web/AGENTS.md))*
- `apps/api` — NestJS 1-depth 도메인 모듈(`src/<domain>/`), Drizzle 스키마·마이그레이션(`src/db/`), DataLoader *(세부 규칙: [`apps/api/AGENTS.md`](./apps/api/AGENTS.md))*
- `packages/shared` — 웹·서버 공용 에러 코드(`src/errors.ts`), AI/JSONB 공유 Zod 스키마(`src/ai-schemas.ts`)
- `packages/ui` — 공통 UI 컴포넌트 *(예정 — 미생성 전까지 임시 공통 UI는 `apps/web/src/components` 사용)*

---

## 2. 문서별 단일 책임 (SSOT 라우팅 맵)

동일한 내용을 여러 문서에 중복 기재하지 않습니다. 변경이 생기면 **해당 책임을 가진 문서 단 한 곳**만 수정합니다.

| 우선순위 | 기준 소스 | 유일한 책임 (Single Responsibility) |
| :---: | :--- | :--- |
| **1** | **실제 스키마 코드** (`Drizzle` · `NestJS GraphQL` · `Codegen` · `Zod`) | 구현 완료 도메인의 데이터·타입·입출력 최우선 SSOT |
| **2** | [`docs/02_ERD.md`](./docs/02_ERD.md) | 테이블, 컬럼, `pgEnum`, 제약(`UNIQUE`/`CHECK`/`ON DELETE`/Partial Index), 삭제·탈퇴 트랜잭션 |
| **3** | [`docs/03_API_CONTRACT.md`](./docs/03_API_CONTRACT.md) | HTTP/SSE 엔드포인트, 권한 가드, 에러 코드(+ UI 패턴), 목표 GraphQL SDL 청사진, 공유 Zod 매핑, 리졸버 불변식 |
| **4** | [`docs/01_SPEC.md`](./docs/01_SPEC.md) | 기능 요구사항(`P0`~`P2`), 역할별 권한, 도메인 비즈니스 규칙, 실패 폴백, E2E 검증 시나리오, NFR |
| **5** | [`docs/06_UI_FLOW.md`](./docs/06_UI_FLOW.md) | URL 라우트 맵, 역할별 리다이렉트, 인라인 화면 규칙, 로딩·SSE·이탈 방지 UX (`returnTo`/`deepLinkPath` 정본) |
| **6** | [`docs/05_OWNERS.md`](./docs/05_OWNERS.md) | 도메인별 담당자·저장소 경로·소유 테이블·기준 절 매핑 및 공통 보호 경로 |
| **7** | [`docs/04_DECISIONS.md`](./docs/04_DECISIONS.md) | 아직 확정되지 않은 **미결 항목(`OPEN`) 전용 백로그** *(확정 즉시 해당 SSOT에 반영 후 행 삭제)* |

---

## 3. 작업 범위 제한 및 미결 항목·문서 변경 원칙

- **확정 기준 vs 미결 항목(`OPEN`)**: 계약 문서(`01`·`02`·`03`·`06`) 본문은 구현 가능한 확정 기준입니다. 단, [`docs/04_DECISIONS.md`](./docs/04_DECISIONS.md)에 남아 있는 `OPEN` 항목은 임의로 결정·하드코딩하지 말고 환경변수·설정 상수로 분리하거나 팀 합의가 필요함을 보고합니다. *(예외적으로 특정 절에 `[초안]`·`[협의중]`이 별도 표기된 경우에만 해당 절 구현을 중단합니다.)*
- **지정 범위 제한**: 확정된 도메인이라도 전체를 임의로 구현하지 않고, 사용자(또는 Linear 이슈)가 **지정한 작업 범위만** 구현합니다.
- **소유권 · 보호 경로 준수**: [`docs/05_OWNERS.md`](./docs/05_OWNERS.md)의 내 담당 경로 밖 파일은 임의 수정하지 않습니다. 공통 보호 경로 수정·신규 패키지 추가·루트 설정 변경이 필요하면 먼저 보고하고 승인을 받습니다.
- **원문 일치 · 담당자 문서 갱신**: 계약 문서 원문을 둔 채 코드만 다르게 구현하지 않습니다. 각 도메인 담당자는 작업 전·중에 변경이 필요하면 해당 책임 SSOT 문서를 먼저 또는 동일 PR에서 수정합니다.

---

## 4. 에이전트 필수 코딩 가드레일

1. **레이어 경계 및 N+1 방지**: `Resolver`/`Controller`는 입출력·가드만 담당하고 업무 로직·트랜잭션은 `Service`, Drizzle 쿼리는 `Repository`에 둡니다. 목록 연관 데이터 N+1은 요청 단위 `DataLoader`(`apps/api/src/common/loaders/loader.factory.ts`)로 조회합니다.
2. **인증·역할·소유권 격리**: 데코레이터 미지정 시 기본 가드는 `USER` 전용입니다. OAuth·Refresh Token Rotation과 `USER`/`ADMIN` 격리는 [`docs/01_SPEC.md`](./docs/01_SPEC.md)(3·4.1)와 [`docs/03_API_CONTRACT.md`](./docs/03_API_CONTRACT.md)(2.1·4.1)를 따릅니다. 모든 개인 리소스 쿼리는 `user_id = ctx.user.id`를, 대시보드·일정·`.ics`·모의면접 조회는 `applications.deleted_at IS NULL` 조인을 강제합니다.
3. **삭제 및 탈퇴 무결성**: 활성 사용자 단건 삭제(Soft Delete)와 회원 탈퇴 4단계 단일 트랜잭션 순서는 구현 전 [`docs/02_ERD.md`](./docs/02_ERD.md) 핵심원칙 3 원문을 확인해 따릅니다.
4. **AI 파이프라인·사용자 검수·SSE**: 모든 AI 호출은 사전 동의·일일 쿼터·Zod 검증·실패 복구·마스킹 로그를 거치는 단일 공통 Service 래퍼를 통과하며, 생성 결과로 기존 데이터를 자동 덮어쓰지 않습니다([`docs/03_API_CONTRACT.md`](./docs/03_API_CONTRACT.md) 4.2·4.3·4.5·6장, [`docs/01_SPEC.md`](./docs/01_SPEC.md) 5장).
5. **도메인 불변식 및 SSRF 방어**: `extractionToken`, 지원 상태 전이·종료 잠금·정정, 자소서 출처 번호·문항 순서, 갭 분석 stale 해시, SSRF 방어, JOB–APP·CL·INT 연동 규칙은 구현 전 [`docs/03_API_CONTRACT.md`](./docs/03_API_CONTRACT.md) 6장 원문을 직접 확인합니다.
6. **단일 타입 관리**: DB `jsonb` · LLM 입출력 · GraphQL 타입은 [`packages/shared/src/ai-schemas.ts`](./packages/shared/src/ai-schemas.ts)를 단일 소스로 유지하고, `apps/web`은 `apps/web/src/gql/` Codegen 산출물만 사용합니다.
7. **미결 상수 분리**: [`docs/04_DECISIONS.md`](./docs/04_DECISIONS.md)의 미결 임계값은 하드코딩하지 않고 환경변수·설정 상수로 분리합니다.

---

## 5. Git · PR · 변경 검증 워크플로우

- **브랜치 · PR 규칙**: 작업 브랜치에서 **`develop`으로 PR** 생성 후 통합 검증을 거쳐 **`main`으로 병합**합니다(`develop`/`main` 직접 푸시 금지). PR 시 템플릿 체크리스트를 확인하고, 계약 변경이 있으면 SSOT 문서를 동일 PR에 포함합니다.
- **API 변경 시**: `packages/shared/src/ai-schemas.ts`(필요 시) → NestJS Code-First 수정 → 앱 부팅(`dev`/`test:e2e`)으로 `apps/api/schema.gql` 갱신 → `pnpm --filter web codegen` 실행 후 `schema.gql`·`apps/web/src/gql/` 동반 커밋 → `check-types` · `lint` · `test`
- **DB 변경 시**: [`docs/02_ERD.md`](./docs/02_ERD.md) 기준(`docs/04_DECISIONS.md` 미결 제외)으로 `apps/api/src/db/schema/` 수정 → `pnpm --filter api db:generate` SQL 생성·검토 → `pnpm --filter api db:migrate` 테스트
- **미결 항목(`OPEN`) 확정 시**: 합의된 값을 해당 SSOT 문서(`01`·`02`·`03`·`06` 또는 `AGENTS.md`)에 반영하고 `docs/04_DECISIONS.md`에서 해당 행을 삭제합니다.
- **실행 명령어**: `pnpm dev` / `pnpm build` / `pnpm lint` / `pnpm check-types` / `pnpm test` / `pnpm format` / `pnpm format:check` / `pnpm --filter web codegen` / `pnpm --filter api db:generate` / `pnpm --filter api db:migrate` / `pnpm --filter api db:seed` / `pnpm --filter api db:seed:reference` / `pnpm --filter api db:studio` / `pnpm --filter api test:e2e`
