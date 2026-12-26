/** Adds what the shared packages use and Android's engine lacks. */
import { randomUUID } from "expo-crypto";

globalThis.crypto ??= {} as Crypto;
globalThis.crypto.randomUUID ??= randomUUID as Crypto["randomUUID"];

if (!Array.prototype.toSorted)
  Object.defineProperty(Array.prototype, "toSorted", {
    value<T>(this: T[], compare?: (a: T, b: T) => number) {
      return [...this].sort(compare);
    },
  });
