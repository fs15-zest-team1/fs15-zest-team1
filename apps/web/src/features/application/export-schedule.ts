import { getAccessToken, renewAccessToken } from '@/lib/session';

/** 확정 일정 하나를 .ics 파일로 내려받는다(03_API_CONTRACT 4.4). */
export async function downloadScheduleFile(
  scheduleId: string,
  signal?: AbortSignal,
): Promise<void> {
  const query = new URLSearchParams({ scheduleId });
  const send = (token: string | null) =>
    fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/schedules/export.ics?${query}`,
      {
        signal,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
    );

  const token = await getAccessToken();
  let response = await send(token);
  // 화면을 열어 둔 사이 Access Token이 만료되면 갱신해서 한 번만 다시 보낸다.
  if (response.status === 401 && token) {
    const renewed = await renewAccessToken(token);
    if (renewed) response = await send(renewed);
  }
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
