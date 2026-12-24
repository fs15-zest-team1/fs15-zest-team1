/** 확인 창의 회사·직무 줄과 안내. 같은 내용을 AlertDialog의 description에도 넘긴다. */
export function ConfirmBody({
  subtitle,
  message,
}: {
  subtitle: string;
  message: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="space-y-4 text-body-small text-content-secondary"
    >
      <p>{subtitle}</p>
      <p>{message}</p>
    </div>
  );
}
