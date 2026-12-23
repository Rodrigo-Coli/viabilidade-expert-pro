import { describe, expect, it } from 'vitest';
import pacote from '../package.json';
import { NOTAS } from '../src/versao';
import { criarXlsx, nomeColuna, planilhaProjeto, type Cel } from '../src/motor/exportar';
import { importarBP, lerPlanilha } from '../src/motor/importarBP';
import { simular } from '../src/motor/simular';
import { premissasVazias } from '../src/motor/modelos';

/** Monta uma planilha no formato do BP com números inventados. */
function bpFalso(trocarPublico = false) {
  const grade = (cel: Record<string, Cel>) => {
    const linhas: Cel[][] = [];
    for (const [ref, v] of Object.entries(cel)) {
      const [, c, l] = ref.match(/([A-Z]+)(\d+)/)!;
      let k = 0; for (const ch of c) k = k * 26 + ch.charCodeAt(0) - 64;
      const i = Number(l) - 1;
      while (linhas.length <= i) linhas.push([]);
      while (linhas[i].length < k) linhas[i].push(null);
      linhas[i][k - 1] = v;
    }
    return linhas;
  };
  const A: Record<string, Cel> = {
    B3: 'Implantação TI', C3: 1000, D3: 1, B4: 'Mkt', C4: 2000, D4: 2, B5: 'Obra', C5: 0, D5: 1,
    B7: 'Brinde', C7: 50, D7: 'por casal', B8: 'A&B', C8: 10, D8: 'por casal',
    B14: 'Promotor', C14: 0.01, D14: 'por venda', E14: 1, B19: 'Gerente Regional Promo', C19: 0.005, D19: 'por venda', E19: 1,
    B22: 'Fixo', C22: 1000, D22: 'por pessoa', E22: 4, G22: 'PJ', B23: 'Recepção', C23: 1000, D23: 'por pessoa', E23: 1, G23: 'CLT', B26: 'Gerente', C26: 5000, D26: 'por pessoa', E26: 1, G26: 'PJ',
    B27: 'Encargos Salários', C27: 0.8, D27: 'do salário', B28: 'Aluguel', C28: 2000, D28: 'por Mês',
  };
  const V: Record<string, Cel> = { C4: 0.1, D4: 2, C5: 0.9, D5: 10, C6: 0.5, D6: 10, C7: 0.1, C8: 0.5, D8: 1, C9: 0.5, D9: 2, C12: 0.1, C13: 0.1 };
  const F: Record<string, Cel> = { C5: 'Publico total', C6: 'Publico local', C7: 'IP', C9: 'Casais', C10: 'Eficiência', C11: 'Vendas', C12: 'Ticket Médio', C13: 'VGV', C33: 'Acumulado' };
  let acumulado = -(1000 + 1000) - (10000 + 4000 + 2000); // pré-abertura: TI, meia parcela de marketing, salários, encargos e aluguel
  const casais = [40, 50, 60, 50].map((c, i) => (trocarPublico && i > 0 ? c * 2 : c));
  const vgv = casais.map((c) => c * 0.1 * 30000);
  for (let i = 0; i < 4; i++) {
    const c = nomeColuna(4 + i);
    const rec = 0.05 * (vgv[i - 1] ?? 0) + 0.025 * (vgv[i - 2] ?? 0) + 0.025 * (vgv[i - 3] ?? 0);
    const com = 0.01 * 0.8 * (vgv[i - 1] ?? 0); // 20% já cancelou no segundo mês de vida
    acumulado += rec - com - casais[i] * 60 - 16000 - (i === 0 ? 1000 : 0);
    Object.assign(F, { [c + 4]: 47484 + i * 31, [c + 5]: 4000, [c + 6]: [40, 50, 60, 50][i] * 20, [c + 7]: 0.05, [c + 9]: casais[i], [c + 10]: 0.1, [c + 12]: 30000, [c + 33]: acumulado });
  }
  return { acumulado, bytes: criarXlsx([{ nome: 'Premissas', linhas: grade(A) }, { nome: 'Premissas Vendas', linhas: grade(V) }, { nome: 'Fluxo Sala de Vendas', linhas: grade(F) }]) };
}

describe('importação do BP', () => {
  it('refaz a conta da planilha e confirma que bate', () => {
    const { bytes, acumulado } = bpFalso();
    const r = importarBP(bytes);
    expect(r.acumuladoRefeito).toBeCloseTo(acumulado, 4);
    expect(r.confere).toBe(true);
    expect(r.publicoTrocado).toBeUndefined();
    expect(r.p).toMatchObject({ horizonte: 4, inicio: '2030-01', encargos: 80 });
    expect(r.p.canais).toHaveLength(1);
  });
  it('percebe quando a linha Casais usa o público errado', () => {
    const r = importarBP(bpFalso(true).bytes);
    expect(r.confere).toBe(true);
    expect(r.publicoTrocado).toMatchObject({ casaisPlanilha: 90, casaisCorretos: 50 });
    expect(simular(r.publicoTrocado!.p).media.casais).toBeCloseTo(50, 6);
  });
  it('explica quando o arquivo não serve', () => {
    expect(() => importarBP(new Uint8Array([1, 2, 3]))).toThrow(/xlsx/);
    expect(() => importarBP(criarXlsx([{ nome: 'Outra', linhas: [['a']] }]))).toThrow(/abas/);
  });
});

describe('exportação', () => {
  it('a planilha gerada abre e traz os mesmos números', () => {
    const p = premissasVazias(), r = simular(p);
    const abas = lerPlanilha(planilhaProjeto('Sala <A> & "B"', p, r, 'Vale', []), ['Resumo', 'Fluxo mensal']);
    expect(abas.get('Resumo')!.get('A1')).toBe('Sala <A> & "B"');
    expect(abas.get('Fluxo mensal')!.get('B14')).toBeCloseTo(r.meses[0].acumulado, 4);
  });
});

it('as notas são da versão publicada', () => {
  expect(NOTAS.versao).toBe(pacote.version);
  expect(NOTAS.itens.length).toBeGreaterThan(0);
});
