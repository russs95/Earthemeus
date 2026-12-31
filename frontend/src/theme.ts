import { computed, ref, watchEffect } from 'vue';

type Theme = 'light' | 'dark';
const KEY = 'theme';

const system = matchMedia('(prefers-color-scheme: dark)');
const systemTheme = ref<Theme>(system.matches ? 'dark' : 'light');
system.addEventListener('change', ({ matches }) => { systemTheme.value = matches ? 'dark' : 'light'; });

const saved = localStorage.getItem(KEY);
const chosen = ref<Theme | null>(saved === 'light' || saved === 'dark' ? saved : null);

export const theme = computed<Theme>(() => chosen.value ?? systemTheme.value);
watchEffect(() => { document.documentElement.dataset.theme = theme.value; });

/** Choosing the computer's own setting goes back to following it. */
export function switchTheme(): void {
  const next = theme.value === 'dark' ? 'light' : 'dark';
  chosen.value = next === systemTheme.value ? null : next;
  if (chosen.value) localStorage.setItem(KEY, chosen.value);
  else localStorage.removeItem(KEY);
}
