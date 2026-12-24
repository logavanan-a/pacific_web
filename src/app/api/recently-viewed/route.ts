import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


function forwardHeaders(request: NextRequest): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;
  const sessionKey = request.headers.get("x-session-key");
  if (sessionKey) headers["X-Session-Key"] = sessionKey;
  return headers;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.toString();
  const url = `${API_BASE_URL}/recently-viewed/${query ? `?${query}` : ""}`;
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
    return NextResponse.json([], { status: 200 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.text();
    const response = await fetch(`${API_BASE_URL}/recently-viewed/`, {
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
    return NextResponse.json({ detail: "Unable to record view." }, { status: 503 });
  }
}
