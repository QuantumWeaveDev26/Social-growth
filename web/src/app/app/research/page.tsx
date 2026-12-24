import { requireCustomer } from "@/lib/auth";
import { clientResearch } from "@/lib/research";
import { ResearchView } from "@/components/ResearchView";

export const metadata = { title: "Market research" };
export const dynamic = "force-dynamic";

export default async function ResearchPage() {
  const { customer } = await requireCustomer();
  const r = clientResearch(customer);
  return (
    <main className="px-4 sm:px-8 lg:px-12 pb-20 pt-6 lg:pt-10">
      <header className="border-b border-line pb-6">
        <h1 className="font-display text-[1.85rem] sm:text-[2.3rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>Market research</h1>
        <p className="mt-3 max-w-[720px] text-ink-2">What businesses like yours are advertising, what seems to work for them, and what you could try next. It comes from the public Facebook, Instagram and Google ad libraries.</p>
      </header>
      <div className="mt-6 max-w-[980px]">
        {r && r.adCount ? <ResearchView r={r} /> : <p className="mt-16 text-center text-ink-2">Your first report isn’t ready yet.</p>}
      </div>
    </main>
  );
}
