import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { reais, reaisCurto } from '../formato';
import type { Peso } from '../motor/decidir';

function useLargura() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.max(240, e.contentRect.width)));
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}
function marcas(min: number, max: number, n = 4) {
  const bruto = (max - min || 1) / n, pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((x) => x >= bruto)!;
  const v: number[] = [];
  for (let x = Math.ceil(min / passo) * passo; x <= max + passo * 1e-6; x += passo) v.push(Math.abs(x) < passo * 1e-6 ? 0 : x);
  return v;
}

export interface Ponto { rotulo: string; valor: number; detalhe?: string }
/** Caixa acumulado: a área fica vermelha abaixo do zero e verde acima. */
export function LinhaCaixa({ pontos, titulo, marcos = [] }: { pontos: Ponto[]; titulo: string; marcos?: { i: number; texto: string }[] }) {
  const [ref, w] = useLargura();
  const id = useId();
  const [foco, setFoco] = useState<number | null>(null);
  const h = 260, e = 62, d = 14, t = 24, b = 28;
  const vs = pontos.map((p) => p.valor);
  const lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), folga = (hi - lo || 1) * 0.08;
  const x = (i: number) => e + (i / Math.max(1, pontos.length - 1)) * (w - e - d);
  const y = (v: number) => t + ((hi + folga - v) / (hi - lo + 2 * folga)) * (h - t - b);
  const linha = pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.valor).toFixed(1)}`).join('');
  const area = `${linha}L${x(pontos.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const mover = (ev: PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    setFoco(Math.min(pontos.length - 1, Math.max(0, Math.round(((ev.clientX - r.left - e) / (w - e - d)) * (pontos.length - 1)))));
  };
  const tecla = (ev: KeyboardEvent) => {
    const p = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (p) { ev.preventDefault(); setFoco((f) => Math.min(pontos.length - 1, Math.max(0, (f ?? 0) + p))); }
  };
  const passo = Math.max(1, Math.ceil(pontos.length / Math.max(2, Math.floor((w - e) / 64))));
  const f = foco === null ? null : pontos[foco];
  return (
    <div className="grafico" ref={ref}>
      <svg width={w} height={h} role="img" aria-label={titulo} tabIndex={0} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setFoco(null)} onKeyDown={tecla} onBlur={() => setFoco(null)}>
        <defs>
          <clipPath id={`${id}a`}><rect x={0} y={0} width={w} height={Math.max(0, y(0))} /></clipPath>
          <clipPath id={`${id}b`}><rect x={0} y={y(0)} width={w} height={h} /></clipPath>
        </defs>
        {marcas(lo, hi).map((v) => <g key={v}><line x1={e} x2={w - d} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : 'grade'} /><text x={e - 8} y={y(v) + 4} textAnchor="end">{reaisCurto(v).replace('R$ ', '')}</text></g>)}
        <path d={area} className="area-ganho" clipPath={`url(#${id}a)`} /><path d={area} className="area-perda" clipPath={`url(#${id}b)`} />
        <path d={linha} className="traco ganho" clipPath={`url(#${id}a)`} /><path d={linha} className="traco perda" clipPath={`url(#${id}b)`} />
        {pontos.map((p, i) => i % passo === 0 && <text key={i} x={x(i)} y={h - 8} textAnchor={i === 0 ? 'start' : x(i) > w - 40 ? 'end' : 'middle'}>{p.rotulo}</text>)}
        {marcos.map((m) => {
          const px = x(m.i), abaixo = pontos[m.i].valor < 0;
          return <g key={m.texto}><circle cx={px} cy={y(pontos[m.i].valor)} r={5} className={abaixo ? 'ponto perda' : 'ponto ganho'} />
            <text className="marco" x={Math.min(w - d - 4, Math.max(e + 4, px))} y={y(pontos[m.i].valor) + (abaixo ? 20 : -12)} textAnchor={px > w - 110 ? 'end' : px < e + 60 ? 'start' : 'middle'}>{m.texto}</text></g>;
        })}
        {f && foco !== null && <g><line x1={x(foco)} x2={x(foco)} y1={t} y2={h - b} className="mira" /><circle cx={x(foco)} cy={y(f.valor)} r={5} className="ponto" /></g>}
      </svg>
      {f && foco !== null && <div className="balao" style={{ left: Math.min(w - 190, Math.max(0, x(foco) - 90)) }} role="status"><b>{reais(f.valor)}</b><span>{f.rotulo}{f.detalhe ? `, ${f.detalhe}` : ''}</span></div>}
    </div>
  );
}

export function Histograma({ valores }: { valores: number[] }) {
  const [ref, w] = useLargura();
  const [foco, setFoco] = useState<number | null>(null);
  const n = w < 480 ? 16 : 26, h = 190, b = 40, t = 10;
  // Corta 1% de cada ponta para um futuro muito raro não achatar o desenho.
  const lo = Math.min(0, valores[Math.floor(valores.length * 0.01)]), hi = Math.max(0, valores[Math.floor(valores.length * 0.99)]);
  const passoB = (hi - lo || 1) / n;
  // Alinha uma divisão no zero, para nenhuma barra misturar lucro e perda.
  const k0 = Math.round(-lo / passoB), ini = -k0 * passoB;
  const caixas = Array.from({ length: n }, (_, i) => ({ de: ini + i * passoB, ate: ini + (i + 1) * passoB, q: 0 }));
  valores.forEach((v) => { caixas[Math.min(n - 1, Math.max(0, Math.floor((v - ini) / passoB)))].q++; });
  const max = Math.max(...caixas.map((c) => c.q)), bw = w / n, x0 = k0 * bw;
  const f = foco === null ? null : caixas[foco];
  return (
    <div className="grafico" ref={ref}>
      <svg width={w} height={h} role="img" aria-label="Distribuição dos resultados sorteados" onPointerLeave={() => setFoco(null)}>
        {caixas.map((c, i) => { const a = (c.q / max) * (h - b - t); return <g key={i} onPointerEnter={() => setFoco(i)} onPointerDown={() => setFoco(i)}>
          <rect x={i * bw} y={0} width={bw} height={h - b} fill="transparent" /><rect x={i * bw + 1} y={h - b - a} width={Math.max(1, bw - 2)} height={a} rx={2} className={c.de >= -1e-6 ? 'barra ganho' : 'barra perda'} opacity={foco === null || foco === i ? 1 : 0.55} /></g>; })}
        <line x1={0} x2={w} y1={h - b} y2={h - b} className="zero" /><line x1={x0} x2={x0} y1={0} y2={h - b + 6} className="mira" />
        <text x={0} y={h - 6}>{reaisCurto(caixas[0].de)}</text><text x={w} y={h - 6} textAnchor="end">{reaisCurto(caixas[n - 1].ate)}</text>
        {x0 > 0 && <text x={x0 + (x0 > w - 60 ? -6 : 6)} y={12} textAnchor={x0 > w - 60 ? 'end' : 'start'} className="marco">zero</text>}
      </svg>
      {f && foco !== null && <div className="balao" style={{ left: Math.min(w - 190, Math.max(0, foco * bw - 80)) }} role="status"><b>{Math.round((f.q / valores.length) * 100)} de cada 100</b><span>entre {reaisCurto(f.de)} e {reaisCurto(f.ate)}</span></div>}
    </div>
  );
}

export function Tornado({ pesos, base }: { pesos: Peso[]; base: number }) {
  const lim = Math.max(1, ...pesos.map((p) => Math.max(Math.abs(p.pior - base), Math.abs(p.melhor - base))));
  return (
    <table className="tornado">
      <thead><tr><th scope="col">Premissa</th><th scope="col">Se piorar 10%</th><th scope="col">Se melhorar 10%</th></tr></thead>
      <tbody>{pesos.map((p) => (
        <tr key={p.nome}><th scope="row">{p.nome}</th>
          <td><span className="barra-t perda" style={{ width: `${(Math.abs(p.pior - base) / lim) * 100}%` }} /><b>{reaisCurto(p.pior - base)}</b></td>
          <td><span className="barra-t ganho" style={{ width: `${(Math.abs(p.melhor - base) / lim) * 100}%` }} /><b>+{reaisCurto(p.melhor - base)}</b></td></tr>
      ))}</tbody>
    </table>
  );
}
