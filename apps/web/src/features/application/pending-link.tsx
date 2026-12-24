/** 아직 화면이 없는 이동. 링크 대신 상태를 글로 알린다. */
export function PendingLink({ children }: { children: string }) {
  return (
    <span className="text-body-small text-content-secondary">
      {children} (준비 중)
    </span>
  );
}
