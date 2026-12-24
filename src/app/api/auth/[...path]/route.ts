// Every /api/auth/... request (sign in, sign up, session, sign out) is
// handled by Neon Auth.
import { auth } from "@/lib/auth/server";

export const { GET, POST, PUT, DELETE, PATCH } = auth.handler();
