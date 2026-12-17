/**
 * Client photos and videos.
 * POST /api/assets?name=<file name>&label=<label>&note=<text>&upload=<id>&part=i&parts=n&offset=<bytes>
 *   Body: one piece (≤ 4 MB) of the file; the proxy in front of the app cuts requests that run over ~60 s.
 *   The file is stored when the last piece arrives. Admins add ?customerId=… to upload for a client.
 * DELETE /api/assets?id=<asset id>
 */
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { STORAGE_ROOT } from "@/lib/storage";
import { addAsset, deleteAsset } from "@/lib/assets";

export const runtime = "nodejs";
export const maxDuration = 300;

async function owner(req: Request) {
  const user = await currentUser();
  if (!user) return null;
  const asked = new URL(req.url).searchParams.get("customerId");
  if (user.role === "admin" && asked) return asked;
  return user.customerId ?? null;
}

export async function POST(req: Request) {
  const customerId = await owner(req);
  if (!customerId) return NextResponse.json({ error: "Sign in again" }, { status: 403 });
  const q = new URL(req.url).searchParams;
  const upload = q.get("upload") || "";
  if (!/^[a-zA-Z0-9-]{8,64}$/.test(upload)) return NextResponse.json({ error: "Bad upload id" }, { status: 400 });
  const part = Number(q.get("part")), parts = Number(q.get("parts"));
  if (!Number.isInteger(part) || !Number.isInteger(parts) || parts < 1 || parts > 100 || part < 0 || part >= parts) return NextResponse.json({ error: "Bad piece" }, { status: 400 });
  const dir = path.join(STORAGE_ROOT, "_tmp");
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, `asset-${customerId}-${upload}.part`);
  if (part === 0) fs.rmSync(target, { force: true });
  else if (!fs.existsSync(target)) return NextResponse.json({ error: "Upload expired: start again" }, { status: 409 });
  const have = fs.existsSync(target) ? fs.statSync(target).size : 0;
  if (Number(q.get("offset") || 0) !== have) return NextResponse.json({ error: "Piece out of order", size: have }, { status: 409 });
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > 5 * 1024 * 1024) return NextResponse.json({ error: "Piece too big" }, { status: 400 });
  fs.appendFileSync(target, body);
  if (part < parts - 1) return NextResponse.json({ received: part + 1 });
  try {
    const r = await addAsset(customerId, target, { name: q.get("name") || "upload", label: q.get("label") || "", note: q.get("note") || "" });
    if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    revalidatePath("/app/brand/assets");
    return NextResponse.json({ id: r.asset!.id });
  } finally {
    fs.rmSync(target, { force: true });
  }
}

export async function DELETE(req: Request) {
  const customerId = await owner(req);
  if (!customerId) return NextResponse.json({ error: "Sign in again" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!deleteAsset(customerId, id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  revalidatePath("/app/brand/assets");
  return NextResponse.json({ ok: true });
}
