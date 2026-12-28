/**
 * 확정 일정 하나를 .ics 파일로 내려받는다(03_API_CONTRACT 4.4).
 * 인증 헤더는 로그인 연동 때 GraphQL 요청과 함께 붙인다.
 */
export async function downloadScheduleFile(
  scheduleId: string,
  signal?: AbortSignal,
): Promise<void> {
  const query = new URLSearchParams({ scheduleId });
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/schedules/export.ics?${query}`,
    { signal },
  );
  if (!response.ok) throw new Error(`export failed: ${response.status}`);

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'zest-schedules.ics';
  document.body.append(link);
  link.click();
  link.remove();
  // 바로 해제하면 일부 브라우저에서 저장이 취소된다.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
