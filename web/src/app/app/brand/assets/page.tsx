import { requireCustomer } from "@/lib/auth";
import { ASSET_LABELS, ASSET_LIMITS, assetViews } from "@/lib/assets";
import { AssetUploader } from "@/components/AssetUploader";

export const metadata = { title: "Photos & videos" };
export const dynamic = "force-dynamic";

export default async function BrandAssets() {
  const { customer } = await requireCustomer();
  return (
    <main className="px-4 sm:px-8 lg:px-12 pb-20 pt-6 lg:pt-10">
      <header className="border-b border-line pb-6">
        <h1 className="font-display text-[1.85rem] sm:text-[2.3rem] leading-none tracking-[-0.03em]" style={{ fontWeight: 800 }}>Photos & videos</h1>
        <p className="mt-3 max-w-[68ch] text-ink-2">Your own photos and short videos go into your posts and reels before anything is made with AI. Products, your shop, your team at work and happy customers work best. New uploads are used from the next plan.</p>
      </header>
      <div className="mt-8 max-w-[1100px]">
        <AssetUploader assets={assetViews(customer.id)} labels={ASSET_LABELS} limits={{ image: ASSET_LIMITS.image, video: ASSET_LIMITS.video }} />
      </div>
    </main>
  );
}
