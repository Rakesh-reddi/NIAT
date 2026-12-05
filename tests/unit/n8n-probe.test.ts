import { afterEach, describe, expect, it, vi } from "vitest";
import { probeRegistrationWebhook } from "@/lib/automation/n8n-probe";

const env = {
  N8N_WEBHOOK_URL: "https://workspace.example.com/webhook/cge-registration-confirmation",
  N8N_INTERNAL_SECRET: "fixture-only-probe-credential",
};

afterEach(() => vi.unstubAllGlobals());

describe("CGE-01 production probe", () => {
  it("calls only the authenticated probe and verifies its execution receipt", async () => {
    const fetchMock = vi.fn(async (url: URL, init: RequestInit) => {
      expect(url.href).toBe(env.N8N_WEBHOOK_URL + "-probe");
      expect(init).toMatchObject({ method: "POST", redirect: "error" });
      expect(new Headers(init.headers).get("x-cge-internal-secret")).toBe(env.N8N_INTERNAL_SECRET);
      const { probeId } = JSON.parse(String(init.body));
      return Response.json({ workflowCode: "CGE-01", probeId, executionId: "123" });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await probeRegistrationWebhook(env)).toEqual({ status: "verified", executionId: "123" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("rejects a generic response and does not forward remote response details", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ message: "Workflow was started" }))
      .mockResolvedValueOnce(new Response("private error details", { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await probeRegistrationWebhook(env)).toEqual({ status: "invalid_receipt" });
    expect(await probeRegistrationWebhook(env)).toEqual({ status: "rejected" });
    expect(await probeRegistrationWebhook(env)).toEqual({ status: "unavailable" });
  });

  it("does not make a request with an unsupported webhook path", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await probeRegistrationWebhook({ ...env, N8N_WEBHOOK_URL: "https://workspace.example.com/webhook/other" }))
      .toEqual({ status: "unconfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
