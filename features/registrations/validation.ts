import { z } from "zod";
import { isFinalYearEligible } from "@/lib/utils/format";

export const publicRegistrationSchema = z
  .object({
    campaignSlug: z.string().min(2).max(120),
    name: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Enter a valid email address").max(200),
    collegeId: z.string().uuid("Select a valid college"),
    branch: z.string().trim().min(2, "Engineering branch is required").max(100),
    academicYear: z.string().trim().min(1, "Academic year is required").max(60),
    graduationYear: z
      .number()
      .int()
      .min(2024)
      .max(2032)
      .nullable()
      .optional(),
    rollNumber: z.string().trim().max(40).nullable().optional(),
    privacyAcknowledged: z.literal(true, {
      error: "Please acknowledge the privacy notice to register.",
    }),
    workshopCommunicationPermission: z.boolean().default(true),
    marketingPermission: z.boolean().default(false),
    authorizeDemoConfirmation: z.boolean().optional(),
    trackingCode: z.string().trim().max(64).nullable().optional(),
    utmMetadata: z.record(z.string(), z.string()).optional(),
  })
  .superRefine((data, ctx) => {
    if (!isFinalYearEligible(data.academicYear, data.graduationYear ?? null)) {
      ctx.addIssue({
        code: "custom",
        path: ["academicYear"],
        message:
          "This workshop is restricted to final-year B.Tech / B.E. engineering students.",
      });
    }
  });

export type PublicRegistrationPayload = z.infer<typeof publicRegistrationSchema>;
