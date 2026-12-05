import { demoConfirmationReserved, gmailMessageId, isDemoConfirmation, isFreshDemoConfirmation } from "@/lib/automation/demo-confirmation";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildDemoDataset } from "@/lib/seed/demo-dataset";
import {
  generateClaimToken,
  generatePartnerTrackingCode,
} from "@/lib/security/crypto";
import { normalizeEmail, normalizeRollNumber } from "@/lib/utils/format";
import type {
  ActivityLog,
  AnalyticsEvent,
  AttendanceRecord,
  AutomationOutboxEvent,
  BudgetAllocation,
  Campaign,
  CampusPartner,
  College,
  CommunicationTemplate,
  DemoSession,
  Expense,
  Experiment,
  ExperimentVariant,
  OutboxEventType,
  Registration,
  Student,
  StudentNote,
  TrackingLink,
} from "@/types/domain";
import type {
  DataSnapshot,
  DataStore,
  RegisterStudentInput,
  RegisterStudentResult,
} from "./store";

const DEFAULT_DB_FILE = resolve(process.cwd(), ".local-demo-db.json");

let writeQueue: Promise<unknown> = Promise.resolve();

function serializeWrite<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = writeQueue.then(() => fn());
  writeQueue = next.catch(() => undefined);
  return next;
}

export class LocalSandboxStore implements DataStore {
  private readonly filePath: string;
  private memoryState: DataSnapshot | null = null;
  private readonly persistToFile: boolean;

  constructor(options?: { filePath?: string; persistToFile?: boolean }) {
    this.filePath = options?.filePath ?? DEFAULT_DB_FILE;
    this.persistToFile = options?.persistToFile ?? true;
  }

  private loadState(): DataSnapshot {
    if (this.memoryState) return this.memoryState;
    if (this.persistToFile && existsSync(this.filePath)) {
      try {
        const raw = readFileSync(this.filePath, "utf8");
        this.memoryState = JSON.parse(raw) as DataSnapshot;
        return this.memoryState;
      } catch {
        // Fall through to fresh demo seed if file is corrupted
      }
    }
    const seeded = buildDemoDataset();
    this.memoryState = {
      ...seeded,
      attendance: [],
      demo_sessions: [],
    };
    this.saveState(this.memoryState);
    return this.memoryState;
  }

  private saveState(state: DataSnapshot): void {
    this.memoryState = state;
    if (this.persistToFile) {
      writeFileSync(this.filePath, JSON.stringify(state), "utf8");
    }
  }

  async resetDemoDataset(): Promise<void> {
    await serializeWrite(() => {
      const seeded = buildDemoDataset();
      this.saveState({
        ...seeded,
        attendance: [],
        demo_sessions: [],
      });
    });
  }

  async getCampaignSnapshot(
    campaignId?: string,
    options?: { demoSessionId?: string | null }
  ) {
    const db = this.loadState();
    const campaign = campaignId
      ? db.campaigns.find((c) => c.id === campaignId) ?? db.campaigns[0] ?? null
      : db.campaigns.find((c) => c.status === "active") ?? db.campaigns[0] ?? null;

    const cid = campaign?.id;
    const sid = options?.demoSessionId ?? null;
    const inScope = (row: { demo_session_id?: string | null }) =>
      !row.demo_session_id || (sid !== null && row.demo_session_id === sid);

    return {
      campaign,
      campaigns: db.campaigns,
      colleges: db.colleges,
      partners: db.campus_partners,
      campaignPartners: cid
        ? db.campaign_partners.filter((cp) => cp.campaign_id === cid)
        : db.campaign_partners,
      trackingLinks: (cid
        ? db.tracking_links.filter((t) => t.campaign_id === cid)
        : db.tracking_links
      ).filter(inScope),
      students: db.students.filter(inScope),
      registrations: (cid
        ? db.registrations.filter((r) => r.campaign_id === cid)
        : db.registrations
      ).filter(inScope),
      expenses: cid
        ? db.expenses.filter((e) => e.campaign_id === cid)
        : db.expenses,
      budgetAllocations: cid
        ? db.budget_allocations.filter((b) => b.campaign_id === cid)
        : db.budget_allocations,
      experiments: cid
        ? db.experiments.filter((e) => e.campaign_id === cid)
        : db.experiments,
      experimentVariants: db.experiment_variants,
      analyticsEvents: (cid
        ? db.analytics_events.filter((a) => a.campaign_id === cid)
        : db.analytics_events
      ).filter((e) => !(e as { demo_session_id?: string | null }).demo_session_id || (sid !== null && (e as { demo_session_id?: string | null }).demo_session_id === sid)),
      attendance: db.attendance,
      templates: cid
        ? db.communication_templates.filter((t) => t.campaign_id === cid)
        : db.communication_templates,
      outreachQueue: (cid
        ? db.outreach_queue.filter((o) => o.campaign_id === cid)
        : db.outreach_queue
      ).filter((o) => !(o as { demo_session_id?: string | null }).demo_session_id || (sid !== null && (o as { demo_session_id?: string | null }).demo_session_id === sid)),
      outbox: (cid
        ? db.automation_outbox.filter((o) => o.campaign_id === cid)
        : db.automation_outbox
      ).filter(inScope),
      activityLogs: (cid
        ? db.activity_logs.filter((a) => !a.campaign_id || a.campaign_id === cid)
        : db.activity_logs
      ).filter(inScope),
      communicationLogs: cid
        ? db.communication_logs.filter((c) => c.campaign_id === cid)
        : db.communication_logs,
    };
  }

  async listCampaigns(): Promise<Campaign[]> {
    return this.loadState().campaigns;
  }

  async getCampaignBySlug(slug: string): Promise<Campaign | null> {
    return this.loadState().campaigns.find((c) => c.slug === slug) ?? null;
  }

  async getCampaignById(id: string): Promise<Campaign | null> {
    return this.loadState().campaigns.find((c) => c.id === id) ?? null;
  }

  async listColleges(): Promise<College[]> {
    return this.loadState().colleges;
  }

  async registerStudent(
    input: RegisterStudentInput
  ): Promise<RegisterStudentResult> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const normEmail = normalizeEmail(input.email);
      const normRoll = input.rollNumber
        ? normalizeRollNumber(input.rollNumber)
        : null;

      const campaign = db.campaigns.find((c) => c.slug === input.campaignSlug);
      if (!campaign) {
        return {
          ok: false,
          errorCode: "CAMPAIGN_NOT_FOUND",
          message: "Workshop campaign not found.",
        };
      }
      if (campaign.status !== "active") {
        return {
          ok: false,
          errorCode: "CAMPAIGN_CLOSED",
          message: "This workshop campaign is not currently accepting registrations.",
        };
      }

      const college = db.colleges.find((col) => col.id === input.collegeId);
      if (!college) {
        return {
          ok: false,
          errorCode: "COLLEGE_NOT_FOUND",
          message: "Selected college was not found.",
        };
      }

      const demoSessionId = input.demoSessionId ?? null;
      if (demoSessionId) {
        if (campaign.mode !== "demo") {
          return {
            ok: false,
            errorCode: "CAMPAIGN_CLOSED",
            message: "Demo sessions can only register on demo-mode campaigns.",
          };
        }
        const sess = (db.demo_sessions ?? []).find((s) => s.id === demoSessionId);
        if (!sess || new Date(sess.expires_at).getTime() <= Date.now()) {
          return {
            ok: false,
            errorCode: "VALIDATION_ERROR",
            message: "Demo session expired. Please refresh the page.",
          };
        }
        if (sess.action_count >= 50) {
          return {
            ok: false,
            errorCode: "VALIDATION_ERROR",
            message: "Demo session limit reached. Reset your demo session to continue.",
          };
        }
        sess.action_count += 1;
      }

      const matchStudentScope = (s: Student) =>
        demoSessionId ? s.demo_session_id === demoSessionId : !s.demo_session_id;
      const matchRegScope = (r: Registration) =>
        demoSessionId ? r.demo_session_id === demoSessionId : !r.demo_session_id;

      let student = db.students.find(
        (s) => s.normalized_email === normEmail && matchStudentScope(s)
      );
      const existingReg = student
        ? db.registrations.find(
            (r) =>
              r.campaign_id === campaign.id &&
              matchRegScope(r) &&
              (r.student_id === student!.id || r.normalized_email === normEmail)
          )
        : db.registrations.find(
            (r) =>
              r.campaign_id === campaign.id &&
              matchRegScope(r) &&
              r.normalized_email === normEmail
          );

      if (existingReg) {
        return {
          ok: false,
          errorCode: "DUPLICATE_REGISTRATION",
          message: "This email is already registered for this workshop.",
        };
      }

      // Resolve tracking link scoped to this campaign (baseline OR matching demo session)
      let source: Registration["source"] = "direct";
      let trackingLinkId: string | null = null;
      let partnerId: string | null = null;
      let referredByStudentId: string | null = null;

      if (input.trackingCode && input.trackingCode.trim() !== "") {
        const normalizedCode = input.trackingCode.trim().toUpperCase();
        const link = db.tracking_links.find(
          (t) =>
            t.campaign_id === campaign.id &&
            t.code.toUpperCase() === normalizedCode &&
            t.active &&
            (!t.demo_session_id || (demoSessionId !== null && t.demo_session_id === demoSessionId))
        );

        if (link) {
          trackingLinkId = link.id;
          source = link.source;
          if (link.owner_type === "partner") {
            partnerId = link.owner_id;
          } else if (link.owner_type === "student") {
            if (student && link.owner_id === student.id) {
              return {
                ok: false,
                errorCode: "SELF_REFERRAL_BLOCKED",
                message: "You cannot register using your own referral link.",
              };
            }
            referredByStudentId = link.owner_id;
          }
        }
      }

      if (!student) {
        student = {
          id: randomUUID(),
          name: input.name.trim(),
          normalized_email: normEmail,
          phone: null,
          roll_number: demoSessionId ? null : normRoll,
          college_id: college.id,
          branch: input.branch.trim(),
          academic_year: input.academicYear.trim(),
          graduation_year: input.graduationYear,
          source: "workshop_registration",
          marketing_permission: input.marketingPermission,
          permission_source: input.marketingPermission
            ? "workshop_registration_form"
            : null,
          permission_at: input.marketingPermission ? now : null,
          do_not_contact: false,
          lifecycle_status: "registered",
          internal_notes: "",
          is_simulated: campaign.mode === "demo" || Boolean(demoSessionId),
          demo_session_id: demoSessionId,
          created_at: now,
          updated_at: now,
        };
        db.students.unshift(student);
      } else {
        student.name = input.name.trim() || student.name;
        student.branch = input.branch.trim() || student.branch;
        student.academic_year = input.academicYear.trim() || student.academic_year;
        student.graduation_year = input.graduationYear ?? student.graduation_year;
        student.roll_number = normRoll ?? student.roll_number;
        if (input.marketingPermission && !student.marketing_permission) {
          student.marketing_permission = true;
          student.permission_source = "workshop_registration_form";
          student.permission_at = now;
        }
        if (
          student.lifecycle_status === "identified" ||
          student.lifecycle_status === "invited"
        ) {
          student.lifecycle_status = "registered";
        }
        student.updated_at = now;
      }

      const registrationId = randomUUID();
      const registration: Registration = {
        id: registrationId,
        campaign_id: campaign.id,
        student_id: student.id,
        normalized_email: normEmail,
        college_id: college.id,
        source,
        tracking_link_id: trackingLinkId,
        partner_id: partnerId,
        referred_by_student_id: referredByStudentId,
        referral_code: input.referralCode,
        referral_access_token: input.referralAccessToken,
        status: "registered",
        workshop_communication_permission: input.workshopCommunicationPermission,
        utm_metadata: input.utmMetadata,
        is_simulated: campaign.mode === "demo" || Boolean(demoSessionId),
        demo_session_id: demoSessionId,
        registered_at: now,
      };
      db.registrations.push(registration);

      const personalLink: TrackingLink = {
        id: randomUUID(),
        campaign_id: campaign.id,
        code: input.referralCode,
        source: "student_referral",
        medium: "referral",
        content_variant: "post_register_share",
        owner_type: "student",
        owner_id: student.id,
        active: true,
        demo_session_id: demoSessionId,
        created_at: now,
      };
      db.tracking_links.push(personalLink);

      db.analytics_events.push({
        id: randomUUID(),
        campaign_id: campaign.id,
        tracking_link_id: trackingLinkId,
        event_type: "registration_complete",
        anonymous_session_id: `server-${registrationId}`,
        is_simulated: campaign.mode === "demo" || Boolean(demoSessionId),
        created_at: now,
      });

      const outboxId = randomUUID();
      db.automation_outbox.unshift({
        id: outboxId,
        event_type: "registration_confirmation",
        campaign_id: campaign.id,
        entity_id: registrationId,
        payload: {
          registration_id: registrationId,
          student_id: student.id,
          student_name: student.name,
          email: normEmail,
          campaign_name: campaign.name,
          campaign_slug: campaign.slug,
          workshop_at: campaign.workshop_at,
          referral_code: input.referralCode,
          demo_isolated: Boolean(demoSessionId),
        },
        idempotency_key: `reg-confirm:${campaign.id}:${student.id}`,
        status: demoSessionId ? "completed" : "pending",
        attempts: 0,
        next_attempt_at: now,
        lease_until: null,
        claim_token: null,
        provider_reference: demoSessionId
          ? "simulated-demo-session-no-email"
          : null,
        last_error: null,
        is_simulated: campaign.mode === "demo" || Boolean(demoSessionId),
        demo_session_id: demoSessionId,
        created_at: now,
        updated_at: now,
      });

      db.activity_logs.unshift({
        id: randomUUID(),
        campaign_id: campaign.id,
        actor_id: null,
        entity_type: "registration",
        entity_id: registrationId,
        action: "student_registered",
        status: "success",
        metadata: { source, trackingLinkId, outboxId, demoSessionId },
        is_simulated: campaign.mode === "demo" || Boolean(demoSessionId),
        demo_session_id: demoSessionId,
        created_at: now,
      });

      this.saveState(db);

      return {
        ok: true,
        registrationId,
        campaignId: campaign.id,
        campaignName: campaign.name,
        campaignSlug: campaign.slug,
        workshopAt: campaign.workshop_at,
        referralCode: input.referralCode,
        referralAccessToken: input.referralAccessToken,
        source,
        outboxId,
      };
    });
  }

  async recordAnalyticsEvent(input: {
    campaignId: string;
    trackingCode?: string | null;
    eventType: AnalyticsEvent["event_type"];
    anonymousSessionId: string;
  }): Promise<void> {
    await serializeWrite(() => {
      const db = this.loadState();
      const campaign = db.campaigns.find((c) => c.id === input.campaignId);
      if (!campaign) return;
      const link = input.trackingCode
        ? db.tracking_links.find(
            (t) =>
              t.campaign_id === campaign.id &&
              t.code.toUpperCase() === input.trackingCode!.trim().toUpperCase() &&
              t.active
          )
        : undefined;

      db.analytics_events.push({
        id: randomUUID(),
        campaign_id: campaign.id,
        tracking_link_id: link?.id ?? null,
        event_type: input.eventType,
        anonymous_session_id: input.anonymousSessionId,
        is_simulated: campaign.mode === "demo",
        created_at: new Date().toISOString(),
      });
      this.saveState(db);
    });
  }

  async getReferralStatusByToken(token: string) {
    const db = this.loadState();
    const reg = db.registrations.find((r) => r.referral_access_token === token);
    if (!reg) return null;
    const campaign = db.campaigns.find((c) => c.id === reg.campaign_id);
    if (!campaign) return null;
    const referredCount = db.registrations.filter(
      (r) =>
        r.campaign_id === reg.campaign_id &&
        r.referred_by_student_id === reg.student_id &&
        r.status !== "cancelled"
    ).length;

    return {
      campaignName: campaign.name,
      campaignSlug: campaign.slug,
      referralCode: reg.referral_code,
      referredCount,
      workshopAt: campaign.workshop_at,
    };
  }

  async createCampaign(
    input: Omit<Campaign, "id" | "created_at" | "updated_at">
  ): Promise<Campaign> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const created: Campaign = {
        ...input,
        id: randomUUID(),
        created_at: now,
        updated_at: now,
      };
      db.campaigns.unshift(created);
      this.saveState(db);
      return created;
    });
  }

  async updateCampaign(
    id: string,
    patch: Partial<Campaign>
  ): Promise<Campaign | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.campaigns.findIndex((c) => c.id === id);
      if (idx === -1) return null;
      db.campaigns[idx] = {
        ...db.campaigns[idx],
        ...patch,
        updated_at: new Date().toISOString(),
      };
      this.saveState(db);
      return db.campaigns[idx];
    });
  }

  async duplicateCampaign(id: string): Promise<Campaign | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const src = db.campaigns.find((c) => c.id === id);
      if (!src) return null;
      const now = new Date().toISOString();
      const suffix = Math.floor(100 + Math.random() * 900);
      const copy: Campaign = {
        ...src,
        id: randomUUID(),
        code: `${src.code}-COPY-${suffix}`,
        slug: `${src.slug}-copy-${suffix}`,
        name: `${src.name} (Copy)`,
        status: "draft",
        created_at: now,
        updated_at: now,
      };
      db.campaigns.unshift(copy);
      this.saveState(db);
      return copy;
    });
  }

  async createCollege(
    input: Omit<College, "id" | "created_at">
  ): Promise<College> {
    return serializeWrite(() => {
      const db = this.loadState();
      const college: College = {
        ...input,
        id: randomUUID(),
        created_at: new Date().toISOString(),
      };
      db.colleges.unshift(college);
      this.saveState(db);
      return college;
    });
  }

  async updateCollege(
    id: string,
    patch: Partial<College>
  ): Promise<College | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.colleges.findIndex((c) => c.id === id);
      if (idx === -1) return null;
      db.colleges[idx] = { ...db.colleges[idx], ...patch };
      this.saveState(db);
      return db.colleges[idx];
    });
  }

  async createPartner(
    input: Omit<CampusPartner, "id" | "created_at" | "updated_at">
  ): Promise<CampusPartner> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const partner: CampusPartner = {
        ...input,
        id: randomUUID(),
        created_at: now,
        updated_at: now,
      };
      db.campus_partners.unshift(partner);
      this.saveState(db);
      return partner;
    });
  }

  async updatePartner(
    id: string,
    patch: Partial<CampusPartner>
  ): Promise<CampusPartner | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.campus_partners.findIndex((p) => p.id === id);
      if (idx === -1) return null;
      const updated = {
        ...db.campus_partners[idx],
        ...patch,
        updated_at: new Date().toISOString(),
      };
      db.campus_partners[idx] = updated;

      // Sync campaign partner status & ensure tracking link on approval
      for (const cp of db.campaign_partners) {
        if (cp.partner_id === id && patch.status) {
          cp.status = patch.status;
          if (patch.status === "approved" || patch.status === "active") {
            const existsLink = db.tracking_links.some(
              (t) =>
                t.campaign_id === cp.campaign_id &&
                t.owner_type === "partner" &&
                t.owner_id === id
            );
            if (!existsLink) {
              db.tracking_links.push({
                id: randomUUID(),
                campaign_id: cp.campaign_id,
                code: generatePartnerTrackingCode(),
                source: "campus",
                medium: "campus_partner",
                content_variant: updated.partner_type,
                owner_type: "partner",
                owner_id: id,
                active: true,
                created_at: new Date().toISOString(),
              });
            }
          }
        }
      }

      this.saveState(db);
      return updated;
    });
  }

  async assignPartnerToCampaign(input: {
    campaignId: string;
    partnerId: string;
    registrationTarget: number;
    status: CampusPartner["status"];
    trackingCode: string;
  }) {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      let assignment = db.campaign_partners.find(
        (cp) =>
          cp.campaign_id === input.campaignId && cp.partner_id === input.partnerId
      );
      if (assignment) {
        assignment.registration_target = input.registrationTarget;
        assignment.status = input.status;
      } else {
        assignment = {
          id: randomUUID(),
          campaign_id: input.campaignId,
          partner_id: input.partnerId,
          registration_target: input.registrationTarget,
          status: input.status,
          created_at: now,
        };
        db.campaign_partners.push(assignment);
      }

      let link = db.tracking_links.find(
        (t) =>
          t.campaign_id === input.campaignId &&
          t.owner_type === "partner" &&
          t.owner_id === input.partnerId
      );
      if (!link) {
        link = {
          id: randomUUID(),
          campaign_id: input.campaignId,
          code: input.trackingCode,
          source: "campus",
          medium: "campus_partner",
          content_variant: null,
          owner_type: "partner",
          owner_id: input.partnerId,
          active: true,
          created_at: now,
        };
        db.tracking_links.push(link);
      }
      this.saveState(db);
      return { assignment, trackingLink: link };
    });
  }

  async getPartnerScopedSummary(partnerId: string) {
    const db = this.loadState();
    const partner =
      db.campus_partners.find((p) => p.id === partnerId) ?? null;
    const college = partner
      ? db.colleges.find((c) => c.id === partner.college_id) ?? null
      : null;

    const partnerAssignments = db.campaign_partners.filter(
      (cp) => cp.partner_id === partnerId
    );
    const assignments = partnerAssignments
      .map((assignment) => {
        const campaign = db.campaigns.find(
          (c) => c.id === assignment.campaign_id
        );
        if (!campaign) return null;
        const trackingLink =
          db.tracking_links.find(
            (t) =>
              t.campaign_id === campaign.id &&
              t.owner_type === "partner" &&
              t.owner_id === partnerId
          ) ?? null;
        const registrationsCount = db.registrations.filter(
          (r) =>
            r.campaign_id === campaign.id &&
            r.partner_id === partnerId &&
            r.status !== "cancelled"
        ).length;
        return { campaign, assignment, trackingLink, registrationsCount };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const kitTemplates = db.communication_templates.filter((t) =>
      ["whatsapp", "instagram", "poster", "campus_kit"].includes(t.channel)
    );

    return { partner, college, assignments, kitTemplates };
  }

  async createTrackingLink(
    input: Omit<TrackingLink, "id" | "created_at">
  ): Promise<TrackingLink> {
    return serializeWrite(() => {
      const db = this.loadState();
      const created: TrackingLink = {
        ...input,
        code: input.code.trim().toUpperCase(),
        id: randomUUID(),
        created_at: new Date().toISOString(),
      };
      db.tracking_links.unshift(created);
      this.saveState(db);
      return created;
    });
  }

  async toggleTrackingLink(
    id: string,
    active: boolean
  ): Promise<TrackingLink | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.tracking_links.findIndex((t) => t.id === id);
      if (idx === -1) return null;
      db.tracking_links[idx] = { ...db.tracking_links[idx], active };
      this.saveState(db);
      return db.tracking_links[idx];
    });
  }

  async createStudent(
    input: Omit<Student, "id" | "created_at" | "updated_at">
  ): Promise<Student> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const student: Student = {
        ...input,
        normalized_email: normalizeEmail(input.normalized_email),
        roll_number: input.roll_number
          ? normalizeRollNumber(input.roll_number)
          : null,
        id: randomUUID(),
        created_at: now,
        updated_at: now,
      };
      db.students.unshift(student);
      this.saveState(db);
      return student;
    });
  }

  async updateStudent(
    id: string,
    patch: Partial<Student>
  ): Promise<Student | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.students.findIndex((s) => s.id === id);
      if (idx === -1) return null;
      db.students[idx] = {
        ...db.students[idx],
        ...patch,
        normalized_email: patch.normalized_email
          ? normalizeEmail(patch.normalized_email)
          : db.students[idx].normalized_email,
        roll_number:
          patch.roll_number !== undefined
            ? patch.roll_number
              ? normalizeRollNumber(patch.roll_number)
              : null
            : db.students[idx].roll_number,
        updated_at: new Date().toISOString(),
      };
      this.saveState(db);
      return db.students[idx];
    });
  }

  async deleteStudent(id: string): Promise<boolean> {
    return serializeWrite(() => {
      const db = this.loadState();
      const before = db.students.length;
      db.students = db.students.filter((s) => s.id !== id);
      db.registrations = db.registrations.filter((r) => r.student_id !== id);
      db.outreach_queue = db.outreach_queue.filter((o) => o.student_id !== id);
      db.student_notes = db.student_notes.filter((n) => n.student_id !== id);
      this.saveState(db);
      return db.students.length < before;
    });
  }

  async addStudentNote(
    studentId: string,
    authorId: string | null,
    note: string
  ): Promise<StudentNote> {
    return serializeWrite(() => {
      const db = this.loadState();
      const entry: StudentNote = {
        id: randomUUID(),
        student_id: studentId,
        author_id: authorId,
        note,
        created_at: new Date().toISOString(),
      };
      db.student_notes.unshift(entry);
      this.saveState(db);
      return entry;
    });
  }

  async getStudentDetails(studentId: string) {
    const db = this.loadState();
    const student = db.students.find((s) => s.id === studentId) ?? null;
    const college = student
      ? db.colleges.find((c) => c.id === student.college_id) ?? null
      : null;
    const registrations = db.registrations.filter(
      (r) => r.student_id === studentId
    );
    const communications = db.communication_logs.filter(
      (c) => c.student_id === studentId
    );
    const notes = db.student_notes.filter((n) => n.student_id === studentId);
    const referralsMadeCount = db.registrations.filter(
      (r) => r.referred_by_student_id === studentId && r.status !== "cancelled"
    ).length;

    return {
      student,
      college,
      registrations,
      communications,
      notes,
      referralsMadeCount,
    };
  }

  async updateRegistrationStatus(
    id: string,
    status: Registration["status"]
  ): Promise<Registration | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.registrations.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      db.registrations[idx] = { ...db.registrations[idx], status };
      this.saveState(db);
      return db.registrations[idx];
    });
  }

  async recordAttendance(
    registrationId: string,
    status: AttendanceRecord["status"]
  ): Promise<AttendanceRecord> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const existing = db.attendance.find(
        (a) => a.registration_id === registrationId
      );
      if (existing) {
        existing.status = status;
        existing.recorded_at = now;
        this.saveState(db);
        return existing;
      }
      const record: AttendanceRecord = {
        id: randomUUID(),
        registration_id: registrationId,
        status,
        recorded_at: now,
      };
      db.attendance.push(record);
      const reg = db.registrations.find((r) => r.id === registrationId);
      if (reg && (status === "attended" || status === "no_show")) {
        reg.status = status;
        const student = db.students.find((s) => s.id === reg.student_id);
        if (student) student.lifecycle_status = status;
      }
      this.saveState(db);
      return record;
    });
  }

  async enqueueOutreachItems(
    items: Array<{
      campaignId: string;
      studentId: string;
      templateId: string | null;
    }>
  ) {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      let added = 0;
      let skippedDuplicates = 0;

      for (const item of items) {
        const exists = db.outreach_queue.some(
          (o) =>
            o.campaign_id === item.campaignId && o.student_id === item.studentId
        );
        if (exists) {
          skippedDuplicates++;
          continue;
        }
        db.outreach_queue.unshift({
          id: randomUUID(),
          campaign_id: item.campaignId,
          student_id: item.studentId,
          status: "pending",
          approval_status: "pending",
          approved_by: null,
          approved_at: null,
          template_id: item.templateId,
          provider_reference: null,
          error_reason: null,
          created_at: now,
          updated_at: now,
        });
        added++;
      }
      this.saveState(db);
      return { added, skippedDuplicates };
    });
  }

  async approveOutreachItems(
    ids: string[],
    approverId: string,
    templateId?: string | null
  ) {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      let approved = 0;
      let outboxCreated = 0;

      for (const id of ids) {
        const item = db.outreach_queue.find((o) => o.id === id);
        if (!item) continue;
        const student = db.students.find((s) => s.id === item.student_id);
        const campaign = db.campaigns.find((c) => c.id === item.campaign_id);
        if (!student || !campaign) continue;

        // Hard safety guard: never approve unauthorized or suppressed contacts
        if (!student.marketing_permission || student.do_not_contact) {
          item.status = "skipped";
          item.error_reason = "Marketing permission missing or do-not-contact active.";
          item.updated_at = now;
          continue;
        }

        item.approval_status = "approved";
        item.status = "queued";
        item.approved_by = approverId;
        item.approved_at = now;
        if (templateId) item.template_id = templateId;
        item.updated_at = now;
        approved++;

        const idempKey = `email-outreach:${item.campaign_id}:${item.student_id}`;
        const alreadyOutbox = db.automation_outbox.some(
          (e) => e.idempotency_key === idempKey
        );
        if (!alreadyOutbox) {
          const college = db.colleges.find((c) => c.id === student.college_id);
          const tmpl = db.communication_templates.find(
            (t) => t.id === item.template_id
          );
          db.automation_outbox.unshift({
            id: randomUUID(),
            event_type: "email_outreach",
            campaign_id: item.campaign_id,
            entity_id: item.id,
            payload: {
              outreach_id: item.id,
              student_id: student.id,
              student_name: student.name,
              email: student.normalized_email,
              college_name: college?.name ?? "",
              campaign_name: campaign.name,
              campaign_slug: campaign.slug,
              template_subject: tmpl?.subject ?? campaign.name,
              template_body: tmpl?.body ?? "",
            },
            idempotency_key: idempKey,
            status: "pending",
            attempts: 0,
            next_attempt_at: now,
            lease_until: null,
            claim_token: null,
            provider_reference: null,
            last_error: null,
            is_simulated: campaign.mode === "demo",
            created_at: now,
            updated_at: now,
          });
          outboxCreated++;
        }
      }

      this.saveState(db);
      return { approved, outboxCreated };
    });
  }

  async rejectOutreachItems(ids: string[]): Promise<number> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      let count = 0;
      for (const id of ids) {
        const item = db.outreach_queue.find((o) => o.id === id);
        if (!item) continue;
        item.approval_status = "rejected";
        item.status = "skipped";
        item.updated_at = now;
        count++;
      }
      this.saveState(db);
      return count;
    });
  }

  async createTemplate(
    input: Omit<CommunicationTemplate, "id" | "created_at" | "updated_at">
  ): Promise<CommunicationTemplate> {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const tmpl: CommunicationTemplate = {
        ...input,
        id: randomUUID(),
        created_at: now,
        updated_at: now,
      };
      db.communication_templates.unshift(tmpl);
      this.saveState(db);
      return tmpl;
    });
  }

  async updateTemplate(
    id: string,
    patch: Partial<CommunicationTemplate>
  ): Promise<CommunicationTemplate | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.communication_templates.findIndex((t) => t.id === id);
      if (idx === -1) return null;
      db.communication_templates[idx] = {
        ...db.communication_templates[idx],
        ...patch,
        updated_at: new Date().toISOString(),
      };
      this.saveState(db);
      return db.communication_templates[idx];
    });
  }

  async createExpense(
    input: Omit<Expense, "id" | "created_at" | "entry_type" | "reverses_expense_id">
  ): Promise<Expense> {
    if (input.amount_paise <= 0) {
      throw new Error("Expense amount must be greater than zero.");
    }
    return serializeWrite(() => {
      const db = this.loadState();
      const expense: Expense = {
        ...input,
        id: randomUUID(),
        entry_type: "expense",
        reverses_expense_id: null,
        created_at: new Date().toISOString(),
      };
      db.expenses.unshift(expense);
      this.saveState(db);
      return expense;
    });
  }

  async reverseExpense(
    expenseId: string,
    description: string
  ): Promise<Expense | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const orig = db.expenses.find((e) => e.id === expenseId);
      if (!orig || orig.entry_type !== "expense") return null;
      const alreadyReversed = db.expenses.some(
        (e) => e.reverses_expense_id === expenseId
      );
      if (alreadyReversed) return null;

      const reversal: Expense = {
        id: randomUUID(),
        campaign_id: orig.campaign_id,
        channel: orig.channel,
        partner_id: orig.partner_id,
        description: description || `Reversal: ${orig.description}`,
        amount_paise: -Math.abs(orig.amount_paise),
        entry_type: "reversal",
        reverses_expense_id: orig.id,
        expense_date: new Date().toISOString().slice(0, 10),
        is_simulated: orig.is_simulated,
        created_at: new Date().toISOString(),
      };
      db.expenses.unshift(reversal);
      this.saveState(db);
      return reversal;
    });
  }

  async upsertBudgetAllocations(
    campaignId: string,
    allocations: Array<{ channel: string; allocated_amount_paise: number }>
  ): Promise<BudgetAllocation[]> {
    return serializeWrite(() => {
      const db = this.loadState();
      db.budget_allocations = db.budget_allocations.filter(
        (b) => b.campaign_id !== campaignId
      );
      const inserted = allocations.map((a) => ({
        id: randomUUID(),
        campaign_id: campaignId,
        channel: a.channel,
        allocated_amount_paise: Math.max(0, Math.round(a.allocated_amount_paise)),
      }));
      db.budget_allocations.push(...inserted);
      this.saveState(db);
      return inserted;
    });
  }

  async createExperiment(
    experimentInput: Omit<Experiment, "id" | "created_at">,
    variantsInput: Array<{
      name: string;
      marketingCopy: string;
      trackingCode: string;
      recordedReach: number | null;
      expenditurePaise: number;
    }>
  ) {
    return serializeWrite(() => {
      const db = this.loadState();
      const now = new Date().toISOString();
      const experiment: Experiment = {
        ...experimentInput,
        id: randomUUID(),
        created_at: now,
      };
      db.experiments.unshift(experiment);

      const variants: ExperimentVariant[] = [];
      for (const v of variantsInput) {
        const variantId = randomUUID();
        const link: TrackingLink = {
          id: randomUUID(),
          campaign_id: experiment.campaign_id,
          code: v.trackingCode.trim().toUpperCase(),
          source: (experiment.channel === "student_referral"
            ? "student_referral"
            : "campus") as TrackingLink["source"],
          medium: "experiment",
          content_variant: v.name,
          owner_type: "experiment_variant",
          owner_id: variantId,
          active: true,
          created_at: now,
        };
        db.tracking_links.push(link);
        const variant: ExperimentVariant = {
          id: variantId,
          experiment_id: experiment.id,
          name: v.name,
          tracking_link_id: link.id,
          marketing_copy: v.marketingCopy,
          recorded_reach: v.recordedReach,
          expenditure_paise: v.expenditurePaise,
          created_at: now,
        };
        db.experiment_variants.push(variant);
        variants.push(variant);
      }
      this.saveState(db);
      return { experiment, variants };
    });
  }

  async updateExperiment(
    id: string,
    patch: Partial<Experiment>
  ): Promise<Experiment | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.experiments.findIndex((e) => e.id === id);
      if (idx === -1) return null;
      db.experiments[idx] = { ...db.experiments[idx], ...patch };
      this.saveState(db);
      return db.experiments[idx];
    });
  }

  async updateExperimentVariant(
    id: string,
    patch: Partial<ExperimentVariant>
  ): Promise<ExperimentVariant | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const idx = db.experiment_variants.findIndex((v) => v.id === id);
      if (idx === -1) return null;
      db.experiment_variants[idx] = { ...db.experiment_variants[idx], ...patch };
      this.saveState(db);
      return db.experiment_variants[idx];
    });
  }

  async enqueueOutboxEvent(input: {
    eventType: OutboxEventType;
    campaignId: string;
    entityId: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
    isSimulated?: boolean;
  }): Promise<AutomationOutboxEvent> {
    return serializeWrite(() => {
      const db = this.loadState();
      const existing = db.automation_outbox.find(
        (e) => e.idempotency_key === input.idempotencyKey
      );
      if (existing) return existing;
      const now = new Date().toISOString();
      const event: AutomationOutboxEvent = {
        id: randomUUID(),
        event_type: input.eventType,
        campaign_id: input.campaignId,
        entity_id: input.entityId,
        payload: input.payload,
        idempotency_key: input.idempotencyKey,
        status: "pending",
        attempts: 0,
        next_attempt_at: now,
        lease_until: null,
        claim_token: null,
        provider_reference: null,
        last_error: null,
        is_simulated: input.isSimulated ?? true,
        created_at: now,
        updated_at: now,
      };
      db.automation_outbox.unshift(event);
      this.saveState(db);
      return event;
    });
  }

  async claimOutboxEvents(
    eventType: OutboxEventType | null,
    limit: number,
    leaseSeconds: number
  ): Promise<AutomationOutboxEvent[]> {
    return serializeWrite(() => {
      const db = this.loadState();
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const leaseUntil = new Date(nowMs + leaseSeconds * 1000).toISOString();
      const claimToken = generateClaimToken();

      const candidates = db.automation_outbox
        .filter((e) => {
          if (e.demo_session_id) return false;
          if (eventType && e.event_type !== eventType) return false;
          if (e.attempts >= 5) return false;
          const retryReady =
            (e.status === "pending" || e.status === "failed") &&
            new Date(e.next_attempt_at).getTime() <= nowMs;
          const expiredLease =
            e.status === "processing" &&
            e.lease_until !== null &&
            new Date(e.lease_until).getTime() < nowMs;
          return retryReady || expiredLease;
        })
        .slice(0, Math.min(Math.max(limit, 1), 50));

      for (const evt of candidates) {
        evt.status = "processing";
        evt.attempts += 1;
        evt.claim_token = claimToken;
        evt.lease_until = leaseUntil;
        evt.updated_at = now;
      }
      this.saveState(db);
      return candidates;
    });
  }

  async reserveDemoConfirmation(id: string, claimToken: string, recipient: string): Promise<boolean> {
    return serializeWrite(() => {
      const db = this.loadState();
      const event = db.automation_outbox.find(item => item.id === id);
      const now = Date.now();
      if (!event || event.claim_token !== claimToken || event.status !== "processing" ||
          !event.lease_until || Date.parse(event.lease_until) <= now ||
          !isFreshDemoConfirmation(event, recipient, now)) return false;
      event.status = "needs_review";
      event.lease_until = null;
      event.last_error = demoConfirmationReserved;
      event.updated_at = new Date(now).toISOString();
      this.saveState(db);
      return true;
    });
  }

  async completeOutboxEvent(input: {
    id: string;
    claimToken: string;
    providerReference?: string | null;
    deliveryStatus?: "drafted" | "sent" | "completed";
  }): Promise<AutomationOutboxEvent | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const evt = db.automation_outbox.find((e) => e.id === input.id);
      if (!evt || evt.claim_token !== input.claimToken) return null;
      if (input.deliveryStatus === "sent") {
        if (!isDemoConfirmation(evt) || evt.status !== "needs_review" ||
            evt.last_error !== demoConfirmationReserved || !gmailMessageId.test(input.providerReference ?? "")) return null;
      } else if (evt.status !== "processing") return null;
      const now = new Date().toISOString();

      evt.status = "completed";
      evt.provider_reference = input.providerReference ?? evt.provider_reference;
      evt.lease_until = null;
      evt.last_error = null;
      evt.updated_at = now;

      if (evt.event_type === "email_outreach") {
        const outreach = db.outreach_queue.find((o) => o.id === evt.entity_id);
        if (outreach) {
          outreach.status =
            input.deliveryStatus === "sent" ? "sent" : input.deliveryStatus === "completed" ? "skipped" : "drafted";
          outreach.provider_reference = input.providerReference ?? null;
          outreach.updated_at = now;
        }
      }

      db.activity_logs.unshift({
        id: randomUUID(),
        campaign_id: evt.campaign_id,
        actor_id: null,
        entity_type: "automation_outbox",
        entity_id: evt.id,
        action: `${evt.event_type}_completed`,
        status: "success",
        metadata: { provider_reference: input.providerReference ?? null, delivery_status: input.deliveryStatus ?? "completed" },
        is_simulated: evt.is_simulated,
        created_at: now,
      });

      this.saveState(db);
      return evt;
    });
  }

  async failOutboxEvent(input: {
    id: string;
    claimToken: string;
    error: string;
    needsReview?: boolean;
  }): Promise<AutomationOutboxEvent | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const evt = db.automation_outbox.find((e) => e.id === input.id);
      if (!evt || evt.status !== "processing" || evt.claim_token !== input.claimToken) return null;
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();

      evt.last_error = input.error;
      evt.lease_until = null;
      evt.updated_at = now;

      if (input.needsReview) {
        evt.status = "needs_review";
      } else if (evt.attempts >= 5) {
        evt.status = "dead_letter";
      } else {
        evt.status = "failed";
        const backoffSeconds = Math.min(3600, 30 * Math.pow(2, evt.attempts - 1));
        evt.next_attempt_at = new Date(
          nowMs + backoffSeconds * 1000
        ).toISOString();
      }

      if (evt.event_type === "email_outreach") {
        const outreach = db.outreach_queue.find((o) => o.id === evt.entity_id);
        if (outreach) {
          outreach.status = input.needsReview ? "needs_review" : "failed";
          outreach.error_reason = input.error;
          outreach.updated_at = now;
        }
      }

      db.activity_logs.unshift({
        id: randomUUID(),
        campaign_id: evt.campaign_id,
        actor_id: null,
        entity_type: "automation_outbox",
        entity_id: evt.id,
        action: input.needsReview
          ? `${evt.event_type}_needs_review`
          : `${evt.event_type}_failed`,
        status: input.needsReview ? "warning" : "error",
        metadata: { error: input.error, attempts: evt.attempts },
        is_simulated: evt.is_simulated,
        created_at: now,
      });

      this.saveState(db);
      return evt;
    });
  }

  async retryOutboxEvent(id: string): Promise<AutomationOutboxEvent | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const evt = db.automation_outbox.find((e) => e.id === id);
      if (!evt || isDemoConfirmation(evt)) return null;
      if (evt.status === "needs_review" || evt.status === "completed") {
        return null;
      }
      const now = new Date().toISOString();
      evt.status = "pending";
      evt.attempts = Math.min(evt.attempts, 4);
      evt.next_attempt_at = now;
      evt.lease_until = null;
      evt.updated_at = now;
      this.saveState(db);
      return evt;
    });
  }

  async resolveOutboxNeedsReview(
    id: string,
    resolution: "completed" | "failed",
    providerReference?: string | null
  ): Promise<AutomationOutboxEvent | null> {
    return serializeWrite(() => {
      const db = this.loadState();
      const evt = db.automation_outbox.find((e) => e.id === id);
      if (!evt || isDemoConfirmation(evt) || evt.status !== "needs_review") return null;
      const now = new Date().toISOString();
      evt.status = resolution;
      if (providerReference) evt.provider_reference = providerReference;
      evt.updated_at = now;

      if (evt.event_type === "email_outreach") {
        const outreach = db.outreach_queue.find((o) => o.id === evt.entity_id);
        if (outreach) {
          outreach.status = resolution === "completed" ? "drafted" : "failed";
          outreach.provider_reference = providerReference ?? outreach.provider_reference;
          outreach.updated_at = now;
        }
      }

      db.activity_logs.unshift({
        id: randomUUID(),
        campaign_id: evt.campaign_id,
        actor_id: null,
        entity_type: "automation_outbox",
        entity_id: evt.id,
        action: "manual_review_resolved",
        status: resolution === "completed" ? "success" : "warning",
        metadata: { resolution, providerReference: providerReference ?? null },
        is_simulated: evt.is_simulated,
        created_at: now,
      });

      this.saveState(db);
      return evt;
    });
  }

  async generateWorkshopReminders(campaignId?: string): Promise<number> {
    return serializeWrite(() => {
      const db = this.loadState();
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      let created = 0;

      const eligibleCampaigns = db.campaigns.filter((c) => {
        if (campaignId && c.id !== campaignId) return false;
        return c.status === "active" && c.workshop_at !== null;
      });

      for (const camp of eligibleCampaigns) {
        const workshopMs = new Date(camp.workshop_at!).getTime();
        const hoursUntil = (workshopMs - nowMs) / (1000 * 60 * 60);
        const windowTag =
          hoursUntil <= 1.2 && hoursUntil > 0
            ? "1h"
            : hoursUntil <= 24.5 && hoursUntil > 1.2
              ? "24h"
              : null;
        if (!windowTag) continue;

        const regs = db.registrations.filter(
          (r) =>
            r.campaign_id === camp.id &&
            r.demo_session_id == null &&
            r.status !== "cancelled" &&
            r.workshop_communication_permission
        );

        for (const reg of regs) {
          const idempKey = `reminder:${windowTag}:${camp.id}:${reg.student_id}`;
          if (db.automation_outbox.some((e) => e.idempotency_key === idempKey)) {
            continue;
          }
          const student = db.students.find((s) => s.id === reg.student_id);
          if (!student || student.do_not_contact) continue;
          db.automation_outbox.unshift({
            id: randomUUID(),
            event_type: "workshop_reminder",
            campaign_id: camp.id,
            entity_id: reg.id,
            payload: {
              window: windowTag,
              student_name: student.name,
              email: student.normalized_email,
              campaign_name: camp.name,
              workshop_at: camp.workshop_at,
              workshop_url: camp.workshop_url,
              referral_code: reg.referral_code,
            },
            idempotency_key: idempKey,
            status: "pending",
            attempts: 0,
            next_attempt_at: now,
            lease_until: null,
            claim_token: null,
            provider_reference: null,
            last_error: null,
            is_simulated: camp.mode === "demo",
            created_at: now,
            updated_at: now,
          });
          created++;
        }
      }

      this.saveState(db);
      return created;
    });
  }

  async listAutomationActivity(): Promise<ActivityLog[]> {
    return this.loadState().activity_logs.filter(row => row.demo_session_id == null &&
      (row.entity_type === "automation_outbox" || row.entity_type === "n8n_integration"));
  }

  async logActivity(
    input: Omit<ActivityLog, "id" | "created_at">
  ): Promise<ActivityLog> {
    return serializeWrite(() => {
      const db = this.loadState();
      const entry: ActivityLog = {
        ...input,
        id: randomUUID(),
        created_at: new Date().toISOString(),
      };
      db.activity_logs.unshift(entry);
      this.saveState(db);
      return entry;
    });
  }

  async createDemoSession(campaignId: string) {
    return serializeWrite(() => {
      const db = this.loadState();
      if (!db.demo_sessions) db.demo_sessions = [];
      const nowMs = Date.now();
      // Prune expired sessions to keep local demo DB clean
      db.demo_sessions = db.demo_sessions.filter(
        (s) => new Date(s.expires_at).getTime() > nowMs
      );
      const id = randomUUID();
      const sessionToken = randomUUID();
      const session: DemoSession = {
        id,
        session_token: sessionToken,
        campaign_id: campaignId,
        planner_overrides: {},
        action_count: 0,
        expires_at: new Date(nowMs + 24 * 60 * 60 * 1000).toISOString(),
        created_at: new Date(nowMs).toISOString(),
      };
      db.demo_sessions.push(session);
      this.saveState(db);
      return { id, sessionToken };
    });
  }

  async getDemoSession(sessionId: string) {
    const db = this.loadState();
    const sess = (db.demo_sessions ?? []).find(
      (s) => s.id === sessionId && new Date(s.expires_at).getTime() > Date.now()
    );
    if (!sess) return null;
    return {
      id: sess.id,
      campaignId: sess.campaign_id,
      actionCount: sess.action_count,
      plannerOverrides: sess.planner_overrides,
    };
  }

  async updateDemoSessionPlanner(
    sessionId: string,
    plannerOverrides: Record<string, unknown>
  ) {
    await serializeWrite(() => {
      const db = this.loadState();
      const sess = (db.demo_sessions ?? []).find((s) => s.id === sessionId);
      if (!sess) return;
      sess.planner_overrides = plannerOverrides;
      this.saveState(db);
    });
  }

  async simulateDemoOutreachOutbox(
    sessionId: string,
    campaignId: string,
    studentIds: string[]
  ): Promise<number> {
    return serializeWrite(() => {
      const db = this.loadState();
      const sess = (db.demo_sessions ?? []).find(
        (s) => s.id === sessionId && new Date(s.expires_at).getTime() > Date.now()
      );
      if (!sess || sess.campaign_id !== campaignId || sess.action_count >= 50) return 0;
      const now = new Date().toISOString();
      let count = 0;

      for (const sid of studentIds.slice(0, Math.min(10, 50 - sess.action_count))) {
        const st = db.students.find((s) =>
          s.id === sid && s.is_simulated &&
          (!s.demo_session_id || s.demo_session_id === sessionId)
        );
        if (!st || !st.marketing_permission || st.do_not_contact) continue;
        const idempKey = `demo-outreach:${sessionId}:${campaignId}:${sid}`;
        if (db.automation_outbox.some((o) => o.idempotency_key === idempKey)) {
          continue;
        }
        sess.action_count += 1;
        const outboxId = randomUUID();
        db.automation_outbox.unshift({
          id: outboxId,
          event_type: "email_outreach",
          campaign_id: campaignId,
          entity_id: sid,
          payload: {
            student_id: sid,
            student_name: st.name,
            email_redacted: st.normalized_email.replace(/(^.{2}).*(@.*$)/, "$1***$2"),
            demo_simulated: true,
          },
          idempotency_key: idempKey,
          status: "completed",
          attempts: 1,
          next_attempt_at: now,
          lease_until: null,
          claim_token: null,
          provider_reference: "simulated-reviewer-outreach-no-email",
          last_error: null,
          is_simulated: true,
          demo_session_id: sessionId,
          created_at: now,
          updated_at: now,
        });
        db.activity_logs.unshift({
          id: randomUUID(),
          campaign_id: campaignId,
          actor_id: null,
          entity_type: "automation_outbox",
          entity_id: outboxId,
          action: "demo_outreach_simulated",
          status: "simulated",
          metadata: { student_id: sid, demo_session_id: sessionId },
          is_simulated: true,
          demo_session_id: sessionId,
          created_at: now,
        });
        count++;
      }
      this.saveState(db);
      return count;
    });
  }

  async resetDemoSession(sessionId: string): Promise<void> {
    await serializeWrite(() => {
      const db = this.loadState();
      db.students = db.students.filter((s) => s.demo_session_id !== sessionId);
      db.registrations = db.registrations.filter(
        (r) => r.demo_session_id !== sessionId
      );
      db.tracking_links = db.tracking_links.filter(
        (t) => t.demo_session_id !== sessionId
      );
      db.automation_outbox = db.automation_outbox.filter(
        (o) => o.demo_session_id !== sessionId
      );
      db.activity_logs = db.activity_logs.filter(
        (a) => a.demo_session_id !== sessionId
      );
      const sess = (db.demo_sessions ?? []).find((s) => s.id === sessionId);
      if (sess) {
        sess.action_count = 0;
        sess.planner_overrides = {};
      }
      this.saveState(db);
    });
  }
}
