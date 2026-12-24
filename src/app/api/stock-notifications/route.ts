import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";

function forwardHeaders(request: NextRequest): HeadersInit {
  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;
  return headers;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.toString();
  const url = `${API_BASE_URL}/stock-notifications/${query ? `?${query}` : ""}`;
  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: forwardHeaders(request),
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { detail: "Stock notification service is unavailable." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.text();
    const response = await fetch(`${API_BASE_URL}/stock-notifications/`, {
      method: "POST",
      headers: {
        ...forwardHeaders(request),
        "Content-Type": "application/json",
      },
      body: payload,
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { detail: "Unable to save stock notification right now." },
      { status: 503 },
    );
  }
}
