import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getConfirmationInbox } from "@/lib/automation/demo-confirmation";
import { getDataStore } from "@/lib/db";

const schema = z.object({ id: z.uuid(), claimToken: z.string().min(8).max(128) });

export async function POST(request: NextRequest) {
  const auth = verifyInternalAutomationRequest(request.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid reservation." }, { status: 400 });

  const recipient = getConfirmationInbox();
  if (!recipient) return NextResponse.json({ error: "Test inbox delivery is disabled." }, { status: 409 });
  try {
    const { id, claimToken } = input.data;
    const reserved = await getDataStore().reserveDemoConfirmation(id, claimToken, recipient);
    if (!reserved) return NextResponse.json({ error: "This send could not be reserved." }, { status: 409 });
    return NextResponse.json({ recipient });
  } catch {
    return NextResponse.json({ error: "Could not reserve the Gmail send." }, { status: 500 });
  }
}
