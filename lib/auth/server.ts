import { createNeonAuth } from "@neon/auth/next/server";
import { env } from "@/lib/env";

let instance: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  instance ??= createNeonAuth({
    baseUrl: env("NEON_AUTH_BASE_URL"),
    cookies: { secret: env("NEON_AUTH_COOKIE_SECRET") },
  });
  return instance;
}
