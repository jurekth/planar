import { useSearch } from "@tanstack/react-router";
/** Single switch. Real API-backed screens never substitute these fixtures. */
export function useMockMode() {
  const search = useSearch({ strict: false });
  return search.mock === 1;
}
