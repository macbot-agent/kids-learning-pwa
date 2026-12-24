const PENDING_ITEM_KEY = 'learning_app.pending_item_id';
let clearTimerId: number | null = null;

/** 로비에서 만든 문제를 바로 열 때, 활동 화면이 처음 선택할 문제 id를 넘긴다. */
export function setPendingItemId(itemId: string): void {
  if (clearTimerId !== null && typeof window !== 'undefined') {
    window.clearTimeout(clearTimerId);
    clearTimerId = null;
  }
  try {
    sessionStorage.setItem(PENDING_ITEM_KEY, itemId);
  } catch {
    // 저장 실패 시 기본 문제로 열린다
  }
}

/**
 * React StrictMode의 동기 2회 초기화에서도 값이 유지되도록
 * 제거를 다음 틱으로 지연해 안전하게 소비한다.
 */
export function consumePendingItemId(fallback: string): string {
  try {
    const itemId = sessionStorage.getItem(PENDING_ITEM_KEY);
    if (itemId !== null) {
      if (typeof window !== 'undefined') {
        if (clearTimerId !== null) window.clearTimeout(clearTimerId);
        clearTimerId = window.setTimeout(() => {
          try {
            sessionStorage.removeItem(PENDING_ITEM_KEY);
          } catch {
            // 무시
          }
          clearTimerId = null;
        }, 0);
      } else {
        sessionStorage.removeItem(PENDING_ITEM_KEY);
      }
      return itemId;
    }
    return fallback;
  } catch {
    return fallback;
  }
}
