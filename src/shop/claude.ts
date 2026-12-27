// Claude, on the account of whoever has the page open. Missing on the demo page, and then nothing here shows.
import type { Source } from './links.ts';

interface Sample { (input: string, options: { webSearch?: boolean; signal?: AbortSignal }): Promise<{ text: string; truncated: boolean; sources?: Source[] }>; limits(): Promise<{ webSearch?: unknown }> }
declare global { interface Window { claude?: { use(name: 'sample'): Promise<Sample | null> } } }

/** Claude with web search, or null where this visitor doesn't have it. Asks the visitor nothing. */
export async function searcher(): Promise<((question: string, signal: AbortSignal) => Promise<{ text: string; sources: Source[] }>) | null> {
  const sample = await window.claude?.use('sample').catch(() => null);
  if (!sample || !(await sample.limits().catch(() => null))?.webSearch) return null;
  return async (question, signal) => { const { text, sources } = await sample(question, { webSearch: true, signal }); return { text, sources: sources ?? [] }; };
}
/** What to tell someone when it fails. Null: they stopped it themselves. */
export function trouble(e: unknown): { say: string; over: boolean } | null {
  switch ((e as { code?: string } | null)?.code) {
    case 'cancelled': return null;
    case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed': case 'web_search_unavailable': return { say: 'Claude can’t search from here.', over: true };
    case 'rate_limited': return { say: 'Claude is at its limit for now. Try again later.', over: false };
    case 'session_expired': return { say: 'Sign in to Claude again, then try once more.', over: false };
    default: return { say: 'The search didn’t finish. Try again.', over: false };
  }
}
