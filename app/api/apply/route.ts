import { NextResponse } from "next/server";
import { assessment, qualifies } from "@/lib/assessment";
import { bookingCookie, issueBooking } from "@/lib/booking";
import { saveApplication } from "@/lib/integrations";
import { funnel } from "@/lib/site";
import { clientIp, fail, limited, readJson, requestOrigin, sameOrigin, verified } from "@/lib/http";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Please apply from the WVA website.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  if (limited(clientIp(request))) return fail(429, "Too many attempts. Please wait a minute and retry.");
  const parsedBody = await readJson(request);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = assessment.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Please check your answers and contact information.");
  try {
    if (!(await verified(parsed.data.token, requestOrigin(request).hostname)))
      return fail(403, "Verification failed. Please try again.");
    const qualified = qualifies(parsed.data);
    const token = qualified ? issueBooking() : "";
    if (qualified && !token) return fail(503, "Booking is not configured. Please try again later.");
    const { preview } = await saveApplication(parsed.data, qualified);
    const response = NextResponse.json({ next: qualified ? funnel.book : funnel.education, preview });
    if (token) response.cookies.set(bookingCookie.name, token, bookingCookie.options);
    return response;
  } catch {
    console.error("WVA: application verification or CRM delivery failed.");
    return fail(503, "We couldn’t confirm your application. Please try again in a few minutes.");
  }
}
