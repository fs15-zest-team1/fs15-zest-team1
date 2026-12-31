import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { PublicJobCards } from './public-job-cards';

export function PublicJobPreview({ limit = 3 }: { limit?: number }) {
  return (
    <section aria-label="채용 공고 미리보기" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-heading-2 text-content-primary">모집 중인 공고</h2>
        <Link
          href="/jobs"
          className="inline-flex min-h-control-hit items-center gap-1 text-label text-action-primary hover:underline"
        >
          공고 전체 보기
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      </div>
      <PublicJobCards preview limit={limit} />
    </section>
  );
}
