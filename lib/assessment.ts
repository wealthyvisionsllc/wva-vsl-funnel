import { z } from "zod";

export const questions = {
  experience: ["Just starting", "Under 6 months", "6–12 months", "1–3 years", "Over 3 years"],
  market: ["Futures", "Forex", "Both Futures and Forex", "Other"],
  coached: ["Yes", "No"],
  investment: [
    "Yes, I can invest at least $1,000 upfront if this is a fit",
    "No, I cannot invest $1,000 at this time",
  ],
  timeline: ["Immediately", "Within the next 30 days", "Later than 30 days", "I am just exploring"],
  hours: ["Less than 5 hours per week", "5–10 hours per week", "More than 10 hours per week"],
  coachable: [
    "Yes, I will follow a structured process and receive feedback",
    "No, I am not willing to follow a structured process",
  ],
  intent: [
    "I want education and a structured trading process",
    "I am looking for guaranteed profits, signals, or someone to trade for me",
  ],
} as const;

const paragraph = z.string().trim().min(10, "Please share at least 10 characters.").max(1200);
const text = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[^\r\n<>]+$/);
export const trading = z
  .object({
    experience: z.enum(questions.experience),
    market: z.enum(questions.market),
    otherMarket: z.string().trim().max(100).optional(),
  })
  .refine((d) => d.market !== "Other" || !!d.otherMarket?.trim(), {
    path: ["otherMarket"],
    message: "Tell us your primary market.",
  });

export const background = z
  .object({
    challenges: paragraph,
    coached: z.enum(questions.coached),
    coachingHistory: z.string().trim().max(800).optional(),
  })
  .refine((d) => d.coached !== "Yes" || !!d.coachingHistory?.trim(), {
    path: ["coachingHistory"],
    message: "Please describe your previous mentorship.",
  });

export const goals = z.object({
  goals: paragraph,
  investment: z.enum(questions.investment),
  timeline: z.enum(questions.timeline),
  hours: z.enum(questions.hours),
  coachable: z.enum(questions.coachable),
  intent: z.enum(questions.intent),
});
export const contact = z.object({
  name: text.refine((name) => /\S+\s+\S+/.test(name), "Enter your first and last name."),
  email: z.string().trim().max(254).pipe(z.email("Check your email address.")),
  phone: z
    .string()
    .trim()
    .max(28)
    .regex(/^\+?[\d .()-]+$/, "Check your phone number.")
    .refine((n) => /^\d{7,15}$/.test(n.replace(/\D/g, "")), "Enter a valid phone number with area code."),
  consent: z.literal(true),
  marketing: z.boolean(),
});
export const assessment = trading
  .and(background)
  .and(goals)
  .and(contact)
  .and(
    z.object({
      website: z.literal(""),
      utm: z.partialRecord(
        z.enum(["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id"]),
        z
          .string()
          .max(150)
          .regex(/^[^\r\n]*$/),
      ),
      token: z.string().max(2048),
    }),
  );
export type Application = z.infer<typeof assessment>;
export type Answers = Partial<Record<keyof Application, string | boolean>>;

// Beginners may qualify. Experience is recorded, but it is not a booking requirement.
export function qualifies(data: Application) {
  return (
    data.investment === questions.investment[0] &&
    (data.timeline === questions.timeline[0] || data.timeline === questions.timeline[1]) &&
    data.hours !== questions.hours[0] &&
    data.coachable === questions.coachable[0] &&
    data.intent === questions.intent[0]
  );
}
