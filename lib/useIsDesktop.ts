'use client';

import { useEffect, useState } from 'react';

/**
 * Drives the one layout fork in this app: the detail panel is a bottom
 * sheet you drag on a phone, and a left sidebar you don't drag on a
 * desktop. Same breakpoint the CSS uses for `.sheet-desktop`, so the two
 * never disagree about which mode is active.
 */
export function useIsDesktop(breakpointPx = 900): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${breakpointPx}px)`);
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [breakpointPx]);

  return isDesktop;
}
