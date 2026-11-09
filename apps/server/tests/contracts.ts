import type { ContractRouterClient } from "@orpc/contract";
import type { appContract } from "@newfront/api";
import type { AppRouterClient } from "../src/implement";

// Both assignments must compile: the server cannot add or omit contract methods.
export function contractCompatibility(
  client: AppRouterClient,
): ContractRouterClient<typeof appContract> {
  return client;
}
export function implementationCompatibility(
  client: ContractRouterClient<typeof appContract>,
): AppRouterClient {
  return client;
}
