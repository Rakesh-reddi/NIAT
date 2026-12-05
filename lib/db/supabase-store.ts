import { demoConfirmationKey, demoConfirmationReserved, demoConfirmationWindowMs, gmailMessageId, inboxFingerprint, isDemoConfirmation } from "@/lib/automation/demo-confirmation";
import { randomUUID } from "node:crypto";
import { buildDemoDataset } from "@/lib/seed/demo-dataset";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalizeEmail, normalizeRollNumber } from "@/lib/utils/format";
import type {
  ActivityLog,
  AnalyticsEvent,
  AttendanceRecord,
  AutomationOutboxEvent,
  BudgetAllocation,
  Campaign,
  CampaignPartner,
  CampusPartner,
  College,
  CommunicationLog,
  CommunicationTemplate,
  Expense,
  Experiment,
  ExperimentVariant,
  OutboxEventType,
  OutreachQueueItem,
  Registration,
  Student,
  StudentNote,
  TrackingLink,
} from "@/types/domain";
import type {
  DataStore,
  RegisterStudentInput,
  RegisterStudentResult,
} from "./store";

export class SupabaseStore implements DataStore {
  private get db() {
    return createSupabaseAdminClient();
  }

  async getCampaignSnapshot(
    campaignId?: string,
    options?: { demoSessionId?: string | null }
  ) {
    const { data: campaignsData } = await this.db
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    const campaigns = (campaignsData ?? []) as Campaign[];
    const campaign = campaignId
      ? campaigns.find((c) => c.id === campaignId) ?? campaigns[0] ?? null
      : campaigns.find((c) => c.status === "active") ?? campaigns[0] ?? null;
    const cid = campaign?.id;
    const sid = options?.demoSessionId ?? null;

    interface ScopeQuery<TOut = PromiseLike<{ data: unknown }>> {
      is: (col: string, val: null) => TOut;
      or: (expr: string) => TOut;
    }

    const scopeFilter = <T extends ScopeQuery>(
      q: T
    ): PromiseLike<{ data: unknown }> => {
      if (sid) {
        return q.or(`demo_session_id.is.null,demo_session_id.eq.${sid}`);
      }
      return q.is("demo_session_id", null);
    };

    const [
      collegesRes,
      partnersRes,
      cpRes,
      linksRes,
      studentsRes,
      regsRes,
      expensesRes,
      budgetRes,
      expRes,
      variantsRes,
      analyticsRes,
      attendanceRes,
      templatesRes,
      outreachRes,
      outboxRes,
      activityRes,
      commLogsRes,
    ] = await Promise.all([
      this.db.from("colleges").select("*").order("name"),
      this.db.from("campus_partners").select("*").order("created_at", { ascending: false }),
      cid
        ? this.db.from("campaign_partners").select("*").eq("campaign_id", cid)
        : this.db.from("campaign_partners").select("*"),
      scopeFilter(
        cid
          ? this.db.from("tracking_links").select("*").eq("campaign_id", cid)
          : this.db.from("tracking_links").select("*")
      ),
      scopeFilter(
        this.db.from("students").select("*").order("created_at", { ascending: false }).limit(2000)
      ),
      scopeFilter(
        cid
          ? this.db.from("registrations").select("*").eq("campaign_id", cid).order("registered_at", { ascending: false })
          : this.db.from("registrations").select("*").order("registered_at", { ascending: false })
      ),
      cid
        ? this.db.from("expenses").select("*").eq("campaign_id", cid).order("expense_date", { ascending: false })
        : this.db.from("expenses").select("*"),
      cid
        ? this.db.from("budget_allocations").select("*").eq("campaign_id", cid)
        : this.db.from("budget_allocations").select("*"),
      cid
        ? this.db.from("experiments").select("*").eq("campaign_id", cid).order("created_at", { ascending: false })
        : this.db.from("experiments").select("*"),
      this.db.from("experiment_variants").select("*"),
      scopeFilter(
        cid
          ? this.db.from("analytics_events").select("*").eq("campaign_id", cid).limit(5000)
          : this.db.from("analytics_events").select("*").limit(5000)
      ),
      this.db.from("attendance").select("*"),
      cid
        ? this.db.from("communication_templates").select("*").eq("campaign_id", cid)
        : this.db.from("communication_templates").select("*"),
      scopeFilter(
        cid
          ? this.db.from("outreach_queue").select("*").eq("campaign_id", cid).order("created_at", { ascending: false })
          : this.db.from("outreach_queue").select("*")
      ),
      scopeFilter(
        cid
          ? this.db.from("automation_outbox").select("*").eq("campaign_id", cid).order("created_at", { ascending: false }).limit(500)
          : this.db.from("automation_outbox").select("*").order("created_at", { ascending: false }).limit(500)
      ),
      scopeFilter(
        cid
          ? this.db.from("activity_logs").select("*").eq("campaign_id", cid).order("created_at", { ascending: false }).limit(250)
          : this.db.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(250)
      ),
      cid
        ? this.db.from("communication_logs").select("*").eq("campaign_id", cid).order("created_at", { ascending: false }).limit(250)
        : this.db.from("communication_logs").select("*"),
    ]);

    return {
      campaign,
      campaigns,
      colleges: (collegesRes.data ?? []) as College[],
      partners: (partnersRes.data ?? []) as CampusPartner[],
      campaignPartners: (cpRes.data ?? []) as CampaignPartner[],
      trackingLinks: (linksRes.data ?? []) as TrackingLink[],
      students: (studentsRes.data ?? []) as Student[],
      registrations: (regsRes.data ?? []) as Registration[],
      expenses: (expensesRes.data ?? []) as Expense[],
      budgetAllocations: (budgetRes.data ?? []) as BudgetAllocation[],
      experiments: (expRes.data ?? []) as Experiment[],
      experimentVariants: (variantsRes.data ?? []) as ExperimentVariant[],
      analyticsEvents: (analyticsRes.data ?? []) as AnalyticsEvent[],
      attendance: (attendanceRes.data ?? []) as AttendanceRecord[],
      templates: (templatesRes.data ?? []) as CommunicationTemplate[],
      outreachQueue: (outreachRes.data ?? []) as OutreachQueueItem[],
      outbox: (outboxRes.data ?? []) as AutomationOutboxEvent[],
      activityLogs: (activityRes.data ?? []) as ActivityLog[],
      communicationLogs: (commLogsRes.data ?? []) as CommunicationLog[],
    };
  }

  async listCampaigns(): Promise<Campaign[]> {
    const { data } = await this.db
      .from("campaigns")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []) as Campaign[];
  }

  async getCampaignBySlug(slug: string): Promise<Campaign | null> {
    const { data } = await this.db
      .from("campaigns")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    return (data as Campaign | null) ?? null;
  }

  async getCampaignById(id: string): Promise<Campaign | null> {
    const { data } = await this.db
      .from("campaigns")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return (data as Campaign | null) ?? null;
  }

  async listColleges(): Promise<College[]> {
    const { data } = await this.db.from("colleges").select("*").order("name");
    return (data ?? []) as College[];
  }

  async registerStudent(
    input: RegisterStudentInput
  ): Promise<RegisterStudentResult> {
    const { data, error } = await this.db.rpc("register_student_for_campaign", {
      p_campaign_slug: input.campaignSlug,
      p_name: input.name,
      p_email: input.email,
      p_college_id: input.collegeId,
      p_branch: input.branch,
      p_academic_year: input.academicYear,
      p_graduation_year: input.graduationYear,
      p_roll_number: input.rollNumber,
      p_marketing_permission: input.marketingPermission,
      p_workshop_communication_permission: input.workshopCommunicationPermission,
      p_tracking_code: input.trackingCode,
      p_utm_metadata: input.utmMetadata,
      p_referral_code: input.referralCode,
      p_referral_access_token: input.referralAccessToken,
      p_demo_session_id: input.demoSessionId ?? null,
    });

    if (error) {
      throw new Error(`Registration RPC failed: ${error.message}`);
    }

    const res = data as Record<string, unknown>;
    if (!res?.ok) {
      return {
        ok: false,
        errorCode: (res?.error_code as RegisterStudentResult & { ok: false } extends never
          ? never
          : "DUPLICATE_REGISTRATION") ?? "VALIDATION_ERROR",
        message: String(res?.message ?? "Unable to register."),
      };
    }

    return {
      ok: true,
      registrationId: String(res.registration_id),
      campaignId: String(res.campaign_id),
      campaignName: String(res.campaign_name),
      campaignSlug: String(res.campaign_slug),
      workshopAt: (res.workshop_at as string | null) ?? null,
      referralCode: String(res.referral_code),
      referralAccessToken: String(res.referral_access_token),
      source: String(res.source),
      outboxId: String(res.registration_id),
    };
  }

  async recordAnalyticsEvent(input: {
    campaignId: string;
    trackingCode?: string | null;
    eventType: AnalyticsEvent["event_type"];
    anonymousSessionId: string;
  }): Promise<void> {
    let trackingLinkId: string | null = null;
    if (input.trackingCode) {
      const { data: link } = await this.db
        .from("tracking_links")
        .select("id")
        .eq("campaign_id", input.campaignId)
        .eq("code", input.trackingCode.trim().toUpperCase())
        .eq("active", true)
        .maybeSingle();
      trackingLinkId = link?.id ?? null;
    }

    const { data: camp } = await this.db
      .from("campaigns")
      .select("mode")
      .eq("id", input.campaignId)
      .maybeSingle();

    await this.db.from("analytics_events").insert({
      campaign_id: input.campaignId,
      tracking_link_id: trackingLinkId,
      event_type: input.eventType,
      anonymous_session_id: input.anonymousSessionId,
      is_simulated: camp?.mode === "demo",
    });
  }

  async getReferralStatusByToken(token: string) {
    const { data: reg } = await this.db
      .from("registrations")
      .select("campaign_id, student_id, referral_code")
      .eq("referral_access_token", token)
      .maybeSingle();
    if (!reg) return null;

    const [{ data: camp }, { count }] = await Promise.all([
      this.db
        .from("campaigns")
        .select("name, slug, workshop_at")
        .eq("id", reg.campaign_id)
        .maybeSingle(),
      this.db
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", reg.campaign_id)
        .eq("referred_by_student_id", reg.student_id)
        .neq("status", "cancelled"),
    ]);

    if (!camp) return null;
    return {
      campaignName: camp.name,
      campaignSlug: camp.slug,
      referralCode: reg.referral_code,
      referredCount: count ?? 0,
      workshopAt: camp.workshop_at,
    };
  }

  async createCampaign(
    input: Omit<Campaign, "id" | "created_at" | "updated_at">
  ): Promise<Campaign> {
    const { data, error } = await this.db
      .from("campaigns")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Campaign;
  }

  async updateCampaign(
    id: string,
    patch: Partial<Campaign>
  ): Promise<Campaign | null> {
    const { data, error } = await this.db
      .from("campaigns")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Campaign | null) ?? null;
  }

  async duplicateCampaign(id: string): Promise<Campaign | null> {
    const existing = await this.getCampaignById(id);
    if (!existing) return null;
    const suffix = Math.floor(100 + Math.random() * 900);
    return this.createCampaign({
      code: `${existing.code}-COPY-${suffix}`,
      slug: `${existing.slug}-copy-${suffix}`,
      name: `${existing.name} (Copy)`,
      description: existing.description,
      target_registrations: existing.target_registrations,
      budget_paise: existing.budget_paise,
      start_at: existing.start_at,
      end_at: existing.end_at,
      workshop_at: existing.workshop_at,
      workshop_url: existing.workshop_url,
      status: "draft",
      mode: existing.mode,
      settings: existing.settings,
    });
  }

  async createCollege(
    input: Omit<College, "id" | "created_at">
  ): Promise<College> {
    const { data, error } = await this.db
      .from("colleges")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as College;
  }

  async updateCollege(
    id: string,
    patch: Partial<College>
  ): Promise<College | null> {
    const { data, error } = await this.db
      .from("colleges")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as College | null) ?? null;
  }

  async createPartner(
    input: Omit<CampusPartner, "id" | "created_at" | "updated_at">
  ): Promise<CampusPartner> {
    const { data, error } = await this.db
      .from("campus_partners")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as CampusPartner;
  }

  async updatePartner(
    id: string,
    patch: Partial<CampusPartner>
  ): Promise<CampusPartner | null> {
    const { data, error } = await this.db
      .from("campus_partners")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (patch.status) {
      await this.db
        .from("campaign_partners")
        .update({ status: patch.status })
        .eq("partner_id", id);
    }
    return (data as CampusPartner | null) ?? null;
  }

  async assignPartnerToCampaign(input: {
    campaignId: string;
    partnerId: string;
    registrationTarget: number;
    status: CampusPartner["status"];
    trackingCode: string;
  }) {
    const { data: assignment, error: cpErr } = await this.db
      .from("campaign_partners")
      .upsert(
        {
          campaign_id: input.campaignId,
          partner_id: input.partnerId,
          registration_target: input.registrationTarget,
          status: input.status,
        },
        { onConflict: "campaign_id,partner_id" }
      )
      .select("*")
      .single();
    if (cpErr) throw new Error(cpErr.message);

    const { data: existingLink } = await this.db
      .from("tracking_links")
      .select("*")
      .eq("campaign_id", input.campaignId)
      .eq("owner_type", "partner")
      .eq("owner_id", input.partnerId)
      .maybeSingle();

    if (existingLink) {
      return {
        assignment: assignment as CampaignPartner,
        trackingLink: existingLink as TrackingLink,
      };
    }

    const { data: link, error: linkErr } = await this.db
      .from("tracking_links")
      .insert({
        campaign_id: input.campaignId,
        code: input.trackingCode.toUpperCase(),
        source: "campus",
        medium: "campus_partner",
        owner_type: "partner",
        owner_id: input.partnerId,
        active: true,
      })
      .select("*")
      .single();
    if (linkErr) throw new Error(linkErr.message);

    return {
      assignment: assignment as CampaignPartner,
      trackingLink: link as TrackingLink,
    };
  }

  async getPartnerScopedSummary(partnerId: string) {
    const [{ data: partner }, { data: cps }, { data: kits }] = await Promise.all([
      this.db.from("campus_partners").select("*").eq("id", partnerId).maybeSingle(),
      this.db.from("campaign_partners").select("*").eq("partner_id", partnerId),
      this.db
        .from("communication_templates")
        .select("*")
        .in("channel", ["whatsapp", "instagram", "poster", "campus_kit"]),
    ]);

    const typedPartner = (partner as CampusPartner | null) ?? null;
    const college = typedPartner
      ? ((
          await this.db
            .from("colleges")
            .select("*")
            .eq("id", typedPartner.college_id)
            .maybeSingle()
        ).data as College | null)
      : null;

    const assignments = [];
    for (const cp of (cps ?? []) as CampaignPartner[]) {
      const [{ data: camp }, { data: link }, { count }] = await Promise.all([
        this.db.from("campaigns").select("*").eq("id", cp.campaign_id).maybeSingle(),
        this.db
          .from("tracking_links")
          .select("*")
          .eq("campaign_id", cp.campaign_id)
          .eq("owner_type", "partner")
          .eq("owner_id", partnerId)
          .maybeSingle(),
        this.db
          .from("registrations")
          .select("id", { count: "exact", head: true })
          .eq("campaign_id", cp.campaign_id)
          .eq("partner_id", partnerId)
          .neq("status", "cancelled"),
      ]);
      if (camp) {
        assignments.push({
          campaign: camp as Campaign,
          assignment: cp,
          trackingLink: (link as TrackingLink | null) ?? null,
          registrationsCount: count ?? 0,
        });
      }
    }

    return {
      partner: typedPartner,
      college,
      assignments,
      kitTemplates: (kits ?? []) as CommunicationTemplate[],
    };
  }

  async createTrackingLink(
    input: Omit<TrackingLink, "id" | "created_at">
  ): Promise<TrackingLink> {
    const { data, error } = await this.db
      .from("tracking_links")
      .insert({ ...input, code: input.code.trim().toUpperCase() })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as TrackingLink;
  }

  async toggleTrackingLink(
    id: string,
    active: boolean
  ): Promise<TrackingLink | null> {
    const { data, error } = await this.db
      .from("tracking_links")
      .update({ active })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as TrackingLink | null) ?? null;
  }

  async createStudent(
    input: Omit<Student, "id" | "created_at" | "updated_at">
  ): Promise<Student> {
    const { data, error } = await this.db
      .from("students")
      .insert({
        ...input,
        normalized_email: normalizeEmail(input.normalized_email),
        roll_number: input.roll_number ? normalizeRollNumber(input.roll_number) : null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Student;
  }

  async updateStudent(
    id: string,
    patch: Partial<Student>
  ): Promise<Student | null> {
    const cleanPatch = { ...patch };
    if (cleanPatch.normalized_email) {
      cleanPatch.normalized_email = normalizeEmail(cleanPatch.normalized_email);
    }
    if (cleanPatch.roll_number !== undefined) {
      cleanPatch.roll_number = cleanPatch.roll_number
        ? normalizeRollNumber(cleanPatch.roll_number)
        : null;
    }
    const { data, error } = await this.db
      .from("students")
      .update(cleanPatch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Student | null) ?? null;
  }

  async deleteStudent(id: string): Promise<boolean> {
    const { error } = await this.db.from("students").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  async addStudentNote(
    studentId: string,
    authorId: string | null,
    note: string
  ): Promise<StudentNote> {
    const { data, error } = await this.db
      .from("student_notes")
      .insert({ student_id: studentId, author_id: authorId, note })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as StudentNote;
  }

  async getStudentDetails(studentId: string) {
    const [{ data: student }, { data: regs }, { data: comms }, { data: notes }, { count }] =
      await Promise.all([
        this.db.from("students").select("*").eq("id", studentId).maybeSingle(),
        this.db.from("registrations").select("*").eq("student_id", studentId),
        this.db.from("communication_logs").select("*").eq("student_id", studentId),
        this.db
          .from("student_notes")
          .select("*")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        this.db
          .from("registrations")
          .select("id", { count: "exact", head: true })
          .eq("referred_by_student_id", studentId)
          .neq("status", "cancelled"),
      ]);

    const typedStudent = (student as Student | null) ?? null;
    const college = typedStudent
      ? ((
          await this.db
            .from("colleges")
            .select("*")
            .eq("id", typedStudent.college_id)
            .maybeSingle()
        ).data as College | null)
      : null;

    return {
      student: typedStudent,
      college,
      registrations: (regs ?? []) as Registration[],
      communications: (comms ?? []) as CommunicationLog[],
      notes: (notes ?? []) as StudentNote[],
      referralsMadeCount: count ?? 0,
    };
  }

  async updateRegistrationStatus(
    id: string,
    status: Registration["status"]
  ): Promise<Registration | null> {
    const { data, error } = await this.db
      .from("registrations")
      .update({ status })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Registration | null) ?? null;
  }

  async recordAttendance(
    registrationId: string,
    status: AttendanceRecord["status"]
  ): Promise<AttendanceRecord> {
    const { data, error } = await this.db
      .from("attendance")
      .upsert(
        {
          registration_id: registrationId,
          status,
          recorded_at: new Date().toISOString(),
        },
        { onConflict: "registration_id" }
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (status === "attended" || status === "no_show") {
      await this.db
        .from("registrations")
        .update({ status })
        .eq("id", registrationId);
    }
    return data as AttendanceRecord;
  }

  async enqueueOutreachItems(
    items: Array<{
      campaignId: string;
      studentId: string;
      templateId: string | null;
    }>
  ) {
    let added = 0;
    let skippedDuplicates = 0;
    for (const item of items) {
      const { error } = await this.db.from("outreach_queue").insert({
        campaign_id: item.campaignId,
        student_id: item.studentId,
        template_id: item.templateId,
        status: "pending",
        approval_status: "pending",
      });
      if (error) {
        skippedDuplicates++;
      } else {
        added++;
      }
    }
    return { added, skippedDuplicates };
  }

  async approveOutreachItems(
    ids: string[],
    approverId: string,
    templateId?: string | null
  ) {
    let approved = 0;
    let outboxCreated = 0;
    const now = new Date().toISOString();

    for (const id of ids) {
      const { data: item } = await this.db
        .from("outreach_queue")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (!item) continue;

      const [{ data: student }, { data: campaign }] = await Promise.all([
        this.db.from("students").select("*").eq("id", item.student_id).maybeSingle(),
        this.db.from("campaigns").select("*").eq("id", item.campaign_id).maybeSingle(),
      ]);
      if (!student || !campaign) continue;

      if (!student.marketing_permission || student.do_not_contact) {
        await this.db
          .from("outreach_queue")
          .update({
            status: "skipped",
            error_reason: "Marketing permission missing or do-not-contact active.",
          })
          .eq("id", id);
        continue;
      }

      const activeTemplateId = templateId ?? item.template_id;
      await this.db
        .from("outreach_queue")
        .update({
          approval_status: "approved",
          status: "queued",
          approved_by: approverId,
          approved_at: now,
          template_id: activeTemplateId,
        })
        .eq("id", id);
      approved++;

      const [{ data: college }, { data: tmpl }] = await Promise.all([
        this.db.from("colleges").select("name").eq("id", student.college_id).maybeSingle(),
        activeTemplateId
          ? this.db
              .from("communication_templates")
              .select("subject, body")
              .eq("id", activeTemplateId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const { error: outboxErr } = await this.db.from("automation_outbox").insert({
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
        idempotency_key: `email-outreach:${item.campaign_id}:${item.student_id}`,
        status: "pending",
        is_simulated: campaign.mode === "demo",
      });
      if (!outboxErr) outboxCreated++;
    }

    return { approved, outboxCreated };
  }

  async rejectOutreachItems(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const { data } = await this.db
      .from("outreach_queue")
      .update({ approval_status: "rejected", status: "skipped" })
      .in("id", ids)
      .select("id");
    return data?.length ?? 0;
  }

  async createTemplate(
    input: Omit<CommunicationTemplate, "id" | "created_at" | "updated_at">
  ): Promise<CommunicationTemplate> {
    const { data, error } = await this.db
      .from("communication_templates")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as CommunicationTemplate;
  }

  async updateTemplate(
    id: string,
    patch: Partial<CommunicationTemplate>
  ): Promise<CommunicationTemplate | null> {
    const { data, error } = await this.db
      .from("communication_templates")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as CommunicationTemplate | null) ?? null;
  }

  async createExpense(
    input: Omit<Expense, "id" | "created_at" | "entry_type" | "reverses_expense_id">
  ): Promise<Expense> {
    if (input.amount_paise <= 0) {
      throw new Error("Expense amount must be greater than zero.");
    }
    const { data, error } = await this.db
      .from("expenses")
      .insert({ ...input, entry_type: "expense" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Expense;
  }

  async reverseExpense(
    expenseId: string,
    description: string
  ): Promise<Expense | null> {
    const { data: orig } = await this.db
      .from("expenses")
      .select("*")
      .eq("id", expenseId)
      .maybeSingle();
    if (!orig || orig.entry_type !== "expense") return null;

    const { data: existingRev } = await this.db
      .from("expenses")
      .select("id")
      .eq("reverses_expense_id", expenseId)
      .maybeSingle();
    if (existingRev) return null;

    const { data, error } = await this.db
      .from("expenses")
      .insert({
        campaign_id: orig.campaign_id,
        channel: orig.channel,
        partner_id: orig.partner_id,
        description: description || `Reversal: ${orig.description}`,
        amount_paise: -Math.abs(orig.amount_paise),
        entry_type: "reversal",
        reverses_expense_id: orig.id,
        expense_date: new Date().toISOString().slice(0, 10),
        is_simulated: orig.is_simulated,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Expense;
  }

  async upsertBudgetAllocations(
    campaignId: string,
    allocations: Array<{ channel: string; allocated_amount_paise: number }>
  ): Promise<BudgetAllocation[]> {
    const rows = allocations.map((a) => ({
      campaign_id: campaignId,
      channel: a.channel,
      allocated_amount_paise: Math.max(0, Math.round(a.allocated_amount_paise)),
    }));
    const { data, error } = await this.db
      .from("budget_allocations")
      .upsert(rows, { onConflict: "campaign_id,channel" })
      .select("*");
    if (error) throw new Error(error.message);
    return (data ?? []) as BudgetAllocation[];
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
    const { data: experiment, error } = await this.db
      .from("experiments")
      .insert(experimentInput)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const variants: ExperimentVariant[] = [];
    for (const v of variantsInput) {
      const variantId = randomUUID();
      const { data: link, error: linkErr } = await this.db
        .from("tracking_links")
        .insert({
          campaign_id: experimentInput.campaign_id,
          code: v.trackingCode.trim().toUpperCase(),
          source:
            experimentInput.channel === "student_referral"
              ? "student_referral"
              : "campus",
          medium: "experiment",
          content_variant: v.name,
          owner_type: "experiment_variant",
          owner_id: variantId,
          active: true,
        })
        .select("*")
        .single();
      if (linkErr) throw new Error(linkErr.message);

      const { data: variant, error: varErr } = await this.db
        .from("experiment_variants")
        .insert({
          id: variantId,
          experiment_id: experiment.id,
          name: v.name,
          tracking_link_id: link.id,
          marketing_copy: v.marketingCopy,
          recorded_reach: v.recordedReach,
          expenditure_paise: v.expenditurePaise,
        })
        .select("*")
        .single();
      if (varErr) throw new Error(varErr.message);
      variants.push(variant as ExperimentVariant);
    }

    return { experiment: experiment as Experiment, variants };
  }

  async updateExperiment(
    id: string,
    patch: Partial<Experiment>
  ): Promise<Experiment | null> {
    const { data, error } = await this.db
      .from("experiments")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Experiment | null) ?? null;
  }

  async updateExperimentVariant(
    id: string,
    patch: Partial<ExperimentVariant>
  ): Promise<ExperimentVariant | null> {
    const { data, error } = await this.db
      .from("experiment_variants")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as ExperimentVariant | null) ?? null;
  }

  async enqueueOutboxEvent(input: {
    eventType: OutboxEventType;
    campaignId: string;
    entityId: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
    isSimulated?: boolean;
  }): Promise<AutomationOutboxEvent> {
    const { data: existing } = await this.db
      .from("automation_outbox")
      .select("*")
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();
    if (existing) return existing as AutomationOutboxEvent;

    const { data, error } = await this.db
      .from("automation_outbox")
      .insert({
        event_type: input.eventType,
        campaign_id: input.campaignId,
        entity_id: input.entityId,
        payload: input.payload,
        idempotency_key: input.idempotencyKey,
        status: "pending",
        is_simulated: input.isSimulated ?? true,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as AutomationOutboxEvent;
  }

  async claimOutboxEvents(
    eventType: OutboxEventType | null,
    limit: number,
    leaseSeconds: number
  ): Promise<AutomationOutboxEvent[]> {
    const { data, error } = await this.db.rpc("claim_automation_outbox_events", {
      p_event_type: eventType,
      p_limit: limit,
      p_lease_seconds: leaseSeconds,
    });
    if (error) throw new Error(error.message);
    return (data ?? []) as AutomationOutboxEvent[];
  }

  async reserveDemoConfirmation(id: string, claimToken: string, recipient: string): Promise<boolean> {
    const now = new Date();
    const { data, error } = await this.db.from("automation_outbox")
      .update({ status: "needs_review", lease_until: null, last_error: demoConfirmationReserved })
      .eq("id", id)
      .eq("claim_token", claimToken)
      .eq("status", "processing")
      .eq("event_type", "registration_confirmation")
      .eq("is_simulated", true)
      .is("demo_session_id", null)
      .like("idempotency_key", demoConfirmationKey + "%")
      .eq("payload->>inbox_fingerprint", inboxFingerprint(recipient))
      .gt("lease_until", now.toISOString())
      .lte("created_at", now.toISOString())
      .gt("created_at", new Date(now.getTime() - demoConfirmationWindowMs).toISOString())
      .select("id")
      .maybeSingle();
    if (error) throw new Error("Could not reserve the Gmail send.");
    return Boolean(data);
  }

  async completeOutboxEvent(input: {
    id: string;
    claimToken: string;
    providerReference?: string | null;
    deliveryStatus?: "drafted" | "sent" | "completed";
  }): Promise<AutomationOutboxEvent | null> {
    const sent = input.deliveryStatus === "sent";
    if (sent && !gmailMessageId.test(input.providerReference ?? "")) return null;
    let query = this.db
      .from("automation_outbox")
      .update({
        status: "completed",
        provider_reference: input.providerReference ?? null,
        lease_until: null,
        last_error: null,
      })
      .eq("id", input.id)
      .eq("claim_token", input.claimToken);
    query = sent
      ? query.eq("status", "needs_review").eq("last_error", demoConfirmationReserved)
          .eq("event_type", "registration_confirmation").like("idempotency_key", demoConfirmationKey + "%")
      : query.eq("status", "processing");
    const { data: evt, error } = await query
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!evt) return null;

    if (evt.event_type === "email_outreach") {
      await this.db
        .from("outreach_queue")
        .update({
          status: input.deliveryStatus === "sent" ? "sent" : input.deliveryStatus === "completed" ? "skipped" : "drafted",
          provider_reference: input.providerReference ?? null,
        })
        .eq("id", evt.entity_id);
    }

    await this.db.from("activity_logs").insert({
      campaign_id: evt.campaign_id,
      entity_type: "automation_outbox",
      entity_id: evt.id,
      action: `${evt.event_type}_completed`,
      status: "success",
      metadata: { provider_reference: input.providerReference ?? null, delivery_status: input.deliveryStatus ?? "completed" },
      is_simulated: evt.is_simulated,
    });

    return evt as AutomationOutboxEvent;
  }

  async failOutboxEvent(input: {
    id: string;
    claimToken: string;
    error: string;
    needsReview?: boolean;
  }): Promise<AutomationOutboxEvent | null> {
    const { data: evt } = await this.db
      .from("automation_outbox")
      .select("*")
      .eq("id", input.id)
      .eq("claim_token", input.claimToken)
      .maybeSingle();
    if (!evt || evt.status !== "processing") return null;

    const status = input.needsReview
      ? "needs_review"
      : evt.attempts >= 5
        ? "dead_letter"
        : "failed";
    const backoffSeconds = Math.min(3600, 30 * Math.pow(2, Math.max(0, evt.attempts - 1)));
    const nextAttempt = new Date(Date.now() + backoffSeconds * 1000).toISOString();

    const { data: updated, error } = await this.db
      .from("automation_outbox")
      .update({
        status,
        last_error: input.error,
        lease_until: null,
        next_attempt_at: nextAttempt,
      })
      .eq("id", input.id)
      .eq("claim_token", input.claimToken)
      .eq("status", "processing")
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (evt.event_type === "email_outreach") {
      await this.db
        .from("outreach_queue")
        .update({
          status: input.needsReview ? "needs_review" : "failed",
          error_reason: input.error,
        })
        .eq("id", evt.entity_id);
    }

    await this.db.from("activity_logs").insert({
      campaign_id: evt.campaign_id,
      entity_type: "automation_outbox",
      entity_id: evt.id,
      action: input.needsReview
        ? `${evt.event_type}_needs_review`
        : `${evt.event_type}_failed`,
      status: input.needsReview ? "warning" : "error",
      metadata: { error: input.error, attempts: evt.attempts },
      is_simulated: evt.is_simulated,
    });

    return (updated as AutomationOutboxEvent | null) ?? null;
  }

  async retryOutboxEvent(id: string): Promise<AutomationOutboxEvent | null> {
    const { data: evt } = await this.db
      .from("automation_outbox")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!evt || isDemoConfirmation(evt as AutomationOutboxEvent) || evt.status === "needs_review" || evt.status === "completed") {
      return null;
    }
    const { data, error } = await this.db
      .from("automation_outbox")
      .update({
        status: "pending",
        attempts: Math.min(evt.attempts, 4),
        next_attempt_at: new Date().toISOString(),
        lease_until: null,
      })
      .eq("id", id)
      .eq("status", evt.status)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as AutomationOutboxEvent | null) ?? null;
  }

  async resolveOutboxNeedsReview(
    id: string,
    resolution: "completed" | "failed",
    providerReference?: string | null
  ): Promise<AutomationOutboxEvent | null> {
    const { data: evt } = await this.db
      .from("automation_outbox")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!evt || isDemoConfirmation(evt as AutomationOutboxEvent) || evt.status !== "needs_review") return null;

    const { data, error } = await this.db
      .from("automation_outbox")
      .update({
        status: resolution,
        provider_reference: providerReference ?? evt.provider_reference,
      })
      .eq("id", id)
      .eq("status", evt.status)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (evt.event_type === "email_outreach") {
      await this.db
        .from("outreach_queue")
        .update({
          status: resolution === "completed" ? "drafted" : "failed",
          provider_reference: providerReference ?? null,
        })
        .eq("id", evt.entity_id);
    }
    return (data as AutomationOutboxEvent | null) ?? null;
  }

  async generateWorkshopReminders(campaignId?: string): Promise<number> {
    let query = this.db
      .from("campaigns")
      .select("*")
      .eq("status", "active")
      .not("workshop_at", "is", null);
    if (campaignId) query = query.eq("id", campaignId);
    const { data: camps } = await query;

    let created = 0;
    const nowMs = Date.now();
    for (const camp of (camps ?? []) as Campaign[]) {
      if (!camp.workshop_at) continue;
      const hoursUntil = (new Date(camp.workshop_at).getTime() - nowMs) / (1000 * 60 * 60);
      const windowTag =
        hoursUntil <= 1.2 && hoursUntil > 0
          ? "1h"
          : hoursUntil <= 24.5 && hoursUntil > 1.2
            ? "24h"
            : null;
      if (!windowTag) continue;

      const { data: regs } = await this.db
        .from("registrations")
        .select("id, student_id, referral_code, students(name, normalized_email, do_not_contact)")
        .eq("campaign_id", camp.id)
        .is("demo_session_id", null)
        .neq("status", "cancelled")
        .eq("workshop_communication_permission", true);

      for (const r of regs ?? []) {
        const studentObj = Array.isArray(r.students) ? r.students[0] : r.students;
        if (!studentObj || studentObj.do_not_contact) continue;
        const idempKey = `reminder:${windowTag}:${camp.id}:${r.student_id}`;
        const { error } = await this.db.from("automation_outbox").insert({
          event_type: "workshop_reminder",
          campaign_id: camp.id,
          entity_id: r.id,
          payload: {
            window: windowTag,
            student_name: studentObj.name,
            email: studentObj.normalized_email,
            campaign_name: camp.name,
            workshop_at: camp.workshop_at,
            workshop_url: camp.workshop_url,
            referral_code: r.referral_code,
          },
          idempotency_key: idempKey,
          status: "pending",
          is_simulated: camp.mode === "demo",
        });
        if (!error) created++;
      }
    }
    return created;
  }

  async listAutomationActivity(): Promise<ActivityLog[]> {
    const { data, error } = await this.db.from("activity_logs").select("*")
      .in("entity_type", ["automation_outbox", "n8n_integration"])
      .is("demo_session_id", null)
      .order("created_at", { ascending: false })
      .limit(250);
    if (error) throw new Error("Failed to read automation activity.");
    return (data ?? []) as ActivityLog[];
  }

  async logActivity(
    input: Omit<ActivityLog, "id" | "created_at">
  ): Promise<ActivityLog> {
    const { data, error } = await this.db
      .from("activity_logs")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as ActivityLog;
  }

  async resetDemoDataset(): Promise<void> {
    const data = buildDemoDataset();
    // Clear demo rows and re-upsert deterministically
    await this.db.from("campaigns").delete().eq("mode", "demo");
    await this.db.from("students").delete().eq("is_simulated", true);
    await this.db.from("campus_partners").delete().eq("is_simulated", true);
    await this.db.from("colleges").delete().eq("is_simulated", true);

    const upsert = async (table: string, rows: unknown[]) => {
      if (rows.length === 0) return;
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await this.db
          .from(table)
          .upsert(rows.slice(i, i + 200) as never[], { onConflict: "id" });
        if (error) throw new Error(`Reset upsert ${table}: ${error.message}`);
      }
    };

    await upsert("colleges", data.colleges);
    await upsert("campus_partners", data.campus_partners);
    await upsert("campaigns", data.campaigns);
    await upsert("campaign_partners", data.campaign_partners);
    await upsert("students", data.students);
    await upsert("student_notes", data.student_notes);
    await upsert("tracking_links", data.tracking_links);
    await upsert("registrations", data.registrations);
    await upsert("communication_templates", data.communication_templates);
    await upsert("outreach_queue", data.outreach_queue);
    await upsert("communication_logs", data.communication_logs);
    await upsert("automation_outbox", data.automation_outbox);
    await upsert("activity_logs", data.activity_logs);
    await upsert("expenses", data.expenses);
    await upsert("budget_allocations", data.budget_allocations);
    await upsert("experiments", data.experiments);
    await upsert("experiment_variants", data.experiment_variants);
    await upsert("analytics_events", data.analytics_events);
  }

  async createDemoSession(campaignId: string) {
    const sessionToken = randomUUID();
    const { data, error } = await this.db
      .from("demo_sessions")
      .insert({
        session_token: sessionToken,
        campaign_id: campaignId,
      })
      .select("id, session_token")
      .single();
    if (error) throw new Error(error.message);
    return { id: data.id as string, sessionToken: data.session_token as string };
  }

  async getDemoSession(sessionId: string) {
    const { data } = await this.db
      .from("demo_sessions")
      .select("id, campaign_id, action_count, planner_overrides, expires_at")
      .eq("id", sessionId)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (!data) return null;
    return {
      id: data.id as string,
      campaignId: data.campaign_id as string,
      actionCount: data.action_count as number,
      plannerOverrides: (data.planner_overrides as Record<string, unknown>) ?? {},
    };
  }

  async updateDemoSessionPlanner(
    sessionId: string,
    plannerOverrides: Record<string, unknown>
  ) {
    const { data, error } = await this.db
      .from("demo_sessions")
      .update({ planner_overrides: plannerOverrides })
      .eq("id", sessionId)
      .gt("expires_at", new Date().toISOString())
      .select("id")
      .maybeSingle();
    if (error || !data) throw new Error("Could not save the active demo session.");
  }

  async simulateDemoOutreachOutbox(
    sessionId: string,
    campaignId: string,
    studentIds: string[]
  ): Promise<number> {
    const sess = await this.getDemoSession(sessionId);
    if (!sess || sess.campaignId !== campaignId || sess.actionCount >= 50) return 0;

    let count = 0;
    for (const sid of studentIds.slice(0, Math.min(10, 50 - sess.actionCount))) {
      const { data: st } = await this.db
        .from("students")
        .select("id, name, normalized_email, marketing_permission, do_not_contact")
        .eq("id", sid)
        .eq("is_simulated", true)
        .or(`demo_session_id.is.null,demo_session_id.eq.${sessionId}`)
        .maybeSingle();
      if (!st || !st.marketing_permission || st.do_not_contact) continue;

      const idempKey = `demo-outreach:${sessionId}:${campaignId}:${sid}`;
      const { data: outboxRow, error } = await this.db
        .from("automation_outbox")
        .insert({
          event_type: "email_outreach",
          campaign_id: campaignId,
          entity_id: sid,
          payload: {
            student_id: sid,
            student_name: st.name,
            email_redacted: String(st.normalized_email).replace(
              /(^.{2}).*(@.*$)/,
              "$1***$2"
            ),
            demo_simulated: true,
          },
          idempotency_key: idempKey,
          status: "completed",
          attempts: 1,
          provider_reference: "simulated-reviewer-outreach-no-email",
          is_simulated: true,
          demo_session_id: sessionId,
        })
        .select("id")
        .single();

      if (!error && outboxRow) {
        await this.db.from("activity_logs").insert({
          campaign_id: campaignId,
          entity_type: "automation_outbox",
          entity_id: outboxRow.id,
          action: "demo_outreach_simulated",
          status: "simulated",
          metadata: { student_id: sid, demo_session_id: sessionId },
          is_simulated: true,
          demo_session_id: sessionId,
        });
        count++;
      }
    }

    if (count > 0) {
      await this.db
        .from("demo_sessions")
        .update({ action_count: sess.actionCount + count })
        .eq("id", sessionId);
    }

    return count;
  }

  async resetDemoSession(sessionId: string): Promise<void> {
    await Promise.all([
      this.db.from("automation_outbox").delete().eq("demo_session_id", sessionId),
      this.db.from("activity_logs").delete().eq("demo_session_id", sessionId),
      this.db.from("analytics_events").delete().eq("demo_session_id", sessionId),
      this.db.from("registrations").delete().eq("demo_session_id", sessionId),
      this.db.from("tracking_links").delete().eq("demo_session_id", sessionId),
      this.db.from("students").delete().eq("demo_session_id", sessionId),
      this.db
        .from("demo_sessions")
        .update({ action_count: 0, planner_overrides: {} })
        .eq("id", sessionId),
    ]);
  }
}
