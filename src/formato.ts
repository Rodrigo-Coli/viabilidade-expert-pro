const nf = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', o);
const inteiroReal = nf({ style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const reais = (n: number) => inteiroReal.format(Math.round(n) || 0);
export function reaisCurto(n: number): string {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 999_500) return `${s}R$ ${nf({ minimumFractionDigits: 0, maximumFractionDigits: a >= 1e8 ? 0 : 1 }).format(a / 1e6)} mi`;
  if (a >= 9_950) return `${s}R$ ${nf({ maximumFractionDigits: 0 }).format(a / 1e3)} mil`;
  return reais(n);
}
export const numero = (n: number, d = 0) => nf({ minimumFractionDigits: 0, maximumFractionDigits: d }).format(n);
export const cima = (n: number) => numero(Math.ceil(n - 1e-9));
export const pct = (n: number, d = 1) => `${nf({ minimumFractionDigits: 0, maximumFractionDigits: d }).format(n)}%`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const mesCurto = (d: string) => { const [a, m] = d.split('-'); return `${MESES[Number(m) - 1] ?? '?'}/${a.slice(2)}`; };
export const NOMES_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
/** Aceita "1.240,50", "1240.5" e "1240,5". Devolve null quando não é número. */
export function lerNumero(t: string): number | null {
  let s = t.replace(/[R$\s%]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
