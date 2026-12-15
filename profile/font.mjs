// Embeds JetBrains Mono into a card, cut down to the letters that card uses.
import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';

const file = (w) => readFileSync(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, import.meta.url));
const FONTS = { 400: file(400), 700: file(700) };

const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export async function embedFont(svg) {
  const texts = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => unescape(m[1].replace(/<[^>]+>/g, '')));
  const chars = [...new Set(texts.join(''))].join('');
  if (!chars.trim()) return svg;
  const bold = /font-weight="(600|700)"/.test(svg);
  let css = '';
  for (const w of bold ? [400, 700] : [400]) {
    const sub = await subsetFont(FONTS[w], chars, { targetFormat: 'woff2' });
    css += `@font-face{font-family:'JetBrains Mono';font-weight:${w === 700 ? '600 800' : '100 500'};` +
      `src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`;
  }
  return svg.replace('<style>', `<style>${css}`);
}
