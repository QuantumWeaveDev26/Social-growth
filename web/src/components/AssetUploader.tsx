"use client";
/**
 * Client photos and videos: pick several files, give them a label, upload with progress (4 MB pieces),
 * see them in a grid with what the AI noticed, remove any. Used in onboarding and Brand → Photos & videos.
 * Has no <form> of its own, so it can sit inside another form.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Film, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { AutoRefresh } from "./AutoRefresh";

export type AssetView = { id: string; kind: string; thumb: string | null; label: string; note: string | null; description: string | null; status: string; error: string | null };

const CHUNK = 4 * 1024 * 1024;

export function AssetUploader({ assets, labels, limits, customerId }: {
  assets: AssetView[];
  labels: [string, string][];
  limits: { image: number; video: number };
  customerId?: string; // admin uploading for a client
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("product");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const extra = customerId ? `&customerId=${encodeURIComponent(customerId)}` : "";

  async function sendOne(f: File, n: number, total: number): Promise<string | null> {
    const parts = Math.max(1, Math.ceil(f.size / CHUNK));
    const upload = crypto.randomUUID();
    const q = new URLSearchParams({ name: f.name, label, note });
    for (let i = 0; i < parts; i++) {
      let ok = false, err = "";
      for (let attempt = 1; attempt <= 4 && !ok; attempt++) {
        setBusy(`Uploading ${n} of ${total}: ${f.name} (${Math.round((i / parts) * 100)}%)`);
        try {
          const r = await fetch(`/api/assets?${q}&upload=${upload}&part=${i}&parts=${parts}&offset=${i * CHUNK}${extra}`, {
            method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: f.slice(i * CHUNK, Math.min(f.size, (i + 1) * CHUNK)),
          });
          const b = await r.json().catch(() => ({}));
          if (r.ok) ok = true;
          else { err = b.error || `error ${r.status}`; if (r.status === 400 || r.status === 403 || r.status === 409) break; }
        } catch { err = "network error"; }
        if (!ok) await new Promise((res) => setTimeout(res, 1500 * attempt));
      }
      if (!ok) return `${f.name}: ${err}`;
    }
    return null;
  }

  async function onPick() {
    const files = Array.from(input.current?.files || []);
    if (!files.length) return;
    const errs: string[] = [];
    for (const [i, f] of files.entries()) {
      const e = await sendOne(f, i + 1, files.length);
      if (e) errs.push(e);
      router.refresh();
    }
    setErrors(errs);
    setBusy(null);
    setNote("");
    if (input.current) input.current.value = "";
  }

  async function remove(id: string) {
    setBusy("Removing…");
    await fetch(`/api/assets?id=${id}${extra}`, { method: "DELETE" });
    setBusy(null);
    router.refresh();
  }

  const images = assets.filter((a) => a.kind === "image").length;
  const videos = assets.filter((a) => a.kind === "video").length;
  const working = assets.some((a) => a.status === "new");

  return (
    <div className="space-y-5">
      <AutoRefresh active={working} ms={5000} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="asset-label">What these show</label>
          <select id="asset-label" value={label} onChange={(e) => setLabel(e.target.value)} className="field py-2">
            {labels.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="asset-note">Note (optional)</label>
          <input id="asset-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="field py-2" placeholder="Our best-selling chocolate truffle cake" />
        </div>
        <button type="button" disabled={!!busy} onClick={() => input.current?.click()} className="btn btn-primary flex items-center gap-2 px-4 py-2.5">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}Add photos or videos
        </button>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm,.heic,.mov" className="sr-only" onChange={onPick} />
      </div>
      <p className="text-sm text-ink-2 tnum">{images} of {limits.image} photos · {videos} of {limits.video} videos. Photos up to 15 MB, videos up to 300 MB (we use the first 15 seconds).</p>
      {busy && <p className="flex items-center gap-2 text-sm font-medium text-ink-2" role="status"><Loader2 className="size-4 animate-spin" aria-hidden />{busy}</p>}
      {errors.length > 0 && <ul className="rounded-[10px] bg-red-wash p-3 text-sm text-red">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {assets.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((a) => (
            <li key={a.id} className="overflow-hidden rounded-[12px] bg-white ring-1 ring-line">
              <div className="relative aspect-square bg-sheet">
                {a.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.thumb} alt={a.description || a.note || a.label} className="size-full object-cover" />
                ) : (
                  <span className="grid size-full place-items-center text-xs text-ink-3">{a.status === "failed" ? "Couldn’t read" : "Preparing…"}</span>
                )}
                {a.kind === "video" && <Film className="absolute left-2 top-2 size-5 text-white drop-shadow" aria-label="Video" />}
                <button type="button" onClick={() => remove(a.id)} disabled={!!busy} className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-ink-2 hover:text-red" aria-label="Remove">
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <div className="p-2.5 text-xs">
                <p className="font-semibold capitalize text-ink">{labels.find(([v]) => v === a.label)?.[1] || a.label}</p>
                <p className="mt-0.5 line-clamp-3 text-ink-2">{a.error || a.description || a.note || (a.status === "new" ? "Preparing the video…" : "We’ll describe this shortly.")}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
