// The pools go night whenever the site is in dark mode (theme.js decides: the visitor's clock, or their own switch).
export const isNight = () => document.documentElement.classList.contains('dark');
