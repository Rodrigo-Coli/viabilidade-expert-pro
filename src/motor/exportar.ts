import { strToU8, zipSync } from 'fflate';
import type { Premissas } from './tipos';
import type { Resultado } from './simular';

type Estilo = 'texto' | 'titulo' | 'dinheiro' | 'numero' | 'pct';
export type Cel = string | number | null | { v?: string | number; f?: string; s?: Estilo };
const ESTILO: Record<Estilo, number> = { texto: 0, titulo: 1, dinheiro: 2, numero: 3, pct: 4 };
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const nomeColuna = (n: number) => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

export function criarXlsx(abas: { nome: string; linhas: Cel[][] }[]): Uint8Array {
  const celula = (c: Cel, l: number, k: number) => {
    if (c === null) return '';
    const o = typeof c === 'object' ? c : { v: c };
    const ref = `r="${nomeColuna(k)}${l + 1}" s="${ESTILO[o.s ?? (typeof o.v === 'number' ? 'numero' : 'texto')]}"`;
    if (o.f) return `<c ${ref}><f>${esc(o.f)}</f><v>${o.v ?? 0}</v></c>`;
    if (typeof o.v === 'number') return `<c ${ref}><v>${o.v}</v></c>`;
    return `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${esc(o.v ?? '')}</t></is></c>`;
  };
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const arq: Record<string, string> = {
    '[Content_Types].xml': `${x}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${x}<workbook ${ns} xmlns:r="${rel}"><sheets>${abas.map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${x}<styleSheet ${ns}><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0;[Red]\\-&quot;R$&quot;\\ #,##0"/><numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/></cellXfs></styleSheet>`,
  };
  abas.forEach((a, i) => {
    arq[`xl/worksheets/sheet${i + 1}.xml`] = `${x}<worksheet ${ns}><cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="60" width="15" customWidth="1"/></cols><sheetData>${a.linhas.map((l, r) => `<row r="${r + 1}">${l.map((c, k) => celula(c, r, k)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  });
  return zipSync(Object.fromEntries(Object.entries(arq).map(([k, v]) => [k, strToU8(v)])));
}

export function planilhaProjeto(nome: string, p: Premissas, r: Resultado, veredito: string, criterios: { titulo: string; texto: string }[]): Uint8Array {
  const t = (v: string): Cel => ({ v, s: 'titulo' }), d = (v: number): Cel => ({ v, s: 'dinheiro' }), pc = (v: number): Cel => ({ v, s: 'pct' });
  const ou = (v: number | null, f: (n: number) => Cel): Cel => (v === null ? 'não atinge' : f(v));
  const resumo: Cel[][] = [
    [t(nome)], [t('Resposta'), veredito], [],
    ['Resultado do mês médio', d(r.resultadoMensal)], ['Valor do projeto em dinheiro de hoje (VPL)', d(r.vpl)], ['Retorno anual (TIR)', ou(r.tirAnual, pc)],
    ['Retorno do investimento (mês)', ou(r.payback, (n) => n)], ['Dinheiro necessário até virar', d(r.necessidadeCaixa)],
    ['Casais por mês para empatar', ou(r.equilibrio?.casais ?? null, (n) => n)], ['Vendas por mês para empatar', ou(r.equilibrio?.vendas ?? null, (n) => n)],
    ['VGV por mês para empatar', ou(r.equilibrio?.vgv ?? null, d)], ['Eficiência mínima', ou(r.eficienciaMinima, (n) => pc(n * 100))],
    ['VGV por casal atendido (VPG)', d(r.vpg)], ['Custo comercial sobre o VGV', pc(r.custoComercialPct)], [],
    ...criterios.map((c): Cel[] => [c.titulo, c.texto]),
  ];
  const linhas: [string, (m: Resultado['meses'][number]) => number, Estilo][] = [
    ['Casais', (m) => m.casais, 'numero'], ['Vendas', (m) => m.vendas, 'numero'], ['VGV', (m) => m.vgv, 'dinheiro'],
    ['Receita da sala', (m) => m.receita, 'dinheiro'], ['Imposto', (m) => m.imposto, 'dinheiro'], ['Atendimento', (m) => m.atendimento, 'dinheiro'],
    ['Comissões', (m) => m.comissoes, 'dinheiro'], ['Salários', (m) => m.salarios, 'dinheiro'], ['Encargos', (m) => m.encargos, 'dinheiro'],
    ['Custos fixos', (m) => m.fixos, 'dinheiro'], ['Investimento', (m) => m.investimento, 'dinheiro'],
  ];
  const fluxo: Cel[][] = [[t('Item'), ...r.meses.map((m) => t(m.data.split('-').reverse().join('/')))], ...linhas.map(([n, f, s]): Cel[] => [n, ...r.meses.map((m): Cel => ({ v: f(m), s }))])];
  // Receita está na linha 5 e investimento na 12: total e acumulado ficam como fórmula viva.
  fluxo.push([t('Total do mês'), ...r.meses.map((m, i): Cel => ({ f: `SUM(${nomeColuna(i + 1)}5:${nomeColuna(i + 1)}12)`, v: m.total, s: 'dinheiro' }))]);
  fluxo.push([t('Acumulado'), ...r.meses.map((m, i): Cel => ({ f: i ? `${nomeColuna(i)}14+${nomeColuna(i + 1)}13` : 'B13', v: m.acumulado, s: 'dinheiro' }))]);
  const prem: Cel[][] = [
    [t('Movimento')], ...p.canais.map((c): Cel[] => [c.nome, c.publico, pc(c.ip)]), ['Eficiência', pc(p.eficiencia)], ['Ticket médio', d(p.ticket)], [],
    [t('Receita')], ['Comissão sobre o VGV', pc(p.receita.pct)], ['Parte recebida na entrada', pc(p.receita.entradaPct)], ['Parcelas do saldo', p.receita.saldoParcelas],
    ['Imposto sobre a receita', pc(p.imposto)], ['Cancelamento em 12 meses', pc(p.cancelamento.em12)], ['Cancelamento em 60 meses', pc(p.cancelamento.em60)], [],
    [t('Custo por casal')], ...p.custosCasal.map((c): Cel[] => [c.nome, d(c.valor)]), [], [t('Comissões da equipe')], ...p.comissoes.map((c): Cel[] => [c.nome, pc(c.pct), c.parcelas]), [],
    [t('Equipe')], ...p.equipe.map((c): Cel[] => [c.nome, d(c.valor), c.qtd, c.vinculo]), ['Encargos sobre CLT', pc(p.encargos)], [],
    [t('Custos fixos')], ...p.fixos.map((c): Cel[] => [c.nome, d(c.valor)]), [], [t('Investimento')], ...p.investimentos.map((c): Cel[] => [c.nome, d(c.valor), c.parcelas]),
  ];
  return criarXlsx([{ nome: 'Resumo', linhas: resumo }, { nome: 'Fluxo mensal', linhas: fluxo }, { nome: 'Premissas', linhas: prem }]);
}
