import { strFromU8, unzipSync } from 'fflate';
import type { Premissas } from './tipos';
import { simular, soma } from './simular';
import { premissasVazias } from './modelos';

export type Celula = string | number;
export type Folha = Map<string, Celula>; // "B3" -> valor

const decodifica = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const textos = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodifica(m[1])).join('');

/** Lê só as abas pedidas de um .xlsx, com os valores já calculados pelo Excel. Nada sai do aparelho. */
export function lerPlanilha(bytes: Uint8Array, abas: string[]): Map<string, Folha> {
  const indice = unzipSync(bytes, { filter: (f) => /^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels)$/.test(f.name) });
  const ler = (nome: string) => (indice[nome] ? strFromU8(indice[nome]) : '');
  const livro = ler('xl/workbook.xml');
  if (!livro) throw new Error('formato');
  const atributo = (tag: string, a: string) => decodifica(tag.match(new RegExp(`(?:^|\\s)${a}="([^"]*)"`))?.[1] ?? '');
  const alvos = new Map([...ler('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s[^>]*>/g)].map((m) => [atributo(m[0], 'Id'), atributo(m[0], 'Target')]));
  const caminhos = new Map<string, string>();
  for (const m of livro.matchAll(/<sheet\s[^>]*>/g)) {
    const alvo = alvos.get(atributo(m[0], 'r:id'));
    if (alvo) caminhos.set(atributo(m[0], 'name'), alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo}`);
  }
  const quer = new Set(abas.map((a) => caminhos.get(a)).filter(Boolean));
  const arquivos = unzipSync(bytes, { filter: (f) => quer.has(f.name) });
  const comuns = [...ler('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textos(m[1]));
  const saida = new Map<string, Folha>();
  for (const aba of abas) {
    const cam = caminhos.get(aba);
    if (!cam || !arquivos[cam]) continue;
    const folha: Folha = new Map();
    for (const m of strFromU8(arquivos[cam]).matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = atributo(m[1], 'r'), tipo = atributo(m[1], 't');
      const v = m[2]?.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      if (tipo === 'inlineStr') folha.set(ref, textos(m[2] ?? ''));
      else if (v === undefined || tipo === 'e') continue;
      else if (tipo === 's') folha.set(ref, comuns[Number(v)] ?? '');
      else if (tipo === 'str') folha.set(ref, decodifica(v));
      else folha.set(ref, Number(v));
    }
    saida.set(aba, folha);
  }
  return saida;
}

const semAcento = (s: Celula | undefined) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const coluna = (n: number) => { let s = ''; while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26); } return s; };
const mesDoExcel = (n: number) => new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 7);

export interface Importado {
  p: Premissas; acumuladoPlanilha: number; acumuladoRefeito: number; confere: boolean;
  /** Existe quando a linha Casais não bate com público x IP em parte dos meses. */
  publicoTrocado?: { casaisPlanilha: number; casaisCorretos: number; p: Premissas };
}

export function importarBP(bytes: Uint8Array): Importado {
  let abas: Map<string, Folha>;
  try { abas = lerPlanilha(bytes, ['Premissas', 'Premissas Vendas', 'Fluxo Sala de Vendas']); }
  catch { throw new Error('Este arquivo não abriu como planilha do Excel. Salve o BP como .xlsx e escolha de novo.'); }
  const A = abas.get('Premissas'), V = abas.get('Premissas Vendas'), F = abas.get('Fluxo Sala de Vendas');
  if (!A || !V || !F) throw new Error('A planilha precisa ter as abas Premissas, Premissas Vendas e Fluxo Sala de Vendas. Confira se é o arquivo do BP.');
  const num = (f: Folha, ref: string) => { const v = f.get(ref); return typeof v === 'number' && isFinite(v) ? v : 0; };
  const acha = (f: Folha, col: string, re: RegExp, de = 1, ate = 60) => {
    for (let l = de; l <= ate; l++) if (re.test(semAcento(f.get(col + l)))) return l;
    return 0;
  };
  const p = premissasVazias();

  // Movimento mês a mês
  const lCasais = acha(F, 'C', /^casais$/), lEf = acha(F, 'C', /^eficiencia/), lTic = acha(F, 'C', /^ticket/), lAcum = acha(F, 'C', /^acumulado/);
  if (!lCasais || !lEf || !lTic || !lAcum) throw new Error('Não encontrei as linhas Casais, Eficiência, Ticket Médio e Acumulado na aba Fluxo Sala de Vendas.');
  const cols: string[] = [];
  for (let c = 5; c <= 64 && F.has(coluna(c) + lCasais); c++) cols.push(coluna(c));
  const serie = (l: number) => cols.map((c) => num(F, c + l));
  const casais = serie(lCasais), ef = serie(lEf), tic = serie(lTic);
  const media = (v: number[]) => soma(v) / Math.max(1, v.length);
  if (!cols.length || media(casais) <= 0) throw new Error('A linha Casais está vazia. Abra o BP no Excel, salve de novo e importe outra vez.');
  p.horizonte = cols.length;
  const data = num(F, 'E4');
  if (data > 30000) p.inicio = mesDoExcel(data);
  p.canais = [];
  const series: { pub: number[]; ip: number[] }[] = [];
  for (let l = 5; l < lCasais; l++) {
    if (!/^ip\b/.test(semAcento(F.get('C' + l)))) continue;
    let k = l - 1;
    while (k >= 5 && !/^publico/.test(semAcento(F.get('C' + k)))) k--;
    if (k < 5) continue;
    const pub = serie(k), ip = serie(l), tot = soma(pub);
    if (tot > 0) series.push({ pub, ip });
    if (tot > 0) p.canais.push({ nome: String(F.get('C' + k)).trim(), publico: tot / pub.length, ip: (soma(pub.map((x, i) => x * ip[i])) / tot) * 100 });
  }
  const porMes = cols.map((_, i) => soma(series.map((s) => s.pub[i] * s.ip[i])));
  const canaisLidos = p.canais;
  const dosCanais = soma(p.canais.map((c) => (c.publico * c.ip) / 100));
  if (!p.canais.length || Math.abs(dosCanais / media(casais) - 1) > 0.001) p.canais = [{ nome: 'Casais por mês', publico: media(casais), ip: 100 }];
  p.eficiencia = media(ef) * 100;
  p.ticket = media(tic);
  const norm = (v: number[]) => { const m = media(v); return v.map((x) => (m ? x / m : 1)); };
  p.forma = { casais: norm(casais), eficiencia: norm(ef), ticket: norm(tic) };

  // Investimento e custo por casal
  p.investimentos = [3, 4, 5].map((l) => ({ nome: String(A.get('B' + l) ?? 'Investimento').trim(), valor: num(A, 'C' + l), parcelas: num(A, 'D' + l) || 1 }));
  p.custosCasal = [];
  for (let l = 6; l <= 13; l++) if (/por casal/.test(semAcento(A.get('D' + l)))) {
    const nome = String(A.get('B' + l)).trim();
    // Nas linhas de captação (QA+, QA, QB, NQ) o custo do BP é valor x quantidade.
    const v = l >= 10 ? num(A, 'C' + l) * num(A, 'E' + l) : num(A, 'C' + l);
    if (l < 10 || v) p.custosCasal.push({ nome, valor: v });
  }
  // Comissões, equipe e custos fixos
  p.comissoes = []; p.equipe = []; p.fixos = [];
  const lEnc = acha(A, 'B', /^encargos/) || 27;
  for (let l = 10; l <= 60; l++) {
    const nome = String(A.get('B' + l) ?? '').trim(), un = semAcento(A.get('D' + l));
    if (/por venda/.test(un)) p.comissoes.push({ nome, pct: num(A, 'C' + l) * 100, parcelas: num(A, 'E' + l) || 1, foraDoBP: /gerente.*promo/.test(semAcento(nome)) });
    if (/por pessoa/.test(un)) p.equipe.push({ nome, valor: num(A, 'C' + l), qtd: num(A, 'E' + l), vinculo: /clt/.test(semAcento(A.get('G' + l))) ? 'CLT' : 'PJ', encargoNoBP: l < lEnc - 1 });
    if (/por mes/.test(un)) p.fixos.push({ nome, valor: num(A, 'C' + l) });
  }
  p.encargos = num(A, 'C' + lEnc) * 100;
  // Recebimento, contrato do cliente e cancelamento
  p.cliente = { inadimplencia: 0, entradaPct: num(V, 'C4') * 100, entradaParcelas: num(V, 'D4'), saldoParcelas: num(V, 'D5') };
  p.devolucao = { pct: num(V, 'C6') * 100, parcelas: num(V, 'D6') };
  p.receita = { pct: num(V, 'C7') * 100, entradaPct: num(V, 'C8') * 100, entradaParcelas: num(V, 'D8'), saldoParcelas: num(V, 'D9'), sofreCancelamento: true };
  const curva: number[] = [];
  for (let l = 12; l <= 91; l++) curva.push(num(V, 'C' + l) * 100);
  p.cancelamento = { em12: soma(curva.slice(0, 12)), em60: soma(curva.slice(0, 60)), curva };

  const acumuladoPlanilha = num(F, cols[cols.length - 1] + lAcum);
  const refeito = simular({ ...p, modoBP: true });
  const acumuladoRefeito = refeito.meses[refeito.meses.length - 1].acumulado;
  // Fórmula trocada: algum mês bate com público x IP (o primeiro, quase sempre) e os outros não.
  const bate = porMes.map((x, i) => Math.abs(x - casais[i]) <= Math.max(0.01, casais[i] * 0.001));
  const trocado = series.length > 0 && bate[0] && bate.some((b) => !b);
  const publicoTrocado = trocado ? {
    casaisPlanilha: media(casais), casaisCorretos: media(porMes),
    p: { ...p, canais: canaisLidos, forma: { ...p.forma, casais: norm(porMes) } },
  } : undefined;
  return { p, acumuladoPlanilha, acumuladoRefeito, publicoTrocado, confere: Math.abs(acumuladoPlanilha - acumuladoRefeito) <= Math.max(1, Math.abs(acumuladoPlanilha) * 0.001) };
}
