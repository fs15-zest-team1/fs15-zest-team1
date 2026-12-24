import { ArrowRight, Check, Plus, Search, X } from 'lucide-react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-field';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { InteractiveExamples } from './interactive-examples';
import { ComplexExamples } from './complex-examples';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';

export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-content-gutter py-8">
      <h1 className="text-page-title">기본 공통 UI 검증</h1>
      <section className="space-y-3 rounded-card border border-line bg-surface-default p-6">
        <h2 className="text-heading-2">공통 레이아웃</h2>
        <ul className="flex flex-wrap gap-6 text-label">
          <li>
            <Link
              className="underline"
              href="/ui-preview/layouts?variant=public"
            >
              공개 공고
            </Link>
          </li>
          <li>
            <Link
              className="underline"
              href="/ui-preview/layouts?variant=member&active=jobs"
            >
              회원 공고
            </Link>
          </li>
          <li>
            <Link
              className="underline"
              href="/ui-preview/layouts?variant=member"
            >
              회원 작업 공간
            </Link>
          </li>
          <li>
            <Link
              className="underline"
              href="/ui-preview/layouts?variant=member&detail=1"
            >
              회원 상세
            </Link>
          </li>
          <li>
            <Link
              className="underline"
              href="/ui-preview/layouts?variant=admin"
            >
              관리자 운영
            </Link>
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-4 rounded-card border border-line bg-surface-default p-6">
        <h2 className="text-heading-2">Button · IconButton</h2>
        {(['primary', 'secondary', 'tertiary'] as const).map((variant) => (
          <div key={variant} className="flex flex-wrap items-center gap-4">
            <span className="w-24 text-body-small capitalize text-content-secondary">
              {variant}
            </span>
            <Button variant={variant} leadingIcon={<Plus />} className="w-36">
              공고 등록
            </Button>
            <Button
              variant={variant}
              disabled
              leadingIcon={<Plus />}
              className="w-36"
            >
              공고 등록
            </Button>
            <Button
              variant={variant}
              loading
              loadingLabel="저장 중…"
              className="w-36"
            >
              공고 등록
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="secondary" size="compact" leadingIcon={<Plus />}>
            경험 추가
          </Button>
          <Button trailingIcon={<ArrowRight />}>다음 단계</Button>
          <IconButton aria-label="추가" icon={<Plus />} />
          <IconButton aria-label="검색" icon={<Search />} />
          <IconButton aria-label="닫기" icon={<X />} disabled />
          <IconButton aria-label="갱신" icon={<Search />} loading />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 rounded-card border border-line bg-surface-default p-6 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-heading-2">Input · FormField</h2>
          <FormField
            label="경험 제목"
            description="경험을 구분하는 이름입니다."
            required
          >
            <Input placeholder="제목을 입력하세요" />
          </FormField>
          <FormField
            label="이메일"
            description="이메일의 형식을 확인하세요."
            error="올바른 이메일을 입력하세요."
          >
            <Input type="email" defaultValue="invalid" size="compact" />
          </FormField>
          <FormField label="GitHub 사용자 ID" disabled>
            <Input defaultValue="zest-demo" />
          </FormField>
          <FormField label="공고 URL" id="preview-job-url">
            <Input type="url" placeholder="https://" />
          </FormField>
        </div>
        <div className="flex flex-col gap-4">
          <h2 className="text-heading-2">Textarea</h2>
          <FormField
            label="경험 설명"
            description="상황과 해결하려던 문제를 적어 주세요."
          >
            <Textarea placeholder="경험을 자세히 적어 주세요." />
          </FormField>
          <FormField label="검수할 내용" error="본문을 입력하세요.">
            <Textarea invalid rows={2} placeholder="오류 상태" />
          </FormField>
          <FormField label="작성된 답변" disabled>
            <Textarea defaultValue={'첫 번째 줄\n두 번째 줄'} rows={2} />
          </FormField>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 rounded-card border border-line bg-surface-default p-6 md:grid-cols-2">
        <div className="flex flex-col items-start gap-3">
          <h2 className="text-heading-2">Checkbox</h2>
          <Checkbox label="경험 미선택" />
          <Checkbox label="경험 선택됨" defaultChecked />
          <Checkbox label="비활성 미선택" disabled />
          <Checkbox label="비활성 선택됨" defaultChecked disabled />
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-heading-2">Badge · Spinner</h2>
          <div className="flex flex-wrap gap-2">
            <Badge>웹 접근성</Badge>
            <Badge variant="accent">검토 중</Badge>
            <Badge variant="growth">면접 진행 중</Badge>
            <Badge variant="success" icon={<Check />}>
              완료
            </Badge>
            <Badge variant="warning">확인 필요</Badge>
            <Badge variant="error">저장 실패</Badge>
            <Badge variant="growth" size="small">
              성장 중
            </Badge>
            <div className="w-40">
              <Badge>길이가긴태그이름의줄바꿈과오버플로검증</Badge>
            </div>
          </div>
          <div className="flex items-center gap-4 text-action-primary">
            <Spinner size="small" label="작은 로딩 표시" />
            <Spinner label="일반 로딩 표시" />
            <Spinner size="large" label="큰 로딩 표시" />
          </div>
        </div>
      </section>

      <InteractiveExamples />
      <ComplexExamples />
      <section className="space-y-4 rounded-card border border-line bg-surface-default p-6">
        <h2 className="text-heading-2">
          InlineFeedback · EmptyState · ErrorState
        </h2>
        <InlineFeedback
          title="안내"
          description="입력한 경험은 저장 전에 검토할 수 있어요."
        />
        <InlineFeedback
          variant="success"
          title="저장 완료"
          description="변경한 내용을 확인할 수 있어요."
        />
        <InlineFeedback
          variant="warning"
          title="다음 질문을 만들지 못했어요"
          description="이전 질문과 답변은 그대로 유지돼요."
          actions={
            <Button variant="tertiary" size="compact">
              재시도
            </Button>
          }
        />
        <InlineFeedback
          variant="error"
          title="필수 입력 항목을 확인해 주세요"
          description="입력 항목을 확인한 후 다시 시도하세요."
        />
        <EmptyState
          title="첫 지원을 준비해 볼까요?"
          description="관심 공고를 추가하면 지원 일정과 준비 자료를 관리할 수 있어요."
          actions={<Button>공고 탐색</Button>}
        />
        <ErrorState
          layout="compact"
          title="운영 정보를 불러오지 못했습니다"
          description="잠시 후 다시 조회해 주세요."
          actions={
            <Button variant="secondary" size="compact">
              다시 조회
            </Button>
          }
        />
      </section>
    </main>
  );
}
