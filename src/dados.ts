import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Projeto } from './motor/tipos';
import { criar, exemplos, novoId } from './motor/modelos';

const CHAVE = 'viabilidade:projetos:v1';

const ehObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** Completa e confere um dado guardado contra o modelo, para um arquivo velho ou estragado nunca derrubar a tela. */
export function completar<T>(modelo: T, dado: unknown): T {
  if (Array.isArray(modelo)) {
    if (!Array.isArray(dado)) return modelo;
    if (!modelo.length) return dado as T;
    return dado.map((d) => completar(modelo[0], d)) as T;
  }
  if (ehObjeto(modelo)) {
    if (!ehObjeto(dado)) return modelo;
    return Object.fromEntries(Object.entries(modelo).map(([k, v]) => [k, completar(v, dado[k])])) as T;
  }
  if (typeof modelo === 'number') return (typeof dado === 'number' && isFinite(dado) ? dado : modelo) as T;
  return (typeof dado === typeof modelo ? dado : modelo) as T;
}
const numeros = (x: unknown): number[] | undefined => (Array.isArray(x) && x.length && x.every((n) => typeof n === 'number' && isFinite(n)) ? x : undefined);

export function sanear(x: unknown): Projeto | null {
  if (!ehObjeto(x) || !['nova', 'operando', 'itinerante', 'fracao'].includes(String(x.tipo))) return null;
  const m = criar(x.tipo as Projeto['tipo'], 'Estudo sem nome');
  const base = { id: typeof x.id === 'string' && /^[a-z0-9]+$/.test(x.id) ? x.id : m.id, exemplo: x.exemplo === true || undefined };
  if (m.tipo === 'itinerante' || m.tipo === 'fracao') return { ...completar(m, x), ...base };
  // Modelos de lista precisam de um item para conferir cada linha.
  const molde = structuredClone(m);
  molde.p.investimentos = [{ nome: '', valor: 0, parcelas: 1 }]; molde.p.rampa = [100];
  if (molde.tipo === 'operando') molde.op.meses = [{ mes: '', casais: 0, vendas: 0, vgv: 0, atendimento: 0, folha: 0, fixos: 0, comissoes: 0 }];
  const r = completar(molde, x) as typeof m;
  const px = ehObjeto(x.p) ? x.p : {};
  if (!Array.isArray(px.investimentos)) r.p.investimentos = m.p.investimentos;
  if (!Array.isArray(px.rampa)) r.p.rampa = m.p.rampa;
  if (r.tipo === 'operando' && !(ehObjeto(x.op) && Array.isArray(x.op.meses))) r.op.meses = [];
  if (r.tipo === 'operando') r.op.meses = r.op.meses.filter((l) => /^\d{4}-(0[1-9]|1[0-2])$/.test(l.mes));
  if (r.p.sazonalidade.length !== 12) r.p.sazonalidade = new Array(12).fill(100);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.p.inicio)) r.p.inicio = m.p.inicio;
  r.p.horizonte = Math.min(120, Math.max(1, Math.round(r.p.horizonte)));
  const f = ehObjeto(px.forma) ? px.forma : null;
  const casais = numeros(f?.casais), eficiencia = numeros(f?.eficiencia), ticket = numeros(f?.ticket);
  if (casais && eficiencia && ticket) r.p.forma = { casais, eficiencia, ticket };
  const curva = numeros(ehObjeto(px.cancelamento) ? px.cancelamento.curva : null);
  if (curva) r.p.cancelamento.curva = curva;
  const origem = (c: unknown, k: string) => ehObjeto(c) && c[k] === true;
  r.p.equipe.forEach((c, i) => { if (origem((px.equipe as unknown[])?.[i], 'encargoNoBP')) c.encargoNoBP = true; });
  r.p.comissoes.forEach((c, i) => { if (origem((px.comissoes as unknown[])?.[i], 'foraDoBP')) c.foraDoBP = true; });
  if (r.tipo === 'nova' && ehObjeto(x.origemBP) && typeof x.origemBP.arquivo === 'string' && typeof x.origemBP.acumulado === 'number') r.origemBP = { arquivo: x.origemBP.arquivo, acumulado: x.origemBP.acumulado };
  return { ...r, ...base };
}

function carregar(): Projeto[] {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t === null) return exemplos();
    const l: unknown = JSON.parse(t);
    return Array.isArray(l) ? l.map(sanear).filter((x): x is Projeto => x !== null) : exemplos();
  } catch { return exemplos(); }
}

export function useProjetos() {
  const [lista, setLista] = useState<Projeto[]>(carregar);
  const [falhou, setFalhou] = useState(false);
  // Outra aba mudou os estudos: usa a lista de lá, para esta não gravar por cima.
  useEffect(() => {
    const f = (e: StorageEvent) => { if (e.key === CHAVE) setLista(carregar()); };
    window.addEventListener('storage', f);
    return () => window.removeEventListener('storage', f);
  }, []);
  const gravar = useCallback((f: (l: Projeto[]) => Projeto[]) => {
    setLista((l) => {
      const n = f(l);
      try { localStorage.setItem(CHAVE, JSON.stringify(n)); setFalhou(false); } catch { setFalhou(true); }
      return n;
    });
  }, []);
  return {
    lista, falhou,
    salvar: useCallback((p: Projeto) => gravar((l) => {
      const n = { ...p, atualizado: new Date().toISOString() };
      return l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? n : x)) : [n, ...l];
    }), [gravar]),
    excluir: useCallback((id: string) => gravar((l) => l.filter((x) => x.id !== id)), [gravar]),
    juntar: useCallback((novos: Projeto[]) => gravar((l) => {
      const ids = new Set(l.map((x) => x.id));
      return [...novos.map((x) => {
        const n = ids.has(x.id) ? { ...x, id: novoId(), nome: `${x.nome} (cópia)` } : x;
        ids.add(n.id);
        return n;
      }), ...l];
    }), [gravar]),
  };
}

const ouvir = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
/** Endereço simples: #/estudo/ID/aba. O botão Voltar do celular funciona. */
export function useRota() {
  const h = useSyncExternalStore(ouvir, () => window.location.hash);
  const [, tela = '', id = '', aba = ''] = h.split('/');
  return { tela, id, aba };
}
export const ir = (...p: string[]) => { window.location.hash = `/${p.join('/')}`; window.scrollTo(0, 0); };

export function baixar(nome: string, dados: BlobPart, tipo: string) {
  const u = URL.createObjectURL(new Blob([dados], { type: tipo }));
  const a = document.createElement('a');
  a.href = u; a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}
export const nomeArquivo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'estudo';
