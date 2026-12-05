import { validateEnv } from "../lib/env";

const result = validateEnv(process.env);
console.log("=== Campus Growth Engine — Environment Diagnostic ===");
console.log(`Mode: ${result.mode}`);
console.log(`Vercel Hosted: ${result.isVercelHosted}`);
console.log(`Database Configured: ${result.database.configured} (${result.database.keyFormat})`);
console.log(`Auth Configured: ${result.authentication.configured}`);
console.log(`Demo Mode: ${result.demoMode} | Public Demo: ${result.publicDemoEnabled}`);
console.log(`Email Delivery Mode: ${result.emailDeliveryMode}`);
console.log("Integrations:", result.integrations);

if (result.errors.length > 0) {
  console.error("\nConfiguration Errors:");
  for (const err of result.errors) {
    console.error(`  [ERROR] ${err}`);
  }
}

if (result.warnings.length > 0) {
  console.warn("\nConfiguration Warnings:");
  for (const warn of result.warnings) {
    console.warn(`  [WARN] ${warn}`);
  }
}

if (!result.valid) {
  console.log(
    "\nTip: Copy .env.example to .env.local and fill Supabase credentials."
  );
  process.exit(1);
}
console.log("\nEnvironment check passed.");
