const PENDING_ITEM_KEY = 'learning_app.pending_item_id';

/** 로비에서 만든 문제를 바로 열 때, 활동 화면이 처음 선택할 문제 id를 넘긴다. */
export function setPendingItemId(itemId: string): void {
  try {
    sessionStorage.setItem(PENDING_ITEM_KEY, itemId);
  } catch {
    // 저장 실패 시 기본 문제로 열린다
  }
}

export function consumePendingItemId(fallback: string): string {
  try {
    const itemId = sessionStorage.getItem(PENDING_ITEM_KEY);
    sessionStorage.removeItem(PENDING_ITEM_KEY);
    return itemId ?? fallback;
  } catch {
    return fallback;
  }
}
