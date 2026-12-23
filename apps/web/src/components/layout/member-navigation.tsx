import {
  BriefcaseBusiness,
  CalendarDays,
  Inbox,
  MessageCircle,
  Star,
} from 'lucide-react';
import type { NavigationItem } from './navigation';

// 회원 사이드바 메뉴 (docs/06_UI_FLOW.md 1장). P2 커뮤니티는 도입 시 추가한다.
export const memberNavigationItems = [
  {
    id: 'jobs',
    label: '채용 공고',
    href: '/jobs',
    icon: <BriefcaseBusiness />,
  },
  {
    id: 'experiences',
    label: '내 경험',
    href: '/experiences',
    icon: <Star />,
  },
  {
    id: 'applications',
    label: '지원함',
    href: '/applications',
    icon: <Inbox />,
  },
  {
    id: 'calendar',
    label: '내 일정',
    href: '/calendar',
    icon: <CalendarDays />,
  },
  {
    id: 'interviews',
    label: '모의 면접',
    href: '/interviews',
    icon: <MessageCircle />,
  },
] as const satisfies readonly NavigationItem[];

export type MemberNavigationId = (typeof memberNavigationItems)[number]['id'];
