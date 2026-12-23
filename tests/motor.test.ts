import { describe, expect, it } from 'vitest';
import { calcularPayback, contratosVivos, curvaCancelamento, precisaPara, simular, simularEmpreendimento, somaMeses, soma } from '../src/motor/simular';
import { aplicar, atinge, caminhos, cenario, correcoesBP, decidirOperacao, decidirSalaNova, INCERTEZAS, premissasReais, sortearFuturos } from '../src/motor/decidir';
import { criar, mesesExemplo, operacaoVazia, premissasVazias } from '../src/motor/modelos';
import { calcularFracao, calcularItinerante } from '../src/motor/ferramentas';
import { fracaoVazia, itineranteVazio } from '../src/motor/modelos';
import type { Premissas } from '../src/motor/tipos';

// Caso simples, com números inventados que dá para conferir na mão.
const simples = (): Premissas => ({
  ...premissasVazias(), inicio: '2030-01', horizonte: 12, canais: [{ nome: 'x', publico: 1000, ip: 10 }], sazonalidade: new Array(12).fill(100), rampa: [],
  eficiencia: 10, ticket: 50000, custosCasal: [{ nome: 'b', valor: 100 }], imposto: 10, receita: { pct: 10, entradaPct: 100, entradaParcelas: 1, saldoParcelas: 0, sofreCancelamento: true },
  comissoes: [{ nome: 'c', pct: 2, parcelas: 1 }], equipe: [{ nome: 'e', valor: 1000, qtd: 2, vinculo: 'CLT' }, { nome: 'p', valor: 3000, qtd: 1, vinculo: 'PJ' }], encargos: 50,
  fixos: [{ nome: 'a', valor: 4000 }], mesesPre: 0, investimentos: [{ nome: 'i', valor: 20000, parcelas: 2 }], cancelamento: { em12: 0, em60: 0 }, taxaAnual: 0,
});

describe('simulação da sala', () => {
  it('bate com a conta feita à mão', () => {
    const r = simular(simples());
    // 100 casais, 10 vendas, VGV 500 mil, receita 50 mil menos 10%, comissão 10 mil, atendimento 10 mil, fixo 10 mil (encargo só no CLT)
    expect(r.meses[0]).toMatchObject({ casais: 100, vendas: 10, vgv: 500000 });
    expect(r.meses[0].total).toBeCloseTo(-10000 - 10000 - 10000, 6);
    expect(r.meses[2].total).toBeCloseTo(45000 - 10000 - 10000 - 10000, 6);
    expect(r.custos).toMatchObject({ salarios: 5000, encargos: 1000, total: 10000 });
    expect(r.resultadoMensal).toBeCloseTo(15000, 6);
    expect(r.aReceberDepois).toBeCloseTo(35000, 6);
    expect(r.lucroTotal).toBeCloseTo(15000 * 12 - 20000, 6);
    expect(r.vpl).toBeCloseTo(r.lucroTotal, 6);
  });
  it('no ponto de equilíbrio o resultado do mês é zero', () => {
    const p = simples(), r = simular(p);
    expect(r.equilibrio!.casais).toBeCloseTo(40, 6);
    expect(simular(aplicar(p, 'casais', 0.4)).resultadoMensal).toBeCloseTo(0, 6);
    expect(simular({ ...p, eficiencia: r.eficienciaMinima! * 100 }).resultadoMensal).toBeCloseTo(0, 6);
    expect(simular({ ...p, ticket: r.ticketMinimo! }).resultadoMensal).toBeCloseTo(0, 6);
    expect(simular(aplicar(p, 'casais', precisaPara(r, 30000)!.casais / 100)).resultadoMensal).toBeCloseTo(30000, 6);
  });
  it('equilíbrio não existe quando cada casal dá prejuízo', () => {
    const r = simular({ ...simples(), custosCasal: [{ nome: 'caro', valor: 9000 }] });
    expect(r.equilibrio).toBeNull();
    expect(r.margemSeguranca).toBeNull();
  });
  it('payback só vale quando o caixa não volta a ficar negativo', () => {
    expect(calcularPayback([-1, 2, -1, 3, 4])).toBe(3);
    expect(calcularPayback([-1, -2])).toBeNull();
    expect(calcularPayback([1, 2])).toBe(0);
  });
  it('cancelamento respeita 12 e 60 meses e reduz a receita', () => {
    const c = curvaCancelamento({ em12: 30, em60: 45 });
    expect(contratosVivos(c)[12]).toBeCloseTo(0.7, 9);
    expect(contratosVivos(c)[60]).toBeCloseTo(0.55, 9);
    expect(c.every((x) => x >= -1e-12)).toBe(true);
    const p = { ...simples(), cancelamento: { em12: 30, em60: 45 } };
    expect(simular(p).vpl).toBeLessThan(simular({ ...p, receita: { ...p.receita, sofreCancelamento: false } }).vpl);
  });
  it('soma meses virando o ano', () => { expect(somaMeses('2030-11', 3)).toBe('2031-02'); expect(somaMeses('2030-01', -1)).toBe('2029-12'); });
});

describe('empreendimento', () => {
  it('sem cancelamento nem inadimplência recebe todo o VGV', () => {
    const p = { ...simples(), cliente: { entradaPct: 20, entradaParcelas: 4, saldoParcelas: 20, inadimplencia: 0 } };
    const e = simularEmpreendimento(p);
    expect(e.recebidoTotal).toBeCloseTo(e.vgvTotal, 4);
    expect(e.devolvidoTotal).toBeCloseTo(0, 6);
    expect(e.salaTotal).toBeCloseTo(-e.vgvTotal * 0.1, 4);
  });
  it('com sala própria, o custo é o da sala, sem a receita da comercializadora', () => {
    const p = { ...simples(), empreendimento: { sala: 'propria' as const, custoObra: 0, mesesObra: 1 } };
    const r = simular(p);
    expect(simularEmpreendimento(p, r).salaTotal).toBeCloseTo(-(12 * (10000 + 10000 + 10000) + 20000), 4);
  });
});

describe('decisão', () => {
  it('cada caminho calculado realmente atinge o objetivo', () => {
    for (const ef of [6, 12, 25]) {
      const p = { ...premissasVazias(), eficiencia: ef };
      for (const o of ['empatar', 'meta'] as const) for (const c of caminhos(p, o)) {
        if (c.fator === null) continue;
        const q = aplicar(p, c.alavanca, c.fator);
        expect(atinge(q, simular(q), o)).toBe(true);
      }
    }
  });
  it('sorteio é repetível e o cenário ruim é pior que o bom', () => {
    const p = premissasVazias();
    const a = sortearFuturos(p, INCERTEZAS.media, 150), b = sortearFuturos(p, INCERTEZAS.media, 150);
    expect(a.valores).toEqual(b.valores);
    expect(a.pior10).toBeLessThan(a.melhor10);
    expect(simular(cenario(p, INCERTEZAS.media, -1)).vpl).toBeLessThan(simular(cenario(p, INCERTEZAS.media, 1)).vpl);
  });
  it('projeto que perde dinheiro nunca é aprovado', () => {
    const p = { ...premissasVazias(), eficiencia: 5 }, r = simular(p);
    expect(decidirSalaNova(p, r, sortearFuturos(p, INCERTEZAS.media, 50)).veredito).toBe('nao');
  });
  it('números reais viram premissas com o mesmo resultado econômico', () => {
    const op = { ...operacaoVazia(), meses: mesesExemplo() };
    const q = premissasReais(premissasVazias(), op), r = simular(q);
    const vgv = soma(op.meses.map((m) => m.vgv)) / 6;
    expect(r.media.vgv).toBeCloseTo(vgv, 3);
    expect(r.unidade.comissaoPct * vgv).toBeCloseTo(soma(op.meses.map((m) => m.comissoes)) / 6, 2);
  });
  it('manda manter sala lucrativa, recuperar a que tem conserto e fechar a que não tem', () => {
    const base = operacaoVazia(), p = premissasVazias();
    const sala = (vendas: number, plano = base.plano) => decidirOperacao(p, { ...base, plano, custoFechamento: 50000, meses: mesesExemplo().map((m) => ({ ...m, vendas, vgv: vendas * 57000, comissoes: vendas * 57000 * 0.025 })) })!;
    expect(sala(55).melhor).toBe('manter');
    expect(sala(30, { ...base.plano, eficiencia: 30 }).melhor).toBe('recuperar');
    expect(sala(8).melhor).toBe('fechar');
    expect(decidirOperacao(p, base)).toBeNull();
  });
  it('as correções do BP somam a diferença total', () => {
    const c = correcoesBP(premissasVazias());
    expect(c.antes + soma(c.passos.map((x) => x.efeito))).toBeCloseTo(c.depois, 0);
  });
});

describe('ferramentas', () => {
  it('no mínimo de casais a ação itinerante empata', () => {
    const i = itineranteVazio(), r = calcularItinerante(i);
    expect(calcularItinerante({ ...i, casaisDia: r.casaisDiaMinimos! }).resultado).toBeCloseTo(0, 4);
  });
  it('preço mínimo da fração dá lucro zero e o ideal dá o lucro pedido', () => {
    const f = fracaoVazia(), r = calcularFracao(f);
    expect(calcularFracao({ ...f, precoMercado: r.precoMinimo! }).lucroNoMercado).toBeCloseTo(0, 6);
    expect(calcularFracao({ ...f, precoMercado: r.precoIdeal! }).margemNoMercado).toBeCloseTo(f.lucroPct, 6);
  });
  it('todo tipo de estudo pode ser criado', () => { for (const t of ['nova', 'operando', 'itinerante', 'fracao'] as const) expect(criar(t, 'x').tipo).toBe(t); });
});
