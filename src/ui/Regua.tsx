import { useId, type CSSProperties } from 'react';

export interface Marca { valor: number; nome: string; texto: string; tipo: 'equilibrio' | 'meta' }
/** Régua de equilíbrio: arrastar muda a premissa e recalcula tudo. */
export function Regua({ nome, valor, original, max, passo, formatar, marcas, onChange }: {
  nome: string; valor: number; original: number; max: number; passo: number; formatar: (n: number) => string; marcas: Marca[]; onChange: (n: number) => void;
}) {
  const id = useId();
  const em = (v: number) => Math.min(100, Math.max(0, (v / max) * 100));
  const eq = marcas.find((m) => m.tipo === 'equilibrio');
  const noAzul = eq ? valor >= eq.valor : false;
  return (
    <div className="regua">
      <label htmlFor={id}>{nome}<output htmlFor={id}>{formatar(valor)}</output></label>
      <div className="regua-corpo">
        <div className="regua-trilho" style={{ '--f': eq ? em(eq.valor) / 100 : 1 } as CSSProperties} />
        {Array.from({ length: 21 }, (_, i) => <i key={i} className={i % 5 ? 'risco' : 'risco maior'} style={{ left: `${i * 5}%` }} />)}
        <i className="regua-original" style={{ left: `${em(original)}%` }} title="Valor das premissas" />
        {marcas.filter((m) => m.valor <= max).map((m) => <i key={m.tipo} className={`regua-marca ${m.tipo}`} style={{ left: `${em(m.valor)}%` }} />)}
        <input id={id} type="range" min={0} max={max} step={passo} value={valor} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={`${formatar(valor)}, ${noAzul ? 'acima' : 'abaixo'} do equilíbrio`} />
      </div>
      <ul className="regua-legenda">
        {marcas.map((m) => <li key={m.tipo}><i className={m.tipo} />{m.nome}<b>{m.texto}</b></li>)}
      </ul>
    </div>
  );
}
