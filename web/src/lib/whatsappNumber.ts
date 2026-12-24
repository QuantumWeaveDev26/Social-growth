/** WhatsApp numbers as Meta wants them for ads: country code and digits only, e.g. 919876543210. */

/** Clients type their number in many ways; Indian numbers often come without 91. Null when it isn't one clear number. */
export function whatsappForMeta(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  let d = s.replace(/\D/g, "");
  const plus = s.startsWith("+");
  if (d.startsWith("00")) d = d.slice(2);
  if (!plus && /^0?[6-9]\d{9}$/.test(d)) return `91${d.slice(-10)}`;
  if (d.startsWith("91")) { const m = /^910?([6-9]\d{9})$/.exec(d); return m ? `91${m[1]}` : null; }
  return /^[1-9]\d{9,14}$/.test(d) && (plus || d.length >= 11) ? d : null;
}

/** +91 98765 43210, for people to read. */
export const showNumber = (d: string) => (/^91\d{10}$/.test(d) ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : `+${d}`);

/** Indian mobile numbers written in a text, in Meta's form. */
export function numbersIn(text: string) {
  const found = text.match(/(?<!\d)(?:\+?91[\s-]?|0)?[6-9](?:[\s-]?\d){9}(?!\d)/g) || [];
  return [...new Set(found.map(whatsappForMeta).filter((n): n is string => !!n))];
}

/** Meta's answers that mean the number, or any WhatsApp number, isn't connected to the Page. */
export const NOT_LINKED = [1487246, 2446886, 2446880];

export function notLinkedMessage(o: { number: string; pageName: string; onPage: string | null; usedBefore: string[] }) {
  const mine = showNumber(o.number);
  const start = `Meta refused WhatsApp number ${mine} for the Facebook Page ${o.pageName}: it says the number isn't linked.`;
  const end = "Then click “Finish creating in Meta”. Nothing is running and nothing was spent.";
  // Meta itself shows the link, so the likely reason is that our system user can't use the client's WhatsApp account
  if (o.onPage === o.number || o.usedBefore.includes(o.number)) {
    return `${start} But ${o.onPage === o.number ? "the Page shows this number" : "earlier ads for this Page used it"}, so our system user may not have access to the client's WhatsApp account. In Meta Business settings, Accounts, WhatsApp accounts, share that account with BrandMint AI and assign the system user to it. ${end}`;
  }
  const others = o.usedBefore.filter((n) => n !== o.onPage);
  return [
    start,
    o.onPage ? `The Page shows ${showNumber(o.onPage)} instead.` : "",
    others.length ? `Earlier ads for this Page used ${others.slice(0, 2).map(showNumber).join(" and ")}.` : "",
    `If ${mine} is right, ask the client to link it to the Page. If it is linked already, our system user may need access to their WhatsApp account. If the number is wrong, correct it in their business details.`,
    end,
  ].filter(Boolean).join(" ");
}
