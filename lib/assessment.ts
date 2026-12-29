import { z } from "zod";

export const questions = {
  experience: ["Less than 6 months", "6 months - 1 year", "1 - 3 years", "3 - 5 years", "5+ years"],
  challenge: [
    "Lack of a proven strategy",
    "Emotional/psychological discipline",
    "Risk management",
    "Consistency in execution",
    "Not enough capital",
    "Time management",
    "Understanding market structure",
  ],
  commitment: ["Yes, I'm 100% committed", "I'm interested but still exploring", "I'm not sure yet"],
  goals: [
    "A structured trading process",
    "More consistent execution",
    "Better risk management",
    "Stronger discipline and psychology",
    "Accountability and coaching",
    "The ability to trade independently",
  ],
  time: ["Less than 1 hour", "1 - 2 hours", "2 - 4 hours", "4 - 6 hours", "Full-time (6+ hours)"],
  income: ["Under $2,000", "$2,000 - $5,000", "$5,000 - $10,000", "$10,000 - $20,000", "$20,000+"],
  investment: [
    "Yes, I'm ready to invest in my future",
    "I need to know more before committing",
    "Not at this time",
  ],
  timeline: ["Immediately", "Within the next 30 days", "Later than 30 days", "I am just exploring"],
} as const;

const text = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[^\r\n<>]+$/);

export const phone = z
  .string()
  .trim()
  .max(28)
  .regex(/^\+?[\d .()-]+$/, "Check your phone number.")
  .refine((n) => /^\d{7,15}$/.test(n.replace(/\D/g, "")), "Enter a valid phone number with area code.");

export const identity = z.object({
  firstName: text,
  email: z.string().trim().max(254).pipe(z.email("Check your email address.")),
  phone,
  followUp: z.literal(true),
});

export const trading = z.object({
  experience: z.enum(questions.experience),
  challenge: z.enum(questions.challenge),
});

export const background = z.object({
  commitment: z.enum(questions.commitment),
  goals: z.enum(questions.goals),
  time: z.enum(questions.time),
});

export const readiness = z.object({
  income: z.enum(questions.income),
  investment: z.enum(questions.investment),
  timeline: z.enum(questions.timeline),
});

export const contact = z.object({
  lastName: text,
  consent: z.literal(true),
  marketing: z.boolean(),
});

export const assessment = identity
  .and(trading)
  .and(background)
  .and(readiness)
  .and(contact)
  .and(
    z.object({
      name: z.string().trim().max(201).optional(),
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
  )
  .transform((data) => ({
    ...data,
    name: `${data.firstName} ${data.lastName}`.trim(),
  }));
export type Application = z.infer<typeof assessment>;
export type Answers = Partial<Record<keyof Application | "followUp", string | boolean>>;

// Unqualified if income is under $2,000, they cannot invest now, or they cannot start within 30 days.
export function qualifies(data: Application) {
  return (
    data.income !== questions.income[0] &&
    data.investment !== questions.investment[2] &&
    (data.timeline === questions.timeline[0] || data.timeline === questions.timeline[1])
  );
}
