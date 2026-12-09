import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { optionOrderFor } from '../src/domain/shuffle';
import { seededRandom } from '../src/domain/random';
const qs = JSON.parse(readFileSync('public/questions.json', 'utf8'));
it('wildcard options stay last on shuffle', () => {
  for (const id of [85, 99, 119, 142]) {
    const q = qs.find((x: any) => x.id === id);
    for (let s = 1; s < 30; s++) {
      const o = optionOrderFor(q.options, true, seededRandom(s));
      expect(q.options[o[3] as number]).toMatch(/^(Todas|Ninguna|Ambas)/i);
    }
  }
});
