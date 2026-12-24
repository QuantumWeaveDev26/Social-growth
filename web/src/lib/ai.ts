/**
 * AI gateway. All model calls go through the n8n Asset API, which holds the
 * OpenAI and ElevenLabs keys. Swap AI_GATEWAY_URL for direct provider calls later.
 */
import { IMAGE_FALLBACK, imageModel, isReasoning, textModel, tokenCost } from "./models";

const URL_ = () => process.env.AI_GATEWAY_URL || "";
const KEY = () => process.env.AI_GATEWAY_KEY || "";

async function gateway<T>(body: Record<string, unknown>, timeoutMs = 300_000): Promise<T> {
  if (!URL_()) throw new Error("AI_GATEWAY_URL is not set");
  const res = await fetch(URL_(), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-qw-key": KEY() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`AI gateway ${res.status}: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`AI gateway returned non-JSON: ${text.slice(0, 200)}`);
  }
}

export type ChatUsage = { prompt_tokens?: number; completion_tokens?: number };

type ChatReply = { content: string | null; usage: ChatUsage | null; error: unknown };
/** One chat call. If the model refuses JSON mode, asks again without it (the prompts already ask for JSON). */
async function chat(request: Record<string, unknown>): Promise<ChatReply> {
  const r = await gateway<ChatReply>({ type: "chat", request });
  if (r.content || !/response_format|json_object/i.test(JSON.stringify(r.error || ""))) return r;
  return gateway<ChatReply>({ type: "chat", request: { ...request, response_format: undefined } });
}

/** Chat completion that must return a JSON object. */
const parseJson = <T,>(raw: string): T => {
  const cleaned = raw.replace(/\s*—\s*/g, ", ");
  try { return JSON.parse(cleaned); } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("Model did not return JSON");
    return JSON.parse(m[0]);
  }
};

/** Chat that must return a JSON object. OpenAI through the n8n gateway (BrandMint no longer uses Google Cloud). */
export async function chatJson<T = Record<string, unknown>>(system: string, user: string, opts: { model?: string; engine?: "openai" } = {}): Promise<{ data: T; costUsd: number; engine: string }> {
  let last: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return { ...(await openaiJson<T>(system, user, opts)), engine: textModel(opts.model) }; }
    catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (/\b(400|401|403|404)\b/.test(msg)) break;
      console.error(`openai attempt ${attempt} failed:`, msg.slice(0, 300));
      if (attempt < 3) await new Promise((r) => setTimeout(r, 4000 * attempt * attempt));
    }
  }
  throw new Error(`Writing failed: ${last instanceof Error ? last.message : String(last)}`.slice(0, 600));
}

async function openaiJson<T>(system: string, user: string, opts: { model?: string } = {}): Promise<{ data: T; costUsd: number }> {
  const model = textModel(opts.model);
  const request: Record<string, unknown> = {
    model,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  if (isReasoning(model)) request.max_completion_tokens = 30000;
  else request.temperature = 0.7;
  const r = await chat(request);
  if (!r.content) throw new Error("Model returned no content: " + JSON.stringify(r.error).slice(0, 300));
  const data = parseJson<T>(r.content);
  const u = r.usage || {};
  const costUsd = tokenCost(model, u.prompt_tokens, u.completion_tokens);
  return { data, costUsd };
}

/**
 * JSON answer from a model that can SEE images (JPEG buffers): OpenAI through the gateway (image_url data URLs). Used to write captions for ready-made posts and reels.
 */
export async function visionJson<T = Record<string, unknown>>(system: string, user: string, images: Buffer[]): Promise<{ data: T; costUsd: number; engine: string }> {
  const model = textModel();
  const request: Record<string, unknown> = {
    model, response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: [{ type: "text", text: user }, ...images.map((b) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${b.toString("base64")}`, detail: "low" } }))] },
    ],
  };
  if (isReasoning(model)) request.max_completion_tokens = 16000;
  const r = await chat(request);
  if (!r.content) throw new Error("Model returned no content: " + JSON.stringify(r.error).slice(0, 300));
  const u = r.usage || {};
  return { data: parseJson<T>(r.content), costUsd: tokenCost(model, u.prompt_tokens, u.completion_tokens), engine: model };
}

export type ImageSize = "1024x1024" | "1024x1536" | "1536x1024" | "4:5";

/**
 * One image. Google Flow first (team's Flow credits, via the Flow Automator server), OpenAI image through the
 * gateway as the automatic fallback (if Flow is down, blocked or not configured). "4:5" is the feed format
 * (1080×1350): always cropped to exactly that size. refs: logo/product/person photos Flow should follow.
 */
export async function generateImage(prompt: string, size: ImageSize = "1024x1024", o: { refs?: Buffer[]; refNote?: string } = {}): Promise<{ png: Buffer; costUsd: number; engine?: string }> {
  const raw = await rawImage(prompt, size, o);
  if (size !== "4:5") return raw;
  const sharp = (await import("sharp")).default;
  const png = await sharp(raw.png).resize(1080, 1350, { fit: "cover", position: "centre" }).png().toBuffer();
  return { ...raw, png };
}

async function rawImage(prompt: string, size: ImageSize, o: { refs?: Buffer[]; refNote?: string }): Promise<{ png: Buffer; costUsd: number; engine: string }> {
  const { flowConfigured, flowImage } = await import("./flow");
  if (process.env.IMAGE_ENGINE !== "openai" && flowConfigured()) {
    const aspect = size === "4:5" ? "4:5" : size === "1024x1536" ? "9:16" : size === "1536x1024" ? "16:9" : "1:1";
    try {
      const r = await flowImage(prompt, aspect, o.refs || [], o.refNote || "");
      return { png: r.png, costUsd: 0, engine: "flow" };
    } catch (e) {
      console.error("Flow image failed, using OpenAI:", e instanceof Error ? e.message : e);
    }
  }
  const oaSize = size === "4:5" ? "1024x1536" : size;
  const model = imageModel();
  let r = await gateway<{ b64: string | null; error: unknown }>({ type: "image", prompt, size: oaSize, model, quality: "high" });
  // the configured model isn't available on this OpenAI account: try the fallback image model
  if (!r.b64 && model !== IMAGE_FALLBACK && /does not exist|invalid_value|model/i.test(JSON.stringify(r.error || ""))) {
    console.error(`OpenAI image model ${model} unavailable, retrying with ${IMAGE_FALLBACK}`);
    r = await gateway<{ b64: string | null; error: unknown }>({ type: "image", prompt, size: oaSize, model: IMAGE_FALLBACK, quality: "high" });
  }
  if (!r.b64) throw new Error("Image generation failed: " + JSON.stringify(r.error).slice(0, 300));
  // estimate from gpt-image-1.5 (high): OpenAI bills newer image models per token and lists no per-image price
  return { png: Buffer.from(r.b64, "base64"), costUsd: oaSize === "1024x1024" ? 0.133 : 0.2, engine: "openai" };
}

export type Alignment = { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };

export async function textToSpeech(text: string): Promise<{ mp3: Buffer; alignment: Alignment; costUsd: number }> {
  const r = await gateway<{ b64: string | null; alignment: Alignment | null }>({
    type: "tts",
    text,
    voice_id: process.env.TTS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL",
    model_id: process.env.TTS_MODEL || "eleven_v4",
  });
  if (!r.b64 || !r.alignment) throw new Error("Voice generation failed");
  return { mp3: Buffer.from(r.b64, "base64"), alignment: r.alignment, costUsd: (text.length / 1000) * 0.3 };
}
