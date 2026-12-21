import { Sidebar, type SidebarProps } from './sidebar';

export type AdminSidebarProps = SidebarProps;

export function AdminSidebar(props: AdminSidebarProps) {
  return <Sidebar {...props} variant="admin" />;
}
