// crownfall.book.v1: last reading position, bookmarks and manually broken seals (bible §10.4).
// Positions keep a fraction of the chapter as well as the page, so they survive a resize or a text-size change.

export const BOOK_KEY = 'crownfall.book.v1';

export interface BookPos { chapter: string; page: number; frac: number }
export interface Bookmark extends BookPos { at: number }
export interface BookState { v: 1; last: BookPos | null; bookmarks: Bookmark[]; broken: string[] }

export const freshBook = (): BookState => ({ v: 1, last: null, bookmarks: [], broken: [] });

const isPos = (x: any): x is BookPos =>
  x && typeof x.chapter === 'string' && Number.isFinite(x.page) && Number.isFinite(x.frac);

export function loadBook(storage: Storage = localStorage): BookState {
  try {
    const raw = JSON.parse(storage.getItem(BOOK_KEY) ?? 'null');
    if (!raw || raw.v !== 1) return freshBook();
    return {
      v: 1,
      last: isPos(raw.last) ? { chapter: raw.last.chapter, page: Math.max(0, raw.last.page | 0), frac: Math.min(1, Math.max(0, raw.last.frac)) } : null,
      bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks.filter(isPos).slice(0, 50) : [],
      broken: Array.isArray(raw.broken) ? raw.broken.filter((s: unknown) => typeof s === 'string') : []
    };
  } catch { return freshBook(); }
}

export function saveBook(s: BookState, storage: Storage = localStorage): void {
  try { storage.setItem(BOOK_KEY, JSON.stringify(s)); } catch { /* storage full or disabled: reading still works */ }
}
