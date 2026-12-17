// Transient notice bar. Driven by the 'notice' event.
import { events } from '../core/Events';

export function installNotice(): void {
  const el = document.getElementById('notice');
  if (!el) return;
  let hideTimer = 0;
  events.on('notice', ({ text, ms }) => {
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => el.classList.remove('on'), ms ?? 4000);
  });
}
