import { CollegesClient, type CollegeWithMetrics } from "@/components/crm/colleges-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function CollegesPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  const colleges: CollegeWithMetrics[] = snapshot.colleges.map((col) => {
    const partnerIds = new Set(
      snapshot.partners.filter((p) => p.college_id === col.id).map((p) => p.id)
    );
    return {
      ...col,
      studentsCount: snapshot.students.filter((s) => s.college_id === col.id)
        .length,
      partnersCount: partnerIds.size,
      registrationsCount: snapshot.registrations.filter(
        (r) => r.college_id === col.id && r.status !== "cancelled"
      ).length,
      expenditurePaise: snapshot.expenses
        .filter((e) => e.partner_id && partnerIds.has(e.partner_id))
        .reduce((s, e) => s + e.amount_paise, 0),
    };
  });

  return <CollegesClient initialColleges={colleges} />;
}
