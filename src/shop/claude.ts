// Claude, on the account of whoever has the page open. Missing on the demo page, and then nothing here shows.
import type { Source } from './links.ts';

export interface Turn { role: 'user' | 'assistant'; content: string }
/** Something Claude may do in this page. What it sends isn't checked before `execute` gets it. An error goes back to Claude as its answer. */
export interface Tool { name: string; description: string; inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[] }; execute(input: Record<string, unknown>): string }
interface Options { webSearch?: boolean; signal?: AbortSignal; tools?: Tool[]; onText?: (now: { text: string }) => void }
export type Asker = (input: Turn[], options: Options) => Promise<{ text: string }>;
interface Sample { (input: string | Turn[], options: Options): Promise<{ text: string; truncated: boolean; sources?: Source[] }>; limits(): Promise<{ webSearch?: unknown; tools?: unknown }> }
declare global { interface Window { claude?: { use(name: 'sample'): Promise<Sample | null> } } }

/** Claude with web search, or null where this visitor doesn't have it. Asks the visitor nothing. */
export async function searcher(): Promise<((question: string, signal: AbortSignal) => Promise<{ text: string; sources: Source[] }>) | null> {
  const sample = await window.claude?.use('sample').catch(() => null);
  if (!sample || !(await sample.limits().catch(() => null))?.webSearch) return null;
  return async (question, signal) => { const { text, sources } = await sample(question, { webSearch: true, signal }); return { text, sources: sources ?? [] }; };
}
/** Claude with tools in this page, or null where this visitor doesn't have that. Web search can't be used in the same call. */
export async function asker(): Promise<Asker | null> {
  const sample = await window.claude?.use('sample').catch(() => null);
  return sample && (await sample.limits().catch(() => null))?.tools ? sample : null;
}
/** What to tell someone when it fails. Null: they stopped it themselves. */
export function trouble(e: unknown, asking = false): { say: string; over: boolean } | null {
  switch ((e as { code?: string } | null)?.code) {
    case 'cancelled': return null;
    case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed': case 'web_search_unavailable': case 'tools_unavailable': return { say: asking ? 'Claude can’t change the room from here.' : 'Claude can’t search from here.', over: true };
    case 'rate_limited': return { say: 'Claude is at its limit for now. Try again later.', over: false };
    case 'session_expired': return { say: 'Sign in to Claude again, then try once more.', over: false };
    default: return { say: asking ? 'Claude didn’t finish. Try again.' : 'The search didn’t finish. Try again.', over: false };
  }
}
