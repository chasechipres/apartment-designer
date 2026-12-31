// Claude looking at a picture. The test gives its answer in window.answer, since nothing here is published.
export { trouble } from '../src/shop/claude.ts';
interface Sample { (q: string, o: { images: Blob[]; signal: AbortSignal }): Promise<{ text: string }>; limits(): Promise<{ images?: unknown }> }
export async function looker(): Promise<((question: string, picture: Blob, signal: AbortSignal) => Promise<string>) | null> {
  const given = (window as unknown as { answer?: string }).answer;
  if (given) return () => Promise.resolve(given);
  const sample = await (window.claude?.use('sample') as unknown as Promise<Sample | null> | undefined)?.catch(() => null);
  if (!sample || !(await sample.limits().catch(() => null))?.images) return null;
  return async (question, picture, signal) => (await sample(question, { images: [picture], signal })).text;
}
