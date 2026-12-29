// Public content only. Keep webhook and verification secrets in .env.local.
export type StudentStory = {
  verified: true;
  category: string;
  attribution: string;
  quote?: string;
  video?: string;
  captions?: string;
  image?: string;
  alt?: string;
};

export const brand = {
  name: "Wealthy Visions Academy",
  logo: { mark: "/wva-mark.png", wordmark: "/wva-wordmark.png" },
  emerald: "#36eca1",
  background: "#060908",
  founder: "Abel Melendez",
  title: "Futures & Forex Trading Mentorship",
  description:
    "Develop your own trading playbook with Abel Melendez and Wealthy Visions Academy. Explore six months of faith-centered Futures and Forex group coaching.",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  socials: [] as { name: string; url: string }[],
};

export const funnel = {
  apply: "/apply",
  book: "/book",
  education: "/education",
  thanks: "/thank-you",
  community: "https://whop.com/wealthy-visions-academy/free-community1/",
  course: "https://whop.com/checkout/plan_O1f89sOLNYUld",
  courseName: "WVA Basics Trading Course",
  coursePrice: "$49",
  calendar: process.env.NEXT_PUBLIC_CALENDAR_URL || "",
  analytics: process.env.NEXT_PUBLIC_GA_ID || "",
  pixel: process.env.NEXT_PUBLIC_META_PIXEL_ID || "",
  turnstile: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "",
  acTracking: process.env.NEXT_PUBLIC_AC_TRACKING_ACCOUNT || "",
  vslOfferAt: Number(process.env.NEXT_PUBLIC_VSL_OFFER_AT || "0") || 0,
  cta: "Apply For Your Free Strategy Call",
  mentorshipCta: "Apply For Mentorship",
};

export const media = {
  poster: "/vsl-poster.webp",
  vsl: "https://youtu.be/cSA4ODVGtjA", // Hosted MP4, YouTube, or Vimeo URL
  captions: "",
  duration: "15:01",
  thankYouVideo: "",
  portrait: "/abel-park.webp",
  dashboard: "",
  stories: [
    {
      verified: true,
      category: "Student story",
      attribution: "Jeanice Lewis",
      video: "/stories/jeanice-lewis.mp4",
      image: "/stories/jeanice-lewis.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "Jose Lopez",
      video: "/stories/jose-lopez.mp4",
      image: "/stories/jose-lopez.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "Michael Anderson",
      video: "/stories/michael-anderson.mp4",
      image: "/stories/michael-anderson.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "Christian Giraldo",
      video: "/stories/christian-giraldo.mp4",
      image: "/stories/christian-giraldo.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "Charles",
      video: "/stories/charles.mp4",
      image: "/stories/charles.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "DJ Keez",
      video: "/stories/dj-keez.mp4",
      image: "/stories/dj-keez.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "Gravity",
      video: "/stories/gravity.mp4",
      image: "/stories/gravity.webp",
    },
    {
      verified: true,
      category: "Student story",
      attribution: "Eric Lewis",
      video: "/stories/eric-lewis.mp4",
      image: "/stories/eric-lewis.webp",
    },
  ] as StudentStory[],
};

export const hero = {
  pre: "For traders who are tired of starting over",
  title: "You've Learned How to Trade.",
  accent: "Now It's Time to Learn How to Become a Trader.",
  subtitle:
    "Discover the structured, faith-centered trading framework designed to help you eliminate guesswork, master your execution and build the skills necessary to become an independent trader.",
  note: "For serious traders who are ready to commit to their development.",
  trust: [
    "Trading educator since 2019",
    "Thousands of traders educated",
    "Structured trading methodology",
    "Faith-centered community",
  ],
};

export const pain = {
  title: "You're Not Starting From Zero. So Why Does It Still Feel Like You Are?",
  points: [
    "You understand the charts, but struggle to execute consistently.",
    "You have winning days followed by emotional losing days.",
    "You keep changing strategies instead of mastering one.",
    "You've spent money on courses and evaluations without building a repeatable process.",
    "You know what to do, but struggle to actually do it.",
    "You're tired of depending on other traders for direction.",
  ],
  close: "More information isn't always the answer. Sometimes, what's missing is structure.",
};

export const skills = {
  title: "The Three Skills Every Independent Trader Must Develop",
  items: [
    [
      "Technical Mastery",
      "Learn how to understand market conditions, identify opportunities and execute through a structured, rule-based trading system.",
    ],
    [
      "Psychological Discipline",
      "Develop the emotional control, patience and self-awareness necessary to follow your trading plan under pressure.",
    ],
    [
      "Risk Management",
      "Learn to protect your capital, manage exposure and prioritize long-term development over short-term gratification.",
    ],
  ],
  close:
    "Most traders spend years developing one of these skills while neglecting the other two. Our approach focuses on developing all three.",
};

export const method = {
  title: "One Framework. Three Steps. No Guesswork.",
  steps: [
    [
      "Identify",
      "Identify key areas of liquidity, market context and conditions that may create a trading opportunity.",
      "Price sweeps below a prior low. Mark the area and wait.",
    ],
    [
      "Confirm",
      "Wait for a meaningful shift in price delivery that confirms the conditions for a potential setup.",
      "Price closes above the prior swing. Now evaluate the setup against your rules.",
    ],
    [
      "Execute",
      "Execute using predefined entry criteria, risk parameters and trade management rules.",
      "Map a potential entry and invalidation level. Skip the trade if the risk exceeds your limit.",
    ],
  ],
  close: "Liquidity First. Shift Second. Entry Last.",
  warning: "A liquidity sweep alone is not a trade signal.",
};

export const journey = {
  title: "From Dependent Trader to Independent Decision-Maker",
  intro:
    "Six months of guided practice. The goal is to make your own decisions without waiting for an educator or a signal.",
  months: [
    [
      "Define",
      "Establish your trading model, goals and rules.",
      "Write down the conditions that need to be present before you consider a trade.",
      "A written trading plan",
    ],
    [
      "Execute",
      "Develop repeatable execution habits.",
      "Rehearse your setup in simulation. Practice walking away when one condition is missing.",
      "A pre-trade checklist",
    ],
    [
      "Validate",
      "Backtest, journal and evaluate your performance.",
      "Review historical setups and log the difference between following a rule and getting a favorable outcome.",
      "A reviewable trade journal",
    ],
    [
      "Optimize",
      "Identify weaknesses and refine your process.",
      "Use your journal to spot one recurring mistake. Test a single change before adopting it.",
      "A targeted practice plan",
    ],
    [
      "Scale",
      "Develop a responsible, risk-based scaling plan.",
      "Define when to reduce exposure, pause or reassess. Increasing size is never required.",
      "Personal exposure limits",
    ],
    [
      "Become Independent",
      "Build confidence in your own decision-making.",
      "Run your own preparation, execution and weekly review. Know what to do when a setup fails.",
      "An independent trading playbook",
    ],
  ],
};

export const program = {
  title: "Everything You Need to Develop as a Trader. In One Place.",
  benefits: [
    "Complete WVA trading curriculum",
    "Six months of structured group coaching",
    "One year of live trade room access",
    "Private mentorship community",
    "Access to three experienced educators",
    "Trade reviews and feedback",
    "Trading psychology and accountability",
    "Backtesting and journaling systems",
    "Private workshops and coaching calls",
    "Session recordings and replays",
    "Personalized trading playbook development",
  ],
  storiesTitle: "Real Traders. Real Growth. Real Transformations.",
  disclaimer:
    "Individual experiences and trading results vary. Trading involves substantial risk of loss. Past performance does not guarantee future results.",
};

export const founder = {
  title: "I Know What It Feels Like to Want More for Your Family.",
  chapters: [
    [
      "It Started in a Warehouse",
      "Before trading, I was a father working in a warehouse, struggling to make ends meet. I knew I wanted more for my family, but I didn't know how to get there. That's when I discovered trading.",
    ],
    [
      "The Hard Lessons Along the Way",
      "Trading wasn't the breakthrough I initially thought it would be. I struggled with overleveraging, emotional decisions and inconsistency. It wasn't until I stopped chasing money and started developing discipline, structure and self-control that things began to change.",
    ],
    [
      "From Struggling Trader to Global Educator",
      "In 2019, I stepped into the world of trading education. Since then, I've had the privilege of educating tens of thousands of traders internationally, speaking on stages around the world and helping others navigate the same challenges I once faced.",
    ],
    [
      "Why I Built Wealthy Visions Academy",
      "I built WVA to give traders the structure, guidance and accountability I wish I had when I started. Rooted in my faith in God, our mission goes beyond the charts. It's about developing disciplined traders who practice stewardship, take responsibility for their decisions and build the skills to stand on their own.",
    ],
  ],
  quote:
    "My goal isn't to give you trades to follow. It's to help you become the trader who no longer needs someone to follow.",
};

export const faith = {
  title: "Build the Trader. Not Just the Trading Account.",
  verse:
    "Whoever can be trusted with very little can also be trusted with much, and whoever is dishonest with very little will also be dishonest with much.",
  reference: "Luke 16:10 · NIV",
  text: "At WVA, Christian stewardship starts with the small decisions: waiting patiently, honoring a risk limit and having the humility to admit when you’re wrong. Money is a tool, not your identity. Developing discipline and taking responsibility matter as much as developing a strategy. Faith is not a promise of financial success.",
};

export const fit = {
  title: "We're Not Looking to Work With Everyone.",
  yes: [
    "You're serious about developing as a trader.",
    "You're willing to receive feedback and accountability.",
    "You value structure, discipline and education.",
    "You're willing to put in the work.",
    "You want to become an independent trader.",
  ],
  no: [
    "You're looking for guaranteed profits.",
    "You want to get rich overnight.",
    "You're unwilling to follow risk management rules.",
    "You want someone else to make every trading decision for you.",
    "You're unwilling to take responsibility for your development.",
  ],
};

export const nextStep = {
  title: "Your Next Step Starts Here.",
  steps: [
    "Complete a short trading assessment.",
    "Schedule a free strategy call with our team.",
    "Determine whether the mentorship is the right fit.",
  ],
  details:
    "We'll discuss your current challenges, trading experience and goals to determine whether our coaching program aligns with your needs.",
  final: "How Much Longer Are You Willing to Repeat the Same Cycle?",
  close:
    "You don't need another year of jumping between strategies, trading emotionally and wondering what's missing. Take the next step toward developing a structured approach to your trading.",
};

export const faq = [
  [
    "What is Wealthy Visions Academy?",
    "WVA is a faith-centered Futures and Forex trading education company founded by Abel Melendez. Our VIP group mentorship focuses on technical mastery, psychological discipline and risk management.",
  ],
  [
    "Do I need trading experience?",
    "Beginners are welcome. The program is built first for traders who already understand the basics but still struggle with consistency, execution, risk management and trading psychology.",
  ],
  [
    "What markets do you teach?",
    "We teach Futures and Forex, using the ICE Method to study liquidity, confirmation and rule-based execution.",
  ],
  [
    "How long is the mentorship?",
    "The group coaching program lasts six months. It also includes one year of access to the live trade room.",
  ],
  [
    "Will I receive direct coaching and feedback?",
    "Yes. Three educators support group coaching, trade reviews and workshops. This is a group program, not unlimited private one-on-one coaching.",
  ],
  [
    "Is this a signal service?",
    "No. You’ll practice evaluating setups and managing your own risk. The goal is to make your own decisions, not copy trades.",
  ],
  [
    "Do you guarantee trading results?",
    "No. Trading involves substantial risk. You may lose more than your initial investment. We cannot promise profitability, funding or evaluation results.",
  ],
  [
    "What if I have already purchased other trading courses?",
    "Bring what you’ve learned. We’ll look at where your process breaks down and whether structured practice and feedback could help.",
  ],
  [
    "Is the strategy call free?",
    "Yes. There is no cost or obligation to enroll. The six-month mentorship is a paid program, and our team can explain the investment on the call.",
  ],
  [
    "What happens after I apply?",
    "If a strategy call is the right next step, you’ll be invited to choose a time. If group coaching mentorship is not a good fit right now, we’ll confirm that we received your application and show you the WVA Basics Trading Course: the full course for life, Discord access and course resources for a one-time $49 payment. Applying does not enroll you or guarantee admission.",
  ],
];
