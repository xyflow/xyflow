/** Match the originating element and its composed ancestors, including open shadow roots. */
export function hasEventSelector(event: Event, selector: string, boundary?: Element): boolean {
  const path = event.composedPath?.();
  if (path?.length) {
    // A flow mounted in a shadow root must not inherit markers outside that root.
    const stop = boundary ?? (event.target as Partial<Node> | null)?.getRootNode?.();
    for (const target of path) {
      if ((target as Partial<Element>).matches?.(selector)) return true;
      if (target === stop) return false;
    }

    return false;
  }

  let current = event.target as Partial<Element> | null | undefined;
  while (current) {
    if (current.matches?.(selector)) return true;
    if (current === boundary) return false;
    current = current.parentElement;
  }

  return false;
}
