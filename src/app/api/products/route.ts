import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function GET(request: NextRequest) {
  const upstreamUrl = new URL(`${API_BASE_URL}/products/`);
  request.nextUrl.searchParams.forEach((value, key) => {
    upstreamUrl.searchParams.set(key, value);
  });

  try {
    const response = await fetch(upstreamUrl, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { detail: "The products service is unavailable." },
      { status: 503 },
    );
  }
}
