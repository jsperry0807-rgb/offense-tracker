/** Auth.js catch-all route handlers (sign-in, callback, session, sign-out). */
import { handlers } from "@/auth";

/** Re-export Auth.js GET/POST handlers for the catch-all route. */
export const { GET, POST } = handlers;
