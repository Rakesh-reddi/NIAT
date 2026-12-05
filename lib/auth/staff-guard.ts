import { redirect } from "next/navigation";
import { getAuthenticatedActor, type AuthenticatedActor } from "@/lib/auth/session";

export async function requireStaffPage(): Promise<AuthenticatedActor> {
  const actor = await getAuthenticatedActor();
  if (!actor) {
    redirect("/login");
  }
  if (actor.role === "campus_ambassador") {
    redirect("/ambassador");
  }
  return actor;
}
