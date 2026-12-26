import { z } from "zod";

const signIn = z.object({
  /** Asked for only with a new account. */
  name: z.string(),
  email: z.email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(128, "Use no more than 128 characters"),
});
export type Credentials = z.infer<typeof signIn>;
/** What the forms to sign in and to create an account accept. */
export const credentials = {
  signin: signIn,
  signup: signIn.extend({
    name: z.string().trim().min(2, "Use at least 2 characters"),
  }),
};
