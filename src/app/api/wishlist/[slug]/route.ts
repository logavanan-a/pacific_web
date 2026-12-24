import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;
  const sessionKey = request.headers.get("x-session-key");
  if (sessionKey) headers["X-Session-Key"] = sessionKey;

  try {
    const response = await fetch(
      `${API_BASE_URL}/wishlist/${encodeURIComponent(slug)}/`,
      {
        method: "DELETE",
        headers,
      },
    );
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ detail: "Unable to remove item." }, { status: 503 });
  }
}
