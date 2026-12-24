# Zest 도메인 소유권 및 보호 경로 (`05_OWNERS`)

> 자신의 담당 경로 밖 파일은 임의로 수정하지 않습니다. 작업 전·중에 도메인 계약 수정이 필요하면 해당 책임 SSOT 문서를 먼저 또는 동일 PR에서 갱신합니다.
> API 신규 도메인은 `apps/api/src/user/`와 동일하게 `apps/api/src/<domain>/` 1-depth로 생성합니다(`src/modules/` 미사용). 웹 경로는 [`docs/06_UI_FLOW.md`](./06_UI_FLOW.md) 기준 `apps/web/src/app/` 하위 라우트입니다.

## 1. 도메인별 담당 및 경로 매핑

| 도메인 | 담당자 | `apps/api/src/` 경로 | `apps/web/src/` 경로 *(예정)* | 소유 테이블 (`02_ERD.md` 쓰기 주인) | 기준 절 (`01_SPEC` / `02_ERD` / `03_API_CONTRACT`) |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **`AUTH`** | 곽소철 (`@thcjfd`) | `user/` *(기존)*, `auth/` *(예정)* | `app/login/` *(+ 공용 `내 계정` 메뉴·Modal)* | `users`, `oauth_accounts`, `refresh_tokens` | `01` 3장·4.1 / `02` 핵심원칙 3·3.1 / `03` 2.1 · 3장(`Domain 1 — Auth & User`) · 4.1 |
| **`EXP`** | 김수지 (`@cloud2-k`) | `experience/`, `certification/` *(예정)* | `app/experiences/` *(P1 `내 스펙` 탭 포함)* | `experiences`, `experience_tags`, `certifications` | `01` 4.2 / `02` 3.2 / `03` 3장(`Domain 2 — Experience, Tag & Certification`) · 6장 #2 |
| **`JOB`** | 민승재 (`@tmdwosktn-png`) | `job-posting/`, `gap-analysis/` *(예정)* | `app/jobs/`, `app/applications/new/`, `app/applications/[appId]/job/`, `app/applications/[appId]/gap-analysis/` | `external_job_postings`, `job_postings`, `job_gap_analyses` | `01` 4.3 / `02` 핵심원칙 3·3.3·3.4 / `03` 2.1 · 3장(`Domain 3 — Public Job, Personal Job Posting & Gap Analysis`) · 6장 #5·#7·#8·#9 |
| **`CL`** | 권다운 (`@T-Lime`) | `cover-letter/` *(예정)* | `app/applications/[appId]/cover-letters/` | `cover_letters`, `cover_letter_experiences`, `cover_letter_fact_checks` | `01` 4.4 / `02` 3.4 / `03` 2.1 · 3장(`Domain 4 — Cover Letter & Fact Check`) · 4.2 · 6장 #4·#11 |
| **`APP`** | 윤욱진 (`@Guts91-creator`) | `application/`, `schedule/` *(예정)* | `app/applications/page.tsx`, `app/applications/[appId]/page.tsx`, `app/applications/[appId]/schedules/`, `app/calendar/` | `applications`, `application_status_histories`, `application_schedules` | `01` 4.5 / `02` 핵심원칙 3·3.3 / `03` 2.1 · 3장(`Domain 5 — Application, Schedule & Dashboard`) · 4.4 · 6장 #3·#6·#9·#10 |
| **`INT`** | 권다운 (`@T-Lime`) | `mock-interview/` *(예정)* | `app/interviews/` | `mock_interview_sessions`, `mock_interview_messages` | `01` 4.6 / `02` 3.5 / `03` 2.1 · 3장(`Domain 6 — Mock Interview & Improvement Loop`) · 4.3 · 6장 #6·#11 |
| **`ADM`** | 곽소철 (`@thcjfd`) | `tag/`, `admin/` *(예정)* | `app/admin/` | `tags`, `ai_usage_logs` | `01` 4.7(관리자 콘솔) / `02` 3.2(`tags`)·3.7 / `03` 3장(`Domain 7` Admin Console) · 6장 #1 |
| **`COM` (P2)** | 곽소철 (`@thcjfd`) | `community/` *(대기)* | `app/community/` *(대기)* | `posts`, `comments`, `post_anonymous_maps`, `reports` | `01` 4.7(익명 커뮤니티) / `02` 3.6 / `03` 3장(`Domain 7` Anonymous Community) · 6장 #6 |

## 2. 공통 보호 경로 (소유자 확인 및 리뷰 필수)

| 공통 경로 (현재 및 도입 예정) | 소유자 | 변경 규칙 |
| :--- | :---: | :--- |
| `packages/shared/src/` (`errors.ts`, `ai-schemas.ts`, `index.ts`) | TBD | DB `jsonb` · GraphQL 타입 · Zod 스키마 3중 일치 확인 후 수정 |
| `apps/api/src/common/` (`auth/`, `loaders/`, `app-error.ts`, `gql-context.ts`) · `app.module.ts` · `env.ts` · `main.ts` · `health.resolver.ts` · `apps/api/schema.gql` | TBD | 개별 도메인에서 우회/중복 구현 금지 (`schema.gql` 직접 편집 금지) |
| `apps/api/src/db/` (`db.module.ts`, `schema/`, `seed/`) · `apps/api/drizzle/` · `apps/api/drizzle.config.ts` | TBD + 테이블 주인 | `02_ERD.md` 일치 확인 후 마이그레이션 생성(`04_DECISIONS.md` 미결 임의 반영 금지) |
| **디자인 시스템·공통 UI** — `apps/web/src/app/globals.css` · `apps/web/src/components/ui/` · `apps/web/src/components/layout/` · `apps/web/src/lib/cn.ts` | 윤욱진 (`@Guts91-creator`) | 다른 팀원도 개선에 참여할 수 있으며, 변경 시 공통 FE 담당자의 리뷰를 통해 디자인 시스템·공통 UI 정합성을 확인 |
| **FE 인프라** — `apps/web/src/app/layout.tsx` · `apps/web/src/app/page.tsx` · `apps/web/src/app/health/` · `apps/web/src/lib/graphql-client.ts` · `apps/web/src/lib/query-keys.ts` · `apps/web/src/lib/query-provider.tsx` · `apps/web/src/queries.ts` · `apps/web/src/gql/` · `apps/web/next.config.ts` · `apps/web/codegen.ts` | TBD | 루트 레이아웃·GraphQL 클라이언트·Codegen 및 FE 설정 임의 변경 금지 (`src/gql/` 직접 편집 금지). 단, `query-keys.ts`에 담당 도메인의 Query Key를 추가하는 것은 허용. 인증·인가 로직은 1장 AUTH 담당 범위를 따름 |
| **기타 공통 UI 경로** *(향후 도입 시)* — `apps/web/src/components/` (위 `ui/`·`layout/` 제외) · `packages/ui/` | TBD | 소유자 확인 및 리뷰 후 변경 |
| **지원함 공유 라우트 레이아웃** *(도입 시)* — `apps/web/src/app/applications/layout.tsx` · `apps/web/src/app/applications/[appId]/layout.tsx` | APP 윤욱진 (`@Guts91-creator`) | 각각 지원함 공통 화면 구조와 지원 건 공통 화면 구조를 관리하며, 도입·변경 시 관련 JOB·CL 담당자의 리뷰를 받음. 인증·인가 로직은 AUTH 담당 범위를 따르고, 하위 도메인별 페이지·비즈니스 로직은 1장의 기존 담당자가 관리 |
| 루트·인프라 설정 (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.github/`, `.husky/`, `.coderabbit.yaml`, `docker-compose.yml`, `docker-compose.prod.yml`, `Caddyfile`, `.dockerignore`, `.env.*.example`, `apps/{api,web}/Dockerfile`, `CLAUDE.md`) | TBD | 에이전트 임의 패키지 추가·설정 변경 금지 (사전 보고 필수) |
