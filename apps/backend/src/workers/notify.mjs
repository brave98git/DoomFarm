import { createClient } from "@supabase/supabase-js";
const env = process.env;
for (const k of [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
])
  if (!env[k]) throw Error("Missing " + k);
const client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
async function rpc(name, args = {}) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw Error(error.message);
  return data;
}
await rpc("df_deadlines");
for (const job of await rpc("df_claim_alerts")) {
  try {
    const wa = job.channel === "whatsapp",
      from = wa ? env.TWILIO_WHATSAPP_FROM : env.TWILIO_SMS_FROM;
    if (!from) throw Error("Sender missing");
    const digits = job.phone.replace(/[^0-9]/g, "");
    const body = new URLSearchParams({
      To: (wa ? "whatsapp:" : "") + "+" + digits,
      From: from,
    });
    if (wa) {
      if (!env.TWILIO_WHATSAPP_CONTENT_SID)
        throw Error("Approved WhatsApp template required");
      body.set("ContentSid", env.TWILIO_WHATSAPP_CONTENT_SID);
      body.set(
        "ContentVariables",
        JSON.stringify({ 1: job.title, 2: job.body }),
      );
    } else body.set("Body", "DoomFarm: " + job.title + " — " + job.body);
    const result = await fetch(
      "https://api.twilio.com/2010-04-01/Accounts/" +
        encodeURIComponent(env.TWILIO_ACCOUNT_SID) +
        "/Messages.json",
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(
              env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN,
            ).toString("base64"),
        },
        body,
        signal: AbortSignal.timeout(20000),
      },
    );
    if (!result.ok) throw Error("Provider HTTP " + result.status);
    const delivered = await result.json();
    await rpc("df_mark_sent", { p_id: job.job_id, p_sid: delivered.sid });
  } catch (error) {
    console.error("Notification job", job.job_id, error.message);
    process.exitCode = 1;
  }
}
