import { NextResponse, type NextRequest } from "next/server";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getDataStore } from "@/lib/db";

export async function POST(request: NextRequest) {
  const auth = verifyInternalAutomationRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const store = getDataStore();
    const remindersQueued = await store.generateWorkshopReminders();
    return NextResponse.json({ ok: true, remindersQueued });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate reminders.",
      },
      { status: 500 }
    );
  }
}
