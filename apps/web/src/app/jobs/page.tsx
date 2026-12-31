'use client';

import { useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PageHeader } from '@/components/layout/page-header';
import { JobRoleCategorySchema } from '@zest/shared';
import { roles } from '../applications/new/job-draft';
import { PublicJobCards } from './public-job-cards';

const options = [
  { value: 'all', label: '전체 직군' },
  ...Object.entries(roles).map(([value, label]) => ({ value, label })),
];
export default function Page() {
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const role = JobRoleCategorySchema.safeParse(category);
  return (
    <div className="mx-auto max-w-6xl space-y-6 text-content-primary">
      <PageHeader
        title="채용 공고"
        description="모집 중인 공고를 마감일이 가까운 순서로 확인하세요."
      />
      <form
        className="flex flex-wrap items-center gap-2"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(
            String(new FormData(event.currentTarget).get('query') ?? '').trim(),
          );
        }}
      >
        <div className="w-full sm:w-40">
          <Select
            aria-label="직군"
            size="default"
            options={options}
            value={category}
            onValueChange={setCategory}
          />
        </div>
        <div className="min-w-0 flex-1">
          <Input
            ref={search}
            aria-label="회사명 또는 공고명"
            type="search"
            name="query"
            placeholder="회사명 또는 공고명"
            onChange={(event) => {
              if (!event.target.value) setQuery('');
            }}
          />
        </div>
        <Button type="submit" leadingIcon={<Search />}>
          검색
        </Button>
      </form>
      <PublicJobCards
        query={query}
        role={role.success ? role.data : undefined}
        limit={20}
        onReset={() => {
          setQuery('');
          setCategory('all');
          if (search.current) {
            search.current.value = '';
            search.current.focus();
          }
        }}
      />
    </div>
  );
}
