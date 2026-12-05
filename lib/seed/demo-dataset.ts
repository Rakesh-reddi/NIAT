import type {
  ActivityLog,
  AnalyticsEvent,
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
  OutreachQueueItem,
  Registration,
  Student,
  StudentNote,
  TrackingLink,
} from "@/types/domain";

function makeUuid(prefix: string, num: number): string {
  const hex = num.toString(16).padStart(12, "0");
  return `00000000-0000-4000-${prefix}-${hex}`;
}

export interface DemoDataset {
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
}

const COLLEGE_DEFS = [
  {
    code: "COL-HYD-01",
    name: "Deccan Institute of Engineering & Innovation (Demo)",
    city: "Hyderabad",
    state: "Telangana",
    reach: 320,
    status: "active" as const,
  },
  {
    code: "COL-WGL-02",
    name: "Kakatiya School of Computing & Technology (Demo)",
    city: "Warangal",
    state: "Telangana",
    reach: 260,
    status: "active" as const,
  },
  {
    code: "COL-RJY-03",
    name: "Godavari Horizon Engineering College (Demo)",
    city: "Rajahmundry",
    state: "Andhra Pradesh",
    reach: 240,
    status: "active" as const,
  },
  {
    code: "COL-VJA-04",
    name: "Krishna Valley Institute of Technology (Demo)",
    city: "Vijayawada",
    state: "Andhra Pradesh",
    reach: 290,
    status: "active" as const,
  },
  {
    code: "COL-VIZ-05",
    name: "Coastal Bay Engineering Academy (Demo)",
    city: "Visakhapatnam",
    state: "Andhra Pradesh",
    reach: 310,
    status: "active" as const,
  },
  {
    code: "COL-GNT-06",
    name: "Amaravati Ridge College of Engineering (Demo)",
    city: "Guntur",
    state: "Andhra Pradesh",
    reach: 230,
    status: "active" as const,
  },
  {
    code: "COL-TPT-07",
    name: "Tirumala Crest Technical University (Demo)",
    city: "Tirupati",
    state: "Andhra Pradesh",
    reach: 250,
    status: "active" as const,
  },
  {
    code: "COL-KRM-08",
    name: "Telangana Frontier Tech Institute (Demo)",
    city: "Karimnagar",
    state: "Telangana",
    reach: 210,
    status: "active" as const,
  },
  {
    code: "COL-KKD-09",
    name: "Kakinada Harbor Engineering College (Demo)",
    city: "Kakinada",
    state: "Andhra Pradesh",
    reach: 220,
    status: "approved" as const,
  },
  {
    code: "COL-NLR-10",
    name: "Pennar River Institute of Science & Tech (Demo)",
    city: "Nellore",
    state: "Andhra Pradesh",
    reach: 200,
    status: "approved" as const,
  },
  {
    code: "COL-NZB-11",
    name: "Nizamabad Central Engineering Campus (Demo)",
    city: "Nizamabad",
    state: "Telangana",
    reach: 190,
    status: "approved" as const,
  },
  {
    code: "COL-KNL-12",
    name: "Rayalaseema Beacon Institute of Tech (Demo)",
    city: "Kurnool",
    state: "Andhra Pradesh",
    reach: 185,
    status: "interested" as const,
  },
  {
    code: "COL-ATP-13",
    name: "Anantapur Meridian Engineering School (Demo)",
    city: "Anantapur",
    state: "Andhra Pradesh",
    reach: 175,
    status: "interested" as const,
  },
  {
    code: "COL-KHM-14",
    name: "Khammam Greenbelt Tech Academy (Demo)",
    city: "Khammam",
    state: "Telangana",
    reach: 180,
    status: "contacted" as const,
  },
  {
    code: "COL-OGL-15",
    name: "Prakasam Vanguard College of Engineering (Demo)",
    city: "Ongole",
    state: "Andhra Pradesh",
    reach: 170,
    status: "prospect" as const,
  },
];

const FIRST_NAMES = [
  "Aarav", "Ananya", "Karthik", "Divya", "Rohan", "Sneha", "Vikram", "Pooja",
  "Harsha", "Meghana", "Siddharth", "Keerthi", "Pranav", "Niharika", "Teja",
  "Sai", "Lakshmi", "Nikhil", "Swathi", "Varun", "Bhavana", "Aditya", "Sravani",
  "Manoj", "Deepika", "Tarun", "Kavya", "Surya", "Pavani", "Arjun",
];

const LAST_NAMES = [
  "Reddy", "Rao", "Sharma", "Verma", "Naidu", "Chowdary", "Goud", "Patel",
  "Kulkarni", "Iyer", "Prasad", "Murthy", "Babu", "Menon", "Das",
];

const BRANCHES = [
  "CSE",
  "CSE (AI & ML)",
  "Information Technology",
  "ECE",
  "Data Science",
];

export function buildDemoDataset(referenceNow = new Date("2026-12-05T12:00:00.000Z")): DemoDataset {
  const dayMs = 24 * 60 * 60 * 1000;
  const startAt = new Date(referenceNow.getTime() - 4 * dayMs);
  const endAt = new Date(referenceNow.getTime() + 3 * dayMs);
  const campaignId = makeUuid("a100", 1);

  const campaigns: Campaign[] = [
    {
      id: campaignId,
      code: "AI60-001",
      slug: "ai-project-60",
      name: "Build Your First AI Project in 60 Minutes",
      description:
        "A free online workshop designed for final-year engineering students across Telangana & Andhra Pradesh interested in developing practical AI skills.",
      target_registrations: 500,
      budget_paise: 200_000, // ₹2,000
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      workshop_at: null, // Not confirmed
      workshop_url: null,
      status: "active",
      mode: "demo",
      settings: {
        target_geography: "Telangana and Andhra Pradesh",
        audience_eligibility: "Final-year B.Tech and B.E. students",
        hero_headline: "Don't Just Learn About AI. Start Building With It.",
        hero_subheadline: "Build Your First AI Project in 60 Minutes",
        value_proposition:
          "A free online workshop designed for final-year engineering students interested in developing practical AI skills.",
        channels: [
          "campus",
          "student_referral",
          "email",
          "whatsapp",
        ],
        disclaimer:
          "Assessment Prototype Disclaimer: Developed as a simulated campaign management prototype for the NxtWave Growth Intern Challenge. Not an official NxtWave product.",
      },
      created_at: startAt.toISOString(),
      updated_at: referenceNow.toISOString(),
    },
  ];

  // 15 fictional colleges
  const colleges: College[] = COLLEGE_DEFS.map((c, idx) => ({
    id: makeUuid("8010", idx + 1),
    short_code: c.code,
    name: c.name,
    city: c.city,
    state: c.state,
    website: `https://${c.code.toLowerCase()}.example.com`,
    relevant_branches: ["CSE", "CSE (AI & ML)", "IT", "ECE"],
    estimated_eligible_reach: c.reach,
    partnership_status: c.status,
    assigned_user_id: null,
    notes: "Fictional demonstration college record for Telangana/AP simulation.",
    is_simulated: true,
    created_at: startAt.toISOString(),
  }));

  // 20 fictional campus partners across the 15 colleges
  const partnerTypes = [
    "student_ambassador",
    "tech_club_rep",
    "placement_coordinator",
    "community_admin",
    "event_organizer",
  ] as const;

  const partnerStatuses = [
    "active", "active", "active", "active", "active",
    "active", "active", "active", "active", "active",
    "active", "active",
    "approved", "approved", "approved",
    "interested", "interested",
    "contacted", "contacted",
    "identified",
  ] as const;

  const partnerCodes = [
    "CAMP-7KD29", "CAMP-WGL02", "CAMP-RJY03", "CAMP-VJA04", "CAMP-VIZ05",
    "CAMP-GNT06", "CAMP-TPT07", "CAMP-KRM08", "CAMP-KKD09", "CAMP-NLR10",
    "CAMP-NZB11", "CAMP-HYD12", "CAMP-VJA13", "CAMP-VIZ14", "CAMP-WGL15",
    "CAMP-KNL16", "CAMP-ATP17", "CAMP-KHM18", "CAMP-OGL19", "CAMP-HYD20",
  ];

  const campus_partners: CampusPartner[] = partnerStatuses.map((status, idx) => {
    const collegeIdx = idx < 15 ? idx : idx % 10;
    const fname = FIRST_NAMES[(idx * 3 + 2) % FIRST_NAMES.length];
    const lname = LAST_NAMES[(idx * 5 + 1) % LAST_NAMES.length];
    return {
      id: makeUuid("b200", idx + 1),
      college_id: colleges[collegeIdx].id,
      name: `${fname} ${lname}`,
      email: `partner.${idx + 1}@example.com`,
      partner_type: partnerTypes[idx % partnerTypes.length],
      status,
      assigned_user_id: null,
      last_contact_at: new Date(startAt.getTime() + (idx % 3) * dayMs).toISOString(),
      next_action:
        status === "active"
          ? "Share 48-hour workshop reminder in branch WhatsApp groups"
          : status === "approved"
            ? "Send campus marketing kit and verify tracking link"
            : "Follow up on final-year student club reach",
      notes: "Fictional partner record for demo campaign AI60-001.",
      is_simulated: true,
      created_at: startAt.toISOString(),
      updated_at: referenceNow.toISOString(),
    };
  });

  // First 15 partners assigned to AI60-001
  const campaign_partners: CampaignPartner[] = campus_partners
    .slice(0, 15)
    .map((p, idx) => ({
      id: makeUuid("b210", idx + 1),
      campaign_id: campaignId,
      partner_id: p.id,
      registration_target: idx < 8 ? 25 : 15,
      status: p.status,
      created_at: startAt.toISOString(),
    }));

  // Tracking links: 15 partner links + 1 email link + 2 experiment links + 2 channel links
  const tracking_links: TrackingLink[] = [];
  for (let i = 0; i < 15; i++) {
    tracking_links.push({
      id: makeUuid("9300", i + 1),
      campaign_id: campaignId,
      code: partnerCodes[i],
      source: "campus",
      medium: "campus_partner",
      content_variant: campus_partners[i].partner_type,
      owner_type: "partner",
      owner_id: campus_partners[i].id,
      active: true,
      created_at: startAt.toISOString(),
    });
  }

  const emailLinkId = makeUuid("9300", 101);
  tracking_links.push({
    id: emailLinkId,
    campaign_id: campaignId,
    code: "EMAIL001",
    source: "email",
    medium: "authorized_outreach",
    content_variant: "roll_number_invite",
    owner_type: "channel",
    owner_id: null,
    active: true,
    created_at: startAt.toISOString(),
  });

  const expVariantALinkId = makeUuid("9300", 102);
  const expVariantBLinkId = makeUuid("9300", 103);
  const exp2VariantALinkId = makeUuid("9300", 104);
  const exp2VariantBLinkId = makeUuid("9300", 105);
  const exp3VariantALinkId = makeUuid("9300", 106);
  const exp3VariantBLinkId = makeUuid("9300", 107);

  tracking_links.push(
    {
      id: expVariantALinkId,
      campaign_id: campaignId,
      code: "EXP-A001",
      source: "campus",
      medium: "messaging_test",
      content_variant: "project_before_graduation",
      owner_type: "experiment_variant",
      owner_id: makeUuid("9601", 1),
      active: true,
      created_at: startAt.toISOString(),
    },
    {
      id: expVariantBLinkId,
      campaign_id: campaignId,
      code: "EXP-B001",
      source: "campus",
      medium: "messaging_test",
      content_variant: "placements_practical_ai",
      owner_type: "experiment_variant",
      owner_id: makeUuid("9601", 2),
      active: true,
      created_at: startAt.toISOString(),
    },
    {
      id: exp2VariantALinkId,
      campaign_id: campaignId,
      code: "EXP-CLUB1",
      source: "campus",
      medium: "distribution_test",
      content_variant: "tech_club_rep",
      owner_type: "experiment_variant",
      owner_id: makeUuid("9601", 3),
      active: true,
      created_at: startAt.toISOString(),
    },
    {
      id: exp2VariantBLinkId,
      campaign_id: campaignId,
      code: "EXP-AMB1",
      source: "campus",
      medium: "distribution_test",
      content_variant: "student_ambassador",
      owner_type: "experiment_variant",
      owner_id: makeUuid("9601", 4),
      active: true,
      created_at: startAt.toISOString(),
    },
    {
      id: exp3VariantALinkId,
      campaign_id: campaignId,
      code: "EXP-REF1",
      source: "student_referral",
      medium: "referral_copy_test",
      content_variant: "standard_referral",
      owner_type: "experiment_variant",
      owner_id: makeUuid("9601", 5),
      active: true,
      created_at: startAt.toISOString(),
    },
    {
      id: exp3VariantBLinkId,
      campaign_id: campaignId,
      code: "EXP-REF2",
      source: "student_referral",
      medium: "referral_copy_test",
      content_variant: "learn_with_friends",
      owner_type: "experiment_variant",
      owner_id: makeUuid("9601", 6),
      active: true,
      created_at: startAt.toISOString(),
    }
  );

  // 450 fictional students
  // First 347 will register:
  //   0..206 (207 students): campus registrations
  //   207..238 (32 students): email registrations
  //   239..346 (108 students): referral registrations (pointing to students 0..238!)
  // Remaining 347..449 (103 students): unregistered CRM pool (for CSV outreach demo!)
  const students: Student[] = [];
  for (let i = 0; i < 450; i++) {
    const collegeIdx = i % 15;
    const college = colleges[collegeIdx];
    const fname = FIRST_NAMES[i % FIRST_NAMES.length];
    const lname = LAST_NAMES[Math.floor(i / FIRST_NAMES.length) % LAST_NAMES.length];
    const numStr = String(i + 1).padStart(3, "0");
    const collegeShort = college.short_code?.split("-")[1] ?? "GEN";
    const rollNumber = `22${collegeShort}${numStr}`;

    // Make students 430..444 3rd Year (ineligible) and 415..429 without marketing permission,
    // and 410..414 do_not_contact=true so CSV import shows realistic breakdown!
    const isIneligibleYear = i >= 430 && i < 445;
    const isDoNotContact = i >= 410 && i < 415;
    const hasMarketingPerm = !(i >= 415 && i < 430) && !isDoNotContact && i % 5 !== 4;
    const isRegistered = i < 347;

    students.push({
      id: makeUuid("8100", i + 1),
      name: `${fname} ${lname} ${numStr}`,
      normalized_email: `student.${numStr}@example.com`,
      phone: null,
      roll_number: i < 440 ? rollNumber : null,
      college_id: college.id,
      branch: BRANCHES[i % BRANCHES.length],
      academic_year: isIneligibleYear ? "3rd Year" : "4th Year",
      graduation_year: isIneligibleYear ? 2028 : 2027,
      source: isRegistered
        ? i < 207
          ? "campus"
          : i < 239
            ? "email"
            : "student_referral"
        : "college_directory_import",
      marketing_permission: hasMarketingPerm,
      permission_source: hasMarketingPerm ? "campus_opt_in_list" : null,
      permission_at: hasMarketingPerm ? startAt.toISOString() : null,
      do_not_contact: isDoNotContact,
      lifecycle_status: isRegistered ? (i % 4 === 0 ? "confirmed" : "registered") : "identified",
      internal_notes:
        i === 0
          ? "Active peer sharer in Deccan CSE final-year cohort."
          : "",
      is_simulated: true,
      created_at: startAt.toISOString(),
      updated_at: referenceNow.toISOString(),
    });
  }

  // Build 347 registrations in chronological order over the first 4 days
  const registrations: Registration[] = [];
  const studentTrackingLinks: TrackingLink[] = [];

  // Helper to produce deterministic spread across days 0..3
  function getRegTimestamp(idx: number, total: number): string {
    const progress = idx / total;
    const offsetHours = Math.floor(progress * 92) + 2; // 2h to 94h after start
    return new Date(startAt.getTime() + offsetHours * 60 * 60 * 1000).toISOString();
  }

  // First create 207 campus + 32 email registrations so referrals can legitimately point to earlier owners
  for (let i = 0; i < 239; i++) {
    const student = students[i];
    const isCampus = i < 207;
    const partnerIdx = i % 15;
    const trackingLink = isCampus ? tracking_links[partnerIdx] : tracking_links[15];
    const referralCode = `REF-SIM${String(i + 1).padStart(4, "0")}`;
    const regAt = getRegTimestamp(i, 347);
    const regId = makeUuid("b400", i + 1);

    registrations.push({
      id: regId,
      campaign_id: campaignId,
      student_id: student.id,
      normalized_email: student.normalized_email,
      college_id: student.college_id,
      source: isCampus ? "campus" : "email",
      tracking_link_id: trackingLink.id,
      partner_id: isCampus ? campus_partners[partnerIdx].id : null,
      referred_by_student_id: null,
      referral_code: referralCode,
      referral_access_token: `tok-sim-${String(i + 1).padStart(4, "0")}-demo`,
      status: i % 4 === 0 ? "confirmed" : "registered",
      workshop_communication_permission: true,
      utm_metadata: {
        utm_source: isCampus ? "campus" : "email",
        utm_medium: isCampus ? "partner_link" : "roll_outreach",
      },
      is_simulated: true,
      registered_at: regAt,
    });

    studentTrackingLinks.push({
      id: makeUuid("9310", i + 1),
      campaign_id: campaignId,
      code: referralCode,
      source: "student_referral",
      medium: "referral",
      content_variant: "post_register_share",
      owner_type: "student",
      owner_id: student.id,
      active: true,
      created_at: regAt,
    });
  }

  // Create 108 referral registrations referencing earlier registrations (indices 0..49)
  for (let j = 0; j < 108; j++) {
    const i = 239 + j;
    const student = students[i];
    // Referrer must be an earlier registrant (from index 0..53 so several students get 2-4 referrals for a meaningful leaderboard)
    const referrerIdx = j % 48;
    const referrerReg = registrations[referrerIdx];
    const referrerLink = studentTrackingLinks[referrerIdx];
    const referralCode = `REF-SIM${String(i + 1).padStart(4, "0")}`;
    const regAt = getRegTimestamp(i, 347);
    const regId = makeUuid("b400", i + 1);

    registrations.push({
      id: regId,
      campaign_id: campaignId,
      student_id: student.id,
      normalized_email: student.normalized_email,
      college_id: student.college_id,
      source: "student_referral",
      tracking_link_id: referrerLink.id,
      partner_id: null,
      referred_by_student_id: referrerReg.student_id,
      referral_code: referralCode,
      referral_access_token: `tok-sim-${String(i + 1).padStart(4, "0")}-demo`,
      status: i % 4 === 0 ? "confirmed" : "registered",
      workshop_communication_permission: true,
      utm_metadata: {
        utm_source: "student_referral",
        utm_medium: "whatsapp_share",
      },
      is_simulated: true,
      registered_at: regAt,
    });

    studentTrackingLinks.push({
      id: makeUuid("9310", i + 1),
      campaign_id: campaignId,
      code: referralCode,
      source: "student_referral",
      medium: "referral",
      content_variant: "post_register_share",
      owner_type: "student",
      owner_id: student.id,
      active: true,
      created_at: regAt,
    });
  }

  tracking_links.push(...studentTrackingLinks);

  // Expenses: ₹1,100 (110,000 paise) total
  const expenses: Expense[] = [
    {
      id: makeUuid("9500", 1),
      campaign_id: campaignId,
      channel: "campus",
      partner_id: campus_partners[0].id,
      description: "Campus ambassador printed QR posters (Hyderabad & Warangal)",
      amount_paise: 30_000, // ₹300
      entry_type: "expense",
      reverses_expense_id: null,
      expense_date: new Date(startAt.getTime() + dayMs).toISOString().slice(0, 10),
      is_simulated: true,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9500", 2),
      campaign_id: campaignId,
      channel: "campus",
      partner_id: campus_partners[3].id,
      description: "Tech club demo-session coordination micro-grant (AP colleges)",
      amount_paise: 20_000, // ₹200
      entry_type: "expense",
      reverses_expense_id: null,
      expense_date: new Date(startAt.getTime() + 2 * dayMs).toISOString().slice(0, 10),
      is_simulated: true,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9500", 3),
      campaign_id: campaignId,
      channel: "student_referral",
      partner_id: null,
      description: "Student referral study-group challenge recognition badges & credits",
      amount_paise: 35_000, // ₹350
      entry_type: "expense",
      reverses_expense_id: null,
      expense_date: new Date(startAt.getTime() + 2 * dayMs).toISOString().slice(0, 10),
      is_simulated: true,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9500", 4),
      campaign_id: campaignId,
      channel: "email",
      partner_id: null,
      description: "Creative asset variant design & landing page copy testing",
      amount_paise: 25_000, // ₹250
      entry_type: "expense",
      reverses_expense_id: null,
      expense_date: new Date(startAt.getTime() + 3 * dayMs).toISOString().slice(0, 10),
      is_simulated: true,
      created_at: startAt.toISOString(),
    },
  ];

  // Planned budget allocations: ₹2,000 total
  const budget_allocations: BudgetAllocation[] = [
    { id: makeUuid("9510", 1), campaign_id: campaignId, channel: "campus", allocated_amount_paise: 80_000 },
    { id: makeUuid("9510", 2), campaign_id: campaignId, channel: "student_referral", allocated_amount_paise: 70_000 },
    { id: makeUuid("9510", 3), campaign_id: campaignId, channel: "creative_testing", allocated_amount_paise: 30_000 },
    { id: makeUuid("9510", 4), campaign_id: campaignId, channel: "contingency", allocated_amount_paise: 20_000 },
  ];

  // Communication templates (including Marketing Assets variants)
  const communication_templates: CommunicationTemplate[] = [
    {
      id: makeUuid("8700", 1),
      campaign_id: campaignId,
      channel: "email",
      name: "Authorized Roll-Number Invitation (Project-Focused)",
      subject: "Build your first AI project in 60 minutes — free final-year workshop",
      body:
        "Hi {{student_name}},\n\nAs a final-year engineering student at {{college_name}}, you are invited to our hands-on online workshop: {{campaign_name}}.\n\nIn 60 minutes, you will go from concept to a working AI mini-project you can discuss in technical interviews.\n\nRegister here: {{registration_link}}\n\nYou received this email because your campus opt-in record permits workshop updates. Reply or opt out anytime.",
      variant_label: "Variant A",
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 2),
      campaign_id: campaignId,
      channel: "whatsapp",
      name: "WhatsApp Community Blast — Variant A (Project Before Graduation)",
      subject: null,
      body:
        "Build Your First AI Project Before Graduation.\n\nFinal-year B.Tech/B.E. students: join the free 60-minute hands-on workshop \"Build Your First AI Project in 60 Minutes\".\n\nRegister with your campus link: {{registration_link}}",
      variant_label: "Variant A",
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 3),
      campaign_id: campaignId,
      channel: "whatsapp",
      name: "WhatsApp Community Blast — Variant B (Placement Practical Skills)",
      subject: null,
      body:
        "Prepare for Placements with Practical AI Skills.\n\nBuild a live AI project in 60 minutes — free online workshop tailored for final-year engineering students.\n\nReserve your seat: {{registration_link}}",
      variant_label: "Variant B",
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 4),
      campaign_id: campaignId,
      channel: "campus_kit",
      name: "Campus Ambassador Outreach & Distribution Playbook",
      subject: "Campus Kit: Build Your First AI Project in 60 Minutes",
      body:
        "1. Share your unique campus registration link in your 4th-year CSE, IT, and ECE class groups.\n2. Post the 3-bullet workshop overview right after lab hours.\n3. Follow up once with interested peers using the learn-together message.\n\nTracking link: {{registration_link}}",
      variant_label: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 5),
      campaign_id: campaignId,
      channel: "whatsapp",
      name: "Technical Club Collaboration Pitch",
      subject: null,
      body:
        "Hi {{student_name}} / Tech Club Lead at {{college_name}},\n\nWe are running a free 60-minute hands-on AI project workshop for final-year engineering students. Would your coding club like a dedicated cohort tracking link for members?\n\nPreview page: {{registration_link}}",
      variant_label: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 6),
      campaign_id: campaignId,
      channel: "whatsapp",
      name: "Student Referral Invitation (Learn With Friends)",
      subject: null,
      body:
        "Hey! I just registered for the free workshop \"Build Your First AI Project in 60 Minutes\" for final-year engineering students. Join with my link so we can build it together: {{registration_link}}",
      variant_label: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 7),
      campaign_id: campaignId,
      channel: "email",
      name: "Workshop 24-Hour & 1-Hour Reminder",
      subject: "Reminder: {{campaign_name}} starts soon",
      body:
        "Hi {{student_name}},\n\nQuick reminder for {{campaign_name}}. Keep your laptop and browser ready.\n\nInvite a classmate before the session begins: {{registration_link}}",
      variant_label: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8700", 8),
      campaign_id: campaignId,
      channel: "instagram",
      name: "Instagram Caption & Poster Copy",
      subject: null,
      body:
        "Don't just read AI tutorials—ship your first working AI mini-project in 60 minutes. Free online workshop for final-year B.Tech & B.E. students. Link in bio: {{registration_link}}",
      variant_label: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
  ];

  // 3 Default Marketing Experiments
  const experiments: Experiment[] = [
    {
      id: makeUuid("9600", 1),
      campaign_id: campaignId,
      name: "Placement-focused vs Project-focused Messaging",
      hypothesis:
        "Final-year students respond at a higher conversion rate to concrete project building ('before graduation') than broad placement framing.",
      channel: "campus",
      audience_definition: "Final-year CSE/IT/ECE students across 6 Telangana & AP colleges",
      primary_metric: "registration_conversion_rate",
      success_threshold: ">= 15% relative lift in visit-to-registration conversion with n >= 100 visits per variant",
      status: "running",
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      decision: "Collecting data — minimum visit sample reached; evaluating final day stability",
      learning_notes: "Variant A showing stronger engagement in CSE cohorts; placement framing performs well with ECE.",
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9600", 2),
      campaign_id: campaignId,
      name: "Campus Club vs Ambassador Distribution",
      hypothesis:
        "Technical club official channels produce higher initial trust and lower CPR than individual ambassador forwards.",
      channel: "campus",
      audience_definition: "Final-year students in Tier-1 & Tier-2 AP/TS campuses",
      primary_metric: "cost_per_registration",
      success_threshold: "CPR <= ₹3.50 and >= 20 registrations per partner",
      status: "running",
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      decision: "In progress",
      learning_notes: "Tech club posts drive immediate spikes; ambassadors generate sustained follow-up referrals.",
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9600", 3),
      campaign_id: campaignId,
      name: "Standard Referral Message vs Learn-With-Friends Message",
      hypothesis:
        "Framing referral links around building an AI project with classmates increases share-to-registration yield.",
      channel: "student_referral",
      audience_definition: "Post-registration final-year students on confirmation screen",
      primary_metric: "referral_conversion_rate",
      success_threshold: ">= 20% share-to-registration conversion",
      status: "running",
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      decision: "In progress",
      learning_notes: "Learn-with-friends WhatsApp prefill is preferred by 2nd-tier campus cohorts.",
      created_at: startAt.toISOString(),
    },
  ];

  const experiment_variants: ExperimentVariant[] = [
    {
      id: makeUuid("9601", 1),
      experiment_id: experiments[0].id,
      name: "Variant A — Project Before Graduation",
      tracking_link_id: expVariantALinkId,
      marketing_copy: "Build Your First AI Project Before Graduation.",
      recorded_reach: 420,
      expenditure_paise: 12_500,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9601", 2),
      experiment_id: experiments[0].id,
      name: "Variant B — Placements With Practical AI",
      tracking_link_id: expVariantBLinkId,
      marketing_copy: "Prepare for Placements with Practical AI Skills.",
      recorded_reach: 410,
      expenditure_paise: 12_500,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9601", 3),
      experiment_id: experiments[1].id,
      name: "Variant A — Tech Club Channel",
      tracking_link_id: exp2VariantALinkId,
      marketing_copy: "Official college AI & coding club cohort invite.",
      recorded_reach: 500,
      expenditure_paise: 20_000,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9601", 4),
      experiment_id: experiments[1].id,
      name: "Variant B — Student Ambassador Channel",
      tracking_link_id: exp2VariantBLinkId,
      marketing_copy: "Peer-to-peer student ambassador class group share.",
      recorded_reach: 480,
      expenditure_paise: 30_000,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9601", 5),
      experiment_id: experiments[2].id,
      name: "Variant A — Standard Referral",
      tracking_link_id: exp3VariantALinkId,
      marketing_copy: "Register for the free AI project workshop using my referral link.",
      recorded_reach: null,
      expenditure_paise: 15_000,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9601", 6),
      experiment_id: experiments[2].id,
      name: "Variant B — Learn With Friends",
      tracking_link_id: exp3VariantBLinkId,
      marketing_copy: "You're registered! Invite your classmates and learn AI together.",
      recorded_reach: null,
      expenditure_paise: 20_000,
      created_at: startAt.toISOString(),
    },
  ];

  // Sample analytics events (960 unique session visits across links so landing conversion rate works)
  const analytics_events: AnalyticsEvent[] = [];
  for (let v = 0; v < 960; v++) {
    const link =
      v < 520
        ? tracking_links[v % 15]
        : v < 650
          ? tracking_links[15]
          : v < 740
            ? tracking_links[16]
            : v < 820
              ? tracking_links[17]
              : tracking_links[207 + (v % 108)];
    analytics_events.push({
      id: makeUuid("b900", v + 1),
      campaign_id: campaignId,
      tracking_link_id: link?.id ?? null,
      event_type: "page_visit",
      anonymous_session_id: `sim-sess-${String(v + 1).padStart(4, "0")}`,
      is_simulated: true,
      created_at: getRegTimestamp(v % 347, 347),
    });
  }
  for (let r = 0; r < registrations.length; r++) {
    analytics_events.push({
      id: makeUuid("b910", r + 1),
      campaign_id: campaignId,
      tracking_link_id: registrations[r].tracking_link_id,
      event_type: "registration_complete",
      anonymous_session_id: `sim-reg-sess-${String(r + 1).padStart(4, "0")}`,
      is_simulated: true,
      created_at: registrations[r].registered_at,
    });
  }

  // Sample outreach queue items (unregistered eligible students)
  const outreach_queue: OutreachQueueItem[] = [
    {
      id: makeUuid("8800", 1),
      campaign_id: campaignId,
      student_id: students[350].id,
      status: "approved",
      approval_status: "approved",
      approved_by: null,
      approved_at: startAt.toISOString(),
      template_id: communication_templates[0].id,
      provider_reference: null,
      error_reason: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
    {
      id: makeUuid("8800", 2),
      campaign_id: campaignId,
      student_id: students[351].id,
      status: "pending",
      approval_status: "pending",
      approved_by: null,
      approved_at: null,
      template_id: communication_templates[0].id,
      provider_reference: null,
      error_reason: null,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
  ];

  // Simulated communication logs & activity logs (explicitly is_simulated=true, NEVER marked as verified Gmail execution)
  const communication_logs: CommunicationLog[] = [
    {
      id: makeUuid("8810", 1),
      campaign_id: campaignId,
      student_id: students[0].id,
      channel: "email",
      message_type: "registration_confirmation_simulated",
      provider_reference: null,
      status: "simulated_pending_n8n",
      is_simulated: true,
      created_at: registrations[0].registered_at,
    },
    {
      id: makeUuid("8810", 2),
      campaign_id: campaignId,
      student_id: students[207].id,
      channel: "email",
      message_type: "authorized_outreach_simulated",
      provider_reference: null,
      status: "simulated_draft_preview",
      is_simulated: true,
      created_at: registrations[207].registered_at,
    },
  ];

  const automation_outbox: AutomationOutboxEvent[] = [
    {
      id: makeUuid("9700", 1),
      event_type: "registration_confirmation",
      campaign_id: campaignId,
      entity_id: registrations[0].id,
      payload: {
        registration_id: registrations[0].id,
        student_name: students[0].name,
        email: students[0].normalized_email,
        campaign_name: campaigns[0].name,
        referral_code: registrations[0].referral_code,
        note: "Simulated seeded outbox item awaiting live n8n worker.",
      },
      idempotency_key: `sim-reg-confirm:${campaignId}:${students[0].id}`,
      status: "pending",
      attempts: 0,
      next_attempt_at: referenceNow.toISOString(),
      lease_until: null,
      claim_token: null,
      provider_reference: null,
      last_error: null,
      is_simulated: true,
      created_at: registrations[0].registered_at,
      updated_at: registrations[0].registered_at,
    },
    {
      id: makeUuid("9700", 2),
      event_type: "email_outreach",
      campaign_id: campaignId,
      entity_id: outreach_queue[0].id,
      payload: {
        outreach_id: outreach_queue[0].id,
        student_id: students[350].id,
        student_name: students[350].name,
        email: students[350].normalized_email,
        campaign_name: campaigns[0].name,
        note: "Simulated approved outreach event queued for n8n Gmail draft workflow.",
      },
      idempotency_key: `sim-outreach:${campaignId}:${students[350].id}`,
      status: "pending",
      attempts: 0,
      next_attempt_at: referenceNow.toISOString(),
      lease_until: null,
      claim_token: null,
      provider_reference: null,
      last_error: null,
      is_simulated: true,
      created_at: startAt.toISOString(),
      updated_at: startAt.toISOString(),
    },
  ];

  const activity_logs: ActivityLog[] = [
    {
      id: makeUuid("9710", 1),
      campaign_id: campaignId,
      actor_id: null,
      entity_type: "campaign",
      entity_id: campaignId,
      action: "demo_dataset_seeded",
      status: "simulated",
      metadata: {
        registrations: 347,
        campus: 207,
        referral: 108,
        email: 32,
        expenditure_paise: 110_000,
      },
      is_simulated: true,
      created_at: startAt.toISOString(),
    },
    {
      id: makeUuid("9710", 2),
      campaign_id: campaignId,
      actor_id: null,
      entity_type: "partner",
      entity_id: campus_partners[0].id,
      action: "partner_tracking_link_issued",
      status: "simulated",
      metadata: { code: partnerCodes[0] },
      is_simulated: true,
      created_at: startAt.toISOString(),
    },
  ];

  const student_notes: StudentNote[] = [
    {
      id: makeUuid("8110", 1),
      student_id: students[0].id,
      author_id: null,
      note: "Active peer referrer in Hyderabad CSE cohort (simulated note).",
      created_at: startAt.toISOString(),
    },
  ];

  return {
    campaigns,
    colleges,
    campus_partners,
    campaign_partners,
    tracking_links,
    students,
    student_notes,
    registrations,
    communication_templates,
    outreach_queue,
    communication_logs,
    automation_outbox,
    activity_logs,
    expenses,
    budget_allocations,
    experiments,
    experiment_variants,
    analytics_events,
  };
}
