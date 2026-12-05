import { NextResponse, type NextRequest } from "next/server";
import { getDataStore } from "@/lib/db";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  if (token.length < 12) {
    return NextResponse.json(
      { error: "Invalid referral access token." },
      { status: 400 }
    );
  }
  try {
    const store = getDataStore();
    const status = await store.getReferralStatusByToken(token);
    if (!status) {
      return NextResponse.json(
        { error: "Referral summary not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(status);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lookup failed." },
      { status: 500 }
    );
  }
}
