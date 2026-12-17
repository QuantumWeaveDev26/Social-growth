import type { CourtKind } from "./Courts";

/** Per-sport copy for the targeted academy / turf ads. VO lines are kept in `vo` so the voiceover can be generated from the same source. */
export type SportCfg = {
  id: string; court: CourtKind; label: string;
  badge: string; owners: string;               // callout: badge pill + big word
  painA: [string, string]; painB: [string, string]; bubbles: string[];
  fills: string;                               // "fills your ___."
  s1title: string; s1line: string; rows: string[];
  s2line: string; chips: string[];
  ad: { title: string; sub: string; cta: string };
  reach: string; s4line: string;
  msgs: string[]; s5line: string;
  s6title: string; s6short: string; s6line: string; s6board: string; done: string;
  afterLabel: string; ctaWord: string;
  vo: string[];                                // one entry per slot, see sports VO slots
};

const STD = (o: { who: string; pa: string; pb: string; fills: string; s1: string; s6: string; cta: string }) => [
  `${o.who}.`, o.pa, o.pb, `Here's how Quantum Weave AI ${o.fills}.`,
  `One. We understand ${o.s1}.`, "Two. We plan the strategy.", "Three. We create the ads.", "Four. We run your Meta ads.",
  "Five. You get qualified enquiries on WhatsApp.", `Six. ${o.s6}.`,
  "Before: empty slots.", "After: booked slots.", `Turn your ads into ${o.cta}.`, "Book a demo today.",
];

export const SPORTS: Record<string, SportCfg> = {
  boxcricket: {
    id: "boxcricket", court: "cricket", label: "BOX CRICKET", badge: "BOX CRICKET", owners: "TURF OWNERS.",
    painA: ["Peak-hour slots", "empty?"], painB: ["Teams booking", "another turf?"],
    bubbles: ["“Booked the turf near office”", "“Their slot was free first”", "“They replied first”"],
    fills: "fills your turf.",
    s1title: "We understand\nyour turf", s1line: "What makes your turf the obvious choice", rows: ["Turf size & facilities", "Slot timings", "Pricing & offers", "Location & parking"],
    s2line: "Right teams · right area · right slots", chips: ["🏏 Office teams & friend groups", "📍 Players within 5 km", "📅 Weekday & weekend slots"],
    ad: { title: "Book your box cricket slot", sub: "6-a-side & 8-a-side · Slots open this week", cta: "WhatsApp to book" },
    reach: "REACHING LOCAL TEAMS", s4line: "Shown to local teams on Facebook & Instagram",
    msgs: ["Slot for 12 players this Friday?", "Is the turf free Sunday 7 AM?", "Price for a 2-hour booking?"], s5line: "Real teams messaging you on WhatsApp",
    s6title: "Slots booked\nevery week", s6short: "Bookings", s6line: "Peak hours filled · teams coming back", s6board: "THIS WEEK’S TURF SLOTS", done: "Team booking confirmed",
    afterLabel: "Booked slots", ctaWord: "bookings.",
    vo: STD({ who: "Box cricket turf owners", pa: "Peak-hour slots sitting empty?", pb: "Teams booking another turf?", fills: "fills your turf", s1: "your turf", s6: "Slots booked, every week", cta: "bookings" }),
  },
  pickleball: {
    id: "pickleball", court: "pickleball", label: "PICKLEBALL", badge: "PICKLEBALL", owners: "COURT OWNERS.",
    painA: ["Prime-time courts", "empty?"], painB: ["Players joining", "another club?"],
    bubbles: ["“Joined the club nearby”", "“Found an open-play group”", "“They replied first”"],
    fills: "fills your courts.",
    s1title: "We understand\nyour club", s1line: "What makes your club the obvious choice", rows: ["Courts & surfaces", "Open play & leagues", "Beginner coaching", "Location & pricing"],
    s2line: "Right players · right area · right slots", chips: ["🏓 Working professionals 25–55", "📍 Players within 5 km", "⏰ Morning & evening play"],
    ad: { title: "New to pickleball?", sub: "Beginner sessions & open play · All levels", cta: "WhatsApp to book" },
    reach: "REACHING LOCAL PLAYERS", s4line: "Shown to local players on Facebook & Instagram",
    msgs: ["Any beginner session this week?", "Can I book a court for doubles?", "Do you rent paddles?"], s5line: "Real players messaging you on WhatsApp",
    s6title: "Courts booked\n& members joining", s6short: "Bookings", s6line: "Courts filled · members confirmed", s6board: "THIS WEEK’S COURTS", done: "New member joined",
    afterLabel: "Booked courts", ctaWord: "bookings.",
    vo: STD({ who: "Pickleball court owners", pa: "Prime-time courts sitting empty?", pb: "Players joining another club?", fills: "fills your courts", s1: "your club", s6: "Courts booked, members joining", cta: "bookings" }),
  },
  football: {
    id: "football", court: "football", label: "FOOTBALL", badge: "FOOTBALL ACADEMY", owners: "OWNERS.",
    painA: ["Evening batches", "half empty?"], painB: ["Players joining", "another academy?"],
    bubbles: ["“Joined the other academy”", "“Found a closer coach”", "“They replied first”"],
    fills: "fills your batches.",
    s1title: "We understand\nyour academy", s1line: "What makes your academy the obvious choice", rows: ["Age groups & batches", "Coaches & matches", "Turf & timings", "Location & fees"],
    s2line: "Right players · right area · right batches", chips: ["⚽ Beginner to pro players", "📍 Players within 5 km", "📅 Weekday & weekend batches"],
    ad: { title: "Football coaching", sub: "New batches starting · All levels", cta: "WhatsApp to enrol" },
    reach: "REACHING LOCAL PLAYERS", s4line: "Shown to local players on Facebook & Instagram",
    msgs: ["Do you have a beginners batch?", "Is there a trial session?", "What are the coaching fees?"], s5line: "Real players messaging you on WhatsApp",
    s6title: "Admissions\nconfirmed", s6short: "Admissions", s6line: "Batches filled · admissions confirmed", s6board: "THIS WEEK’S BATCHES", done: "New admission confirmed",
    afterLabel: "Full batches", ctaWord: "admissions.",
    vo: STD({ who: "Football academy owners", pa: "Evening batches half empty?", pb: "Players joining another academy?", fills: "fills your batches", s1: "your academy", s6: "Admissions, confirmed", cta: "admissions" }),
  },
  badminton: {
    id: "badminton", court: "badminton", label: "BADMINTON", badge: "BADMINTON ACADEMY", owners: "OWNERS.",
    painA: ["Coaching batches", "half empty?"], painB: ["Parents enrolling", "somewhere else?"],
    bubbles: ["“Joined the academy nearby”", "“Found a closer coach”", "“They replied first”"],
    fills: "fills your courts.",
    s1title: "We understand\nyour academy", s1line: "What makes your academy the obvious choice", rows: ["Courts & coaches", "Beginner & advanced batches", "Age groups", "Location & fees"],
    s2line: "Right parents · right area · right batches", chips: ["👪 Parents of 7–16 year olds", "📍 Families within 5 km", "🏸 Morning & evening batches"],
    ad: { title: "Badminton coaching for kids", sub: "Beginner & advanced batches · Ages 7–16", cta: "WhatsApp to enrol" },
    reach: "REACHING LOCAL PARENTS", s4line: "Shown to local parents on Facebook & Instagram",
    msgs: ["Beginner batch for my daughter?", "Morning or evening timings?", "What are the monthly fees?"], s5line: "Real parents messaging you on WhatsApp",
    s6title: "Admissions\n& court bookings", s6short: "Admissions", s6line: "Batches filled · courts booked", s6board: "THIS WEEK’S BATCHES", done: "New admission confirmed",
    afterLabel: "Full batches", ctaWord: "admissions.",
    vo: STD({ who: "Badminton academy owners", pa: "Coaching batches half empty?", pb: "Parents enrolling somewhere else?", fills: "fills your courts", s1: "your academy", s6: "Admissions and court bookings", cta: "admissions" }),
  },
  tennis: {
    id: "tennis", court: "tennis", label: "TENNIS", badge: "TENNIS ACADEMY", owners: "OWNERS.",
    painA: ["Coaching slots", "empty?"], painB: ["Players training", "somewhere else?"],
    bubbles: ["“Joined the club across town”", "“Found a private coach”", "“They replied first”"],
    fills: "fills your courts.",
    s1title: "We understand\nyour academy", s1line: "What makes your academy the obvious choice", rows: ["Courts & surfaces", "Beginner to advanced batches", "Coaches & levels", "Location & fees"],
    s2line: "Right players · right area · right batches", chips: ["🎾 Beginners & improvers", "🏆 Club & competitive players", "📍 Players within 5 km"],
    ad: { title: "Tennis coaching", sub: "Beginner to advanced batches · All levels", cta: "WhatsApp to enrol" },
    reach: "REACHING LOCAL PLAYERS", s4line: "Shown to local players on Facebook & Instagram",
    msgs: ["Do you have a beginners batch?", "Can I book a court on Saturday?", "What are the fees per month?"], s5line: "Real players messaging you on WhatsApp",
    s6title: "Admissions\n& court bookings", s6short: "Admissions", s6line: "Batches filled · courts booked", s6board: "THIS WEEK’S SLOTS", done: "New admission confirmed",
    afterLabel: "Booked courts", ctaWord: "admissions.",
    vo: STD({ who: "Tennis academy owners", pa: "Coaching slots sitting empty?", pb: "Players training somewhere else?", fills: "fills your courts", s1: "your academy", s6: "Admissions and court bookings", cta: "admissions" }),
  },
};
