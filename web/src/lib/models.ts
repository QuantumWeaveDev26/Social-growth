/**
 * OpenAI models the app uses. OpenAI shut down gpt-5-mini and gpt-5 on 11 Dec 2026 and gpt-image-1 on
 * 23 Oct 2026 (https://developers.openai.com/api/docs/deprecations). A server env that still names a
 * retired model gets its replacement, so an old setting can't stop AI writing.
 */
const RETIRED: Record<string, string> = {
  "gpt-5-mini": "gpt-6.1-terra",
  "gpt-5": "gpt-6.2-sol",
  "gpt-image-1": "gpt-image-2.6-flare",
  "gpt-image-1.5": "gpt-image-2.6-flare",
};
/** The replacement for a retired model (dated snapshots included), or the name unchanged. */
export const currentModel = (name: string) => RETIRED[name.replace(/-\d{4}-\d{2}-\d{2}$/, "")] || name;

export const textModel = (override?: string) => currentModel(override || process.env.AI_TEXT_MODEL || "gpt-6.1-terra");
export const leadsModel = () => currentModel(process.env.LEADS_OPENAI_MODEL || "gpt-6.2-sol");
export const imageModel = () => currentModel(process.env.AI_IMAGE_MODEL || "gpt-image-2.6-flare");
/** Tried when the configured image model isn't available on the OpenAI account. */
export const IMAGE_FALLBACK = "gpt-image-2.5-flare";

/** Reasoning models take max_completion_tokens and reject temperature. */
export const isReasoning = (model: string) => /^(gpt-[5-9]|o\d)/.test(model);

/** List prices in USD per 1M tokens [input, output], checked 24 Dec 2026. */
const PRICES: Array<[prefix: string, input: number, output: number]> = [
  ["gpt-6.1-terra", 1, 5],
  ["gpt-6.2-sol", 2, 10],
  ["gpt-6-luna", 0.1, 0.5],
];
/** Cost of one call; an unlisted model is counted at the gpt-6.2-sol price so spend isn't understated. */
export function tokenCost(model: string, input = 0, output = 0) {
  const [, pin, pout] = PRICES.find(([p]) => model.startsWith(p)) || ["", 2, 10];
  return (input * pin + output * pout) / 1e6;
}
