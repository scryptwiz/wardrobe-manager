import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/lib/auth/server";
import { isBackendConfigured } from "@/lib/env";

let protect: ReturnType<ReturnType<typeof getAuth>["middleware"]> | undefined;

export async function proxy(request: NextRequest) {
  if (!isBackendConfigured()) return NextResponse.redirect(new URL("/login", request.url));
  protect ??= getAuth().middleware({ loginUrl: "/login" });
  return protect(request);
}

export const config = {
  matcher: ["/onboarding/:path*", "/wardrobe/:path*", "/events/:path*", "/profile/:path*"],
};
