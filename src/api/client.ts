import createClient from "openapi-fetch";
import type { paths } from "./schema";

// Authentication is injected by the Vite dev proxy, never by browser code.
export const api = createClient<paths>({ baseUrl: "/api/v1" });
