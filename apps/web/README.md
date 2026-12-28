# web

Zest 프론트엔드 애플리케이션(Next.js App Router + Tailwind CSS v4 + TanStack Query + graphql-request + GraphQL Code Generator)입니다.

- 전체 설치·환경변수·로컬 실행 방법은 루트 [README.md](../../README.md)를 참고하세요.
- 프론트엔드 작업 규칙은 [AGENTS.md](./AGENTS.md) 및 루트 [AGENTS.md](../../AGENTS.md)를 참고하세요.

## 주요 명령어 (레포지토리 루트 기준)

- `pnpm --filter web dev`: 개발 서버 실행 (`http://localhost:3000`)
- `pnpm --filter web build`: Next.js 프로덕션 빌드 (`.next/`)
- `pnpm --filter web lint`: ESLint 검사
- `pnpm --filter web check-types`: `next typegen` 및 TypeScript 타입 검사
- `pnpm --filter web codegen`: `apps/api/schema.gql` 기준 `src/gql/` 타입 생성

## 공통 FE 사용 가이드

공통 FE는 [공식 Zest Design Handoff](https://www.figma.com/design/zlqPq2tlXa0xGTwCGfVrRd/Zest?node-id=56000-4911)와 [FE-WP 02 합의](https://www.figma.com/design/g57uCLbJOYwA4GLNjXoCcP?node-id=4-354)를 기준으로 Desktop Light 환경(1440×900)을 지원합니다.

### 디렉터리 구조

```text
apps/web/
  public/brand/                 # 공식 로고, 심볼
  public/licenses/              # 폰트 라이선스
  src/app/globals.css           # 디자인 토큰 및 전역 스타일
  src/components/ui/            # 공통 UI 14개
  src/components/layout/        # 공통 레이아웃 6개
  src/lib/cn.ts                 # 조건부 className 및 Tailwind 충돌 병합
  src/app/(dev)/ui-preview/     # 개발용 조합·상태 검증
  tests/ui/                     # Playwright 회귀 테스트
```

### 디자인 토큰

CSS-first Tailwind v4의 [globals.css](./src/app/globals.css)에서 `:root`의 Primitive 값과 `@theme inline`의 Semantic 토큰을 관리합니다. 화면에서는 역할에 맞는 Semantic 유틸리티를 사용합니다.

| 역할                       | 유틸리티 예시                                                                                            |
| -------------------------- | -------------------------------------------------------------------------------------------------------- |
| 주요 행동 (Emerald)        | `bg-action-primary text-action-foreground`                                                               |
| 브랜드·선택 (Amber/Citrus) | `bg-brand-subtle text-brand-subtle-foreground`, `bg-selection-subtle text-selection-foreground`          |
| 콘텐츠·배경                | `text-content-primary`, `text-content-secondary`, `bg-surface-default`, `bg-surface-page`                |
| 경계·오류·성공             | `border-line`, `text-status-negative-strong`, `bg-growth-background`                                     |
| 타이포그래피               | `text-page-title`, `text-heading-2`, `text-body`, `text-body-small`, `text-label`, `text-caption`        |
| 치수·여백·모서리           | `h-public-header`, `w-sidebar`, `px-content-gutter`, `px-public-gutter`, `h-control-hit`, `rounded-card` |

Noto Sans KR Variable은 Fontsource 패키지를 통해 로컬 빌드에 포함됩니다. 전역 폰트와 `:focus-visible` 규칙을 기본으로 사용합니다. 여러 클래스를 조합할 때 `cn('rounded-card border border-line', className)`처럼 [cn](./src/lib/cn.ts)을 사용합니다. 명명된 Tailwind 스케일을 추가하면 병합 규칙도 함께 확인합니다.

### 공통 UI 14개

`@/components/ui/<파일명>`에서 직접 import합니다. 아래 표는 대표 Props이며, 정확한 타입은 연결된 파일의 `*Props`를 참고하세요. 네이티브 컨트롤은 `name`, `value`, `defaultValue`, `required`, `disabled`, 이벤트, `ref` 등 해당 HTML 속성을 전달받습니다.

| 컴포넌트                                                  | 주요 Props                                                                                                                                                   | 사용 예                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| [Button](./src/components/ui/button.tsx)                  | `variant` (primary/secondary/tertiary), `size` (default/compact), `loading`, `loadingLabel`, `leadingIcon`, `trailingIcon`                                   | `<Button type="submit" loading={pending}>저장</Button>`                                   |
| [IconButton](./src/components/ui/icon-button.tsx)         | `aria-label` 필수, `icon`, `loading`                                                                                                                         | `<IconButton aria-label="삭제" icon={<Trash2 />} />`                                      |
| [Input](./src/components/ui/input.tsx)                    | `size` (default/compact), `invalid`, input 속성                                                                                                              | `<Input name="title" placeholder="제목" />`                                               |
| [Textarea](./src/components/ui/textarea.tsx)              | `rows`, `invalid`, textarea 속성                                                                                                                             | `<Textarea name="memo" rows={4} />`                                                       |
| [FormField](./src/components/ui/form-field.tsx)           | `label`, `id`, `description`, `error`, `required`, `disabled`, 단일 컨트롤                                                                                   | `<FormField label="제목" required><Input name="title" /></FormField>`                     |
| [Checkbox](./src/components/ui/checkbox.tsx)              | `label`, `checked`, `defaultChecked`, input 속성                                                                                                             | `<Checkbox label="선택" name="selected" />`                                               |
| [Badge](./src/components/ui/badge.tsx)                    | `variant` (neutral/accent/growth/success/warning/error), `size` (default/small), `icon`                                                                      | `<Badge variant="growth">완료</Badge>`                                                    |
| [Spinner](./src/components/ui/spinner.tsx)                | `size` (small/medium/large), `label`, `decorative`                                                                                                           | `<Spinner label="불러오는 중" />`                                                         |
| [Select](./src/components/ui/select.tsx)                  | `options`, `placeholder`, `value`/`defaultValue`, `onValueChange`, `size` (compact/default), `name`, `invalid`                                               | `<Select name="stage" options={options} defaultValue="interview" />`                      |
| [Dialog](./src/components/ui/dialog.tsx)                  | `trigger`, `title`, `description`, `children`, `actions`, `size` (default/wide), `open`/`defaultOpen`, `onOpenChange`, `dismissOnOutside`, `dismissOnEscape` | `<Dialog trigger={<Button>편집</Button>} title="편집">...</Dialog>`                       |
| [Drawer](./src/components/ui/drawer.tsx)                  | Dialog와 동일한 모달 Props, `size` (account 480px/wide 644px)                                                                                                | `<Drawer trigger={<Button>경험 선택</Button>} title="경험 선택" size="wide">...</Drawer>` |
| [InlineFeedback](./src/components/ui/inline-feedback.tsx) | `variant` (info/success/warning/error), `title`, `description`, `icon`, `actions`                                                                            | `<InlineFeedback variant="error" title="저장 실패" />`                                    |
| [EmptyState](./src/components/ui/empty-state.tsx)         | `title`, `description`, `icon`, `actions`, `layout` (centered/compact)                                                                                       | `<EmptyState title="등록된 지원 건이 없습니다" actions={<Button>공고 등록</Button>} />`   |
| [ErrorState](./src/components/ui/error-state.tsx)         | EmptyState와 동일한 Props                                                                                                                                    | `<ErrorState title="조회 실패" actions={<Button>다시 조회</Button>} />`                   |

기본 Button은 48px 조작 영역과 40px 색면을 가지며 `type="button"`이 기본값입니다. 폼 제출 시 `type="submit"`을 명시합니다. Loading/Disabled 상태는 네이티브 버튼 비활성화로 중복 실행을 제한합니다.

#### 폼 조합

```tsx
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

const options = [
  { value: 'document', label: '서류 전형' },
  { value: 'interview', label: '직무 면접' },
];

// 예시 JSX (폼 이벤트, API 연결은 호출하는 화면에서 담당)
<form className="space-y-4">
  <FormField label="일정 이름" required description="전형을 구분할 이름">
    <Input name="title" />
  </FormField>
  <FormField label="전형" required>
    <Select name="stage" options={options} />
  </FormField>
  <Button type="submit">저장</Button>
</form>;
```

FormField는 Label·Description·Error를 컨트롤 ID 및 ARIA 속성과 연결합니다. 검증 결과는 화면에서 `error`에 전달합니다. Select의 option `value`는 중복되지 않는 비어 있지 않은 문자열이어야 하며, `name`을 전달하면 네이티브 폼 제출에 포함됩니다. 제어형 Select는 `value`와 `onValueChange`를 함께 전달합니다.

#### 모달 조합

```tsx
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';

<Dialog
  trigger={<Button>일정 편집</Button>}
  title="일정 편집"
  description="일정을 수정할 수 있습니다."
  actions={
    <DialogClose asChild>
      <Button variant="secondary">닫기</Button>
    </DialogClose>
  }
>
  {/* 화면별 콘텐츠 */}
</Dialog>;
```

Drawer도 `DrawerClose asChild`로 닫기 행동을 조합할 수 있습니다. 중요한 확인에는 `AlertDialog`와 `AlertDialogAction`을 사용합니다. 비동기 저장이 성공한 뒤 닫아야 하는 경우 화면에서 제어형 `open/onOpenChange`를 관리합니다. Radix Trigger에는 DOM 속성과 ref가 전달되는 단일 요소를 사용하세요.

### 공통 레이아웃 6개

레이아웃은 `@/components/layout/<파일명>`에서 import합니다. `AppShell`은 viewport 높이 안에서 Header/Sidebar와 Breadcrumb를 유지하고 본문을 독립적으로 스크롤합니다. children에 별도의 `main`을 추가할 필요 없이 PageHeader와 콘텐츠를 구성합니다.

| 컴포넌트                                                    | 주요 Props                                                                                             | 사용 예                                                                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| [PublicHeader](./src/components/layout/public-header.tsx)   | `brandHref`, `items`, `activeItemId`, `auth`                                                           | `<PublicHeader items={items} auth={{status: 'guest', action: loginAction}} />`  |
| [MemberSidebar](./src/components/layout/member-sidebar.tsx) | `brandHref`, `items`, `activeItemId`, `account`                                                        | `<MemberSidebar items={items} activeItemId="applications" account={account} />` |
| [AdminSidebar](./src/components/layout/admin-sidebar.tsx)   | MemberSidebar와 동일한 Props                                                                           | `<AdminSidebar items={adminItems} activeItemId="tags" account={account} />`     |
| [Breadcrumb](./src/components/layout/breadcrumb.tsx)        | `ancestors` (label/href 배열), `current`                                                               | `<Breadcrumb ancestors={ancestors} current="지원 상세" />`                      |
| [PageHeader](./src/components/layout/page-header.tsx)       | `title`, `leading`, `meta`, `description`, `descriptionSize`, `actions`                                | `<PageHeader title="지원함" actions={<Button>공고 등록</Button>} />`            |
| [AppShell](./src/components/layout/app-shell.tsx)           | `variant` (public/member/admin), `header` 또는 `sidebar`, `breadcrumb`, `children`, `contentClassName` | 아래 조합 예시                                                                  |

```tsx
import { AppShell } from '@/components/layout/app-shell';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { MemberSidebar } from '@/components/layout/member-sidebar';
import { PageHeader } from '@/components/layout/page-header';
import { SidebarAccount } from '@/components/layout/sidebar-account';
import { Badge } from '@/components/ui/badge';
import { Drawer } from '@/components/ui/drawer';

// items, activeItemId, ancestors, name은 상위 라우트·세션에서 전달
<AppShell
  variant="member"
  sidebar={
    <MemberSidebar
      items={items}
      activeItemId={activeItemId}
      account={
        <Drawer
          trigger={<SidebarAccount name={name} caption="내 계정" />}
          title="내 계정"
        >
          {/* 계정 화면 또는 기능의 콘텐츠 */}
        </Drawer>
      }
    />
  }
  breadcrumb={<Breadcrumb ancestors={ancestors} current="지원 상세" />}
>
  <PageHeader
    title="프론트엔드 개발자"
    meta={<Badge variant="accent">관심</Badge>}
  />
  {/* 도메인 콘텐츠 */}
</AppShell>;
```

공개 화면은 `variant="public"`과 `header={<PublicHeader ... />}`를 전달하고, 관리자 화면은 `variant="admin"`과 `sidebar={<AdminSidebar ... />}`를 전달합니다. `SidebarAccount`는 링크(`href`) 또는 Drawer Trigger로 사용할 수 있는 계정 표시 요소입니다.

### AUTH·라우팅 연동

- A 담당 영역에서 확정된 세션·권한·현재 경로로 메뉴와 사용자 정보를 구성합니다. 공통 레이아웃이 받을 메뉴는 [NavigationItem](./src/components/layout/navigation.ts)의 `id`, `label`, `href`, 선택적 `icon` 형태입니다.
- PublicHeader의 `auth.status`는 `guest`, `authenticated`, `pending`이며 로그인·계정 행동은 `auth.action`으로 전달합니다. Sidebar는 `account` 슬롯을 통해 이름, 계정 행동 등 표시 내용을 받습니다.
- 실제 메뉴 경로·Route Group, 권한별 메뉴 목록, 활성 메뉴의 판정 기준과 세션 Loading·실패 상태의 UI 연결은 A와 협의가 필요합니다.
- 로그인 후 `returnTo` 복귀와 토큰 갱신·종료는 [API 계약 4.1](../../docs/03_API_CONTRACT.md#41-oauth-및-세션-토큰-rotation-auth)의 확정 규약을 따라 연동하며, 해당 행동을 Header나 Sidebar에 직접 구현하지 않습니다.
- 공개 공고의 비회원·회원 화면은 동일 URL을 유지하며 상위 라우트에서 승인된 인증 상태에 따라 Shell을 선택합니다. 인가와 접근 제어는 AUTH와 도메인 계약을 따릅니다.

### 공통 컴포넌트 관리 원칙

- 승인된 디자인 기반의 재사용 가능한 표현은 `ui/` 또는 `layout/`에 추가하고 도메인별 화면·API·검증 로직은 호출하는 화면에 둡니다.
- 네이티브 HTML 요소와 기존 Props, Semantic 토큰을 먼저 재사용합니다. 복합 UI는 도입된 Radix Primitives를 사용합니다.
- Server Component를 기본으로 구성하고 상태·이벤트·브라우저 API가 필요한 컴포넌트에만 Client 경계를 둡니다. 서버에서 클라이언트로 넘기는 Props는 React가 지원하는 직렬화 가능한 값 또는 React 요소를 사용합니다.
- 키보드, 접근 가능한 이름, 포커스, 필수값·오류·비활성·Loading 상태를 확인하고 Preview 및 기존 회귀 테스트를 갱신합니다. 새 공통 범위와 패키지는 팀과 합의합니다.

### Preview 및 검증

`pnpm --filter web dev` 실행 후 [UI Preview](http://localhost:3000/ui-preview)에서 14개 UI와 공개·회원·관리자 Shell 조합을 살펴볼 수 있습니다. 화면별 예시는 `/ui-preview/layouts`로 연결되며 프로덕션에서는 두 경로가 404를 반환합니다.

레포지토리 루트에서 다음 명령어를 실행합니다.

```bash
pnpm format:check
pnpm lint
pnpm check-types
pnpm build

# 최초 한 번 또는 Playwright 버전 갱신 시
pnpm --filter web exec playwright install chromium --only-shell
pnpm --filter web test:ui
```

[Playwright 설정](./playwright.config.ts)은 전용 개발 서버(127.0.0.1:3105)와 Chromium 1440×900을 사용합니다. UI Preview의 폼·키보드·포커스·모달·Shell 조합을 실제 브라우저에서 검사하며 DB나 로그인 정보가 필요하지 않습니다. 실패 시 `apps/web/test-results/`의 스크린샷 및 trace를 확인할 수 있습니다. 팀 공통 CI 편입은 별도 협의 사항입니다. [Playwright 실행 문서](https://playwright.dev/docs/running-tests)를 참고하세요.

### 화면 E2E (실제 API·DB)

지원함과 전형 일정 흐름을 화면 → API → DB까지 이어서 검사합니다. 로컬 PostgreSQL에 `zst57_test`로 시작하는 전용 DB가 필요합니다. 마이그레이션은 실행할 때 적용됩니다.

```bash
docker exec zest-db createdb -U zest zst57_test # 최초 한 번, docker compose의 DB 기준
pnpm build # 최초 한 번, packages/shared 산출물 필요
TEST_DATABASE_URL=postgres://zest:zest@127.0.0.1:5432/zst57_test pnpm --filter web test:e2e
```

PowerShell에서는 `$env:TEST_DATABASE_URL = '...'`로 지정한 뒤 실행합니다. API(4105)와 웹(127.0.0.1:3106)은 [E2E 설정](./playwright.e2e.config.ts)이 띄웁니다. 소셜 로그인만 건너뛰도록 테스트 회원의 Refresh Token을 DB에 만들고 쿠키로 넣어, 화면이 실제 로그인 갱신을 거쳐 API를 부릅니다. 팀 공통 CI에는 아직 넣지 않았습니다.

프로덕션 검증은 빌드 후 `pnpm --filter web start --port 3101`로 실행하고 `/ui-preview` 및 `/ui-preview/layouts?variant=member`의 HTTP 404와 `/`의 200을 확인합니다. 기존 GraphQL Health 검증은 루트 README의 환경 구성에 따라 API와 웹을 구동하고 [Health 화면](http://localhost:3000/health)에서 `health: ok` 응답을 확인합니다.
