import { NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function GET(_request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  try {
    const response = await fetch(`${API_BASE_URL}/blogs/${encodeURIComponent(slug)}/`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ detail: "The content service is unavailable." }, { status: 503 });
  }
}
