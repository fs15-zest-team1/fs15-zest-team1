<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Zest 프론트엔드 규칙

> 상위 프로젝트 규칙과 SSOT 문서는 루트 [`AGENTS.md`](../../AGENTS.md)를 따릅니다.

- **Next.js 16 설정**: `next.config.ts`에 `output: 'standalone'`, `cacheComponents: true`, `partialPrefetching: true`가 활성화되어 있습니다. 서버 컴포넌트에서 동적 데이터에 접근할 때 `<Suspense>` 경계 규칙을 준수합니다.
- **스타일링**: Tailwind CSS v4 CSS-first 방식을 사용합니다(`tailwind.config.js` 없음). 디자인 토큰은 `src/app/globals.css`의 `@theme inline`에서 관리합니다.
- **GraphQL 클라이언트 · 타입**: `src/lib/graphql-client.ts`의 `graphqlClient`를 TanStack Query로 호출하고 Query Key는 `src/lib/query-keys.ts`에서만 관리하며, GraphQL 응답 타입은 수동 선언하지 말고 `pnpm --filter web codegen`으로 생성된 `src/gql/` 산출물만 사용합니다.
- **공통 UI · 도메인 폴더 격리**: `packages/ui` 생성 전까지 2개 이상 도메인이 공유하는 컴포넌트는 `src/components/`에 둡니다. 도메인별 기능 폴더를 도입할 경우 서로 다른 도메인 폴더 간 직접 import를 금지합니다.
- **라우팅 · 화면 UX**: URL 경로·권한 리다이렉트·SSE 스트리밍·미저장 이탈 방지는 [`docs/06_UI_FLOW.md`](../../docs/06_UI_FLOW.md)를, 에러 코드별 UI 대응은 [`docs/03_API_CONTRACT.md`](../../docs/03_API_CONTRACT.md) 2.2절을 따릅니다.
- **사용자 입력 무손실**: AI 요청 실패·일일 쿼터 초과·SSE 스트리밍 중단 시 사용자가 작성 중이던 입력값과 이미 수신된 청크 버퍼를 초기화하지 않고 수동 편집·재시도 폴백을 제공합니다.
