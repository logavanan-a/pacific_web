import { NextRequest, NextResponse } from "next/server";
import { API_BASE_URL } from "@/config/api";


async function lookupIndiaPost(pincode: string): Promise<{
  city?: string;
  state?: string;
  area?: string;
}> {
  if (!/^[1-9]\d{5}$/.test(pincode)) return {};
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
      cache: "force-cache",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return {};
    const data: unknown = await res.json();
    if (!Array.isArray(data) || !data[0] || typeof data[0] !== "object") return {};
    const first = data[0] as {
      Status?: string;
      PostOffice?: Array<{ Name?: string; District?: string; State?: string }>;
    };
    if (first.Status !== "Success" || !first.PostOffice?.length) return {};
    const office = first.PostOffice[0];
    return {
      city: (office.District ?? "").trim() || undefined,
      state: (office.State ?? "").trim() || undefined,
      area: (office.Name ?? "").trim() || undefined,
    };
  } catch {
    return {};
  }
}

export async function GET(request: NextRequest) {
  const pincode = (request.nextUrl.searchParams.get("pincode") ?? "").trim();
  try {
    const [response, postInfo] = await Promise.all([
      fetch(`${API_BASE_URL}/check-pincode/?pincode=${encodeURIComponent(pincode)}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),
      lookupIndiaPost(pincode),
    ]);

    const bodyText = await response.text();
    if (!response.ok) {
      return new NextResponse(bodyText, {
        status: response.status,
        headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
      });
    }

    try {
      const payload = JSON.parse(bodyText) as Record<string, unknown>;
      return NextResponse.json({
        ...payload,
        ...(postInfo.city ? { city: postInfo.city } : {}),
        ...(postInfo.state ? { state: postInfo.state } : {}),
        ...(postInfo.area ? { area: postInfo.area } : {}),
      });
    } catch {
      return new NextResponse(bodyText, {
        status: response.status,
        headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
      });
    }
  } catch {
    return NextResponse.json(
      { detail: "The delivery check service is unavailable." },
      { status: 503 },
    );
  }
}
