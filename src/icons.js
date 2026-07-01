const stroke = (path, viewBox = "0 0 24 24") =>
  `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;

export const icons = {
  topic: stroke(`<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>`),
  competitor: stroke(`<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 9h1M9 13h1M14 9h1M14 13h1"/><path d="M10 21v-4h4v4"/>`),
  source: stroke(`<path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1.5"/>`),
  plus: stroke(`<path d="M12 5v14M5 12h14"/>`),
  close: stroke(`<path d="M18 6 6 18M6 6l12 12"/>`),
  bolt: stroke(`<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>`),
  brain: stroke(`<path d="M9 4a3 3 0 0 0-3 3v.3A3 3 0 0 0 4 10v1a3 3 0 0 0 2 2.8V15a3 3 0 0 0 3 3"/><path d="M15 4a3 3 0 0 1 3 3v.3A3 3 0 0 1 20 10v1a3 3 0 0 1-2 2.8V15a3 3 0 0 1-3 3"/><path d="M9 4a3 3 0 0 1 3 3v13"/><path d="M15 4a3 3 0 0 0-3 3"/>`)
};
