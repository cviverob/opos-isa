import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

interface Q { id: number; text: string; options: string[]; correctIndex: number }
const qs: Q[] = JSON.parse(readFileSync('public/questions.json', 'utf-8'));

describe('public/questions.json', () => {
  it('has 300 questions with consecutive unique ids', () => {
    expect(qs).toHaveLength(300);
    expect(qs.map((q) => q.id)).toEqual(Array.from({ length: 300 }, (_, i) => i + 1));
    expect(new Set(qs.map((q) => q.text)).size).toBe(300);
  });
  it('has 4 distinct non-empty options and one valid correct index', () => {
    for (const q of qs) {
      expect(q.text.trim()).not.toBe('');
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.every((o) => o.trim() !== '')).toBe(true);
      expect([0, 1, 2, 3]).toContain(q.correctIndex);
    }
  });
  it('has no header/footer text or double spaces leaked', () => {
    const leak = /Listado de preguntas|Convocatoria:|Categoría:|Nº de preguntas|Página \d+ de|sede\.gobiernodecanarias|verifica_doc|firmado electr|Respuesta Correcta:/;
    for (const q of qs) for (const s of [q.text, ...q.options]) {
      expect(s).not.toMatch(leak);
      expect(s).toBe(s.replace(/\s+/g, ' ').trim());
    }
  });
  it('keeps questions that cross a page intact', () => {
    expect(qs[4]!.options[0]).toBe('De forma discontinua según la conveniencia del centro sanitario.');
    expect(qs[4]!.correctIndex).toBe(2);
    expect(qs[12]!.options).toEqual(['Horizontal.', 'Ascendente.', 'Descendente.', 'Diagonal.']);
    expect(qs[299]!.correctIndex).toBe(0);
  });
});
