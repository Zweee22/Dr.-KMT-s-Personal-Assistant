import { NextResponse, type NextRequest } from "next/server";
import { isSameOriginCompanionRequest } from "@/lib/companion-request-origin";
import { logoutCompanion } from "@/lib/companion-logout";

export async function POST(request: NextRequest) {
  if (!isSameOriginCompanionRequest(request)) {
    return NextResponse.json({ error: "Could not log out. Please try again." }, {
      status: 403, headers: { "Cache-Control": "no-store" },
    });
  }
  // No request body or identifier is used as release authority.
  return logoutCompanion(request);
}
