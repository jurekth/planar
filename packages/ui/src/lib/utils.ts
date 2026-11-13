export { cn } from "cn";

/** Preserve Base UI's state-function styling contract in thin wrappers. */
export function stateClassName<State>(
  base: string,
  value?: string | ((state: State) => string | undefined),
) {
  return typeof value === "function"
    ? (state: State) => [base, value(state)].filter(Boolean).join(" ")
    : [base, value].filter(Boolean).join(" ");
}
