import rawGroups from '../data/publications.json';

type Entry = (typeof rawGroups)[number]['items'][number];
export type Paper = Entry & {
  decisionDate?: string;
  project?: { name: string; url: string };
  preprint?: { url: string; pdf: string; label: string };
  note?: string;
};
export const publications: { id: string; legacyId: string; items: Paper[] }[] = rawGroups;
export const papers = publications.flatMap((group) => group.items);
export const handPaper = papers.find((paper) => paper.slug === 'accessible-prosthetics')!;
export const pending = handPaper.status === 'Under review';
const date = handPaper.decisionDate ? new Date(handPaper.decisionDate + 'T00:00:00Z') : undefined;
if (pending && !date) throw new Error('Missing expected decision date');
export const decision = date?.toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
export const decisionMonth = date?.toLocaleDateString('en-GB', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
export const submission = handPaper.conference + (pending ? ' submission' : ' paper');
export const paperLabel =
  handPaper.conference + ' paper, ' + (pending ? 'now ' : '') + handPaper.status.toLowerCase();

// Keep the current prose while allowing a single paper record to drive status changes.
export function researchText(text: string) {
  return text.replaceAll('{submission}', submission).replaceAll('{paperLabel}', paperLabel);
}
