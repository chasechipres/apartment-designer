// Claude, on the account of whoever has the page open. Missing on the demo page, and then nothing here shows.

export interface Turn { role: 'user' | 'assistant'; content: string }
/** Something Claude may do in this page. What it sends isn't checked before `execute` gets it. An error goes back to Claude as its answer. */
export interface Tool { name: string; description: string; inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[] }; execute(input: Record<string, unknown>): string }
interface Options { signal?: AbortSignal; tools?: Tool[]; images?: Blob[]; cache?: false; modelTier?: 'complex'; onText?: (now: { text: string }) => void }
export type Asker = (input: Turn[], options: Options) => Promise<{ text: string }>;
interface Sample { (input: string | Turn[], options: Options): Promise<{ text: string; truncated: boolean }>; limits(): Promise<{ tools?: unknown; images?: { mediaTypes: string[] } }> }
declare global { interface Window { claude?: { use(name: 'sample'): Promise<Sample | null> } } }

/** Claude with tools in this page, or null where this visitor doesn't have that. */
export async function asker(): Promise<Asker | null> {
  const sample = await window.claude?.use('sample').catch(() => null);
  return sample && (await sample.limits().catch(() => null))?.tools ? sample : null;
}
/** Claude looking at a picture, and the kinds of picture it takes. */
export interface Looker { look(question: string, picture: Blob | undefined, signal: AbortSignal): Promise<string>; types: string[] }
/** Null where this visitor doesn't have that. */
export async function looker(): Promise<Looker | null> {
  const sample = await window.claude?.use('sample').catch(() => null), types = sample && (await sample.limits().catch(() => null))?.images?.mediaTypes;
  return sample && types ? { types, look: async (question, picture, signal) => (await sample(question, { signal, cache: false, modelTier: 'complex', ...(picture && { images: [picture] }) })).text } : null;
}
/** What to tell someone when it fails. Null: they stopped it themselves. */
export function trouble(e: unknown): { say: string; over: boolean } | null {
  switch ((e as { code?: string } | null)?.code) {
    case 'cancelled': return null;
    case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed': case 'tools_unavailable': return { say: 'Claude can’t change the room from here.', over: true };
    case 'image_rejected': return { say: 'That picture can’t be read. Try another one, like a JPEG or a PNG.', over: false };
    case 'images_unavailable': return { say: 'Claude can’t look at pictures from here.', over: true };
    case 'refused': return { say: 'Claude can’t help with that picture. Try another one.', over: false };
    case 'rate_limited': return { say: 'Claude is at its limit for now. Try again later.', over: false };
    case 'session_expired': return { say: 'Sign in to Claude again, then try once more.', over: false };
    default: return { say: 'Claude didn’t finish. Try again.', over: false };
  }
}
