import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;

  try {
    const response = await fetch(`${API_BASE_URL}/addresses/${encodeURIComponent(id)}/`, {
      method: "DELETE",
      headers,
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { detail: "Unable to delete address right now." },
      { status: 503 },
    );
  }
}
