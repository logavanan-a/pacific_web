import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


function forwardHeaders(request: NextRequest): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;
  return headers;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    const response = await fetch(
      `${API_BASE_URL}/products/${encodeURIComponent(id)}/questions/`,
      { cache: "no-store", headers: forwardHeaders(request) },
    );
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ question_count: 0, questions: [] }, { status: 200 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    const payload = await request.text();
    const response = await fetch(
      `${API_BASE_URL}/products/${encodeURIComponent(id)}/questions/`,
      {
        method: "POST",
        headers: { ...forwardHeaders(request), "Content-Type": "application/json" },
        body: payload,
      },
    );
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ detail: "Unable to submit question right now." }, { status: 503 });
  }
}
