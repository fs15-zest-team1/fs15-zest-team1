// 지원 건 상세 확인 창 시안 수치. 공용 Dialog·AlertDialog 기본값은 두고 이 화면에서만 덮어쓴다.
const panel = 'w-[500px] border-line [&>footer>button]:w-36';

/** 입력 창: 제목 영역 아래 구분선. */
export const inputDialogClasses = `${panel} [&>header]:border-b [&>header]:border-line [&>header]:pb-4 [&_header>div]:space-y-1 [&_header>div]:py-0 [&>header>button]:mt-0`;

// 설명은 보조 기술에만 읽히고, 화면에는 본문(ConfirmBody)을 시안 간격으로 그린다.
export const confirmDialogClasses = `${panel} gap-4 p-6 [&>header]:space-y-0 [&>header>p]:sr-only`;

/** 창을 연 사이 지원 건이 종료됐는데 서버 사유가 없을 때 쓴다. */
export const CLOSED_WHILE_OPEN = '종료된 지원 건이라 저장할 수 없어요.';
