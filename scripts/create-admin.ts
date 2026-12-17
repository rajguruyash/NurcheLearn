/**
 * Creates (or promotes) an admin account. Admins sign in with an emailed code, so there is no password.
 *   npm run create-admin -- you@nurche.com "Your Name"
 * Defaults to SEED_ADMIN_EMAIL when no email is passed.
 */
import { adminClient, need } from "./_env";

async function main() {
  const email = (process.argv[2] ?? process.env.SEED_ADMIN_EMAIL ?? need("SEED_ADMIN_EMAIL")).trim().toLowerCase();
  const name = process.argv[3] ?? "Nurche Admin";
  const supabase = adminClient();

  const { data: existing } = await supabase.from("profiles").select("id, role").eq("email", email).maybeSingle();
  if (existing) {
    await supabase.auth.admin.updateUserById(existing.id, { app_metadata: { role: "admin" } });
    await supabase.from("profiles").update({ role: "admin", is_active: true }).eq("id", existing.id);
    console.log(`Promoted existing user ${email} to admin.`);
    return;
  }
  const { error } = await supabase.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: name },
    app_metadata: { role: "admin" },
  });
  if (error) throw error;
  console.log(`Admin created: ${email}. Sign in at /login with an emailed code.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
