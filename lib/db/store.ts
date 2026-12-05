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

export interface RegisterStudentInput {
  campaignSlug: string;
  name: string;
  email: string;
  collegeId: string;
  branch: string;
  academicYear: string;
  graduationYear: number | null;
  rollNumber: string | null;
  marketingPermission: boolean;
  workshopCommunicationPermission: boolean;
  trackingCode: string | null;
  utmMetadata: Record<string, string>;
  referralCode: string;
  referralAccessToken: string;
  demoSessionId?: string | null;
}

export type RegisterStudentResult =
  | {
      ok: true;
      registrationId: string;
      campaignId: string;
      campaignName: string;
      campaignSlug: string;
      workshopAt: string | null;
      referralCode: string;
      referralAccessToken: string;
      source: string;
      outboxId: string;
    }
  | {
      ok: false;
      errorCode:
        | "CAMPAIGN_NOT_FOUND"
        | "CAMPAIGN_CLOSED"
        | "COLLEGE_NOT_FOUND"
        | "DUPLICATE_REGISTRATION"
        | "SELF_REFERRAL_BLOCKED"
        | "VALIDATION_ERROR";
      message: string;
    };

export interface DataSnapshot {
  campaigns: Campaign[];
  colleges: College[];
  campus_partners: CampusPartner[];
  campaign_partners: CampaignPartner[];
  tracking_links: TrackingLink[];
  students: Student[];
  student_notes: StudentNote[];
  registrations: Registration[];
  communication_templates: CommunicationTemplate[];
  outreach_queue: OutreachQueueItem[];
  communication_logs: CommunicationLog[];
  automation_outbox: AutomationOutboxEvent[];
  activity_logs: ActivityLog[];
  expenses: Expense[];
  budget_allocations: BudgetAllocation[];
  experiments: Experiment[];
  experiment_variants: ExperimentVariant[];
  analytics_events: AnalyticsEvent[];
  attendance: AttendanceRecord[];
  demo_sessions?: import("@/types/domain").DemoSession[];
}

export interface DataStore {
  getCampaignSnapshot(
    campaignId?: string,
    options?: { demoSessionId?: string | null }
  ): Promise<{
    campaign: Campaign | null;
    campaigns: Campaign[];
    colleges: College[];
    partners: CampusPartner[];
    campaignPartners: CampaignPartner[];
    trackingLinks: TrackingLink[];
    students: Student[];
    registrations: Registration[];
    expenses: Expense[];
    budgetAllocations: BudgetAllocation[];
    experiments: Experiment[];
    experimentVariants: ExperimentVariant[];
    analyticsEvents: AnalyticsEvent[];
    attendance: AttendanceRecord[];
    templates: CommunicationTemplate[];
    outreachQueue: OutreachQueueItem[];
    outbox: AutomationOutboxEvent[];
    activityLogs: ActivityLog[];
    communicationLogs: CommunicationLog[];
  }>;

  // Public operations
  listCampaigns(): Promise<Campaign[]>;
  getCampaignBySlug(slug: string): Promise<Campaign | null>;
  getCampaignById(id: string): Promise<Campaign | null>;
  listColleges(): Promise<College[]>;
  registerStudent(input: RegisterStudentInput): Promise<RegisterStudentResult>;
  recordAnalyticsEvent(input: {
    campaignId: string;
    trackingCode?: string | null;
    eventType: AnalyticsEvent["event_type"];
    anonymousSessionId: string;
  }): Promise<void>;
  getReferralStatusByToken(token: string): Promise<{
    campaignName: string;
    campaignSlug: string;
    referralCode: string;
    referredCount: number;
    workshopAt: string | null;
  } | null>;

  // Campaign management
  createCampaign(
    input: Omit<Campaign, "id" | "created_at" | "updated_at">
  ): Promise<Campaign>;
  updateCampaign(
    id: string,
    patch: Partial<Campaign>
  ): Promise<Campaign | null>;
  duplicateCampaign(id: string): Promise<Campaign | null>;

  // Colleges
  createCollege(
    input: Omit<College, "id" | "created_at">
  ): Promise<College>;
  updateCollege(id: string, patch: Partial<College>): Promise<College | null>;

  // Campus Partners
  createPartner(
    input: Omit<CampusPartner, "id" | "created_at" | "updated_at">
  ): Promise<CampusPartner>;
  updatePartner(
    id: string,
    patch: Partial<CampusPartner>
  ): Promise<CampusPartner | null>;
  assignPartnerToCampaign(input: {
    campaignId: string;
    partnerId: string;
    registrationTarget: number;
    status: CampusPartner["status"];
    trackingCode: string;
  }): Promise<{ assignment: CampaignPartner; trackingLink: TrackingLink }>;
  getPartnerScopedSummary(partnerId: string): Promise<{
    partner: CampusPartner | null;
    college: College | null;
    assignments: Array<{
      campaign: Campaign;
      assignment: CampaignPartner;
      trackingLink: TrackingLink | null;
      registrationsCount: number;
    }>;
    kitTemplates: CommunicationTemplate[];
  }>;

  // Tracking links
  createTrackingLink(
    input: Omit<TrackingLink, "id" | "created_at">
  ): Promise<TrackingLink>;
  toggleTrackingLink(id: string, active: boolean): Promise<TrackingLink | null>;

  // Student CRM
  createStudent(
    input: Omit<Student, "id" | "created_at" | "updated_at">
  ): Promise<Student>;
  updateStudent(id: string, patch: Partial<Student>): Promise<Student | null>;
  deleteStudent(id: string): Promise<boolean>;
  addStudentNote(
    studentId: string,
    authorId: string | null,
    note: string
  ): Promise<StudentNote>;
  getStudentDetails(studentId: string): Promise<{
    student: Student | null;
    college: College | null;
    registrations: Registration[];
    communications: CommunicationLog[];
    notes: StudentNote[];
    referralsMadeCount: number;
  }>;

  // Registrations & Attendance
  updateRegistrationStatus(
    id: string,
    status: Registration["status"]
  ): Promise<Registration | null>;
  recordAttendance(
    registrationId: string,
    status: AttendanceRecord["status"]
  ): Promise<AttendanceRecord>;

  // Outreach & Templates
  enqueueOutreachItems(
    items: Array<{
      campaignId: string;
      studentId: string;
      templateId: string | null;
    }>
  ): Promise<{ added: number; skippedDuplicates: number }>;
  approveOutreachItems(
    ids: string[],
    approverId: string,
    templateId?: string | null
  ): Promise<{ approved: number; outboxCreated: number }>;
  rejectOutreachItems(ids: string[]): Promise<number>;
  createTemplate(
    input: Omit<CommunicationTemplate, "id" | "created_at" | "updated_at">
  ): Promise<CommunicationTemplate>;
  updateTemplate(
    id: string,
    patch: Partial<CommunicationTemplate>
  ): Promise<CommunicationTemplate | null>;

  // Expenses & Budgets
  createExpense(
    input: Omit<Expense, "id" | "created_at" | "entry_type" | "reverses_expense_id">
  ): Promise<Expense>;
  reverseExpense(expenseId: string, description: string): Promise<Expense | null>;
  upsertBudgetAllocations(
    campaignId: string,
    allocations: Array<{ channel: string; allocated_amount_paise: number }>
  ): Promise<BudgetAllocation[]>;

  // Experiments
  createExperiment(
    experiment: Omit<Experiment, "id" | "created_at">,
    variants: Array<{
      name: string;
      marketingCopy: string;
      trackingCode: string;
      recordedReach: number | null;
      expenditurePaise: number;
    }>
  ): Promise<{ experiment: Experiment; variants: ExperimentVariant[] }>;
  updateExperiment(
    id: string,
    patch: Partial<Experiment>
  ): Promise<Experiment | null>;
  updateExperimentVariant(
    id: string,
    patch: Partial<ExperimentVariant>
  ): Promise<ExperimentVariant | null>;

  // Automation Outbox & Activity Logs
  enqueueOutboxEvent(input: {
    eventType: OutboxEventType;
    campaignId: string;
    entityId: string;
    payload: Record<string, unknown>;
    idempotencyKey: string;
    isSimulated?: boolean;
  }): Promise<AutomationOutboxEvent>;
  claimOutboxEvents(
    eventType: OutboxEventType | null,
    limit: number,
    leaseSeconds: number
  ): Promise<AutomationOutboxEvent[]>;
  reserveDemoConfirmation(id: string, claimToken: string, recipient: string): Promise<boolean>;
  completeOutboxEvent(input: {
    id: string;
    claimToken: string;
    providerReference?: string | null;
    deliveryStatus?: "drafted" | "sent" | "completed";
  }): Promise<AutomationOutboxEvent | null>;
  failOutboxEvent(input: {
    id: string;
    claimToken: string;
    error: string;
    needsReview?: boolean;
  }): Promise<AutomationOutboxEvent | null>;
  retryOutboxEvent(id: string): Promise<AutomationOutboxEvent | null>;
  resolveOutboxNeedsReview(
    id: string,
    resolution: "completed" | "failed",
    providerReference?: string | null
  ): Promise<AutomationOutboxEvent | null>;
  generateWorkshopReminders(campaignId?: string): Promise<number>;
  listAutomationActivity(): Promise<ActivityLog[]>;
  logActivity(
    input: Omit<ActivityLog, "id" | "created_at">
  ): Promise<ActivityLog>;

  // Demo reset & isolated reviewer demo sessions
  resetDemoDataset(): Promise<void>;
  createDemoSession(campaignId: string): Promise<{ id: string; sessionToken: string }>;
  getDemoSession(sessionId: string): Promise<{
    id: string;
    campaignId: string;
    actionCount: number;
    plannerOverrides: Record<string, unknown>;
  } | null>;
  updateDemoSessionPlanner(
    sessionId: string,
    plannerOverrides: Record<string, unknown>
  ): Promise<void>;
  simulateDemoOutreachOutbox(
    sessionId: string,
    campaignId: string,
    studentIds: string[]
  ): Promise<number>;
  resetDemoSession(sessionId: string): Promise<void>;
}
