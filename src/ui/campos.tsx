import { useId, useState, type ReactNode } from 'react';
import { lerNumero, numero } from '../formato';

export function Campo({ rotulo, valor, onChange, antes, depois, dica, casas = 2, min = 0, max, soRotuloOculto }: {
  rotulo: string; valor: number; onChange: (n: number) => void; antes?: string; depois?: string; dica?: ReactNode; casas?: number; min?: number; max?: number; soRotuloOculto?: boolean;
}) {
  const id = useId();
  const [texto, setTexto] = useState<string | null>(null);
  const invalido = texto !== null && texto.trim() !== '' && lerNumero(texto) === null;
  const mudar = (t: string) => {
    setTexto(t);
    const n = t.trim() === '' ? min : lerNumero(t);
    if (n !== null) onChange(Math.min(max ?? Infinity, Math.max(min, n)));
  };
  return (
    <div className="campo">
      <label htmlFor={id} className={soRotuloOculto ? 'oculto' : undefined}>{rotulo}</label>
      <div className={invalido ? 'entrada ruim' : 'entrada'}>
        {antes && <span aria-hidden="true">{antes}</span>}
        <input id={id} inputMode="decimal" autoComplete="off" value={texto ?? numero(valor, casas)} aria-invalid={invalido} aria-describedby={dica || invalido ? `${id}d` : undefined}
          onFocus={(e) => { setTexto(numero(valor, casas)); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
          onChange={(e) => mudar(e.target.value)} onBlur={() => setTexto(null)} />
        {depois && <span aria-hidden="true">{depois}</span>}
      </div>
      {(dica || invalido) && <p id={`${id}d`} className="dica">{invalido ? 'Digite só números, por exemplo 1.240,50.' : dica}</p>}
    </div>
  );
}
export function Texto({ rotulo, valor, onChange, tipo = 'text', oculto }: { rotulo: string; valor: string; onChange: (s: string) => void; tipo?: 'text' | 'month'; oculto?: boolean }) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id} className={oculto ? 'oculto' : undefined}>{rotulo}</label>
      <div className="entrada"><input id={id} type={tipo} value={valor} maxLength={80} onChange={(e) => onChange(e.target.value)} /></div>
    </div>
  );
}
export function Escolha<T extends string>({ rotulo, valor, opcoes, onChange, oculto }: { rotulo: string; valor: T; opcoes: [T, string][]; onChange: (v: T) => void; oculto?: boolean }) {
  const nome = useId();
  return (
    <fieldset className="escolha">
      <legend className={oculto ? 'oculto' : undefined}>{rotulo}</legend>
      <div>{opcoes.map(([v, t]) => (
        <label key={v}><input type="radio" name={nome} checked={valor === v} onChange={() => onChange(v)} /><span>{t}</span></label>
      ))}</div>
    </fieldset>
  );
}
export function Chave({ rotulo, dica, valor, onChange }: { rotulo: string; dica?: string; valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="chave">
      <input type="checkbox" role="switch" checked={valor} onChange={(e) => onChange(e.target.checked)} />
      <span><b>{rotulo}</b>{dica && <small>{dica}</small>}</span>
    </label>
  );
}

type Coluna<T> = { k: keyof T & string; rotulo: string; antes?: string; depois?: string; casas?: number; min?: number; opcoes?: string[] };
export function Lista<T extends { nome: string }>({ itens, colunas, novo, onChange, adicionar }: { itens: T[]; colunas: Coluna<T>[]; novo: T; onChange: (l: T[]) => void; adicionar: string }) {
  const troca = (i: number, k: string, v: unknown) => onChange(itens.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="lista">
      {itens.map((it, i) => (
        <div className="linha" key={i} role="group" aria-label={it.nome || `Item ${i + 1}`}>
          <div className="linha-nome"><Texto rotulo="Nome" oculto valor={it.nome} onChange={(v) => troca(i, 'nome', v)} />
            <button type="button" className="tirar" aria-label={`Remover ${it.nome || 'item'}`} onClick={() => onChange(itens.filter((_, j) => j !== i))}>Remover</button></div>
          <div className="linha-campos">{colunas.map((c) => c.opcoes
            ? <Escolha key={c.k} rotulo={c.rotulo} valor={String(it[c.k])} opcoes={c.opcoes.map((o) => [o, o])} onChange={(v) => troca(i, c.k, v)} />
            : <Campo key={c.k} rotulo={c.rotulo} valor={Number(it[c.k])} antes={c.antes} depois={c.depois} casas={c.casas ?? 2} min={c.min} onChange={(v) => troca(i, c.k, v)} />)}</div>
        </div>
      ))}
      <button type="button" className="botao claro" onClick={() => onChange([...itens, { ...novo }])}>{adicionar}</button>
    </div>
  );
}
