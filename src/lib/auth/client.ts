"use client";

// Browser side of Neon Auth. It talks to our own /api/auth route, which
// forwards to Neon; the browser never sees a database or a secret.
import { createAuthClient } from "@neon/auth/next";

export const authClient = createAuthClient();
