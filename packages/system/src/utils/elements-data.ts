type ElementData = { id: string; type?: string; data?: unknown };

/**
 * Collects the `id`, `type` and `data` of the elements (nodes or edges) with the given ids.
 * Used by `useNodesData` and `useEdgesData`.
 *
 * @internal
 * @param ids - A single id or an array of ids. A missing id is treated like a single id that can't be found.
 * @param getElement - Returns the element with the given id, if there is one
 * @returns For an array of ids, an array with an entry for every element that was found.
 * Otherwise the entry for the element, or `null` if it doesn't exist.
 */
export function getElementsData<ElementType extends ElementData>(
  ids: string | string[] | null | undefined,
  getElement: (id: string) => ElementType | undefined
): Pick<ElementType, 'id' | 'type' | 'data'> | Pick<ElementType, 'id' | 'type' | 'data'>[] | null {
  const isArrayOfIds = Array.isArray(ids);
  const data: Pick<ElementType, 'id' | 'type' | 'data'>[] = [];

  for (const id of isArrayOfIds ? ids : ids != null ? [ids] : []) {
    const element = getElement(id);

    if (element) {
      data.push({ id: element.id, type: element.type, data: element.data });
    }
  }

  return isArrayOfIds ? data : (data[0] ?? null);
}

/**
 * Compares the `id`, `type` and `data` of one or multiple elements (nodes or edges).
 *
 * @internal
 */
export function shallowElementData(
  a: ElementData | ElementData[] | null,
  b: ElementData | ElementData[] | null
): boolean {
  if (a === null || b === null) {
    return false;
  }

  const _a = Array.isArray(a) ? a : [a];
  const _b = Array.isArray(b) ? b : [b];

  if (_a.length !== _b.length) {
    return false;
  }

  for (let i = 0; i < _a.length; i++) {
    if (_a[i].id !== _b[i].id || _a[i].type !== _b[i].type || !Object.is(_a[i].data, _b[i].data)) {
      return false;
    }
  }

  return true;
}

/**
 * @deprecated Use `shallowElementData` instead.
 */
export const shallowNodeData = shallowElementData;
