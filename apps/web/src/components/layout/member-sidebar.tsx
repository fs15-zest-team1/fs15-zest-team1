import { Sidebar, type SidebarProps } from './sidebar';

export type MemberSidebarProps = SidebarProps;

export function MemberSidebar(props: MemberSidebarProps) {
  return <Sidebar {...props} variant="member" />;
}
