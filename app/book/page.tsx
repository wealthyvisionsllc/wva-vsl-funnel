import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Calendar } from "@/components/calendar";
import { Subpage } from "@/components/subpage";
import { bookingAllowed, bookingCookie } from "@/lib/booking";

export const metadata = { title: "Schedule Your Strategy Call", robots: { index: false } };

export default async function Book() {
  const access = (await cookies()).get(bookingCookie.name)?.value;
  if (!bookingAllowed(access)) redirect("/apply");
  return (
    <Subpage
      eyebrow="Free strategy call"
      title="Choose a time to talk."
      intro="Check your time zone, select an available date and time, then confirm your details using the same email as your application."
    >
      <Calendar />
      <div className="panel follow">
        <h2>What to expect</h2>
        <p>
          Bring one recent trading decision you’d like to understand better. We’ll discuss your process, where
          you get stuck and your goals for the next six months.
        </p>
        <p>
          We’ll also cover the coaching schedule, the investment and whether WVA fits your needs. There’s no
          obligation to enroll.
        </p>
      </div>
    </Subpage>
  );
}
