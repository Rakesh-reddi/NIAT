export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeRollNumber(rollNumber: string): string {
  return rollNumber.trim().toUpperCase().replace(/\s+/g, "");
}

const ELIGIBLE_ACADEMIC_YEARS = new Set([
  "4th year",
  "final year",
  "final year (4th year)",
  "iv year",
  "4",
  "year 4",
  "7th semester",
  "8th semester",
]);

export function isFinalYearEligible(
  academicYear: string,
  graduationYear?: number | null
): boolean {
  const normalized = academicYear.trim().toLowerCase();
  if (ELIGIBLE_ACADEMIC_YEARS.has(normalized)) {
    return true;
  }
  if (
    normalized.includes("final") ||
    normalized.includes("4th") ||
    normalized.includes("iv year")
  ) {
    return true;
  }
  if (graduationYear && (graduationYear === 2026 || graduationYear === 2027)) {
    return normalized === "4th" || normalized === "final";
  }
  return false;
}

export function formatINRFromPaise(
  paise: number,
  options: { decimals?: number } = {}
): string {
  const rupees = paise / 100;
  const hasFraction = paise % 100 !== 0;
  const decimals = options.decimals ?? (hasFraction ? 2 : 0);
  const sign = rupees < 0 ? "-" : "";
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(rupees));
  return `${sign}₹${formatted}`;
}

export function formatPct(value: number | null, decimals = 1): string {
  if (value === null || Number.isNaN(value) || !Number.isFinite(value)) {
    return "N/A";
  }
  return `${value.toFixed(decimals)}%`;
}

export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return "Not confirmed";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not confirmed";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
