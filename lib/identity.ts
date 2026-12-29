export const identityCookie = {
  name: "wva_contact",
  options: {
    httpOnly: false,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  },
};

export function encodeIdentity(email: string, firstName = "") {
  return encodeURIComponent(JSON.stringify({ email: email.trim().toLowerCase(), firstName: firstName.trim() }));
}

export function decodeIdentity(value?: string | null) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as { email?: string; firstName?: string };
    if (!parsed.email || !parsed.email.includes("@")) return null;
    return { email: parsed.email.trim().toLowerCase(), firstName: parsed.firstName || "" };
  } catch {
    return null;
  }
}

export function readBrowserIdentity() {
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((row) => row.startsWith(`${identityCookie.name}=`));
  return decodeIdentity(match?.slice(identityCookie.name.length + 1));
}
