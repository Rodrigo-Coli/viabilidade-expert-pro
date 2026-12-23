import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sanear } from '../src/dados';
import { lerNumero, reaisCurto } from '../src/formato';
import { criar, exemplos } from '../src/motor/modelos';
import { simular } from '../src/motor/simular';
import { NOTAS } from '../src/versao';

describe('cópia de segurança e dados guardados', () => {
  it('devolve o mesmo estudo depois de guardar e abrir', () => {
    for (const x of [...exemplos(), criar('itinerante', 'A'), criar('fracao', 'B')]) {
      const volta = sanear(JSON.parse(JSON.stringify(x)));
      expect(JSON.parse(JSON.stringify(volta))).toEqual(JSON.parse(JSON.stringify(x)));
    }
  });
  it('arquivo estragado não derruba o cálculo', () => {
    const x = sanear({ tipo: 'nova', nome: 5, p: { ticket: 'abc', canais: 'x', horizonte: 1e9, inicio: '2026-99', sazonalidade: [1] } });
    expect(x?.tipo).toBe('nova');
    if (x?.tipo !== 'nova') return;
    expect(x.p.horizonte).toBe(120);
    expect(Number.isFinite(simular(x.p).vpl)).toBe(true);
  });
  it('recusa o que não é estudo e descarta mês inválido', () => {
    expect(sanear(null)).toBeNull();
    expect(sanear({ tipo: 'outro' })).toBeNull();
    const m = { casais: 1, vendas: 1, vgv: 1, atendimento: 0, folha: 0, fixos: 0, comissoes: 0 };
    const x = sanear({ tipo: 'operando', p: {}, op: { meses: [{ mes: '2026-13', ...m }, { mes: '2026-12', ...m }] } });
    expect(x?.tipo === 'operando' && x.op.meses.length).toBe(1);
  });
});
describe('números do jeito brasileiro', () => {
  it.each([['1.240,50', 1240.5], ['1240,5', 1240.5], ['1240.5', 1240.5], ['R$ 62.000', 62000], ['1.234.567', 1234567], ['3%', 3], ['-5', -5]])('lê %s', (t, n) => expect(lerNumero(t)).toBe(n));
  it.each(['', 'abc', '1,2,3', '--5'])('recusa "%s"', (t) => expect(lerNumero(t)).toBeNull());
  it('encurta valores', () => expect([1500, 62000, 1240000, -2300000].map(reaisCurto).map((x) => x.replace(/\s/g, ' '))).toEqual(['R$ 1.500', 'R$ 62 mil', 'R$ 1,2 mi', '-R$ 2,3 mi']));
});
it('as notas da versão são da versão publicada', () => {
  expect(NOTAS.versao).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version);
  expect(NOTAS.itens.length).toBeGreaterThan(0);
});
