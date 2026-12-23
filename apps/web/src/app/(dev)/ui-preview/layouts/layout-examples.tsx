import {
  BriefcaseBusiness,
  CalendarDays,
  FileText,
  Folder,
  Inbox,
  MessageCircle,
  Plus,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/app-shell';
import { PublicHeader } from '@/components/layout/public-header';
import { MemberSidebar } from '@/components/layout/member-sidebar';
import { MemberShell } from '@/components/layout/member-shell';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import { SidebarAccount } from '@/components/layout/sidebar-account';
import { Breadcrumb } from '@/components/layout/breadcrumb';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Drawer } from '@/components/ui/drawer';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InlineFeedback } from '@/components/ui/inline-feedback';

const preview = '/ui-preview/layouts';
const memberItems = [
  {
    id: 'jobs',
    label: '채용 공고',
    href: `${preview}?variant=member&active=jobs`,
    icon: <BriefcaseBusiness />,
  },
  {
    id: 'experience',
    label: '내 경험',
    href: `${preview}?variant=member&active=experience`,
    icon: <Star />,
  },
  {
    id: 'applications',
    label: '지원함',
    href: `${preview}?variant=member`,
    icon: <Inbox />,
  },
  {
    id: 'schedule',
    label: '내 일정',
    href: `${preview}?variant=member&active=schedule`,
    icon: <CalendarDays />,
  },
  {
    id: 'interview',
    label: '모의 면접',
    href: `${preview}?variant=member&active=interview`,
    icon: <MessageCircle />,
  },
];
const adminItems = [
  {
    id: 'tags',
    label: '표준 역량 태그',
    href: `${preview}?variant=admin`,
    icon: <Folder />,
  },
  {
    id: 'ai',
    label: 'AI 운영',
    href: `${preview}?variant=admin&active=ai`,
    icon: <FileText />,
  },
];

function BackToPreview() {
  return (
    <Link href="/ui-preview" className="text-label underline">
      UI 검증 목록
    </Link>
  );
}

function SampleContent({
  jobs = false,
  detail = false,
}: {
  jobs?: boolean;
  detail?: boolean;
}) {
  return (
    <div className="space-y-[22px]">
      <PageHeader
        title={jobs ? '채용 공고' : detail ? '프론트엔드 개발자' : '지원함'}
        leading={
          detail ? (
            <span
              aria-hidden="true"
              className="flex size-14 items-center justify-center rounded-control bg-brand-subtle text-brand-subtle-foreground"
            >
              모
            </span>
          ) : undefined
        }
        meta={
          detail ? (
            <>
              <span>모노랩</span>
              <Badge variant="growth" size="small">
                면접 진행
              </Badge>
            </>
          ) : undefined
        }
        descriptionSize={jobs || detail ? 'small' : 'default'}
        description={
          jobs
            ? '관심 있는 기업의 채용 공고를 확인해 보세요.'
            : detail
              ? '개인 공고 · 정규직 · 서울'
              : '지원 현황과 준비 자료를 한곳에서 관리하세요.'
        }
        actions={
          <>
            <BackToPreview />
            {!jobs && (
              <Dialog
                trigger={
                  <Button
                    variant={detail ? 'secondary' : 'primary'}
                    leadingIcon={detail ? undefined : <Plus />}
                  >
                    {detail ? '상태 변경' : '공고 등록'}
                  </Button>
                }
                title={detail ? '상태 변경' : '공고 등록'}
                description="공통 레이아웃 내 모달 동작 확인"
              >
                <FormField label="공고 URL">
                  <Input placeholder="https://" />
                </FormField>
              </Dialog>
            )}
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="accent">전체</Badge>
        <Badge>진행 중</Badge>
        <Badge variant="growth">완료</Badge>
      </div>
      {Array.from({ length: 12 }, (_, index) => (
        <article
          key={index}
          className="min-w-0 space-y-3 rounded-card border border-line p-5"
        >
          <h2 className="text-heading-3">{index + 1}. 프론트엔드 개발자</h2>
          <p className="text-body-small text-content-secondary">
            사용자 경험을 개선하는 웹 서비스 개발
          </p>
          {!jobs && index === 0 && (
            <Link
              className="text-label underline"
              href={`${preview}?variant=member&detail=1`}
            >
              상세 보기
            </Link>
          )}
          {index === 4 && (
            <p className="break-all text-body-small">
              {'긴콘텐츠오버플로검증'.repeat(35)}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

export async function LayoutExamples({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { variant, active, detail } = await searchParams;

  if (variant === 'admin') {
    const activeItem =
      adminItems.find((item) => item.id === active) ?? adminItems[0]!;
    return (
      <AppShell
        variant="admin"
        sidebar={
          <AdminSidebar
            brandHref="/ui-preview"
            items={adminItems}
            activeItemId={activeItem.id}
            account={
              <Drawer
                trigger={
                  <SidebarAccount
                    variant="admin"
                    name="운영 관리자"
                    caption="관리자 계정"
                  />
                }
                title="관리자 계정"
                description="계정 영역 동작 검증"
              />
            }
          />
        }
        breadcrumb={
          <Breadcrumb
            ancestors={[
              { label: '관리자 운영', href: `${preview}?variant=admin` },
            ]}
            current={activeItem.label}
          />
        }
      >
        <div className="space-y-[22px]">
          <PageHeader
            title={activeItem.label}
            description="운영 데이터를 조회하고 관리합니다."
            descriptionSize="small"
            actions={
              <>
                <BackToPreview />
                <Button leadingIcon={<Plus />}>추가</Button>
              </>
            }
          />
          <InlineFeedback
            title="조회 완료"
            variant="success"
            description="검증용 운영 데이터를 표시합니다."
          />
        </div>
      </AppShell>
    );
  }

  if (variant === 'member-shell') {
    return (
      <MemberShell
        activeItemId="calendar"
        account={<SidebarAccount name="서지안" caption="내 계정" />}
      >
        <PageHeader
          title="회원 셸"
          description="서비스 메뉴 구성 확인"
          actions={<BackToPreview />}
        />
      </MemberShell>
    );
  }

  if (variant === 'member') {
    const activeItem =
      memberItems.find((item) => item.id === active) ?? memberItems[2]!;
    return (
      <AppShell
        variant="member"
        sidebar={
          <MemberSidebar
            brandHref="/ui-preview"
            items={memberItems}
            activeItemId={activeItem.id}
            account={
              <Drawer
                trigger={<SidebarAccount name="서지안" caption="내 계정" />}
                title="내 계정"
                description="계정 Drawer와 Sidebar의 조합 검증"
              >
                <FormField label="이름">
                  <Input defaultValue="서지안" />
                </FormField>
              </Drawer>
            }
          />
        }
        breadcrumb={
          detail === '1' ? (
            <Breadcrumb
              ancestors={[
                { label: '지원함', href: `${preview}?variant=member` },
              ]}
              current="모노랩"
            />
          ) : undefined
        }
      >
        {activeItem.id === 'jobs' || activeItem.id === 'applications' ? (
          <SampleContent
            jobs={activeItem.id === 'jobs'}
            detail={detail === '1'}
          />
        ) : (
          <PageHeader
            title={activeItem.label}
            description="활성 메뉴 전달 및 내비게이션 표시 검증"
            actions={<BackToPreview />}
          />
        )}
      </AppShell>
    );
  }

  return (
    <AppShell
      variant="public"
      header={
        <PublicHeader
          brandHref="/ui-preview"
          items={[
            {
              id: 'jobs',
              label: '채용 공고',
              href: `${preview}?variant=public`,
            },
          ]}
          activeItemId="jobs"
          auth={{
            status: 'guest',
            action: (
              <Dialog
                trigger={
                  <Button variant="secondary" className="w-20">
                    로그인
                  </Button>
                }
                title="로그인"
                description="공개 헤더의 외부 행동 조합 검증"
              />
            ),
          }}
        />
      }
    >
      <SampleContent jobs />
    </AppShell>
  );
}
