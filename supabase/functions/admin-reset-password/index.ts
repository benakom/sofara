import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// Super-admin password help for an ambassador. Two modes:
//   "email": send the normal reset email to the address on the account.
//   "link":  return a one-time reset link that the super admin passes on himself.
// The password itself is never seen or set by the admin.

const SITE_URL = "https://sofara.io";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: isSuper } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id).eq("role", "superadmin").maybeSingle();
    if (!isSuper) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const mode = body?.mode;
    if (mode !== "email" && mode !== "link") return json({ error: "Invalid mode" }, 400);
    if (!isUuid(body?.user_id)) return json({ error: "Invalid or missing ambassador id" }, 400);

    const { data: targetRole, error: roleErr } = await admin.from("user_roles").select("role").eq("user_id", body.user_id).eq("role", "superadmin").maybeSingle();
    if (roleErr) return json({ error: "Could not check this account" }, 500);
    if (targetRole) return json({ error: "Cannot reset a super admin account here" }, 400);

    // Always the sign-in address, never one supplied by the caller.
    const { data: target, error: targetErr } = await admin.auth.admin.getUserById(body.user_id);
    const email = target?.user?.email;
    if (targetErr || !email) return json({ error: "This ambassador has no sign-in account" }, 404);

    if (mode === "email") {
      const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/reset-password` });
      if (error) return json({ error: error.message }, 400);
      console.log("Password reset email requested", { by: userData.user.id, target: body.user_id });
      return json({ ok: true, email });
    }

    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "recovery", email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkErr || !tokenHash) return json({ error: linkErr?.message ?? "Unable to create the link" }, 400);
    console.log("Password reset link created", { by: userData.user.id, target: body.user_id });
    // Opens our own page, which spends the token only when the new password is submitted, so
    // WhatsApp previews and mail scanners cannot use it up. In the fragment: never sent to a server.
    return json({ ok: true, email, link: `${SITE_URL}/reset-password#token_hash=${encodeURIComponent(tokenHash)}` });
  } catch (e) {
    console.error("admin-reset-password failed", e);
    return json({ error: (e as Error).message }, 500);
  }
});
