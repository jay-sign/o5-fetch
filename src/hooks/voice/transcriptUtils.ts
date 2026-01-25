/**
 * Transcript processing utilities for voice input.
 * Handles overlap detection, merging, and delta computation.
 */

const normalizeWhitespace = (s: string) => s.replace(/\s+/g, ' ').trim();

const cleanToken = (t: string) =>
  t
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/[.,!?。？！]+$/g, '')
    .toLowerCase();

const isTokenSuffix = (full: string, maybeSuffix: string): boolean => {
  const fullTokens = normalizeWhitespace(full).split(/\s+/).filter(Boolean);
  const suffixTokens = normalizeWhitespace(maybeSuffix).split(/\s+/).filter(Boolean);
  if (suffixTokens.length === 0) return true;
  if (suffixTokens.length > fullTokens.length) return false;
  const start = fullTokens.length - suffixTokens.length;
  for (let i = 0; i < suffixTokens.length; i++) {
    if (cleanToken(fullTokens[start + i]) !== cleanToken(suffixTokens[i])) return false;
  }
  return true;
};

/**
 * Merges potentially overlapping transcript parts into a single coherent string.
 * Handles cases like ["hey", "hey what's"] → "hey what's"
 */
export const mergeTranscriptParts = (parts: string[]): string => {
  let acc = '';
  for (const raw of parts) {
    const part = normalizeWhitespace(raw);
    if (!part) continue;
    if (!acc) {
      acc = part;
      continue;
    }

    // If one contains the other, keep the longer
    if (part.startsWith(acc)) {
      acc = part;
      continue;
    }
    if (acc.startsWith(part)) {
      continue;
    }

    // Token overlap join
    const aTokens = acc.split(/\s+/).filter(Boolean);
    const bTokens = part.split(/\s+/).filter(Boolean);
    const maxK = Math.min(aTokens.length, bTokens.length);
    let kFound = 0;
    for (let k = maxK; k >= 1; k--) {
      const aSuffix = aTokens.slice(-k).map(cleanToken).join(' ');
      const bPrefix = bTokens.slice(0, k).map(cleanToken).join(' ');
      if (aSuffix && aSuffix === bPrefix) {
        kFound = k;
        break;
      }
    }
    if (kFound > 0) {
      acc = normalizeWhitespace(`${acc} ${bTokens.slice(kFound).join(' ')}`);
    } else {
      acc = normalizeWhitespace(`${acc} ${part}`);
    }
  }
  return acc;
};

/**
 * Computes the delta (new portion) between previous and next transcripts.
 * Returns only what's truly new to prevent duplication.
 */
export const computeDelta = (prev: string, next: string): string => {
  const prevN = normalizeWhitespace(prev);
  const nextN = normalizeWhitespace(next);
  if (!nextN || nextN === prevN) return '';
  if (!prevN) return nextN;

  if (nextN.startsWith(prevN)) {
    return normalizeWhitespace(nextN.slice(prevN.length));
  }

  // Token-based longest common prefix
  const p = prevN.split(/\s+/).filter(Boolean);
  const n = nextN.split(/\s+/).filter(Boolean);
  let i = 0;
  while (i < p.length && i < n.length && cleanToken(p[i]) === cleanToken(n[i])) i++;
  if (i === 0) return ''; // Treat as rewrite; prevent dup
  return n.slice(i).join(' ');
};

/**
 * Checks if pending interim should be committed (not already in final).
 */
export const shouldCommitInterim = (finalSoFar: string, pending: string): boolean => {
  const pendingNorm = normalizeWhitespace(pending);
  const finalNorm = normalizeWhitespace(finalSoFar);
  if (!pendingNorm) return false;
  if (!finalNorm) return true;
  return !isTokenSuffix(finalNorm, pendingNorm);
};

export { normalizeWhitespace };
