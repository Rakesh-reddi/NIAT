import { NextResponse, type NextRequest } from "next/server";
import { publicRegistrationSchema } from "@/features/registrations/validation";
import { notifyN8nWebhookNonBlocking } from "@/lib/automation/n8n-trigger";
import { getAuthenticatedActor } from "@/lib/auth/session";
import { demoConfirmationKey, getConfirmationInbox, inboxFingerprint } from "@/lib/automation/demo-confirmation";
import { getDataStore } from "@/lib/db";
import {
  DEMO_SESSION_COOKIE,
  getDemoSessionIdFromCookies,
  signDemoSessionId,
} from "@/lib/demo/session";
import {
  isDemoMode,
  isPublicDemoEnabled,
  resolvePublicAppUrl,
} from "@/lib/env";
import {
  generatePrivateAccessToken,
  generateReferralCode,
} from "@/lib/security/crypto";
import { checkRateLimit } from "@/lib/security/rate-limit";

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  return `reg:${ip}`;
}

export async function POST(request: NextRequest) {
  const rate = checkRateLimit(getClientKey(request), 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "RATE_LIMITED",
        message: "Too many registration attempts. Please try again shortly.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, errorCode: "INVALID_JSON", message: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const parsed = publicRegistrationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "VALIDATION_ERROR",
        message:
          parsed.error.issues[0]?.message ?? "Invalid registration data.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const store = getDataStore();
    const data = parsed.data;
    const campaign = await store.getCampaignBySlug(data.campaignSlug);
    let confirmationInbox: string | null = null;
    if (data.authorizeDemoConfirmation) {
      const actor = await getAuthenticatedActor();
      if (actor?.role !== "admin") {
        return NextResponse.json({ ok: false, message: "Admin authorization is required for a confirmation email." }, { status: 403 });
      }
      confirmationInbox = getConfirmationInbox();
      if (!confirmationInbox || campaign?.mode !== "demo" || !isDemoMode() || !isPublicDemoEnabled() ||
          !data.email.toLowerCase().endsWith("@example.com") || !data.workshopCommunicationPermission) {
        return NextResponse.json({ ok: false, message: "Enable test inbox mode and use fictional @example.com details with workshop communication allowed." }, { status: 400 });
      }
    }

    let activeDemoSessionId: string | null = null;
    let shouldSetDemoCookie = false;

    if (
      campaign &&
      campaign.mode === "demo" &&
      isDemoMode() &&
      isPublicDemoEnabled()
    ) {
      const existingDemoId = await getDemoSessionIdFromCookies();
      const existingSession = existingDemoId
        ? await store.getDemoSession(existingDemoId)
        : null;

      if (existingSession?.campaignId === campaign.id) {
        activeDemoSessionId = existingSession.id;
      } else {
        const created = await store.createDemoSession(campaign.id);
        activeDemoSessionId = created.id;
        shouldSetDemoCookie = true;
      }
    }

    const result = await store.registerStudent({
      campaignSlug: data.campaignSlug,
      name: data.name,
      email: data.email,
      collegeId: data.collegeId,
      branch: data.branch,
      academicYear: data.academicYear,
      graduationYear: data.graduationYear ?? null,
      rollNumber: data.rollNumber ?? null,
      marketingPermission: data.marketingPermission,
      workshopCommunicationPermission: data.workshopCommunicationPermission,
      trackingCode: data.trackingCode ?? null,
      utmMetadata: data.utmMetadata ?? {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
      demoSessionId: activeDemoSessionId,
    });

    if (!result.ok) {
      const status =
        result.errorCode === "CAMPAIGN_NOT_FOUND" ||
        result.errorCode === "COLLEGE_NOT_FOUND"
          ? 404
          : result.errorCode === "DUPLICATE_REGISTRATION"
            ? 409
            : 400;
      const errRes = NextResponse.json(
        {
          ok: false,
          errorCode: result.errorCode,
          message: result.message,
        },
        { status }
      );
      if (shouldSetDemoCookie && activeDemoSessionId) {
        errRes.cookies.set(
          DEMO_SESSION_COOKIE,
          signDemoSessionId(activeDemoSessionId),
          {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24,
            secure: process.env.NODE_ENV === "production",
          }
        );
      }
      return errRes;
    }

    // Keep reviewer registrations isolated. The separately authorized job contains no student contact details.
    let confirmationQueued = false;
    let workerOutboxId = result.outboxId;
    if (confirmationInbox && activeDemoSessionId) {
      const event = await store.enqueueOutboxEvent({
        eventType: "registration_confirmation",
        campaignId: result.campaignId,
        entityId: result.registrationId,
        idempotencyKey: demoConfirmationKey + inboxFingerprint(result.campaignId + ":" + data.email),
        isSimulated: true,
        payload: {
          campaign_slug: result.campaignSlug,
          campaign_name: result.campaignName,
          referral_code: result.referralCode,
          inbox_fingerprint: inboxFingerprint(confirmationInbox),
        },
      }).catch(() => null);
      if (event?.entity_id === result.registrationId) {
        confirmationQueued = true;
        workerOutboxId = event.id;
      }
    }
    const emailMode = process.env.EMAIL_DELIVERY_MODE?.trim() || "disabled";
    let n8nNotified = false;
    if (confirmationQueued || (!activeDemoSessionId && emailMode === "draft")) {
      const n8nStatus = await notifyN8nWebhookNonBlocking({
        eventType: "registration_confirmation",
        outboxId: workerOutboxId,
        campaignId: result.campaignId,
      });
      n8nNotified = n8nStatus.triggered;
    }

    const appUrl = resolvePublicAppUrl(request.headers);

    const res = NextResponse.json(
      {
        ok: true,
        registration: {
          id: result.registrationId,
          campaignName: result.campaignName,
          campaignSlug: result.campaignSlug,
          workshopAt: result.workshopAt,
          referralCode: result.referralCode,
          referralAccessToken: result.referralAccessToken,
          referralUrl: `${appUrl}/workshops/${result.campaignSlug}?code=${result.referralCode}`,
          source: result.source,
          demoIsolated: Boolean(activeDemoSessionId),
          confirmationQueued,
        },
        automationQueued: true,
        n8nNotified,
      },
      { status: 201 }
    );

    if (shouldSetDemoCookie && activeDemoSessionId) {
      res.cookies.set(
        DEMO_SESSION_COOKIE,
        signDemoSessionId(activeDemoSessionId),
        {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24,
          secure: process.env.NODE_ENV === "production",
        }
      );
    }

    return res;
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "SERVER_ERROR",
        message:
          err instanceof Error
            ? err.message
            : "Unable to complete registration.",
      },
      { status: 500 }
    );
  }
}
