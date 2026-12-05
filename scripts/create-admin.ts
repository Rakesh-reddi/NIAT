import { createClient } from "@supabase/supabase-js";
import { getSupabaseServerKey } from "../lib/env";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const { key: serviceKey } = getSupabaseServerKey(process.env);
  const email = process.argv[2];
  const password = process.argv[3];
  const fullName = process.argv[4] || "Campus Growth Admin";
  const role =
    (process.argv[5] as "admin" | "growth_manager" | "campus_ambassador") ||
    "admin";

  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in environment."
    );
    process.exit(1);
  }
  if (!email || !password || password.length < 8) {
    console.error(
      "Usage: npx tsx scripts/create-admin.ts <email> <password(8+ chars)> [full_name] [role]"
    );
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
    console.error("Failed to create Auth user:", userErr?.message);
    process.exit(1);
  }

  const { error: profErr } = await supabase.from("profiles").upsert(
    {
      auth_user_id: userRes.user.id,
      full_name: fullName,
      email: email.toLowerCase(),
      role,
    },
    { onConflict: "auth_user_id" }
  );
  if (profErr) {
    console.error("Failed to create profile row:", profErr.message);
    process.exit(1);
  }

  console.log(`Created ${role} user ${email} (auth_user_id=${userRes.user.id}).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
