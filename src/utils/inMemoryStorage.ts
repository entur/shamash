// A Storage implementation that never persists. Used for GraphiQL so a URL
// deep-link (query/variables/operationName) is always authoritative and is never
// overridden by a previous session's saved editor state. GraphiQL still saves
// its settings (theme, density, font size) to localStorage.
export function createInMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}
