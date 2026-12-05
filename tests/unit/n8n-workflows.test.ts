import { readFileSync, readdirSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

interface WorkflowNode {
  name: string;
  type: string;
  typeVersion: number;
  parameters: {
    authentication?: string;
    genericAuthType?: string;
    url?: string;
    method?: string;
    sendHeaders?: boolean;
    headerParameters?: unknown;
    httpMethod?: string;
    path?: string;
    jsonBody?: string;
    jsCode?: string;
    resource?: string;
    operation?: string;
    options?: { sendTo?: string };
    conditions?: { conditions: Array<{ leftValue: string; operator: { type: string; operation: string } }> };
    rule?: { interval: Array<{ field: "minutes" | "hours" | "days"; minutesInterval?: number; hoursInterval?: number; daysInterval?: number }> };
    documentId?: { value: string };
  };
  credentials?: { httpHeaderAuth?: { id: string | null; name: string } };
}

interface Workflow {
  active: boolean;
  nodes: WorkflowNode[];
  connections: Record<string, { main: Array<Array<{ node: string }>> }>;
  settings: { saveManualExecutions?: boolean; saveDataSuccessExecution?: string; saveDataErrorExecution?: string; errorWorkflow?: string };
}

const directory = new URL("../../n8n/workflows/", import.meta.url);
const workflows = readdirSync(directory).filter(file => file.endsWith(".json")).sort()
  .map(file => JSON.parse(readFileSync(new URL(file, directory), "utf8")) as Workflow);
const vars = {
  CGE_APP_URL: "https://example.com/",
  CGE_REPORT_RECIPIENT: "report@example.com",
  CGE_TEST_RECIPIENT: "test@example.com",
  CGE_GOOGLE_SHEET_ID: "fixture-sheet",
};
const credential = { id: null, name: "Campus Growth Engine API" };

function runCode(node: WorkflowNode, input: unknown, extra: Record<string, unknown> = {}) {
  return runInNewContext(`(() => { ${node.parameters.jsCode} })()`, {
    $input: { first: () => ({ json: input }) },
    $vars: vars,
    ...extra,
  }, { timeout: 500 }) as Array<{ pairedItem?: { item: number }; json: Record<string, unknown> }>;
}

function expression(source: string, context: Record<string, unknown> = {}) {
  expect(source.startsWith("={{") && source.endsWith("}}")).toBe(true);
  return runInNewContext(`(${source.slice(3, -2)})`, { $vars: vars, ...context }, { timeout: 500 });
}

describe("n8n Cloud workflow exports", () => {
  it("keeps all seven inactive, connected and free of custom environment references and manual secret headers", () => {
    expect(workflows).toHaveLength(7);
    for (const workflow of workflows) {
      expect(workflow.active).toBe(false);
      expect(workflow.settings.errorWorkflow).toBeUndefined();
      expect(JSON.stringify(workflow)).not.toMatch(/\$env\b|CGE_INTERNAL_SECRET|x-cge-internal-secret/i);
      const names = new Set(workflow.nodes.map(node => node.name));
      expect(names.size).toBe(workflow.nodes.length);
      for (const [source, outputs] of Object.entries(workflow.connections)) {
        expect(names.has(source)).toBe(true);
        for (const target of outputs.main.flat()) expect(names.has(target.node)).toBe(true);
      }
    }
  });

  it("uses Cloud Header Auth on the preserved internal endpoints and preserves claim request bodies", () => {
    const expectedRequests = [
      ["POST claim", "POST complete", "POST fail", "POST reserve-demo-confirmation", "POST complete"],
      ["POST claim", "POST complete", "POST fail"],
      ["POST claim", "POST complete", "POST fail"],
      ["POST reminders", "POST claim", "POST complete", "POST fail"],
      ["GET report", "GET health"],
      [],
      ["GET report"],
    ];
    const expectedEvents = ["registration_confirmation", "email_outreach", "partner_onboarding", "workshop_reminder"];
    workflows.forEach((workflow, index) => {
      const requests = workflow.nodes.filter(node => node.type.endsWith(".httpRequest"));
      expect(requests.map(({ parameters }) => {
        const url = new URL(expression(parameters.url!) as string);
        expect(url.origin).toBe("https://example.com");
        expect(parameters.headerParameters).toBeUndefined();
        expect(parameters.sendHeaders).toBeUndefined();
        if (url.pathname === "/api/health") {
          expect(parameters.authentication).toBeUndefined();
          return "GET health";
        }
        expect(url.pathname.startsWith("/api/internal/automation/")).toBe(true);
        expect(parameters.authentication).toBe("genericCredentialType");
        expect(parameters.genericAuthType).toBe("httpHeaderAuth");
        const node = requests.find(item => item.parameters === parameters);
        expect(node?.credentials?.httpHeaderAuth).toEqual(credential);
        if (url.pathname.endsWith("/claim")) {
          expect(expression(parameters.jsonBody!)).toEqual({
            eventType: expectedEvents[index], limit: index === 3 ? 25 : 10, leaseSeconds: 120,
          });
        }
        return `${parameters.method} ${url.pathname.split("/").at(-1)}`;
      })).toEqual(expectedRequests[index]);
    });
  });

  it("keeps the optional webhook authenticated and limits the three-day schedule to 435 runs", () => {
    const webhooks = workflows.flatMap(workflow => workflow.nodes.filter(node => node.type.endsWith(".webhook")));
    expect(webhooks).toHaveLength(2);
    expect(webhooks[0].parameters).toMatchObject({
      httpMethod: "POST", path: "cge-registration-confirmation", authentication: "headerAuth",
    });
    expect(webhooks[0].credentials?.httpHeaderAuth).toEqual(credential);
    expect(workflows[0].settings).toMatchObject({
      saveManualExecutions: false, saveDataSuccessExecution: "none", saveDataErrorExecution: "none",
    });
    const minutes = workflows.flatMap(workflow => workflow.nodes.flatMap(node =>
      (node.parameters.rule?.interval ?? []).map(rule =>
        rule.field === "minutes" ? rule.minutesInterval! : rule.field === "hours" ? rule.hoursInterval! * 60 : rule.daysInterval! * 1440
      )
    ));
    expect(minutes).toEqual([30, 60, 60, 30, 1440]);
    expect(minutes.reduce((total, interval) => total + 4320 / interval, 0)).toBe(435);
  });

  it("returns an isolated authenticated execution receipt without reaching the worker", () => {
    const workflow = workflows[0];
    const probe = workflow.nodes.find(node => node.name === "Automation Center Probe")!;
    const receipt = workflow.nodes.find(node => node.name === "Return Probe Receipt")!;
    expect(probe.parameters).toMatchObject({
      httpMethod: "POST", path: "cge-registration-confirmation-probe",
      authentication: "headerAuth", responseMode: "lastNode", responseData: "firstEntryJson",
    });
    expect(probe.credentials?.httpHeaderAuth).toEqual(credential);
    expect(workflow.connections[probe.name].main[0].map(edge => edge.node)).toEqual([receipt.name]);
    expect(workflow.connections[receipt.name]).toBeUndefined();
    const probeId = "206dbe5d-bc56-4f52-8f08-430635552b96";
    expect(runCode(receipt, { body: { probeId }, headers: { fixture: "private" } }, {
      $execution: { id: "123" },
    })[0].json).toEqual({ workflowCode: "CGE-01", probeId, executionId: "123" });
  });

  it("omits malformed registration links and encodes valid referral codes", () => {
    const format = workflows[0].nodes.find(node => node.name === "Prepare Email Content")!;
    const html = (campaign_slug?: string) => runCode(format, {
      events: [{ deliveryConfig: { appUrl: "https://example.com" },
        payload: { campaign_slug, referral_code: "test+&", campaign_name: "Workshop", student_name: "Fixture" } }],
    })[0].json.htmlBody;
    for (const slug of [undefined, "", "undefined", "null", "../private"]) {
      expect(html(slug)).not.toMatch(/\/workshops\/|wa\.me/);
    }
    expect(html("fixture-workshop")).toContain("/workshops/fixture-workshop?code=test%2B%26");
  });

  it.each([0, 1, 2, 3, 4])("gates Gmail workflow %i, creates drafts only and fails closed in test mode", index => {
    const workflow = workflows[index];
    const gmail = workflow.nodes.find(node => node.type.endsWith(".gmail"))!;
    const guard = workflow.nodes.find(node => node.type.endsWith(".if"))!;
    const format = workflow.nodes.find(node => node.type.endsWith(".code"))!;
    expect(gmail.parameters).toMatchObject({
      resource: "draft", operation: "create", options: { sendTo: expect.stringContaining("$json.recipient") },
    });
    expect(guard.parameters.conditions?.conditions).toEqual([expect.objectContaining({
      leftValue: expect.stringContaining("$json.skipEmail"),
      operator: expect.objectContaining({ type: "boolean", operation: "true" }),
    })]);
    expect(workflow.connections[format.name].main[0].map(edge => edge.node)).toEqual([guard.name]);
    const draftParent = index === 0 ? "Route Authorized Test Send" : guard.name;
    expect(workflow.connections[draftParent].main[1].map(edge => edge.node)).toEqual([gmail.name]);
    const parents = Object.entries(workflow.connections).filter(([, edges]) =>
      edges.main.flat().some(edge => edge.node === gmail.name)
    );
    expect(parents.map(([name]) => name)).toEqual([draftParent]);

    const real = "fixture-student@example.com";
    const reportLookup = () => ({ first: () => ({ json: { report: { campaignMode: "demo" } } }) });
    const output = (mode: string, testRecipient?: string) => index === 4
      ? runCode(format, { ok: true, emailDeliveryMode: mode, integrations: { testEmailConfigured: !!testRecipient } }, {
          $: reportLookup, $vars: { ...vars, CGE_TEST_RECIPIENT: testRecipient },
        })[0]
      : runCode(format, { events: [{
          id: "fixture-id", claim_token: "fixture-lease",
          deliveryConfig: { emailDeliveryMode: mode, testRecipient },
          payload: { email: real, partner_email: real, campaign_slug: "fixture-workshop", referral_code: "fixture-code" },
        }] })[0];

    for (const mode of ["disabled", "unknown", "test_inbox"]) {
      expect(output(mode).json).toMatchObject({ skipEmail: true, recipient: "" });
    }
    expect(output("test_inbox", "missing-domain").json.skipEmail).toBe(true);
    expect(output("test_inbox", "test@example.com,fixture-student@example.com").json.skipEmail).toBe(true);
    expect(output("test_inbox", " test@example.com ").json).toMatchObject({
      skipEmail: index === 0, recipient: index === 0 ? "" : "test@example.com",
    });
    expect(output("draft").json).toMatchObject({
      skipEmail: false, recipient: index === 4 ? vars.CGE_REPORT_RECIPIENT : real,
    });
    if (index < 4) {
      expect(output("draft").pairedItem).toEqual({ item: 0 });
      const completion = workflow.connections[guard.name].main[0][0].node;
      const params = workflow.nodes.find(node => node.name === completion)!.parameters;
      const body = expression(params.jsonBody!, {
        $: () => ({ item: output("disabled") }), $json: {},
      }) as string;
      expect(JSON.parse(body)).toMatchObject({
        id: "fixture-id", claimToken: "fixture-lease", deliveryStatus: "completed",
      });
    } else {
      expect(workflow.connections[guard.name].main[0]).toEqual([]);
    }
  });

  it("allows only CGE-01 to send and obtains its recipient from the one-time reservation", () => {
    const [workflow] = workflows;
    const sendNodes = workflows.flatMap(flow => flow.nodes.filter(node => node.type.endsWith(".gmail") &&
      node.parameters.resource === "message" && node.parameters.operation === "send"));
    expect(sendNodes.map(node => node.name)).toEqual(["Send Test Confirmation"]);
    const send = sendNodes[0];
    expect(send.parameters).toMatchObject({ sendTo: "={{ $json.recipient }}" });
    expect(send).toMatchObject({ retryOnFail: false, onError: "continueErrorOutput" });
    expect(workflow.connections["Check If Delivery Disabled"].main[1][0].node).toBe("Route Authorized Test Send");
    expect(workflow.connections["Route Authorized Test Send"].main[0][0].node).toBe("Reserve Test Confirmation");
    expect(workflow.connections["Reserve Test Confirmation"].main).toMatchObject([
      [{ node: send.name }], [],
    ]);
    expect(workflow.connections[send.name].main).toMatchObject([[{ node: "Record Gmail Message ID" }], []]);
    const format = workflow.nodes.find(node => node.name === "Prepare Email Content")!;
    const output = (mode: string, allowDemoConfirmation: boolean) => runCode(format, {
      events: [{ id: "fixture-confirmation", payload: { campaign_slug: "fixture-workshop",
        campaign_name: "Demo", email: "student@example.com", student_name: "Private Name",
        referral_code: "REF-TEST" }, deliveryConfig: { emailDeliveryMode: mode, allowDemoConfirmation } }],
    })[0].json;
    expect(output("disabled", true)).toMatchObject({ skipEmail: true, sendTestConfirmation: false });
    expect(output("test_inbox", false)).toMatchObject({ skipEmail: true, sendTestConfirmation: false });
    const approved = output("test_inbox", true);
    expect(approved).toMatchObject({ skipEmail: false, sendTestConfirmation: true, recipient: "" });
    expect(approved.htmlBody).toContain("/workshops/fixture-workshop?code=REF-TEST");
    expect(approved.htmlBody).not.toContain("Private Name");
  });

  it("keeps diagnostics and optional Sheets reporting free of email actions", () => {
    const handler = workflows[5].nodes.find(node => node.type.endsWith(".code"))!;
    const result = runCode(handler, {
      execution: { id: "fixture", error: { name: "NodeApiError", message: "private-provider-detail" } },
    });
    expect(result[0].json.sanitizedError).toBe("NodeApiError");
    expect(JSON.stringify(result)).not.toContain("private-provider-detail");
    const sheet = workflows[6].nodes.find(node => node.type.endsWith(".googleSheets"))!;
    expect(sheet.parameters.operation).toBe("appendOrUpdate");
    expect(expression(sheet.parameters.documentId!.value)).toBe(vars.CGE_GOOGLE_SHEET_ID);
    expect(workflows.slice(5).flatMap(flow => flow.nodes).every(node => !node.type.endsWith(".gmail"))).toBe(true);
  });
});
