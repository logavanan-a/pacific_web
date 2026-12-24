import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.text();
    const response = await fetch(`${API_BASE_URL}/coupons/apply/`, {
      method: "POST",
      headers: {
        Accept: "application/json",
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
      { detail: "Unable to apply coupon right now." },
      { status: 503 },
    );
  }
}
