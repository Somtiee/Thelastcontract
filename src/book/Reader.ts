// The Veyra Archives reader (bible §10.4, §13). Lazy-loaded: main.ts imports this chunk only when the Archives open.
// Pages are CSS columns of a fixed height; turning a page only changes a transform, so it costs no layout.

import { h, sound, confirmModal, prefersReducedMotion } from '../ui/kit';
import { settings } from '../core/Settings';
import { chapters } from './content';
import { sealsIn, type Block, type Chapter } from './parse';
import { isOpen, unlockHint, type ProgressView } from './unlocks';
import { loadBook, saveBook, type BookState, type BookPos } from './storage';
import './reader.css';

export interface ReaderOptions { progress: ProgressView; onClose(): void; onPlay(): void }

const SIZES = { small: 17, medium: 19.5, large: 22 } as const;
type Size = keyof typeof SIZES;
const ORDER: Size[] = ['small', 'medium', 'large'];

const LOCK = '<svg class="bk-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /><path d="M12 14.5v2.5" /></svg>';
const LOCK_OPEN = '<svg class="bk-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7" /><path d="M12 14.5v2.5" /></svg>';
const CHEV_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" /></svg>';
const CHEV_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" /></svg>';

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const readingMin = (words: number) => Math.max(1, Math.round(words / 220));

interface Geometry { spread: boolean; col: number; gap: number; pitch: number; note: number; padX: number; padY: number; pageH: number; sheetW: number; fs: number }

export class Reader {
  readonly el: HTMLElement;
  private readonly chs: Chapter[] = chapters();
  private book: BookState = loadBook();
  private broken = new Set<string>(this.book.broken);
  private view: 'contents' | 'chapter' = 'contents';
  private ch = 0;
  private page = 0;           // first visible column
  private pages = 1;
  private geo!: Geometry;
  private resizeTimer = 0;
  private readonly flow: HTMLElement;
  private readonly bookEl: HTMLElement;
  private readonly contents: HTMLElement;
  private readonly runR: HTMLElement;
  private readonly folio: HTMLElement;
  private readonly ribbon: HTMLElement;
  private readonly markBtn: HTMLButtonElement;
  private readonly sizeBtns: HTMLButtonElement[];

  constructor(private readonly opts: ReaderOptions) {
    const btn = (label: string, cls: string, attrs: Record<string, string> = {}) =>
      h('button', { class: `bk-tool ${cls}`, type: 'button', ...attrs }, label);
    this.markBtn = btn('Bookmark', 'bk-mark-btn', { 'aria-pressed': 'false', title: 'Bookmark this page (B)' });
    this.sizeBtns = ORDER.map((s, i) => btn('A', `bk-size bk-size-${i}`, { 'data-size': s, 'aria-label': `Text size ${s}`, 'aria-pressed': 'false' }));
    const play = btn('Play', 'bk-play', { title: 'Close the Archives and play' });
    const runL = h('div', { class: 'bk-run' }, 'The Veyra Archives');
    this.runR = h('div', { class: 'bk-run bk-run-r' });
    const tools = h('div', { class: 'bk-tools' },
      btn('Contents', 'bk-toc-btn', { title: 'Contents (Home)' }), this.markBtn,
      h('span', { class: 'bk-sizes', role: 'group', 'aria-label': 'Text size' }, ...this.sizeBtns),
      btn('Re-seal all', 'bk-reseal'), play, btn('Close', 'bk-close', { title: 'Back to the title (Esc)' }));
    const head = h('header', { class: 'bk-head' }, runL, this.runR, tools);

    this.contents = h('section', { class: 'bk-contents', 'aria-label': 'Contents' });
    this.flow = h('div', { class: 'bk-flow' });
    const clip = h('div', { class: 'bk-clip' }, this.flow);
    const paperEl = h('div', { class: 'bk-paper', 'aria-hidden': 'true' }, h('i', { class: 'bk-sheet bk-sheet-l' }), h('i', { class: 'bk-sheet bk-sheet-r' }), h('i', { class: 'bk-fold' }), h('i', { class: 'bk-ribbon-mark' }));
    const prevEdge = h('button', { class: 'bk-edge bk-edge-prev', type: 'button', 'aria-label': 'Previous page' });
    const nextEdge = h('button', { class: 'bk-edge bk-edge-next', type: 'button', 'aria-label': 'Next page' });
    prevEdge.innerHTML = CHEV_L; nextEdge.innerHTML = CHEV_R;
    this.bookEl = h('div', { class: 'bk-book' }, paperEl, clip, prevEdge, nextEdge);
    const stage = h('main', { class: 'bk-stage' }, this.contents, this.bookEl);

    this.folio = h('div', { class: 'bk-folio' });
    this.ribbon = h('i', { class: 'bk-progress-fill' });
    const foot = h('footer', { class: 'bk-foot' },
      h('div', { class: 'bk-progress', role: 'presentation' }, this.ribbon), this.folio,
      h('div', { class: 'bk-hints' }, ...[['←', '→', 'Turn'], ['Home', 'Contents'], ['B', 'Bookmark'], ['Esc', 'Back']].map(k =>
        h('span', { class: 'k-hint' }, ...k.slice(0, -1).map(x => h('span', { class: 'k-keycap' }, x)), ' ' + k[k.length - 1]))));

    this.el = h('div', { id: 'archives', class: 'bk k-root', role: 'dialog', 'aria-label': 'The Veyra Archives', 'data-ui': 'archives', 'data-view': 'contents' }, head, stage, foot);

    // Wiring
    tools.querySelector('.bk-toc-btn')!.addEventListener('click', () => this.showContents());
    this.markBtn.addEventListener('click', () => this.toggleBookmark());
    this.sizeBtns.forEach(b => b.addEventListener('click', () => this.setSize(b.dataset.size as Size)));
    tools.querySelector('.bk-reseal')!.addEventListener('click', () => this.resealAll());
    play.addEventListener('click', () => { sound('start'); this.opts.onPlay(); });
    tools.querySelector('.bk-close')!.addEventListener('click', () => this.back());
    prevEdge.addEventListener('click', () => this.turn(-1));
    nextEdge.addEventListener('click', () => this.turn(1));
    this.flow.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-break]');
      if (b) { e.stopPropagation(); void this.breakSeal(b.dataset.break!); }
    });
  }

  // ------------------------------------------------------------------ lifecycle

  async mount(parent: HTMLElement = document.body): Promise<void> {
    parent.append(this.el);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('resize', this.onResize);
    this.syncSize();
    try { await document.fonts.ready; } catch { /* fonts fall back to metric-matched faces */ }
    const last = this.book.last;
    const idx = last ? this.chs.findIndex(c => c.id === last.chapter) : -1;
    if (last && idx >= 0) this.openChapter(idx, last);
    else this.showContents();
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('resize', this.onResize);
    clearTimeout(this.resizeTimer);
    this.el.remove();
  }

  // ------------------------------------------------------------------ contents

  showContents(): void {
    this.view = 'contents';
    this.el.dataset.view = 'contents';
    this.runR.textContent = 'Contents';
    const c = this.contents;
    c.innerHTML = '';
    const list = h('ol', { class: 'bk-toc' });
    this.chs.forEach((ch, i) => {
      const seals = this.sealState(ch);
      const item = h('button', { class: 'bk-toc-item', type: 'button', 'data-chapter': ch.id },
        h('span', { class: 'bk-toc-num' }, ch.number === '—' ? '' : ch.number),
        h('span', { class: 'bk-toc-title' }, ch.title, ch.subtitle ? h('em', {}, ch.subtitle) : null),
        h('span', { class: 'bk-toc-time' }, `${readingMin(ch.words)} min`),
        h('span', { class: `bk-toc-seal bk-seal-${seals}`, title: seals === 'locked' ? 'Contains sealed sections' : seals === 'open' ? 'Seals broken' : '' }));
      if (seals !== 'none') (item.lastChild as HTMLElement).innerHTML = seals === 'locked' ? LOCK : LOCK_OPEN;
      item.addEventListener('click', () => { sound('confirm'); this.openChapter(i); });
      list.append(h('li', {}, item));
    });
    const side = h('div', { class: 'bk-toc-side' });
    if (this.book.last) {
      const last = this.book.last;
      const ci = this.chs.findIndex(x => x.id === last.chapter);
      if (ci >= 0) {
        const cont = h('button', { class: 'k-btn k-btn--primary bk-continue', type: 'button' }, `Continue reading · ${this.label(ci)}`);
        cont.addEventListener('click', () => this.openChapter(ci, last));
        side.append(cont);
      }
    }
    if (this.book.bookmarks.length) {
      side.append(h('div', { class: 'k-caps bk-side-h' }, 'Bookmarks'));
      const bl = h('ul', { class: 'bk-marks' });
      for (const m of this.book.bookmarks) {
        const ci = this.chs.findIndex(x => x.id === m.chapter);
        if (ci < 0) continue;
        const b = h('button', { class: 'bk-mark-item', type: 'button', 'data-chapter': m.chapter }, `${this.label(ci)} · page ${m.page + 1}`);
        b.addEventListener('click', () => this.openChapter(ci, m));
        bl.append(h('li', {}, b));
      }
      side.append(bl);
    }
    side.append(h('p', { class: 'bk-toc-note' }, 'Sealed sections hold spoilers for the campaign. They open as you play, or you can break a seal yourself.'));
    c.append(
      h('header', { class: 'bk-title' }, h('div', { class: 'k-caps' }, 'Compiled by Ivo Sen · Old Veyra · VC 214'), h('h1', {}, 'The Veyra Archives'), h('p', {}, 'A History of a City That Forgot Itself')),
      h('div', { class: 'bk-toc-wrap' }, list, side));
    this.folio.textContent = `${this.chs.length} chapters · ${this.chs.reduce((a, x) => a + x.words, 0).toLocaleString('en-GB')} words`;
    this.ribbon.style.width = '0%';
    this.markBtn.disabled = true;
    (c.querySelector<HTMLElement>('.bk-continue') ?? c.querySelector<HTMLElement>('.bk-toc-item'))?.focus({ preventScroll: true });
  }

  private sealState(ch: Chapter): 'none' | 'locked' | 'open' {
    const seals = sealsIn(ch.blocks);
    if (!seals.length) return 'none';
    return seals.every(s => isOpen(s.id, s.unlock, this.opts.progress, this.broken)) ? 'open' : 'locked';
  }

  private label(i: number): string {
    const ch = this.chs[i]!;
    return ch.number === '—' ? ch.title : `Chapter ${ch.number}`;
  }

  // ------------------------------------------------------------------ chapters and pagination

  openChapter(i: number, pos?: Partial<BookPos>): void {
    this.view = 'chapter';
    this.el.dataset.view = 'chapter';
    this.ch = Math.max(0, Math.min(this.chs.length - 1, i));
    this.render();
    let p = 0;
    if (pos?.frac !== undefined && pos.chapter === this.chs[this.ch]!.id) p = Math.round(pos.frac * (this.pages - 1));
    if (pos?.page !== undefined && pos.frac === undefined) p = pos.page;
    this.goTo(p, false);
    this.bookEl.focus?.();
  }

  private layout(): void {
    const vw = window.innerWidth, vh = window.innerHeight;
    const spread = vw >= 1280;
    const fs = SIZES[(settings.get().bookTextSize as Size) ?? 'medium'] * (vh < 720 ? 0.92 : 1);
    const headH = Math.round(Math.max(52, Math.min(68, vh * 0.06)));
    const footH = Math.round(Math.max(60, Math.min(84, vh * 0.075)));
    const padY = spread ? Math.round(Math.min(48, vh * 0.04)) : 24;
    const padX = spread ? 52 : 28;
    const note = spread ? Math.round(Math.min(190, Math.max(128, vw * 0.085))) : 0;
    const pageH = Math.max(240, vh - headH - footH - 2 * padY - 20);
    const measure = Math.round(fs * 31);                  // ≈ 66 characters of Cormorant at this size
    const col = Math.floor(spread
      ? Math.min(measure, (vw - 48 - 2 * note - 4 * padX) / 2)
      : Math.min(measure, vw - 24 - 2 * padX));
    const gap = spread ? note + 2 * padX : 2 * padX;
    const sheetW = spread ? col + note + 2 * padX : col + 2 * padX;
    this.geo = { spread, col, gap, pitch: col + gap, note, padX, padY, pageH, sheetW, fs };
    const s = this.el.style;
    s.setProperty('--bk-fs', `${fs}px`);
    s.setProperty('--bk-col', `${col}px`);
    s.setProperty('--bk-gap', `${gap}px`);
    s.setProperty('--bk-note', `${note}px`);
    s.setProperty('--bk-padx', `${padX}px`);
    s.setProperty('--bk-pady', `${padY}px`);
    s.setProperty('--bk-page-h', `${pageH}px`);
    s.setProperty('--bk-sheet-w', `${sheetW}px`);
    s.setProperty('--bk-head-h', `${headH}px`);
    s.setProperty('--bk-foot-h', `${footH}px`);
    this.el.dataset.layout = spread ? 'spread' : 'single';
  }

  private render(): void {
    this.layout();
    const ch = this.chs[this.ch]!;
    let first = true;
    const html = (blocks: Block[]): string => blocks.map(b => {
      switch (b.t) {
        case 'p': {
          // A paragraph that is only an italic dash line is a signature ("— I. S., Old Veyra…").
          const cls = /^<em>\u2014/.test(b.html) ? ' class="bk-sig"' : first ? ' class="bk-first"' : '';
          first = false;
          return `<p${cls}>${b.html}</p>`;
        }
        case 'h2': return `<h2>${b.html}</h2>`;
        case 'quote': return `<blockquote>${b.html}</blockquote>`;
        case 'meta': return `<p class="bk-meta">${b.html}</p>`;
        case 'hr': return '<div class="bk-orn" aria-hidden="true">· · ·</div>';
        case 'margin': return `<aside class="bk-margin">${html(b.blocks)}</aside>`;
        case 'sealed': {
          if (isOpen(b.id, b.unlock, this.opts.progress, this.broken)) {
            return `<section class="bk-unsealed" data-seal="${escAttr(b.id)}"><div class="bk-seal-tag">${LOCK_OPEN}<span>Seal broken · ${escAttr(b.label)}</span></div>${html(b.blocks)}</section>`;
          }
          return `<section class="bk-seal" data-seal="${escAttr(b.id)}" data-unlock="${escAttr(b.unlock)}">`
            + `<div class="bk-frost" aria-hidden="true">${'<i></i>'.repeat(7)}</div>`
            + `<div class="bk-seal-card">${LOCK}<div class="bk-seal-k">Sealed — spoilers</div><div class="bk-seal-l">${escAttr(b.label)}</div>`
            + `<div class="bk-seal-hint">${escAttr(unlockHint(b.unlock))}</div>`
            + `<button type="button" class="k-btn bk-break" data-break="${escAttr(b.id)}">Break the seal</button></div></section>`;
        }
      }
    }).join('');
    const num = ch.number === '—' ? '' : `<div class="bk-cnum">Chapter ${ch.number}</div>`;
    this.flow.innerHTML = `<header class="bk-chead">${num}<h1>${ch.title}</h1>${ch.subtitle ? `<div class="bk-csub">${ch.subtitle}</div>` : ''}<i class="bk-hair"></i></header>`
      + html(ch.blocks);
    this.flow.style.transition = 'none';
    this.flow.style.transform = 'translate3d(0,0,0)';
    // Count pages from the last line of real content (an end marker can wrap into an empty extra column).
    const flowLeft = this.flow.getBoundingClientRect().left;
    let lastText: Node | null = null;
    const walker = document.createTreeWalker(this.flow, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.textContent ?? '').trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    while (walker.nextNode()) lastText = walker.currentNode;
    let x = 0;
    if (lastText) {
      const range = document.createRange();
      range.selectNodeContents(lastText);
      const rects = range.getClientRects();
      const r = rects[rects.length - 1];
      if (r) x = r.left - flowLeft;
    }
    this.pages = Math.max(1, Math.floor((x + 1) / this.geo.pitch) + 1);
    this.runR.textContent = ch.number === '—' ? ch.title : `${ch.number} · ${ch.title}`;
    this.el.dataset.chapter = ch.id;
    this.el.dataset.pages = String(this.pages);
  }

  private step(): number { return this.geo.spread ? 2 : 1; }

  private goTo(p: number, animate = true): void {
    const st = this.step();
    p = Math.max(0, Math.min(this.pages - 1, p));
    p -= p % st;
    const t0 = performance.now();
    this.page = p;
    this.flow.style.transition = animate && !prefersReducedMotion() ? 'transform 220ms var(--e-out)' : 'none';
    this.flow.style.transform = `translate3d(${-p * this.geo.pitch}px,0,0)`;
    const ch = this.chs[this.ch]!;
    const lastVisible = Math.min(this.pages, p + st);
    const left = Math.max(0, (this.pages - lastVisible) / Math.max(1, this.pages)) * ch.words;
    this.folio.textContent = `${this.label(this.ch)} · page ${p + 1}${st === 2 && p + 2 <= this.pages ? `–${p + 2}` : ''} of ${this.pages} · ${readingMin(left)} min left in chapter`;
    const done = (this.ch + lastVisible / this.pages) / this.chs.length;
    this.ribbon.style.width = `${(done * 100).toFixed(2)}%`;
    this.el.dataset.page = String(p);
    this.el.dataset.atEnd = String(lastVisible >= this.pages && this.ch === this.chs.length - 1);
    const marked = this.book.bookmarks.some(b => b.chapter === ch.id && b.page === p);
    this.markBtn.disabled = false;
    this.markBtn.setAttribute('aria-pressed', String(marked));
    this.el.dataset.marked = String(marked);
    this.book.last = { chapter: ch.id, page: p, frac: this.pages > 1 ? p / (this.pages - 1) : 0 };
    saveBook({ ...this.book, broken: [...this.broken] });
    this.el.dataset.turnMs = (performance.now() - t0).toFixed(2);
  }

  turn(dir: 1 | -1): void {
    if (this.view !== 'chapter') { if (dir === 1) this.openChapter(0); return; }
    const st = this.step();
    const next = this.page + dir * st;
    if (next >= 0 && next < this.pages) { sound('focus'); this.goTo(next); return; }
    if (dir === 1 && this.ch < this.chs.length - 1) { sound('focus'); this.openChapter(this.ch + 1); return; }
    if (dir === -1 && this.ch > 0) { sound('focus'); this.ch -= 1; this.render(); this.goTo(this.pages - 1, false); return; }
    sound('error');
  }

  // ------------------------------------------------------------------ seals, bookmarks, size

  private async breakSeal(id: string): Promise<void> {
    const ok = await confirmModal({ title: 'Break the seal?', body: 'This section reveals events of the campaign. Break the seal?', confirm: 'Break the seal', cancel: 'Keep it sealed', danger: true });
    if (!ok) return;
    this.broken.add(id);
    saveBook({ ...this.book, broken: [...this.broken] });
    this.rerender();
    this.flow.querySelector<HTMLElement>(`[data-seal="${CSS.escape(id)}"]`)?.setAttribute('data-just-opened', '');
  }

  private async resealAll(): Promise<void> {
    if (!this.broken.size) { sound('error'); return; }
    const ok = await confirmModal({ title: 'Re-seal all?', body: 'Every seal you broke by hand closes again. Sections your progress has unlocked stay open.', confirm: 'Re-seal all', cancel: 'Cancel' });
    if (!ok) return;
    this.broken.clear();
    saveBook({ ...this.book, broken: [] });
    this.rerender();
  }

  private toggleBookmark(): void {
    if (this.view !== 'chapter') return;
    const id = this.chs[this.ch]!.id;
    const i = this.book.bookmarks.findIndex(b => b.chapter === id && b.page === this.page);
    if (i >= 0) this.book.bookmarks.splice(i, 1);
    else this.book.bookmarks.push({ chapter: id, page: this.page, frac: this.pages > 1 ? this.page / (this.pages - 1) : 0, at: Date.now() });
    sound('toggle');
    this.goTo(this.page, false);
  }

  private setSize(s: Size): void {
    settings.set('bookTextSize', s);
    settings.save();
    this.syncSize();
    this.rerender();
  }

  private syncSize(): void {
    const cur = settings.get().bookTextSize;
    this.sizeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === cur)));
  }

  /** Re-layout the current chapter at the same relative position (resize, text size, seals). */
  private rerender(): void {
    if (this.view !== 'chapter') { this.showContents(); return; }
    const frac = this.pages > 1 ? this.page / (this.pages - 1) : 0;
    this.render();
    this.goTo(Math.round(frac * (this.pages - 1)), false);
  }

  // ------------------------------------------------------------------ input

  private back(): void {
    if (this.view === 'chapter') { sound('back'); this.showContents(); }
    else { sound('back'); this.opts.onClose(); }
  }

  private readonly onResize = (): void => {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.rerender(), 120);
  };

  private readonly onKey = (e: KeyboardEvent): void => {
    if (document.querySelector('.k-modal-scrim')) return;       // the confirm modal owns the keyboard
    const k = e.code;
    const handled = (): void => { e.preventDefault(); e.stopPropagation(); };
    if (k === 'Escape' || k === 'Backspace') { handled(); this.back(); return; }
    if (k === 'Home') { handled(); this.showContents(); return; }
    if (this.view === 'chapter') {
      if (k === 'ArrowRight' || k === 'PageDown' || k === 'KeyD' || (k === 'Space' && !(e.target as HTMLElement)?.closest?.('button'))) { handled(); this.turn(1); }
      else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'KeyA') { handled(); this.turn(-1); }
      else if (k === 'KeyB') { handled(); this.toggleBookmark(); }
      return;
    }
    // Contents: arrows move through the chapter list; Enter and Space are the buttons' own.
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'KeyW' || k === 'KeyS') {
      handled();
      const items = [...this.contents.querySelectorAll<HTMLElement>('button')];
      const i = items.indexOf(document.activeElement as HTMLElement);
      const d = k === 'ArrowDown' || k === 'KeyS' ? 1 : -1;
      items[(i + d + items.length) % items.length]?.focus({ preventScroll: false });
      sound('focus');
    }
  };
}
