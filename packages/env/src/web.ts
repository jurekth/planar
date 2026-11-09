import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  clientPrefix: "VITE_",
  client: {
    VITE_SERVER_URL: z
      .url()
      .refine((value) => {
        const url = new URL(value);
        return (
          ["http:", "https:"].includes(url.protocol) && url.origin === value
        );
      }, "Use an HTTP(S) origin without a path or trailing slash")
      .optional(),
  },
  runtimeEnv: import.meta.env,
  emptyStringAsUndefined: true,
});
