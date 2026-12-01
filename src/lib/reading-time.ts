const WORDS_PER_MINUTE = 220;
/** Code is skimmed, not read word by word, so it counts at half weight. */
const CODE_WEIGHT = 0.5;

const countWords = (text: string) => text.match(/[\p{L}\p{N}_'-]+/gu)?.length ?? 0;

/** Estimated reading time in whole minutes (minimum 1) for a Markdown body. */
export function readingTime(markdown = ''): number {
  const codeBlocks = markdown.match(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm) ?? [];
  const prose = codeBlocks.reduce((text, block) => text.replace(block, ' '), markdown);
  const codeWords = codeBlocks.reduce((sum, block) => sum + countWords(block), 0);
  const words = countWords(prose) + codeWords * CODE_WEIGHT;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
