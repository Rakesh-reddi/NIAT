import { StudentsClient } from "@/components/crm/students-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function StudentsPage() {
  const actor = await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  return (
    <StudentsClient
      initialStudents={snapshot.students}
      colleges={snapshot.colleges}
      actorRole={actor.role}
    />
  );
}
