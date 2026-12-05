import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getDataStore } from "@/lib/db";

const completeSchema = z.object({
  id: z.string().uuid(),
  claimToken: z.string().min(8),
  providerReference: z.string().max(200).nullable().optional(),
  deliveryStatus: z.enum(["drafted", "sent", "completed"]).optional(),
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

  const parsed = completeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid completion payload." },
      { status: 400 }
    );
  }

  try {
    const store = getDataStore();
    const updated = await store.completeOutboxEvent(parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Outbox event not found or claimToken mismatch." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: true, event: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Completion update failed." },
      { status: 500 }
    );
  }
}
