/**
 * The workspace scrolls inside `.page-content` on web and iPad (see fit.css), not the window.
 * Keep navigation and the guided tour scrolling the element that actually moves.
 */
export function workspaceScroller(scope?: Element | null): HTMLElement | null {
  const owner = scope ?? document.querySelector('.page-content');
  return owner?.closest<HTMLElement>('.page-content') ?? null;
}

/** Back to the top of a freshly opened page. */
export function scrollWorkspaceToTop() {
  workspaceScroller()?.scrollTo({ top: 0, behavior: 'instant' });
  window.scrollTo({ top: 0 });
}

/** Scroll a tour target into view inside the workspace, or the window when it still scrolls. */
export function revealInWorkspace(
  target: HTMLElement,
  offsetTop: number,
  behavior: ScrollBehavior = 'instant',
) {
  const scroller = workspaceScroller(target);
  if (scroller) {
    scroller.scrollTo({ top: Math.max(0, offsetTop), behavior });
    return;
  }
  window.scrollTo({ top: Math.max(0, offsetTop), behavior });
}
