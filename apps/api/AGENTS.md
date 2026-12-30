# apps/api — AGENTS.md

> 상위 프로젝트 규칙과 SSOT 문서는 루트 [`AGENTS.md`](../../AGENTS.md)를 따릅니다.

## 백엔드 작업 규칙

- **ESM 전용**: `"type": "module"`, `moduleResolution: "nodenext"`입니다. `src`의 다른 폴더는 `@/`, 같은 폴더는 `./`로 import하고, `src` 밖(`test`, `drizzle`)은 상대 경로를 사용합니다. 내부 import 끝에는 `.js` 확장자를 반드시 붙이고, `__dirname` 대신 `import.meta.dirname`을 사용합니다.
- **런타임 · 어댑터**: 진입점은 `src/main.ts`, HTTP 어댑터는 Express(`@nestjs/platform-express`), 기본 포트는 `4000`입니다. 환경변수는 `src/env.ts`의 Zod 스키마로 검증합니다.
- **DB · 마이그레이션**: `src/db/db.module.ts`의 전역 토큰 `@Inject(DB)`로 Drizzle 인스턴스를 주입하며, 테이블 스키마는 `src/db/schema/`에 작성합니다. 스키마 변경 후 `pnpm --filter api db:generate`로 SQL을 생성·검토합니다.
- **도메인 폴더 · 계층 · DataLoader**: 도메인 모듈은 `src/user/`와 동일하게 `src/<domain>/` 1-depth로 배치(`src/modules/` 미사용)하고 `Resolver`/`Controller` → `Service` → `Repository`로 분리합니다. 목록 N+1 방지용 `DataLoader`는 `src/common/loaders/loader.factory.ts`의 `create()`에 추가해 요청 단위로 생성되도록 합니다.
- **도메인 소유권 · 테이블 쓰기 격리**: [`docs/05_OWNERS.md`](../../docs/05_OWNERS.md) 기준 타 도메인 소유 테이블에는 직접 `INSERT`/`UPDATE`/`DELETE`하지 않으며, 반드시 소유 도메인 모듈이 export한 `Service` 메서드(트랜잭션 `tx` 전달)를 호출합니다.
- **도메인 간 트랜잭션 전달**: 연동 작업에서 `tx`를 전달받은 Service는 동일한 `tx`를 사용하고 협력 Repository 및 후속 Service 호출에도 전달하며, 별도의 독립 트랜잭션을 시작하지 않습니다. 커밋·롤백은 해당 트랜잭션을 관리하는 주체에서 처리하고, 참여 Service의 실패는 관리 주체에 전파하여 연동 작업 전체가 원자적으로 처리되도록 합니다. JOB–APP 연동의 세부 규칙은 [`docs/03_API_CONTRACT.md`](../../docs/03_API_CONTRACT.md) 6장 9번 및 [`docs/02_ERD.md`](../../docs/02_ERD.md) 핵심 설계 원칙 3을 따릅니다.
- **모듈 순환 참조 금지**: 도메인 모듈 간 양방향 `imports`(`forwardRef`)를 금지합니다. 여러 도메인이 공통 호출하는 AI 쿼터/로깅 래퍼 등은 `src/common/` 또는 도메인에 의존하지 않는 단방향 하위 모듈에 둡니다. JOB–APP의 양쪽 도메인에서 시작하는 연동 삭제에도 테이블 쓰기 격리와 동일 트랜잭션 처리 원칙을 적용하며, 모듈 및 Service 간 순환 의존 없이 연동하도록 설계합니다. 의존은 JOB → APP 한 방향이며, 호출 구조는 [`docs/03_API_CONTRACT.md`](../../docs/03_API_CONTRACT.md) 6장 9번을 따릅니다.
- **인증 · 에러**: 전역 `AuthGuard`(`src/common/auth/auth.guard.ts`)는 데코레이터 미지정 시 기본 `'user'`(`USER` 전용)로 동작합니다. 도메인 예외는 `src/common/app-error.ts`의 `AppError`와 `@zest/shared`의 `ErrorCode`를 사용합니다. REST/SSE 스트림 시작 전 HTTP 상태 매핑은 [`docs/03_API_CONTRACT.md`](../../docs/03_API_CONTRACT.md) 4.5절을 참고합니다.
- **GraphQL 스키마 동기화**: `apps/api/schema.gql`은 앱 부팅(`dev` 또는 `test:e2e`) 시 자동 생성됩니다. Resolver/Model을 변경하면 `schema.gql` 갱신 후 `pnpm --filter web codegen` 산출물을 함께 커밋합니다.
- **린트 · 테스트**: 린터는 `oxlint --type-aware`(`pnpm --filter api lint`), 테스트는 `vitest`(`vi.fn()` 사용, `pnpm --filter api test` / `pnpm --filter api test:e2e`)를 사용합니다.
