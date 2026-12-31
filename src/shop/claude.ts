// Claude, on the account of whoever has the page open. Missing on the demo page, and then nothing here shows.

export interface Turn { role: 'user' | 'assistant'; content: string }
/** Something Claude may do in this page. What it sends isn't checked before `execute` gets it. An error goes back to Claude as its answer. */
export interface Tool { name: string; description: string; inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[] }; execute(input: Record<string, unknown>): string }
interface Options { signal?: AbortSignal; tools?: Tool[]; onText?: (now: { text: string }) => void }
export type Asker = (input: Turn[], options: Options) => Promise<{ text: string }>;
interface Sample { (input: string | Turn[], options: Options): Promise<{ text: string; truncated: boolean }>; limits(): Promise<{ tools?: unknown }> }
declare global { interface Window { claude?: { use(name: 'sample'): Promise<Sample | null> } } }

/** Claude with tools in this page, or null where this visitor doesn't have that. */
export async function asker(): Promise<Asker | null> {
  const sample = await window.claude?.use('sample').catch(() => null);
  return sample && (await sample.limits().catch(() => null))?.tools ? sample : null;
}
/** What to tell someone when it fails. Null: they stopped it themselves. */
export function trouble(e: unknown): { say: string; over: boolean } | null {
  switch ((e as { code?: string } | null)?.code) {
    case 'cancelled': return null;
    case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed': case 'tools_unavailable': return { say: 'Claude can’t change the room from here.', over: true };
    case 'rate_limited': return { say: 'Claude is at its limit for now. Try again later.', over: false };
    case 'session_expired': return { say: 'Sign in to Claude again, then try once more.', over: false };
    default: return { say: 'Claude didn’t finish. Try again.', over: false };
  }
}
