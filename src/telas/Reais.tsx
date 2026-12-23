import { useState } from 'react';
import { Campo, Texto } from '../ui/campos';
import { lerNumero, mesCurto, pct, reais } from '../formato';
import { mesAtual } from '../motor/modelos';
import { somaMeses } from '../motor/simular';
import type { MesReal, Operacao } from '../motor/tipos';

const CAMPOS: [Exclude<keyof MesReal, 'mes'>, string, boolean][] = [
  ['casais', 'Casais atendidos', false], ['vendas', 'Vendas', false], ['vgv', 'VGV vendido', true], ['atendimento', 'Brindes, comida e bebida', true],
  ['comissoes', 'Comissões pagas', true], ['folha', 'Folha com encargos', true], ['fixos', 'Aluguel e outros fixos', true],
];
function lerMes(t: string): string | null {
  const s = t.trim().toLowerCase();
  let m = s.match(/^(\d{4})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
  m = s.match(/^(?:\d{1,2}\/)?(\d{1,2})\/(\d{4}|\d{2})$/);
  if (m) return `${m[2].length === 2 ? `20${m[2]}` : m[2]}-${m[1].padStart(2, '0')}`;
  const i = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'].indexOf(s.slice(0, 3));
  const a = s.match(/(\d{4}|\d{2})$/);
  return i >= 0 && a ? `${a[1].length === 2 ? `20${a[1]}` : a[1]}-${String(i + 1).padStart(2, '0')}` : null;
}

export function Reais({ op, onChange }: { op: Operacao; onChange: (o: Operacao) => void }) {
  const [cola, setCola] = useState('');
  const [erro, setErro] = useState('');
  const meses = op.meses;
  const troca = (i: number, m: Partial<MesReal>) => onChange({ ...op, meses: meses.map((x, j) => (j === i ? { ...x, ...m } : x)) });
  const adicionar = () => {
    const ult = [...meses].sort((a, b) => a.mes.localeCompare(b.mes)).at(-1);
    onChange({ ...op, meses: [...meses, ult ? { ...ult, mes: somaMeses(ult.mes, 1), casais: 0, vendas: 0, vgv: 0, atendimento: 0, comissoes: 0 } : { mes: somaMeses(mesAtual(), -1), casais: 0, vendas: 0, vgv: 0, atendimento: 0, comissoes: 0, folha: 0, fixos: 0 }] });
  };
  const colar = () => {
    const novas: MesReal[] = [], ruins: number[] = [];
    cola.split(/\r?\n/).forEach((l, i) => {
      if (!l.trim()) return;
      const c = l.split(/\t|;/), mes = lerMes(c[0]), v = c.slice(1, 8).map(lerNumero);
      if (mes && Number(mes.slice(5)) >= 1 && Number(mes.slice(5)) <= 12 && v.length === 7 && v.every((x) => x !== null && x >= 0)) novas.push({ mes, ...Object.fromEntries(CAMPOS.map(([k], j) => [k, v[j]])) } as MesReal);
      else if (i > 0 || novas.length) ruins.push(i + 1);
    });
    if (!novas.length || ruins.length) { setErro(novas.length ? `Confira a linha ${ruins.join(', ')}: precisa ter mês e 7 números. Nada foi alterado.` : 'Nenhuma linha foi lida. Copie do Excel as 8 colunas, na ordem indicada.'); return; }
    const tem = new Map(meses.map((m) => [m.mes, m]));
    novas.forEach((n) => tem.set(n.mes, n));
    onChange({ ...op, meses: [...tem.values()].sort((a, b) => a.mes.localeCompare(b.mes)) }); setCola(''); setErro('');
  };
  return (
    <div className="premissas">
      <p className="lide">Preencha os últimos meses. A decisão usa a média dos 6 mais recentes. Com 6 ou mais, a tendência fica confiável.</p>
      {meses.map((m, i) => (
        <details className="bloco" key={i} open={m.casais === 0}><summary><h3>{mesCurto(m.mes)}</h3><span>{m.casais ? `${m.casais} casais, ${pct((m.vendas / m.casais) * 100)} de eficiência, VGV de ${reais(m.vgv)}` : 'Falta preencher'}</span></summary>
          <div className="bloco-corpo"><div className="campos">
            <Texto rotulo="Mês" tipo="month" valor={m.mes} onChange={(mes) => /^\d{4}-\d{2}$/.test(mes) && troca(i, { mes })} />
            {CAMPOS.map(([k, n, d]) => <Campo key={k} rotulo={n} antes={d ? 'R$' : undefined} casas={d ? 2 : 0} valor={m[k]} onChange={(v) => troca(i, { [k]: v })} />)}
          </div><button className="botao claro" onClick={() => onChange({ ...op, meses: meses.filter((_, j) => j !== i) })}>Remover este mês</button></div></details>
      ))}
      <div className="botoes"><button className="botao" onClick={adicionar}>Adicionar mês</button></div>
      <details className="extra"><summary>Colar do Excel</summary>
        <p className="dica">Uma linha por mês, 8 colunas nesta ordem: mês, casais, vendas, VGV, brindes e comida, comissões, folha, fixos.</p>
        <label htmlFor="cola">Linhas copiadas</label><textarea id="cola" rows={5} value={cola} onChange={(e) => setCola(e.target.value)} />
        {erro && <p className="dica ruim" role="alert">{erro}</p>}
        <button className="botao claro" onClick={colar} disabled={!cola.trim()}>Incluir meses colados</button></details>
      <h3>Se decidir fechar</h3>
      <div className="campos">
        <Campo rotulo="Custo para fechar" antes="R$" casas={0} valor={op.custoFechamento} onChange={(custoFechamento) => onChange({ ...op, custoFechamento })} dica="Multa do aluguel, rescisões, desmontagem." />
        <Campo rotulo="Comissões ainda a receber" antes="R$" casas={0} valor={op.carteiraReceber} onChange={(carteiraReceber) => onChange({ ...op, carteiraReceber })} />
        <Campo rotulo="Parte que se perde ao fechar" depois="%" max={100} valor={op.perdaCarteira} onChange={(perdaCarteira) => onChange({ ...op, perdaCarteira })} dica="Veja no contrato se a comissão continua depois do encerramento." />
      </div>
    </div>
  );
}
