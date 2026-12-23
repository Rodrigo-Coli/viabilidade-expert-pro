import type { Premissas } from './tipos';

export const soma = (v: number[]) => v.reduce((a, b) => a + b, 0);
const inteiro = (n: number, min = 1) => Math.max(min, Math.round(n || 0));

/** Percentual (0 a 1) cancelado em cada mês de vida do contrato. Índice 0 = primeiro mês. */
export function curvaCancelamento(c: Premissas['cancelamento'], meses = 180): number[] {
  if (c.curva?.length) return Array.from({ length: meses }, (_, i) => (c.curva![i] ?? 0) / 100);
  const a12 = c.em12 / 100;
  const a60 = Math.max(c.em60, c.em12) / 100;
  const acum = (t: number) => {
    if (t <= 0) return 0;
    if (t <= 12) return (a12 * (1 - Math.exp(-0.25 * t))) / (1 - Math.exp(-3));
    const u = Math.min(t, 60) - 12;
    return a12 + ((a60 - a12) * (1 - Math.exp(-0.04 * u))) / (1 - Math.exp(-0.04 * 48));
  };
  return Array.from({ length: meses }, (_, i) => acum(i + 1) - acum(i));
}
/** vivos[k] = parte dos contratos ainda ativa ao fim do mês de vida k (k começa em 1). */
export function contratosVivos(cancel: number[]): number[] {
  const v = [1];
  cancel.forEach((c) => v.push(Math.max(0, v[v.length - 1] - c)));
  return v;
}

/** Parte da comissão da comercializadora recebida em cada mês depois da venda. */
export function parcelasReceita(r: Premissas['receita']): number[] {
  const n1 = inteiro(r.entradaParcelas);
  const temSaldo = r.entradaPct < 100;
  const n2 = temSaldo ? inteiro(r.saldoParcelas) : 0;
  const out: number[] = [];
  for (let k = 0; k < n1; k++) out.push(r.entradaPct / 100 / n1);
  for (let k = 0; k < n2; k++) out.push((1 - r.entradaPct / 100) / n2);
  return out;
}

export interface Custos { salarios: number; encargos: number; outros: number; total: number; porCasal: number }
export function custosMensais(p: Premissas): Custos {
  const salarios = soma(p.equipe.map((c) => c.valor * c.qtd));
  const base = p.equipe.filter((c) => (p.modoBP ? c.encargoNoBP : c.vinculo === 'CLT'));
  const encargos = (soma(base.map((c) => c.valor * c.qtd)) * p.encargos) / 100;
  const outros = soma(p.fixos.map((f) => f.valor));
  return { salarios, encargos, outros, total: salarios + encargos + outros, porCasal: soma(p.custosCasal.map((c) => c.valor)) };
}

export interface Unidade {
  receitaPct: number; // do VGV, já sem cancelamento e sem imposto
  receitaBrutaPct: number; // do VGV, já sem cancelamento
  comissaoPct: number; // do VGV
  margemPorVGV: number;
}
interface Tabelas { rec: number[]; com: number[]; u: Unidade }

function tabelas(p: Premissas): Tabelas {
  const vivos = contratosVivos(curvaCancelamento(p.cancelamento));
  const usaVivo = p.receita.sofreCancelamento && !p.modoBP;
  const imposto = p.modoBP ? 0 : p.imposto / 100;
  // A parcela k cai k meses depois da venda, quando o contrato está no mês de vida k + 1.
  const rec = parcelasReceita(p.receita).map((f, i) => (f * p.receita.pct * (usaVivo ? vivos[i + 2] ?? 0 : 1)) / 100);
  const com: number[] = [];
  for (const c of p.comissoes) {
    if (p.modoBP && c.foraDoBP) continue;
    const n = inteiro(c.parcelas);
    for (let i = 0; i < n; i++) com[i] = (com[i] ?? 0) + (c.pct / 100 / n) * (vivos[i + 2] ?? 0);
  }
  const receitaBrutaPct = soma(rec);
  const receitaPct = receitaBrutaPct * (1 - imposto);
  const comissaoPct = soma(com);
  return { rec, com, u: { receitaPct, receitaBrutaPct, comissaoPct, margemPorVGV: receitaPct - comissaoPct } };
}

export interface Mes {
  n: number; data: string; casais: number; vendas: number; ticket: number; vgv: number;
  receita: number; imposto: number; atendimento: number; comissoes: number; salarios: number; encargos: number;
  fixos: number; investimento: number; total: number; acumulado: number;
}
export interface Equilibrio { casais: number; vendas: number; vgv: number }
export interface Resultado {
  meses: Mes[]; // índice 0..pre-1 = pré-abertura
  depois: number[]; // caixa que ainda entra depois do último mês de venda
  custos: Custos; unidade: Unidade;
  media: { casais: number; vendas: number; vgv: number; ticket: number; eficiencia: number };
  resultadoMensal: number; // resultado econômico do mês médio
  margemPorCasal: number;
  equilibrio: Equilibrio | null;
  eficienciaMinima: number | null; ticketMinimo: number | null;
  margemSeguranca: number | null;
  vpg: number; custoComercialPct: number; custoPorVenda: number;
  investimento: number; necessidadeCaixa: number; mesFundo: number;
  payback: number | null; primeiroMesAzul: number | null;
  vpl: number; tirAnual: number | null; lucroTotal: number; aReceberDepois: number;
}

export function somaMeses(ini: string, n: number): string {
  const [a, m] = ini.split('-').map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export function volumes(p: Premissas) {
  const H = inteiro(p.horizonte);
  const base = soma(p.canais.map((c) => (c.publico * c.ip) / 100));
  const mesIni = Number(p.inicio.split('-')[1]) - 1;
  const ult = (v: number[], i: number) => v[Math.min(i, v.length - 1)] ?? 1;
  return Array.from({ length: H }, (_, i) => {
    if (p.forma) {
      return { casais: base * ult(p.forma.casais, i), ef: (p.eficiencia / 100) * ult(p.forma.eficiencia, i), ticket: p.ticket * ult(p.forma.ticket, i) };
    }
    const saz = (p.sazonalidade[(mesIni + i) % 12] ?? 100) / 100;
    const rampa = (p.rampa[i] ?? 100) / 100;
    const cresc = Math.pow(1 + p.crescimentoAnual / 100, Math.floor(i / 12));
    return { casais: base * saz * rampa * cresc, ef: p.eficiencia / 100, ticket: p.ticket };
  });
}

export const taxaMensal = (anual: number) => Math.pow(1 + anual / 100, 1 / 12) - 1;
export const valorPresente = (fluxo: number[], i: number) => fluxo.reduce((s, x, t) => s + x / Math.pow(1 + i, t), 0);

function tir(fluxo: number[]): number | null {
  if (!fluxo.some((x) => x < 0) || !fluxo.some((x) => x > 0) || soma(fluxo) <= 0) return null;
  let a = 0, b = 1;
  if (valorPresente(fluxo, b) > 0) return null; // retorno acima de 100% ao mês não é informativo
  for (let k = 0; k < 70; k++) {
    const m = (a + b) / 2;
    if (valorPresente(fluxo, m) > 0) a = m; else b = m;
  }
  return (Math.pow(1 + a, 12) - 1) * 100;
}

/** Primeiro mês em que o acumulado fica positivo e não volta a ficar negativo. */
export function calcularPayback(acumulado: number[]): number | null {
  let ultimoNegativo = -1;
  acumulado.forEach((a, i) => { if (a < -0.005) ultimoNegativo = i; });
  return ultimoNegativo === acumulado.length - 1 ? null : ultimoNegativo + 1;
}

export function simular(p: Premissas): Resultado {
  const pre = Math.max(0, Math.round(p.mesesPre || 0));
  const { rec, com, u } = tabelas(p);
  const custos = custosMensais(p);
  const vol = volumes(p);
  const T = pre + vol.length;
  const cauda = Math.max(rec.length, com.length);
  const entra = new Array(T + cauda).fill(0);
  const paga = new Array(T + cauda).fill(0);
  vol.forEach((v, i) => {
    const vgv = v.casais * v.ef * v.ticket;
    rec.forEach((f, k) => { entra[pre + i + k + 1] += vgv * f; });
    com.forEach((f, k) => { paga[pre + i + k + 1] += vgv * f; });
  });
  const imp = p.modoBP ? 0 : p.imposto / 100;
  let acumulado = 0;
  const meses: Mes[] = [];
  for (let t = 0; t < T; t++) {
    const v = t < pre ? null : vol[t - pre];
    const vendas = v ? v.casais * v.ef : 0;
    const investimento = -soma(p.investimentos.map((c) => (t < inteiro(c.parcelas) ? c.valor / inteiro(c.parcelas) : 0)));
    const linha = {
      receita: entra[t], imposto: -entra[t] * imp, atendimento: v ? -v.casais * custos.porCasal : 0,
      comissoes: -paga[t], salarios: -custos.salarios, encargos: -custos.encargos, fixos: -custos.outros, investimento,
    };
    const total = soma(Object.values(linha));
    acumulado += total;
    meses.push({ n: t - pre + 1, data: somaMeses(p.inicio, t - pre), casais: v?.casais ?? 0, vendas, ticket: v?.ticket ?? 0, vgv: vendas * (v?.ticket ?? 0), ...linha, total, acumulado });
  }
  const depois = Array.from({ length: cauda }, (_, k) => entra[T + k] * (1 - imp) - paga[T + k]);

  const H = vol.length;
  const totCasais = soma(vol.map((v) => v.casais));
  const totVendas = soma(vol.map((v) => v.casais * v.ef));
  const totVgv = soma(vol.map((v) => v.casais * v.ef * v.ticket));
  const media = {
    casais: totCasais / H, vendas: totVendas / H, vgv: totVgv / H,
    ticket: totVendas > 0 ? totVgv / totVendas : p.ticket, eficiencia: totCasais > 0 ? totVendas / totCasais : p.eficiencia / 100,
  };
  const vpg = media.eficiencia * media.ticket;
  const margemPorCasal = vpg * u.margemPorVGV - custos.porCasal;
  const resultadoMensal = media.casais * margemPorCasal - custos.total;
  const beCasais = margemPorCasal > 0 ? custos.total / margemPorCasal : null;
  const custoFixoCasal = media.casais > 0 ? custos.total / media.casais + custos.porCasal : null;
  const divide = (a: number | null, b: number) => (a === null || b <= 0 ? null : a / b);

  const fluxo = [...meses.map((m) => m.total), ...depois];
  const acum = meses.map((m) => m.acumulado);
  const fundo = Math.min(0, ...acum);
  // O que ainda entra depois da última venda também paga o investimento.
  let corre = acum[acum.length - 1];
  const pb = calcularPayback([...acum, ...depois.map((x) => (corre += x))]);
  const custoTotalPct = totVgv > 0
    ? (totVgv * (u.comissaoPct + u.receitaBrutaPct - u.receitaPct) + totCasais * custos.porCasal + custos.total * T) / totVgv : 0;
  const azul = meses.findIndex((m, i) => i >= pre && m.total > 0);
  return {
    meses, depois, custos, unidade: u, media, resultadoMensal, margemPorCasal,
    equilibrio: beCasais === null ? null : { casais: beCasais, vendas: beCasais * media.eficiencia, vgv: beCasais * vpg },
    eficienciaMinima: divide(custoFixoCasal, media.ticket * u.margemPorVGV),
    ticketMinimo: divide(custoFixoCasal, media.eficiencia * u.margemPorVGV),
    margemSeguranca: beCasais === null || media.casais <= 0 ? null : 1 - beCasais / media.casais,
    vpg, custoComercialPct: custoTotalPct * 100, custoPorVenda: totVendas > 0 ? (custoTotalPct * totVgv) / totVendas : 0,
    investimento: soma(p.investimentos.map((c) => c.valor)),
    necessidadeCaixa: -fundo, mesFundo: fundo < 0 ? acum.indexOf(fundo) - pre + 1 : 0,
    payback: pb === null ? null : Math.max(0, pb - pre + 1), primeiroMesAzul: azul < 0 ? null : azul - pre + 1,
    vpl: valorPresente(fluxo, taxaMensal(p.taxaAnual)), tirAnual: tir(fluxo),
    lucroTotal: acum[T - 1] + soma(depois), aReceberDepois: soma(depois),
  };
}

/** Casais, vendas e VGV por mês para sobrar um lucro mensal (0 = empatar). */
export function precisaPara(r: Resultado, lucroMes: number): Equilibrio | null {
  if (r.margemPorCasal <= 0) return null;
  const casais = (r.custos.total + lucroMes) / r.margemPorCasal;
  return { casais, vendas: casais * r.media.eficiencia, vgv: casais * r.vpg };
}

export interface FluxoEmpreendimento {
  meses: { data: string; recebido: number; devolvido: number; sala: number; obra: number; total: number; acumulado: number }[];
  recebidoTotal: number; devolvidoTotal: number; salaTotal: number; vgvTotal: number;
  resultado: number; vpl: number; necessidadeCaixa: number; payback: number | null; aproveitamentoVGV: number;
}
/** Caixa de quem é dono do empreendimento: parcelas dos clientes, devoluções, custo da sala e obra. */
export function simularEmpreendimento(p: Premissas, r = simular(p)): FluxoEmpreendimento {
  const pre = r.meses.length - inteiro(p.horizonte);
  const cancel = curvaCancelamento(p.cancelamento, 260);
  const vivos = contratosVivos(cancel);
  const n1 = inteiro(p.cliente.entradaParcelas), n2 = inteiro(p.cliente.saldoParcelas);
  const e = p.cliente.entradaPct / 100;
  const parcela = (k: number) => (k <= n1 ? e / n1 : k <= n1 + n2 ? (1 - e) / n2 : 0);
  const nd = inteiro(p.devolucao.parcelas);
  const T = r.meses.length + n1 + n2 + nd;
  const recebido = new Array(T).fill(0), cancelado = new Array(T + 1).fill(0);
  r.meses.forEach((m, s) => {
    if (!m.vgv) return;
    let pago = 0;
    for (let k = 1; k <= n1 + n2; k++) {
      cancelado[s + k - 1] += m.vgv * (cancel[k - 1] ?? 0) * pago;
      recebido[s + k - 1] += m.vgv * parcela(k) * (vivos[k] ?? 0) * (1 - p.cliente.inadimplencia / 100);
      pago += parcela(k) * (1 - p.cliente.inadimplencia / 100);
    }
  });
  const { rec } = tabelas(p);
  const comercializadora = new Array(T).fill(0);
  r.meses.forEach((m, s) => rec.forEach((f, k) => { if (s + k + 1 < T) comercializadora[s + k + 1] += m.vgv * f; }));
  const nObra = inteiro(p.empreendimento.mesesObra);
  let acumulado = 0;
  const meses = Array.from({ length: T }, (_, t) => {
    let devolvido = 0;
    for (let j = 1; j <= nd; j++) if (t - j >= 0) devolvido -= (cancelado[t - j] / nd) * (p.devolucao.pct / 100);
    const m = r.meses[t];
    const comDepois = t >= r.meses.length ? comissaoDepois(p, r, t) : 0;
    const sala = p.empreendimento.sala === 'comercializadora' ? -comercializadora[t]
      : m ? m.total - m.receita - m.imposto : comDepois;
    const obra = t < nObra ? -p.empreendimento.custoObra / nObra : 0;
    const total = recebido[t] + devolvido + sala + obra;
    acumulado += total;
    return { data: somaMeses(p.inicio, t - pre), recebido: recebido[t], devolvido, sala, obra, total, acumulado };
  });
  const vgvTotal = soma(r.meses.map((m) => m.vgv));
  const recebidoTotal = soma(recebido), devolvidoTotal = soma(meses.map((m) => m.devolvido));
  const acum = meses.map((m) => m.acumulado);
  const pb = calcularPayback(acum);
  return {
    meses, recebidoTotal, devolvidoTotal, salaTotal: soma(meses.map((m) => m.sala)), vgvTotal,
    resultado: acum[T - 1], vpl: valorPresente(meses.map((m) => m.total), taxaMensal(p.taxaAnual)),
    necessidadeCaixa: -Math.min(0, ...acum), payback: pb === null ? null : Math.max(0, pb - pre + 1),
    aproveitamentoVGV: vgvTotal > 0 ? ((recebidoTotal + devolvidoTotal) / vgvTotal) * 100 : 0,
  };
}
function comissaoDepois(p: Premissas, r: Resultado, t: number) {
  const { com } = tabelas(p);
  let v = 0;
  com.forEach((f, k) => { const m = r.meses[t - k - 1]; if (m) v -= m.vgv * f; });
  return v;
}
