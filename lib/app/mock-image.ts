export function createMockImageDataUrl(prompt: string) {
  const safePrompt = prompt.trim() || "Untitled idea";
  const lines = splitPrompt(safePrompt);
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1220" height="920" viewBox="0 0 1220 920">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7f7f2"/>
      <stop offset="48%" stop-color="#eaf3ff"/>
      <stop offset="100%" stop-color="#fff4e0"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="24" stdDeviation="32" flood-color="#0f172a" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect width="1220" height="920" rx="44" fill="url(#bg)"/>
  <circle cx="986" cy="158" r="128" fill="#d9f99d" opacity="0.55"/>
  <circle cx="178" cy="742" r="180" fill="#bae6fd" opacity="0.72"/>
  <g filter="url(#shadow)">
    <rect x="168" y="172" width="884" height="576" rx="34" fill="#ffffff" opacity="0.92"/>
    <rect x="206" y="210" width="808" height="500" rx="24" fill="#f8fafc" stroke="#e2e8f0"/>
  </g>
  <text x="244" y="300" font-family="Georgia, 'Times New Roman', serif" font-size="58" font-weight="700" fill="#111827">Canvas Draft</text>
  <text x="244" y="358" font-family="Arial, sans-serif" font-size="22" fill="#64748b">Generated preview placeholder</text>
  <g font-family="Arial, sans-serif" font-size="30" fill="#1f2937">
    ${lines
      .map((line, index) => `<text x="244" y="${452 + index * 46}">${escapeXml(line)}</text>`)
      .join("")}
  </g>
  <rect x="244" y="624" width="226" height="58" rx="29" fill="#111827"/>
  <text x="292" y="662" font-family="Arial, sans-serif" font-size="22" fill="#fff">Mock Result</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function splitPrompt(prompt: string) {
  const chunks = prompt.match(/.{1,28}/g) || [prompt];
  return chunks.slice(0, 4);
}

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
