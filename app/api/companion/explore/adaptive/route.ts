// Legacy unsigned lesson and free-form checkpoint Help are retired. Explore opens approved lessons through its main route.
export function GET() {
  return Response.json({ code: "unavailable" }, { status: 410, headers: { "Cache-Control": "no-store" } });
}
export const POST = GET;
