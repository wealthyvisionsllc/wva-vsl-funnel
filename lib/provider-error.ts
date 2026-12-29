export function logProviderError(input: {
  provider: string;
  eventId?: string;
  step: string;
  error: unknown;
}) {
  const error = input.error instanceof Error ? input.error.message : String(input.error || "unknown");
  console.error(
    "[PROVIDER_ERROR]",
    JSON.stringify({
      provider: input.provider,
      eventId: input.eventId || "",
      step: input.step,
      error,
    }),
  );
}

export function previewForceFailure(request: Request) {
  return process.env.VERCEL_ENV === "preview" && request.headers.get("x-wva-force-failure") === "1";
}

export async function runDownstream<T>(
  provider: string,
  eventId: string,
  work: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; response: Response }> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    logProviderError({ provider, eventId, step: "downstream-write", error });
    return { ok: false, response: Response.json({ ok: false }, { status: 500 }) };
  }
}
