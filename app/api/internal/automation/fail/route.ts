import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getDataStore } from "@/lib/db";

const failSchema = z.object({
  id: z.string().uuid(),
  claimToken: z.string().min(8),
  error: z.string().min(1).max(1000),
  needsReview: z.boolean().default(false),
});

export async function POST(request: NextRequest) {
  const auth = verifyInternalAutomationRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = failSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid failure payload." },
      { status: 400 }
    );
  }

  try {
    const store = getDataStore();
    const updated = await store.failOutboxEvent(parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Outbox event not found or claimToken mismatch." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: true, event: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failure update failed." },
      { status: 500 }
    );
  }
}
