// Staff-only handoff. This is deliberately not a public route or an email sender.
import { pathToFileURL } from "node:url";

export async function enrollmentLink(leadId, env) {
  const { CLOSE_API_KEY, CLOSE_ACCEPTED_STATUS_ID, WHOP_ENROLLMENT_URL } = env;
  if (!/^lead_[A-Za-z0-9]+$/.test(leadId || "")) throw new Error("Usage: npm run enrollment -- lead_ID");
  if (!CLOSE_API_KEY || !CLOSE_ACCEPTED_STATUS_ID || !WHOP_ENROLLMENT_URL) {
    throw new Error("Configure the Close API key, accepted lead status ID and private Whop URL.");
  }
  const url = new URL(WHOP_ENROLLMENT_URL);
  if (
    url.origin !== "https://whop.com" ||
    !/^\/checkout\/[^/]+/.test(url.pathname) ||
    url.username ||
    url.password
  ) {
    throw new Error("Use the HTTPS Whop hosted checkout URL for your approved mentorship plan.");
  }
  const result = await fetch(`https://api.close.com/api/v1/lead/${leadId}/?_fields=id,status_id`, {
    headers: { Authorization: `Basic ${Buffer.from(`${CLOSE_API_KEY}:`).toString("base64")}` },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw new Error("Could not verify the lead in Close.");
  const lead = await result.json();
  if (lead.id !== leadId || lead.status_id !== CLOSE_ACCEPTED_STATUS_ID) {
    throw new Error("The Close lead does not have the accepted status. No checkout link released.");
  }
  return url.href;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(
      "Private Whop enrollment link (share only with this accepted applicant):",
      await enrollmentLink(process.argv[2], process.env),
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
