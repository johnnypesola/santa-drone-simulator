/** Finds an element of index.html. A missing one is a mistake in the page, so it stops the game at once. */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`index.html has no element with the id "${id}"`);
  }
  return element as T;
}

export function bySelector<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`index.html has no element that matches "${selector}"`);
  }
  return element;
}
