import { ArrowRight, Check, Plus, Search, X } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-field';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { InteractiveExamples } from './interactive-examples';

export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-content-gutter py-8">
      <h1 className="text-page-title">기본 공통 UI 검증</h1>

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
          </div>
          <div className="flex items-center gap-4 text-action-primary">
            <Spinner size="small" label="작은 로딩 표시" />
            <Spinner label="일반 로딩 표시" />
            <Spinner size="large" label="큰 로딩 표시" />
          </div>
        </div>
      </section>

      <InteractiveExamples />
    </main>
  );
}
