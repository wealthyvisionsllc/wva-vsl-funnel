import { createHmac, timingSafeEqual } from "node:crypto";

const DAY = 60 * 60 * 24;

function secret() {
  return process.env.BOOKING_SECRET || (process.env.NODE_ENV === "development" ? "dev-booking-secret" : "");
}

export function issueBooking() {
  const key = secret();
  if (!key) return "";
  const expires = String(Date.now() + DAY * 1000);
  return `${expires}.${createHmac("sha256", key).update(expires).digest("hex")}`;
}

export function bookingAllowed(value?: string) {
  const key = secret();
  if (!key || !value) return false;
  const [expires, signature] = value.split(".");
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  const expected = createHmac("sha256", key).update(expires).digest("hex");
  const actual = Buffer.from(signature);
  const valid = Buffer.from(expected);
  return actual.length === valid.length && timingSafeEqual(actual, valid);
}

export const bookingCookie = {
  name: "wva_booking",
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DAY,
  },
};
