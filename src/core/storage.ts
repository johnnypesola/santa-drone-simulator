// Settings live in the browser. It may refuse, in private windows for example, and then they last until the page closes.

export const loadSetting = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const saveSetting = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not saved, and the game goes on.
  }
};
