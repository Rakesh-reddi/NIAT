import {
  RegistrationsClient,
  type RegistrationDisplayRow,
} from "@/components/crm/registrations-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function RegistrationsPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s.name]));
  const collegeMap = new Map(snapshot.colleges.map((c) => [c.id, c.name]));
  const linkMap = new Map(snapshot.trackingLinks.map((t) => [t.id, t.code]));

  const rows: RegistrationDisplayRow[] = snapshot.registrations.map((r) => ({
    ...r,
    studentName: studentMap.get(r.student_id) ?? "Student",
    collegeName: collegeMap.get(r.college_id) ?? "College",
    trackingCode: r.tracking_link_id
      ? linkMap.get(r.tracking_link_id) ?? null
      : null,
  }));

  return <RegistrationsClient initialRegistrations={rows} />;
}
