import { z } from "zod";
import { fail, readJson, sameOrigin } from "@/lib/http";
import { encodeIdentity, identityCookie } from "@/lib/identity";
import { emailFromReplayToken } from "@/lib/replay-token";

const payload = z.object({ token: z.string().min(3).max(500) });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const previewOk = process.env.VERCEL_ENV === "preview" && !!origin && !!host && new URL(origin).host === host;
  if (!sameOrigin(request) && !previewOk) return fail(403, "Please open this link from the WVA website.");
  const parsedBody = await readJson(request, 2048);
  if ("error" in parsedBody && parsedBody.error) return parsedBody.error;
  const parsed = payload.safeParse(parsedBody.body);
  if (!parsed.success) return fail(422, "Invalid replay link.");
  const email = emailFromReplayToken(parsed.data.token);
  if (!email) return fail(401, "Invalid replay link.");
  const response = Response.json({ ok: true, email });
  response.headers.append(
    "Set-Cookie",
    `${identityCookie.name}=${encodeIdentity(email)}; Path=/; Max-Age=${identityCookie.options.maxAge}; SameSite=Lax`,
  );
  return response;
}
