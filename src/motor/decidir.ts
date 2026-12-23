import type { MesReal, Operacao, Premissas } from './tipos';
import { precisaPara, simular, soma, taxaMensal, type Resultado } from './simular';

export type Nota = 'bom' | 'atencao' | 'ruim';
export interface Criterio { titulo: string; texto: string; nota: Nota }
export type Veredito = 'sim' | 'condicoes' | 'nao';

const brl = (n: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(n);
const pc = (n: number, d = 0) => `${n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
const un = (n: number) => Math.ceil(n - 1e-9).toLocaleString('pt-BR');

// ---------- Alavancas ----------
export type Alavanca = 'eficiencia' | 'casais' | 'ticket' | 'fixo' | 'comissao' | 'casal';
export const ALAVANCAS: { id: Alavanca; nome: string; sobe: boolean }[] = [
  { id: 'eficiencia', nome: 'Eficiência', sobe: true }, { id: 'casais', nome: 'Casais por mês', sobe: true },
  { id: 'ticket', nome: 'Ticket médio', sobe: true }, { id: 'comissao', nome: 'Comissão que a sala recebe', sobe: true },
  { id: 'fixo', nome: 'Custo fixo', sobe: false }, { id: 'casal', nome: 'Custo por casal', sobe: false },
];
/** Aplica um fator (1 = igual) sobre uma premissa. */
export function aplicar(p: Premissas, a: Alavanca, f: number): Premissas {
  switch (a) {
    case 'eficiencia': return { ...p, eficiencia: p.eficiencia * f };
    case 'casais': return { ...p, canais: p.canais.map((c) => ({ ...c, publico: c.publico * f })) };
    case 'ticket': return { ...p, ticket: p.ticket * f };
    case 'comissao': return { ...p, receita: { ...p.receita, pct: p.receita.pct * f } };
    case 'fixo': return { ...p, equipe: p.equipe.map((e) => ({ ...e, valor: e.valor * f })), fixos: p.fixos.map((x) => ({ ...x, valor: x.valor * f })) };
    case 'casal': return { ...p, custosCasal: p.custosCasal.map((x) => ({ ...x, valor: x.valor * f })) };
  }
}
export function valorAlavanca(p: Premissas, r: Resultado, a: Alavanca): number {
  return { eficiencia: r.media.eficiencia * 100, casais: r.media.casais, ticket: r.media.ticket, comissao: p.receita.pct, fixo: r.custos.total, casal: r.custos.porCasal }[a];
}

export type Objetivo = 'empatar' | 'meta';
export function atinge(p: Premissas, r: Resultado, o: Objetivo): boolean {
  if (o === 'empatar') return r.vpl >= 0;
  return r.vpl >= 0 && r.payback !== null && r.payback <= p.metaPayback && (r.margemSeguranca ?? -1) >= 0.2;
}
export interface Caminho { alavanca: Alavanca; nome: string; fator: number | null; de: number; para: number | null; acimaCapacidade: boolean }
/** Quanto cada premissa, sozinha, precisa mudar para chegar ao objetivo (ou quanto aguenta piorar). */
export function caminhos(p: Premissas, o: Objetivo): Caminho[] {
  const r0 = simular(p);
  const ok0 = atinge(p, r0, o);
  return ALAVANCAS.map(({ id, nome, sobe }) => {
    const testa = (f: number) => { const q = aplicar(p, id, f); return atinge(q, simular(q), o); };
    // "bom" é o lado que atinge o objetivo; "mau", o que não atinge.
    let bom = ok0 ? 1 : sobe ? (id === 'eficiencia' ? Math.min(5, 100 / Math.max(p.eficiencia, 0.1)) : 5) : 0;
    let mau = ok0 ? (sobe ? 0 : 5) : 1;
    const de = valorAlavanca(p, r0, id);
    if (de <= 0 || (!ok0 && !testa(bom)) || (ok0 && testa(mau))) return { alavanca: id, nome, fator: null, de, para: null, acimaCapacidade: false };
    for (let k = 0; k < 26; k++) { const m = (bom + mau) / 2; if (testa(m)) bom = m; else mau = m; }
    return { alavanca: id, nome, fator: bom, de, para: de * bom, acimaCapacidade: id === 'casais' && p.capacidade > 0 && de * bom > p.capacidade };
  });
}

// ---------- Risco ----------
export interface Incerteza { casais: number; eficiencia: number; ticket: number; cancelamento: number; custo: number }
export const INCERTEZAS: Record<'baixa' | 'media' | 'alta', Incerteza> = {
  baixa: { casais: 10, eficiencia: 10, ticket: 5, cancelamento: 10, custo: 5 },
  media: { casais: 25, eficiencia: 20, ticket: 10, cancelamento: 25, custo: 10 },
  alta: { casais: 40, eficiencia: 35, ticket: 15, cancelamento: 40, custo: 20 },
};
const limita = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
function mudaCancelamento(p: Premissas, f: number): Premissas {
  const c = p.cancelamento;
  const teto = c.curva ? soma(c.curva) : c.em60;
  const g = teto * f > 95 ? 95 / teto : f;
  return { ...p, cancelamento: { em12: limita(c.em12 * g, 0, 95), em60: limita(c.em60 * g, 0, 95), curva: c.curva?.map((x) => x * g) } };
}
export function cenario(p: Premissas, v: Incerteza, lado: -1 | 1, peso = 1): Premissas {
  const s = (x: number) => 1 + (lado * peso * x) / 100;
  let q = aplicar(aplicar(aplicar(p, 'casais', s(v.casais)), 'eficiencia', s(v.eficiencia)), 'ticket', s(v.ticket));
  q = aplicar(aplicar(q, 'fixo', 2 - s(v.custo)), 'casal', 2 - s(v.custo));
  return mudaCancelamento(q, 2 - s(v.cancelamento));
}
function sorteador(semente: number) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export interface Risco { chanceLucro: number; chanceMeta: number; pior10: number; meio: number; melhor10: number; valores: number[] }
/** Sorteia futuros possíveis. A semente é fixa: as mesmas premissas dão sempre a mesma resposta. */
export function sortearFuturos(p: Premissas, v: Incerteza, n = 800): Risco {
  const u = sorteador(20260101);
  const tri = (amp: number) => 1 + ((u() + u() - 1) * amp) / 100; // triangular, centro em 1
  const valores: number[] = [];
  let meta = 0;
  for (let i = 0; i < n; i++) {
    let q = aplicar(aplicar(aplicar(p, 'casais', tri(v.casais)), 'eficiencia', tri(v.eficiencia)), 'ticket', tri(v.ticket));
    const custo = tri(v.custo);
    q = mudaCancelamento(aplicar(aplicar(q, 'fixo', custo), 'casal', custo), tri(v.cancelamento));
    const r = simular(q);
    valores.push(r.vpl);
    if (r.payback !== null && r.payback <= p.metaPayback) meta++;
  }
  valores.sort((a, b) => a - b);
  const q = (f: number) => valores[Math.min(n - 1, Math.floor(f * n))];
  return { chanceLucro: valores.filter((x) => x > 0).length / n, chanceMeta: meta / n, pior10: q(0.1), meio: q(0.5), melhor10: q(0.9), valores };
}
export interface Peso { nome: string; pior: number; melhor: number }
/** Efeito de cada premissa piorar ou melhorar 10%, uma por vez. */
export function sensibilidade(p: Premissas): Peso[] {
  const linhas = ALAVANCAS.map(({ id, nome, sobe }) => {
    const a = simular(aplicar(p, id, 0.9)).vpl, b = simular(aplicar(p, id, 1.1)).vpl;
    return { nome, pior: sobe ? a : b, melhor: sobe ? b : a };
  });
  linhas.push({ nome: 'Cancelamento', pior: simular(mudaCancelamento(p, 1.1)).vpl, melhor: simular(mudaCancelamento(p, 0.9)).vpl });
  return linhas.sort((x, y) => (y.melhor - y.pior) - (x.melhor - x.pior));
}
export function mapa(p: Premissas, fatores = [0.6, 0.8, 1, 1.2, 1.4]) {
  return fatores.map((fe) => fatores.map((fc) => {
    const r = simular(aplicar(aplicar(p, 'eficiencia', fe), 'casais', fc));
    return { casais: r.media.casais, eficiencia: r.media.eficiencia * 100, resultado: r.resultadoMensal, vpl: r.vpl };
  }));
}

// ---------- Sala nova: vale abrir? ----------
export interface Decisao { veredito: Veredito; titulo: string; resumo: string; criterios: Criterio[] }
export function decidirSalaNova(p: Premissas, r: Resultado, risco: Risco): Decisao {
  const c: Criterio[] = [];
  const seg = r.margemSeguranca;
  c.push(r.vpl >= 0
    ? { titulo: 'Cria valor', nota: 'bom', texto: `Paga todos os custos, devolve o investimento e ainda sobra ${brl(r.vpl)} em dinheiro de hoje.` }
    : { titulo: 'Não cria valor', nota: 'ruim', texto: `Em dinheiro de hoje, o projeto fica ${brl(-r.vpl)} abaixo do retorno exigido de ${pc(p.taxaAnual)} ao ano.` });
  c.push(r.equilibrio === null
    ? { titulo: 'Cada casal dá prejuízo', nota: 'ruim', texto: 'A venda média não paga nem o atendimento e a comissão. Trazer mais casais aumenta a perda.' }
    : { titulo: 'Folga até o equilíbrio', nota: (seg ?? -1) >= 0.2 ? 'bom' : (seg ?? -1) >= 0 ? 'atencao' : 'ruim',
      texto: (seg ?? 0) >= 0 ? `O movimento pode cair ${pc((seg ?? 0) * 100, 1)} antes de a sala dar prejuízo no mês. O saudável é 20% ou mais.`
        : `Faltam ${un(r.equilibrio.casais - r.media.casais)} casais por mês para empatar.` });
  c.push(r.payback === null
    ? { titulo: 'O investimento não volta', nota: 'ruim', texto: 'Nem somando o que entra depois da última venda o caixa fica positivo.' }
    : { titulo: 'Prazo de retorno', nota: r.payback <= p.metaPayback ? 'bom' : r.payback <= p.metaPayback * 1.5 ? 'atencao' : 'ruim', texto: `O dinheiro volta no mês ${r.payback}${r.payback > p.horizonte ? ', só depois do fim das vendas' : ''}. Sua meta é até o mês ${p.metaPayback}.` });
  const ch = Math.round(risco.chanceLucro * 100);
  c.push({ titulo: 'Chance de dar certo', nota: ch >= 80 ? 'bom' : ch >= 60 ? 'atencao' : 'ruim', texto: `Em ${ch} de cada 100 futuros sorteados o projeto atinge o retorno exigido.` });
  if (p.capitalDisponivel > 0) {
    const cabe = p.capitalDisponivel / Math.max(1, r.necessidadeCaixa);
    c.push({ titulo: 'Dinheiro para aguentar', nota: cabe >= 1.2 ? 'bom' : cabe >= 1 ? 'atencao' : 'ruim',
      texto: `O caixa chega a faltar ${brl(r.necessidadeCaixa)} e você tem ${brl(p.capitalDisponivel)}.${cabe < 1.2 ? ' O recomendado é 20% de reserva.' : ''}` });
  }
  const pico = Math.max(...r.meses.map((m) => m.casais));
  if (p.capacidade > 0 && pico > p.capacidade) c.push({ titulo: 'Equipe não dá conta', nota: 'atencao', texto: `No mês mais cheio chegam ${un(pico)} casais e a equipe atende ${un(p.capacidade)}. O resultado está superestimado.` });
  const fatal = r.vpl < 0 || r.equilibrio === null || r.payback === null;
  const todos = c.every((x) => x.nota === 'bom');
  const ruins = c.filter((x) => x.nota === 'ruim').length;
  const veredito: Veredito = fatal || ruins >= 2 ? 'nao' : todos ? 'sim' : 'condicoes';
  return {
    veredito, criterios: c,
    titulo: { sim: 'Vale abrir', condicoes: 'Vale, com condições', nao: 'Não abra assim' }[veredito],
    resumo: {
      sim: 'O projeto passa em todos os critérios. Acompanhe os números reais desde o primeiro mês.',
      condicoes: 'O projeto dá retorno, mas tem ponto fraco. Resolva os itens em atenção antes de assinar.',
      nao: fatal ? 'Com estas premissas o projeto não paga o que custa. Veja no Caminho o que precisa mudar.' : 'O retorno existe no papel, mas é lento e arriscado demais. Veja no Caminho o que precisa mudar.',
    }[veredito],
  };
}

// ---------- Sala em operação: manter, recuperar ou fechar? ----------
export function mesesValidos(op: Operacao): MesReal[] {
  return op.meses.filter((m) => m.casais > 0).sort((a, b) => a.mes.localeCompare(b.mes));
}
/** Troca as premissas pelo que a sala realmente fez nos últimos meses (até 6). */
export function premissasReais(p: Premissas, op: Operacao, ultimos = 6): Premissas {
  const m = mesesValidos(op).slice(-ultimos);
  if (!m.length) return p;
  const s = (k: keyof Omit<MesReal, 'mes'>) => soma(m.map((x) => x[k]));
  const casais = s('casais'), vendas = s('vendas'), vgv = s('vgv'), n = m.length;
  const q: Premissas = {
    ...p, forma: undefined, sazonalidade: new Array(12).fill(100), rampa: [], crescimentoAnual: 0, mesesPre: 0, investimentos: [],
    canais: [{ nome: 'Casais atendidos', publico: casais / n, ip: 100 }],
    eficiencia: (vendas / casais) * 100, ticket: vendas ? vgv / vendas : p.ticket,
    custosCasal: [{ nome: 'Atendimento real', valor: s('atendimento') / casais }],
    equipe: [{ nome: 'Folha real, com encargos', valor: s('folha') / n, qtd: 1, vinculo: 'PJ' }],
    fixos: [{ nome: 'Custo fixo real', valor: s('fixos') / n }],
  };
  // A comissão informada é a que foi paga de fato, já sem os cancelados.
  if (vgv > 0) q.comissoes = [{ nome: 'Comissões reais', pct: (s('comissoes') / vgv) * 100, parcelas: 1 }];
  q.comissoes = q.comissoes.map((c) => ({ ...c, pct: c.pct / fatorVivo1(q) }));
  return q;
}
// A simulação desconta o cancelamento da comissão; aqui desfazemos para manter o valor pago.
function fatorVivo1(p: Premissas) {
  const cheia = { ...p, comissoes: [{ nome: '', pct: 100, parcelas: 1 }] };
  return simular(cheia).unidade.comissaoPct || 1;
}

export interface Opcao { id: 'fechar' | 'manter' | 'recuperar'; nome: string; valor: number; texto: string }
export interface DecisaoOperacao extends Decisao {
  melhor: Opcao['id']; opcoes: Opcao[]; atual: Resultado; recuperada: Resultado; tendencia: { casais: number; eficiencia: number } | null;
}
export function planoAplicado(real: Premissas, op: Operacao): Premissas {
  const { eficiencia, casais, corteFixo } = op.plano;
  return aplicar(aplicar(aplicar(real, 'eficiencia', 1 + eficiencia / 100), 'casais', 1 + casais / 100), 'fixo', 1 - corteFixo / 100);
}
export function decidirOperacao(p: Premissas, op: Operacao, horizonte = 12): DecisaoOperacao | null {
  const hist = mesesValidos(op);
  if (hist.length < 1) return null;
  const real = premissasReais(p, op);
  const atual = simular(real), recuperada = simular(planoAplicado(real, op));
  const i = taxaMensal(p.taxaAnual);
  const anuidade = (de: number, ate: number) => { let s = 0; for (let t = de; t <= ate; t++) s += 1 / Math.pow(1 + i, t); return s; };
  const espera = Math.min(horizonte, Math.max(0, Math.round(op.plano.meses)));
  // Carteira antiga entra nas três opções; fechar perde uma parte. Quem segue pode fechar no fim do período.
  const adiado = op.custoFechamento / Math.pow(1 + i, horizonte);
  const vFechar = -op.custoFechamento - (op.carteiraReceber * op.perdaCarteira) / 100;
  const vManter = atual.resultadoMensal * anuidade(1, horizonte) - adiado;
  const vRec = atual.resultadoMensal * anuidade(1, espera) + recuperada.resultadoMensal * anuidade(espera + 1, horizonte) - op.plano.custo - adiado;
  const mil = (n: number) => brl(n);
  const opcoes: Opcao[] = [
    { id: 'manter', nome: 'Manter como está', valor: vManter, texto: `${mil(atual.resultadoMensal)} por mês no ritmo atual.` },
    { id: 'recuperar', nome: 'Recuperar', valor: vRec, texto: `${mil(recuperada.resultadoMensal)} por mês se o plano der certo, depois de ${espera} ${espera === 1 ? 'mês' : 'meses'}.` },
    { id: 'fechar', nome: 'Fechar agora', valor: vFechar, texto: 'Custo de fechar mais a parte da carteira que se perde.' },
  ];
  const media = (v: number[]) => soma(v) / v.length;
  const k = Math.min(3, Math.floor(hist.length / 2));
  const tendencia = k < 1 ? null : (() => {
    const ant = hist.slice(-2 * k, -k), rec = hist.slice(-k);
    const ef = (v: MesReal[]) => soma(v.map((m) => m.vendas)) / soma(v.map((m) => m.casais));
    const e0 = ef(ant);
    return { casais: (media(rec.map((m) => m.casais)) / media(ant.map((m) => m.casais)) - 1) * 100, eficiencia: e0 > 0 ? (ef(rec) / e0 - 1) * 100 : 0 };
  })();

  const seg = atual.margemSeguranca;
  const c: Criterio[] = [];
  c.push({ titulo: 'Resultado de verdade', nota: atual.resultadoMensal > 0 ? 'bom' : 'ruim', texto: atual.resultadoMensal >= 0
    ? `Cada mês de venda deixa ${brl(atual.resultadoMensal)}, já descontando os cancelamentos que ainda virão.` : `Cada mês de venda consome ${brl(-atual.resultadoMensal)}, contando os cancelamentos que ainda virão.` });
  c.push(atual.equilibrio === null ? { titulo: 'Cada casal dá prejuízo', nota: 'ruim', texto: 'A venda média não paga o atendimento e a comissão. Mais movimento piora o resultado.' }
    : { titulo: 'Distância do equilíbrio', nota: (seg ?? -1) >= 0.15 ? 'bom' : (seg ?? -1) >= 0 ? 'atencao' : 'ruim', texto: `A sala atende ${un(atual.media.casais)} casais por mês e empata com ${un(atual.equilibrio.casais)}.` });
  if (tendencia) {
    const pior = Math.min(tendencia.casais, tendencia.eficiencia);
    c.push({ titulo: 'Tendência', nota: pior >= -3 ? 'bom' : pior >= -10 ? 'atencao' : 'ruim', texto: `Últimos ${k} meses contra os ${k} anteriores: casais ${sinal(tendencia.casais)}, eficiência ${sinal(tendencia.eficiencia)}.` });
  }
  const minimo = atual.eficienciaMinima;
  if (atual.resultadoMensal < 0 && minimo) {
    const falta = (minimo / atual.media.eficiencia - 1) * 100;
    c.push({ titulo: 'Tamanho do esforço', nota: falta <= 15 ? 'atencao' : 'ruim', texto: `Para empatar só com eficiência, ela precisa subir de ${pc(atual.media.eficiencia * 100, 1)} para ${pc(minimo * 100, 1)}.` });
  }
  if (hist.length < 3) c.push({ titulo: 'Poucos dados', nota: 'atencao', texto: 'Com menos de 3 meses a média pode enganar. Preencha mais meses antes de decidir pelo fechamento.' });

  let melhor: Opcao['id'];
  const planoPositivo = recuperada.resultadoMensal > 0;
  if (atual.resultadoMensal > 0 && (seg ?? 0) >= 0.15) melhor = 'manter';
  else if (atual.resultadoMensal > 0) melhor = vRec > vManter ? 'recuperar' : 'manter';
  else if (planoPositivo && vRec > vFechar) melhor = 'recuperar';
  else melhor = vFechar >= vManter ? 'fechar' : 'manter';
  const soAdia = melhor === 'manter' && atual.resultadoMensal <= 0;
  const veredito: Veredito = melhor === 'fechar' || soAdia ? 'nao' : melhor === 'recuperar' ? 'condicoes' : 'sim';
  const alvo = precisaPara(recuperada, 0);
  return {
    veredito, melhor, criterios: c, opcoes, atual, recuperada, tendencia,
    titulo: soAdia ? 'Não feche hoje, negocie a saída' : { manter: 'Mantenha a sala', recuperar: 'Recupere, com prazo', fechar: 'Feche a sala' }[melhor],
    resumo: soAdia ? 'A sala perde dinheiro, mas fechar agora custa mais do que seguir 12 meses. Negocie multa e rescisões para baratear o fechamento.'
      : melhor === 'manter' ? 'A sala paga as próprias contas. Continue medindo todo mês.'
      : melhor === 'recuperar' ? `Vale tentar por ${espera} ${espera === 1 ? 'mês' : 'meses'}. Se até lá a sala não atingir ${pc(recuperada.media.eficiencia * 100, 1)} de eficiência${alvo ? ` com pelo menos ${un(alvo.casais)} casais por mês` : ''}, feche.`
      : 'Nem o plano de recuperação paga o custo de continuar. Cada mês aberto aumenta a perda.',
  };
}
const sinal = (n: number) => `${n >= 0 ? '+' : '-'}${pc(Math.abs(n))}`;

// ---------- Correções sobre o BP original ----------
export interface Correcao { nome: string; texto: string; efeito: number }
/** Mostra, passo a passo, quanto cada regra que faltava na planilha muda o resultado do período. */
export function correcoesBP(p: Premissas): { antes: number; depois: number; passos: Correcao[] } {
  const total = (q: Premissas) => simular(q).lucroTotal;
  const semNada: Premissas = { ...p, modoBP: true };
  const e1: Premissas = { ...p, modoBP: true, comissoes: p.comissoes.map((c) => ({ ...c, foraDoBP: false })) };
  const e2: Premissas = { ...p, imposto: 0, receita: { ...p.receita, sofreCancelamento: false } };
  const e3: Premissas = { ...p, imposto: 0 };
  const v = [semNada, e1, e2, e3, p].map(total);
  const passos = [
    { nome: 'Comissão da gerência de promoção', texto: 'Está nas premissas do BP, mas a fórmula de comissões não soma esta linha.', efeito: v[1] - v[0] },
    { nome: 'Encargos só para quem é CLT', texto: 'O BP cobra encargos também sobre quem é PJ.', efeito: v[2] - v[1] },
    { nome: 'Cancelamento na comissão recebida', texto: 'O BP recebe a comissão inteira mesmo quando o cliente cancela. Confirme no contrato.', efeito: v[3] - v[2] },
    { nome: 'Imposto sobre a receita', texto: 'O BP não desconta imposto da comissão recebida.', efeito: v[4] - v[3] },
  ];
  return { antes: v[0], depois: v[4], passos: passos.filter((x) => Math.abs(x.efeito) >= 1) };
}
