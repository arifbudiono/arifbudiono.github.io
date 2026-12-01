// Adds a copy button to every Shiki code block (figure.code-block).
// Without JS the blocks still render; only the button is missing.

const RESET_MS = 2000;
const LABEL = { idle: 'copy', copied: 'copied', failed: 'copy failed' } as const;
type State = keyof typeof LABEL;

/** One shared polite live region announces the result to screen readers. */
function getLiveRegion(): HTMLElement {
  let region = document.getElementById('copy-status');
  if (!region) {
    region = document.createElement('p');
    region.id = 'copy-status';
    region.className = 'visually-hidden';
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('role', 'status');
    document.body.append(region);
  }
  return region;
}

function setState(button: HTMLButtonElement, state: State) {
  button.dataset.state = state;
  button.textContent = LABEL[state];
}

/** Legacy path for contexts where the async Clipboard API is missing or denied (e.g. plain http). */
function copyWithTextarea(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithTextarea(text);
  }
}

export function initCopyButtons(root: ParentNode = document) {
  const live = getLiveRegion();

  root.querySelectorAll<HTMLElement>('figure.code-block').forEach((figure) => {
    const header = figure.querySelector('.code-header');
    const code = figure.querySelector('pre code');
    if (!header || !code || header.querySelector('.code-copy')) return;

    const lang = figure.dataset.lang || 'code';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'code-copy';
    button.setAttribute('aria-label', `Copy ${lang} code`);
    setState(button, 'idle');

    let timer: number | undefined;
    button.addEventListener('click', async () => {
      // Each .line span is one source line; join them so line breaks survive.
      const lines = code.querySelectorAll('.line');
      const text = lines.length
        ? Array.from(lines, (line) => line.textContent ?? '').join('\n')
        : (code.textContent ?? '');

      const ok = await copyText(text);
      setState(button, ok ? 'copied' : 'failed');
      live.textContent = '';
      live.textContent = ok ? 'Code copied to clipboard' : 'Copy failed. Select the code and copy it manually.';

      window.clearTimeout(timer);
      timer = window.setTimeout(() => setState(button, 'idle'), RESET_MS);
    });

    header.append(button);
  });
}
