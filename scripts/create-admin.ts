import { createClient } from "@supabase/supabase-js";
import { getSupabaseServerKey } from "../lib/env";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const { key: serviceKey } = getSupabaseServerKey(process.env);
  const email = (process.env.CGE_ADMIN_EMAIL || process.argv[2])?.trim().toLowerCase();
  const password = process.env.CGE_ADMIN_PASSWORD || process.argv[3];
  const fullName = process.argv[4] || "Campus Growth Admin";
  const role = process.argv[5] || "admin";

  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in environment."
    );
    process.exit(1);
  }
  if (!email || !password || password.length < 8) {
    console.error(
      "Set CGE_ADMIN_EMAIL and CGE_ADMIN_PASSWORD (at least 8 characters)."
    );
    process.exit(1);
  }
  if (!["admin", "growth_manager", "campus_ambassador"].includes(role)) {
    console.error("Role must be admin, growth_manager, or campus_ambassador.");
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: userRes, error: userErr } = await supabase.auth.admin.createUser(
    {
      email,
      password,
      email_confirm: true,
    }
  );
  if (userErr || !userRes.user) {
    console.error("Failed to create Auth user:", userErr?.code ?? "no user returned");
    process.exit(1);
  }

  const { error: profErr } = await supabase.from("profiles").upsert(
    {
      auth_user_id: userRes.user.id,
      full_name: fullName,
      email,
      role,
    },
    { onConflict: "auth_user_id" }
  );
  if (profErr) {
    console.error("Auth user was created but the profile could not be provisioned:", profErr.code);
    process.exit(1);
  }

  console.log(`Created Supabase Auth user and application profile with the ${role} role.`);
}

main().catch(() => {
  console.error("Admin provisioning failed unexpectedly.");
  process.exit(1);
});
