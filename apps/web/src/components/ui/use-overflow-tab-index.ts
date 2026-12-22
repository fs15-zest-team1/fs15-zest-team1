import { useCallback, useState } from 'react';

/** Makes a scroll area keyboard-focusable only while its content overflows. */
export function useOverflowTabIndex() {
  const [overflowing, setOverflowing] = useState(false);

  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    // Ignore 1px differences caused by rounding at fractional zoom levels.
    const update = () =>
      setOverflowing(element.scrollHeight > element.clientHeight + 1);
    const resize = new ResizeObserver(update);
    // At max-height the element keeps its size, so its content is observed too.
    const observe = () => {
      [element, ...element.children].forEach((item) => resize.observe(item));
      update();
    };
    const mutation = new MutationObserver(observe);
    const content = { childList: true, characterData: true, subtree: true };
    mutation.observe(element, content);
    observe();
    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, []);

  return { ref, tabIndex: overflowing ? 0 : undefined };
}
