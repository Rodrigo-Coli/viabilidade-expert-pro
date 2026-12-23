import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

it('sem internet, usa a cópia guardada mesmo quando o servidor diferencia a origem do pedido', async () => {
  const ouvintes: Record<string, (e: unknown) => void> = {};
  let opcoes: { ignoreVary?: boolean; cacheName?: string } = {};
  const caches = { match: async (_: unknown, o: typeof opcoes) => { opcoes = o; return o.ignoreVary ? 'guardado' : undefined; } };
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    caches, URL, fetch: async () => { throw new Error('sem internet'); },
    self: { location: { origin: 'https://app.teste' }, addEventListener: (t: string, f: (e: unknown) => void) => { ouvintes[t] = f; } },
  });
  let resposta: unknown;
  ouvintes.fetch({ request: { method: 'GET', url: 'https://app.teste/a.js', mode: 'cors' }, respondWith: (r: unknown) => { resposta = r; } });
  expect(await resposta).toBe('guardado');
  expect(opcoes.cacheName).toMatch(/^viabilidade-/);
});
