import { NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function GET() {
  try {
    const response = await fetch(`${API_BASE_URL}/store-policy/`, {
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
      { detail: "The store policy service is unavailable." },
      { status: 503 },
    );
  }
}
