import type { Random } from "./random";

/** Options like «Todas son correctas», «Ninguna de las anteriores…», «Ambas…»: must stay last. */
const POSITIONAL_START = /^\s*(todas|ninguna|ninguno|ambas|ambos|las dos|los dos|tanto)\b/i;
const POSITIONAL_WORDS =
  /\b(anteriores|correctas?|incorrectas?|falsas?|verdaderas?|ciertas?|funciones del celador|opciones|respuestas)\b/i;

export function isPositionalOption(text: string): boolean {
  return POSITIONAL_START.test(text) && POSITIONAL_WORDS.test(text);
}

/** Options that reference another one by letter («Las respuestas A y B son correctas»). */
const LETTER_REF = /\b(?:[Rr]espuestas?|[Oo]pci[oó]nes?|[Aa]partados?|[Ll]etras?)\s+[A-D]\b/;
const LETTER_PAIR = /\b[A-D]\s*(?:,|y|e|o)\s*[A-D]\b/;

export function referencesOtherOptions(options: readonly string[]): boolean {
  return options.some((o) => LETTER_REF.test(o) || LETTER_PAIR.test(o));
}

export const identityOrder = (n = 4): number[] => Array.from({ length: n }, (_, i) => i);

/**
 * Displayed position -> original option index. Not shuffled when disabled or when options refer
 * to each other by letter; positional options («Todas…», «Ninguna…») are kept at the end.
 */
export function optionOrderFor(options: readonly string[], shuffle: boolean, random: Random): number[] {
  const order = identityOrder(options.length);
  if (!shuffle || referencesOtherOptions(options)) return order;
  const tail = order.filter((i) => isPositionalOption(options[i]!));
  const head = order.filter((i) => !tail.includes(i));
  for (let i = head.length - 1; i > 0; i--) {
    const j = random.nextInt(i + 1);
    [head[i], head[j]] = [head[j]!, head[i]!];
  }
  return [...head, ...tail];
}
