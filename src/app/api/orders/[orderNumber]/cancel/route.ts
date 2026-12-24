import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function POST(
  request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const { orderNumber } = await context.params;
  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;

  let bodyText = "";
  try {
    bodyText = await request.text();
  } catch {
    bodyText = "";
  }
  if (bodyText) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/orders/${encodeURIComponent(orderNumber)}/cancel/`,
      {
        method: "POST",
        headers,
        body: bodyText || undefined,
      },
    );
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { detail: "Unable to cancel order right now." },
      { status: 503 },
    );
  }
}
