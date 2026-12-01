// Kunci dan logika harus sama dengan script inline anti-FOUC di BaseLayout.
const STORAGE_KEY = 'theme';
type Theme = 'light' | 'dark';

const media = window.matchMedia('(prefers-color-scheme: dark)');

function readStored(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function currentTheme(): Theme {
  return readStored() ?? (media.matches ? 'dark' : 'light');
}

function syncButtons(theme: Theme) {
  document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.themeValue === theme));
  });
}

function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage diblokir: tema tetap berlaku untuk halaman ini saja.
  }
  syncButtons(theme);
}

export function initThemeToggle() {
  syncButtons(currentTheme());

  document.querySelectorAll<HTMLButtonElement>('[data-theme-value]').forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.themeValue as Theme));
  });

  // Selama user belum memilih, ikuti perubahan tema sistem.
  media.addEventListener('change', () => {
    if (!readStored()) syncButtons(currentTheme());
  });
}
