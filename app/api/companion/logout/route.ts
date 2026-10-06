import { NextResponse, type NextRequest } from "next/server";
import { logoutCompanion } from "@/lib/companion-logout";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Could not log out. Please try again." }, {
      status: 403, headers: { "Cache-Control": "no-store" },
    });
  }
  // No request body or identifier is used as release authority.
  return logoutCompanion(request);
}
