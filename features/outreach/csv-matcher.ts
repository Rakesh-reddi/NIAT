import Papa from "papaparse";
import { z } from "zod";
import { isFinalYearEligible, normalizeRollNumber } from "@/lib/utils/format";
import type { Campaign, College, OutreachQueueItem, Student } from "@/types/domain";

export const MAX_CSV_BYTES = 1_000_000; // 1 MB
export const MAX_CSV_ROWS = 2000;

const emailCheck = z.string().email();

export type CsvRowStatus =
  | "eligible"
  | "unmatched"
  | "invalid_email"
  | "ineligible"
  | "duplicate"
  | "without_permission";

export interface CsvOutreachPreviewRow {
  rowNumber: number;
  rawCollegeId: string;
  rawRollNumber: string;
  rawCampaignId: string;
  normalizedRollNumber: string;
  status: CsvRowStatus;
  reason: string;
  matchedStudentId?: string;
  matchedStudentName?: string;
  matchedStudentEmail?: string;
  matchedCollegeName?: string;
  matchedCampaignId?: string;
}

export interface CsvOutreachPreviewSummary {
  totalUploaded: number;
  matched: number;
  unmatched: number;
  invalidEmail: number;
  ineligible: number;
  duplicate: number;
  withoutPermission: number;
  eligibleForApproval: number;
  rows: CsvOutreachPreviewRow[];
}

export function parseAndMatchOutreachCsv(input: {
  csvContent: string;
  colleges: College[];
  students: Student[];
  campaigns: Campaign[];
  existingOutreach: OutreachQueueItem[];
  defaultCampaignId?: string;
}): { ok: true; summary: CsvOutreachPreviewSummary } | { ok: false; error: string } {
  const bytes = Buffer.byteLength(input.csvContent, "utf8");
  if (bytes > MAX_CSV_BYTES) {
    return {
      ok: false,
      error: `CSV file exceeds maximum size limit of ${MAX_CSV_BYTES / 1000} KB.`,
    };
  }

  const parsed = Papa.parse<Record<string, string>>(input.csvContent, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      ok: false,
      error: `CSV parsing error: ${parsed.errors[0].message}`,
    };
  }

  const headers = parsed.meta.fields ?? [];
  const requiredCols = ["college_id", "roll_number", "campaign_id"];
  for (const req of requiredCols) {
    if (!headers.includes(req)) {
      return {
        ok: false,
        error: `Missing required CSV column "${req}". Expected headers: college_id, roll_number, campaign_id.`,
      };
    }
  }

  if (parsed.data.length > MAX_CSV_ROWS) {
    return {
      ok: false,
      error: `CSV exceeds maximum limit of ${MAX_CSV_ROWS} rows per upload.`,
    };
  }

  // Lookup indexes
  const collegeByIdOrCode = new Map<string, College>();
  for (const col of input.colleges) {
    collegeByIdOrCode.set(col.id.toLowerCase(), col);
    if (col.short_code) {
      collegeByIdOrCode.set(col.short_code.trim().toLowerCase(), col);
    }
  }

  const campaignByIdOrCode = new Map<string, Campaign>();
  for (const camp of input.campaigns) {
    campaignByIdOrCode.set(camp.id.toLowerCase(), camp);
    campaignByIdOrCode.set(camp.code.trim().toLowerCase(), camp);
    campaignByIdOrCode.set(camp.slug.trim().toLowerCase(), camp);
  }

  const studentByCollegeAndRoll = new Map<string, Student>();
  for (const s of input.students) {
    if (!s.roll_number) continue;
    const key = `${s.college_id}::${normalizeRollNumber(s.roll_number)}`;
    studentByCollegeAndRoll.set(key, s);
  }

  const existingOutreachKeys = new Set(
    input.existingOutreach.map((o) => `${o.campaign_id}::${o.student_id}`)
  );
  const seenInUpload = new Set<string>();

  const rows: CsvOutreachPreviewRow[] = [];
  let matched = 0;
  let unmatched = 0;
  let invalidEmail = 0;
  let ineligible = 0;
  let duplicate = 0;
  let withoutPermission = 0;
  let eligibleForApproval = 0;

  parsed.data.forEach((raw, idx) => {
    const rowNumber = idx + 2; // accounting for header line
    const rawCollegeId = (raw.college_id ?? "").trim();
    const rawRollNumber = (raw.roll_number ?? "").trim();
    const rawCampaignId = (raw.campaign_id ?? "").trim();
    const normRoll = normalizeRollNumber(rawRollNumber);

    const college = collegeByIdOrCode.get(rawCollegeId.toLowerCase());
    const campaign =
      campaignByIdOrCode.get(rawCampaignId.toLowerCase()) ??
      (input.defaultCampaignId
        ? input.campaigns.find((c) => c.id === input.defaultCampaignId)
        : undefined);

    if (!college || !normRoll || !campaign) {
      unmatched++;
      rows.push({
        rowNumber,
        rawCollegeId,
        rawRollNumber,
        rawCampaignId,
        normalizedRollNumber: normRoll,
        status: "unmatched",
        reason: !college
          ? "Unknown college_id."
          : !campaign
            ? "Unknown campaign_id."
            : "Missing roll_number.",
      });
      return;
    }

    const student = studentByCollegeAndRoll.get(`${college.id}::${normRoll}`);
    if (!student) {
      unmatched++;
      rows.push({
        rowNumber,
        rawCollegeId,
        rawRollNumber,
        rawCampaignId,
        normalizedRollNumber: normRoll,
        status: "unmatched",
        reason: "No authorized CRM record matched this college_id + roll_number.",
        matchedCollegeName: college.name,
        matchedCampaignId: campaign.id,
      });
      return;
    }

    matched++;

    const dedupeKey = `${campaign.id}::${student.id}`;
    if (seenInUpload.has(dedupeKey) || existingOutreachKeys.has(dedupeKey)) {
      duplicate++;
      rows.push({
        rowNumber,
        rawCollegeId,
        rawRollNumber,
        rawCampaignId,
        normalizedRollNumber: normRoll,
        status: "duplicate",
        reason: seenInUpload.has(dedupeKey)
          ? "Duplicate row within uploaded CSV."
          : "Already exists in outreach queue for this campaign.",
        matchedStudentId: student.id,
        matchedStudentName: student.name,
        matchedStudentEmail: student.normalized_email,
        matchedCollegeName: college.name,
        matchedCampaignId: campaign.id,
      });
      return;
    }
    seenInUpload.add(dedupeKey);

    if (!emailCheck.safeParse(student.normalized_email).success) {
      invalidEmail++;
      rows.push({
        rowNumber,
        rawCollegeId,
        rawRollNumber,
        rawCampaignId,
        normalizedRollNumber: normRoll,
        status: "invalid_email",
        reason: "Student record does not have a valid email format.",
        matchedStudentId: student.id,
        matchedStudentName: student.name,
        matchedCollegeName: college.name,
        matchedCampaignId: campaign.id,
      });
      return;
    }

    if (!isFinalYearEligible(student.academic_year, student.graduation_year)) {
      ineligible++;
      rows.push({
        rowNumber,
        rawCollegeId,
        rawRollNumber,
        rawCampaignId,
        normalizedRollNumber: normRoll,
        status: "ineligible",
        reason: `Academic year "${student.academic_year}" does not match final-year eligibility.`,
        matchedStudentId: student.id,
        matchedStudentName: student.name,
        matchedStudentEmail: student.normalized_email,
        matchedCollegeName: college.name,
        matchedCampaignId: campaign.id,
      });
      return;
    }

    if (student.do_not_contact || !student.marketing_permission) {
      withoutPermission++;
      rows.push({
        rowNumber,
        rawCollegeId,
        rawRollNumber,
        rawCampaignId,
        normalizedRollNumber: normRoll,
        status: "without_permission",
        reason: student.do_not_contact
          ? "Suppressed: do_not_contact is enabled."
          : "Missing promotional marketing permission.",
        matchedStudentId: student.id,
        matchedStudentName: student.name,
        matchedStudentEmail: student.normalized_email,
        matchedCollegeName: college.name,
        matchedCampaignId: campaign.id,
      });
      return;
    }

    eligibleForApproval++;
    rows.push({
      rowNumber,
      rawCollegeId,
      rawRollNumber,
      rawCampaignId,
      normalizedRollNumber: normRoll,
      status: "eligible",
      reason: "Matched authorized final-year student with marketing permission.",
      matchedStudentId: student.id,
      matchedStudentName: student.name,
      matchedStudentEmail: student.normalized_email,
      matchedCollegeName: college.name,
      matchedCampaignId: campaign.id,
    });
  });

  return {
    ok: true,
    summary: {
      totalUploaded: parsed.data.length,
      matched,
      unmatched,
      invalidEmail,
      ineligible,
      duplicate,
      withoutPermission,
      eligibleForApproval,
      rows,
    },
  };
}
