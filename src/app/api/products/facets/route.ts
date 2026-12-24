import { NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


export async function GET(request: Request) {
  const query = new URL(request.url).search;
  try {
    const response = await fetch(`${API_BASE_URL}/products/facets/${query}`, {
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
      {
        brands: [],
        genders: [],
        colors: [],
        sizes: [],
        fits: [],
        patterns: [],
        materials: [],
        occasions: [],
        sleeves: [],
      },
      { status: 200 },
    );
  }
}
