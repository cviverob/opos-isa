import { optionOrderFor, isPositionalOption, referencesOtherOptions, seededRandom } from '../src/domain';

describe('optionOrderFor', () => {
  const plain = ['uno', 'dos', 'tres', 'cuatro'];
  it('is identity when disabled', () => {
    expect(optionOrderFor(plain, false, seededRandom(1))).toEqual([0, 1, 2, 3]);
  });
  it('permutes when enabled', () => {
    const o = optionOrderFor(plain, true, seededRandom(7));
    expect([...o].sort()).toEqual([0, 1, 2, 3]);
  });
  it('keeps «Todas/Ninguna» last', () => {
    for (let s = 1; s < 30; s++) {
      const o = optionOrderFor(['a', 'b', 'c', 'Todas las respuestas anteriores son correctas.'], true, seededRandom(s));
      expect(o[3]).toBe(3);
    }
  });
  it('does not shuffle when options reference letters', () => {
    const opts = ['a', 'b', 'c', 'Las respuestas A y B son correctas'];
    expect(optionOrderFor(opts, true, seededRandom(3))).toEqual([0, 1, 2, 3]);
  });
  it('detects positional vs ordinary options', () => {
    expect(isPositionalOption('Ninguna es correcta.')).toBe(true);
    expect(isPositionalOption('Todas aquellas funciones que le ordene su superior.')).toBe(false);
    expect(referencesOtherOptions(['Actitud de empatía'])).toBe(false);
  });
});
