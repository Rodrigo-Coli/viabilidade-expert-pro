import type { Fracao, Itinerante } from './tipos';
import { soma } from './simular';

export function calcularItinerante(i: Itinerante) {
  const dias = i.diasVenda + i.diasMontagem;
  const pessoasDia = i.pessoas * i.diasVenda + i.pessoasMontagem * i.diasMontagem;
  const quartos = (n: number) => Math.ceil(n / Math.max(1, i.pessoasQuarto));
  const hospedagem = (quartos(i.pessoas) * i.diasVenda + quartos(i.pessoasMontagem) * i.diasMontagem) * i.quartoDia;
  const refeicao = pessoasDia * i.refeicaoDia, diarias = pessoasDia * i.diariaPessoa;
  const casais = i.casaisDia * i.diasVenda, vendas = (casais * i.eficiencia) / 100, vgv = vendas * i.ticket;
  const vivo = 1 - i.cancelamento / 100;
  const margemVgv = ((i.receitaPct * (1 - i.imposto / 100) - i.comissaoPct) / 100) * vivo;
  const outros = soma(i.custos.map((c) => c.valor));
  const fixos = hospedagem + refeicao + diarias + outros;
  const brindes = casais * i.custoCasal;
  const porCasal = (i.eficiencia / 100) * i.ticket * margemVgv - i.custoCasal;
  const resultado = casais * porCasal - fixos;
  const minimo = porCasal > 0 ? fixos / porCasal : null;
  return { dias, casais, vendas, vgv, hospedagem, refeicao, diarias, outros, brindes, fixos, margem: vgv * margemVgv, porCasal, resultado,
    casaisMinimos: minimo, casaisDiaMinimos: minimo === null ? null : minimo / Math.max(1, i.diasVenda), retorno: fixos + brindes > 0 ? (resultado / (fixos + brindes)) * 100 : 0 };
}

export function calcularFracao(f: Fracao) {
  const total = f.aptos * f.fracoes;
  const vendaveis = (total * f.vendavel) / 100;
  const meses = f.vendasMes > 0 ? vendaveis / f.vendasMes : 0;
  const obra = f.custoApto * f.aptos;
  const unicos = soma(f.custosUnicos.map((c) => c.valor));
  const custo = obra + unicos + f.custoContrato * vendaveis + f.salaMes * meses;
  const porFracao = vendaveis > 0 ? custo / vendaveis : 0;
  // Percentuais incidem sobre o preço de venda, então o preço é o custo dividido pelo que sobra.
  const pct = (f.comercialPct + f.impostoPct + f.perdaPct + f.antecipacaoPct) / 100;
  const preco = (lucro: number) => (1 - pct - lucro > 0 ? porFracao / (1 - pct - lucro) : null);
  const lucroNoMercado = f.precoMercado * (1 - pct) - porFracao;
  return { total, vendaveis, meses, obra, unicos, custo, porFracao, pct: pct * 100, precoMinimo: preco(0), precoIdeal: preco(f.lucroPct / 100),
    lucroNoMercado, margemNoMercado: f.precoMercado > 0 ? (lucroNoMercado / f.precoMercado) * 100 : 0, resultadoTotal: lucroNoMercado * vendaveis, vgv: vendaveis * f.precoMercado };
}
