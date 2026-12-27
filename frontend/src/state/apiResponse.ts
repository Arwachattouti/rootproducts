/** Normalize API responses that may be returned directly or inside `{ data }`. */
export const unwrapItem = <T,>(response: T | { data: T | null }): T | null => {
  if (response !== null && typeof response === 'object' && 'data' in response) {
    return (response as { data: T | null }).data;
  }
  return (response as T | null) ?? null;
};
