import { useEffect, useMemo, useState } from 'react';
import { baixar, ir, nomeArquivo } from '../dados';
import { cima, mesCurto, numero, pct, reais, reaisCurto } from '../formato';
import { ALAVANCAS, aplicar, caminhos, cenario, correcoesBP, decidirOperacao, decidirSalaNova, INCERTEZAS, mapa, premissasReais, sensibilidade, sortearFuturos, valorAlavanca, type Alavanca, type Caminho, type Decisao, type DecisaoOperacao, type Objetivo, type Risco } from '../motor/decidir';
import { planilhaProjeto } from '../motor/exportar';
import { precisaPara, simular, simularEmpreendimento, type Resultado } from '../motor/simular';
import type { Operacao, Premissas as P, Projeto, ProjetoSala } from '../motor/tipos';
import { Campo, Escolha } from '../ui/campos';
import { Histograma, LinhaCaixa, Tornado } from '../ui/graficos';
import { Regua, type Marca } from '../ui/Regua';
import { Premissas } from './Premissas';
import { Reais } from './Reais';

type Nivel = keyof typeof INCERTEZAS;
const mostra = (a: Alavanca, v: number) => (a === 'eficiencia' || a === 'comissao' ? pct(v) : a === 'casais' ? cima(v) : reais(v));
const NOTA = { bom: 'Bom', atencao: 'Atenção', ruim: 'Ruim' };

/** O sorteio é pesado para rodar a cada arrasto: espera a pessoa parar de mexer. */
function useRisco(p: P, nivel: Nivel): { risco: Risco; esperando: boolean } {
  const [est, setEst] = useState(() => ({ p, nivel, risco: sortearFuturos(p, INCERTEZAS[nivel], 500) }));
  useEffect(() => {
    if (est.p === p && est.nivel === nivel) return;
    const t = setTimeout(() => setEst({ p, nivel, risco: sortearFuturos(p, INCERTEZAS[nivel], 500) }), 220);
    return () => clearTimeout(t);
  }, [p, nivel, est]);
  return { risco: est.risco, esperando: est.p !== p || est.nivel !== nivel };
}

export function Sala({ proj, salvar, aba }: { proj: ProjetoSala; salvar: (p: Projeto) => void; aba: string }) {
  const operando = proj.tipo === 'operando';
  const [ajuste, setAjuste] = useState<Partial<Record<Alavanca, number>>>({});
  const [nivel, setNivel] = useState<Nivel>('media');
  const base = useMemo(() => (proj.tipo === 'operando' ? premissasReais(proj.p, proj.op) : proj.p), [proj]);
  const p = useMemo(() => Object.entries(ajuste).reduce((q, [a, f]) => aplicar(q, a as Alavanca, f!), base), [base, ajuste]);
  const r = useMemo(() => simular(p), [p]);
  const { risco, esperando } = useRisco(p, nivel);
  const mudou = Object.values(ajuste).some((f) => f !== 1);
  const semDados = proj.tipo === 'operando' && !proj.op.meses.some((m) => m.casais > 0);
  const decisaoOp = useMemo(() => {
    if (proj.tipo !== 'operando') return null;
    // Na sala aberta, a régua simula em cima dos meses reais.
    const f = (a: Alavanca) => ajuste[a] ?? 1;
    const op: Operacao = { ...proj.op, meses: proj.op.meses.map((m) => { const vendas = m.vendas * f('casais') * f('eficiencia'), k = f('casais') * f('eficiencia') * f('ticket'); return { ...m, casais: m.casais * f('casais'), vendas, vgv: m.vgv * k, atendimento: m.atendimento * f('casais'), comissoes: m.comissoes * k }; }) };
    return decidirOperacao(proj.p, op);
  }, [proj, ajuste]);
  const decisao: Decisao = useMemo(() => decisaoOp ?? decidirSalaNova(p, r, risco), [decisaoOp, p, r, risco]);

  const abas: [string, string][] = [['resposta', 'Resposta'], ...(operando ? [['reais', 'Números reais'] as [string, string]] : []), ['premissas', operando ? 'Contrato' : 'Premissas'], ['caminho', 'Caminho'], ['risco', 'Risco'], ['fluxo', 'Fluxo']];
  const atual = aba === 'relatorio' ? 'relatorio' : abas.some(([a]) => a === aba) ? aba : semDados ? 'reais' : 'resposta';
  const mudarP = (n: P) => { setAjuste({}); salvar({ ...proj, p: n }); };
  const exportar = () => baixar(`${nomeArquivo(proj.nome)}.xlsx`, planilhaProjeto(proj.nome, p, r, decisao.titulo, decisao.criterios) as BlobPart, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  if (atual === 'relatorio') return <Relatorio nome={proj.nome} p={p} r={r} risco={risco} d={decisao} op={decisaoOp} />;
  const precisaDados = semDados && atual !== 'reais' && atual !== 'premissas';
  return (
    <main className="sala">
      <div className="sala-topo">
        <input className="nome" aria-label="Nome do estudo" value={proj.nome} maxLength={80} onChange={(e) => salvar({ ...proj, nome: e.target.value, exemplo: undefined })} />
        <nav className="abas" aria-label="Partes do estudo">{abas.map(([a, n]) => <button key={a} aria-current={a === atual ? 'page' : undefined} onClick={() => ir('estudo', proj.id, a)}>{n}</button>)}</nav>
      </div>
      {atual !== 'resposta' && atual !== 'reais' && !semDados && <div className={`faixa ${decisao.veredito}`}><b>{decisao.titulo}</b><span>{reais(r.resultadoMensal)} por mês</span><span>{r.equilibrio ? `empata com ${cima(r.equilibrio.casais)} casais` : 'não empata'}</span></div>}
      {precisaDados ? <div className="pagina estreita"><h2>Faltam os números reais</h2><p>Preencha pelo menos um mês da sala para ver a resposta.</p><button className="botao" onClick={() => ir('estudo', proj.id, 'reais')}>Preencher agora</button></div> : <>
        {atual === 'resposta' && <Resposta {...{ proj, base, p, r, risco, esperando, decisao, decisaoOp, ajuste, setAjuste, mudou, salvar }} guardar={() => mudarP(p)} exportar={exportar} />}
        {atual === 'premissas' && <div className="pagina"><Premissas p={proj.p} r={operando ? r : simular(proj.p)} onChange={mudarP} operando={operando} importado={proj.tipo === 'nova' && !!proj.origemBP} /></div>}
        {atual === 'reais' && proj.tipo === 'operando' && <div className="pagina"><Reais op={proj.op} onChange={(op) => { setAjuste({}); salvar({ ...proj, op }); }} />{!semDados && <button className="botao" onClick={() => ir('estudo', proj.id, 'resposta')}>Ver a resposta</button>}</div>}
        {atual === 'caminho' && <CaminhoTela p={p} r={r} operando={operando} />}
        {atual === 'risco' && <RiscoTela {...{ p, r, risco, nivel, setNivel, esperando }} />}
        {atual === 'fluxo' && <Fluxo p={p} r={r} operando={operando} exportar={exportar} />}
      </>}
    </main>
  );
}

function pontosCaixa(r: Resultado) { return r.meses.map((m) => ({ rotulo: mesCurto(m.data), valor: m.acumulado, detalhe: `${reaisCurto(m.total)} no mês` })); }
function marcosCaixa(r: Resultado) {
  const pre = r.meses.findIndex((m) => m.n === 1), out: { i: number; texto: string }[] = [];
  if (r.necessidadeCaixa > 0) out.push({ i: r.mesFundo - 1 + pre, texto: `Falta ${reaisCurto(r.necessidadeCaixa)}` });
  if (r.payback !== null && r.payback > 0 && r.payback - 1 + pre < r.meses.length) out.push({ i: r.payback - 1 + pre, texto: `Volta no mês ${r.payback}` });
  return out;
}

const REGUAS: [Alavanca, string][] = [['casais', 'Casais'], ['eficiencia', 'Eficiência'], ['ticket', 'Ticket']];
function Resposta({ proj, base, p, r, risco, esperando, decisao, decisaoOp, ajuste, setAjuste, mudou, guardar, exportar, salvar }: {
  proj: ProjetoSala; base: P; p: P; r: Resultado; risco: Risco; esperando: boolean; decisao: Decisao; decisaoOp: DecisaoOperacao | null;
  ajuste: Partial<Record<Alavanca, number>>; setAjuste: (a: Partial<Record<Alavanca, number>>) => void; mudou: boolean; guardar: () => void; exportar: () => void; salvar: (p: Projeto) => void;
}) {
  const [alv, setAlv] = useState<Alavanca>('casais');
  const r0 = useMemo(() => simular(base), [base]);
  const original = valorAlavanca(base, r0, alv), valor = valorAlavanca(p, r, alv);
  const meta = precisaPara(r, p.lucroDesejado);
  const m = r.unidade.margemPorVGV, fixo = r.custos.total, cc = r.custos.porCasal;
  const por = (lucro: number): number | null => {
    if (alv === 'casais') return precisaPara(r, lucro)?.casais ?? null;
    if (m <= 0 || r.media.casais <= 0) return null;
    const vpg = ((fixo + lucro) / r.media.casais + cc) / m;
    return alv === 'eficiencia' ? (vpg / r.media.ticket) * 100 : vpg / r.media.eficiencia;
  };
  const eq = por(0), al = por(p.lucroDesejado);
  const marcas: Marca[] = [];
  if (eq !== null) marcas.push({ tipo: 'equilibrio', nome: 'Empata', valor: eq, texto: mostra(alv, eq) });
  if (al !== null) marcas.push({ tipo: 'meta', nome: `Lucra ${reaisCurto(p.lucroDesejado)} por mês`, valor: al, texto: mostra(alv, al) });
  // O equilíbrio aparece na régua mesmo quando está longe, até 4 vezes o plano.
  const max = Math.max(original * 2, Math.min((eq ?? 0) * 1.15, original * 4), 1);
  const nome = ALAVANCAS.find((a) => a.id === alv)!.nome;
  const correcoes = proj.tipo === 'nova' && proj.origemBP ? correcoesBP(proj.p) : null;
  const dias = 26;
  return (
    <>
      <section className={`mesa ${decisao.veredito}`}>
        <div className="mesa-dentro">
          <div className="veredito" aria-live="polite"><h1>{decisao.titulo}</h1><p>{decisao.resumo}</p></div>
          <div className="mesa-regua">
            <Escolha rotulo="O que mexer" oculto valor={alv} opcoes={REGUAS} onChange={setAlv} />
            <Regua nome={nome} valor={valor} original={original} max={max} passo={max / 400} formatar={(n) => mostra(alv, n)} marcas={marcas}
              onChange={(n) => setAjuste({ ...ajuste, [alv]: original > 0 ? n / original : 1 })} />
            {mudou && <div className="simulando"><span>Você está simulando. Nada foi alterado no estudo.</span><button className="botao ficha" onClick={() => setAjuste({})}>Voltar ao original</button>{proj.tipo === 'nova' && <button className="botao ficha" onClick={guardar}>Guardar no estudo</button>}</div>}
          </div>
          <dl className="placar">
            <div><dt>Resultado por mês</dt><dd>{reais(r.resultadoMensal)}</dd></div>
            {proj.tipo === 'nova' ? <>
              <div><dt>O dinheiro volta</dt><dd>{r.payback === null ? 'não volta' : `mês ${r.payback}`}</dd></div>
              <div><dt>Precisa ter em caixa</dt><dd>{reaisCurto(r.necessidadeCaixa)}</dd></div>
              <div><dt>Chance de dar certo</dt><dd className={esperando ? 'espera' : ''}>{Math.round(risco.chanceLucro * 100)} em 100</dd></div>
            </> : <>
              <div><dt>Eficiência real</dt><dd>{pct(r.media.eficiencia * 100)}</dd></div>
              <div><dt>Eficiência mínima</dt><dd>{r.eficienciaMinima === null ? 'não há' : pct(r.eficienciaMinima * 100)}</dd></div>
              <div><dt>VGV por casal</dt><dd>{reais(r.vpg)}</dd></div>
            </>}
          </dl>
        </div>
      </section>
      <div className="pagina">
        {decisaoOp && proj.tipo === 'operando' && <Opcoes d={decisaoOp} op={proj.op} onPlano={(plano) => salvar({ ...proj, op: { ...proj.op, plano } })} />}
        <div className="duas">
          <section><h2>Por que esta resposta</h2>
            <ul className="criterios">{decisao.criterios.map((c) => <li key={c.titulo}><span className={`selo ${c.nota}`}>{NOTA[c.nota]}</span><div><b>{c.titulo}</b><p>{c.texto}</p></div></li>)}</ul></section>
          <section><h2>Quanto precisa vender por mês</h2>
            <div className="rolagem" tabIndex={0} role="region" aria-label="Quanto precisa vender"><table className="tabela"><thead><tr><td /><th scope="col">Hoje</th><th scope="col">Para empatar</th><th scope="col">Para lucrar {reaisCurto(p.lucroDesejado)}</th></tr></thead><tbody>
              {([['Casais', 'casais', cima], ['Vendas', 'vendas', cima], ['VGV', 'vgv', reaisCurto]] as const).map(([n, k, f]) => <tr key={k}><th scope="row">{n}</th><td>{f(r.media[k])}</td><td>{r.equilibrio ? f(r.equilibrio[k]) : 'não empata'}</td><td>{meta ? f(meta[k]) : 'não atinge'}</td></tr>)}
              <tr><th scope="row">Casais por dia</th><td>{numero(r.media.casais / dias, 1)}</td><td>{r.equilibrio ? numero(r.equilibrio.casais / dias, 1) : 'não empata'}</td><td>{meta ? numero(meta.casais / dias, 1) : 'não atinge'}</td></tr>
            </tbody></table></div>
            <p className="dica">Conta com {dias} dias abertos por mês. Já desconta cancelamento, imposto, comissão da equipe e atendimento.</p>
            <dl className="ficha"><div><dt>VGV por casal atendido (VPG)</dt><dd>{reais(r.vpg)}</dd></div><div><dt>Sobra por casal, antes do custo fixo</dt><dd>{reais(r.margemPorCasal)}</dd></div><div><dt>Custo de cada venda</dt><dd>{reais(r.custoPorVenda)}</dd></div><div><dt>Custo da sala sobre o VGV</dt><dd>{pct(r.custoComercialPct)}</dd></div></dl>
          </section>
        </div>
        {proj.tipo === 'nova' && <section><h2>Caixa acumulado</h2>
          <LinhaCaixa titulo={`Caixa acumulado. Ponto mais baixo: ${reais(-r.necessidadeCaixa)}. Final: ${reais(r.meses.at(-1)!.acumulado)}.`} pontos={pontosCaixa(r)} marcos={marcosCaixa(r)} />
          <p className="dica">Depois do último mês de venda ainda {r.aReceberDepois >= 0 ? 'entram' : 'saem'} {reais(Math.abs(r.aReceberDepois))}. {r.tirAnual !== null && `O retorno do projeto (TIR) é de ${pct(r.tirAnual)} ao ano.`}</p></section>}
        {correcoes && <section><h2>O que o BP não contava</h2>
          <p>Resultado de todo o período, partindo da regra da planilha {proj.tipo === 'nova' && proj.origemBP!.arquivo}.</p>
          <div className="rolagem" tabIndex={0} role="region" aria-label="Correções do BP"><table className="tabela correcoes"><tbody>
            <tr><th scope="row">Pela regra do BP</th><td>{reais(correcoes.antes)}</td></tr>
            {correcoes.passos.map((c) => <tr key={c.nome}><th scope="row">{c.nome}<small>{c.texto}</small></th><td className={c.efeito < 0 ? 'neg' : ''}>{c.efeito > 0 && '+'}{reais(c.efeito)}</td></tr>)}
            <tr className="total"><th scope="row">Pela conta completa</th><td className={correcoes.depois < 0 ? 'neg' : ''}>{reais(correcoes.depois)}</td></tr></tbody></table></div></section>}
        <div className="botoes"><button className="botao" onClick={() => ir('estudo', proj.id, 'caminho')}>Ver o que mudar para dar lucro</button><button className="botao claro" onClick={() => ir('estudo', proj.id, 'relatorio')}>Relatório em PDF</button><button className="botao claro" onClick={exportar}>Baixar em Excel</button></div>
      </div>
    </>
  );
}

function Opcoes({ d, op, onPlano }: { d: DecisaoOperacao; op: Operacao; onPlano: (p: Operacao['plano']) => void }) {
  const lim = Math.max(1, ...d.opcoes.map((o) => Math.abs(o.valor)));
  const pl = op.plano, set = (m: Partial<Operacao['plano']>) => onPlano({ ...pl, ...m });
  return (
    <section><h2>As três saídas, em 12 meses</h2>
      <ul className="opcoes">{d.opcoes.map((o) => <li key={o.id} className={o.id === d.melhor ? 'melhor' : ''}><div><b>{o.nome}</b>{o.id === d.melhor && <span className="selo sim">Recomendada</span>}<p>{o.texto}</p></div>
        <div className="opcao-valor"><span className={`barra-t ${o.valor < 0 ? 'perda' : 'ganho'}`} style={{ width: `${(Math.abs(o.valor) / lim) * 100}%` }} /><b>{reais(o.valor)}</b></div></li>)}</ul>
      <p className="dica">Valores em dinheiro de hoje. A carteira que já foi vendida entra igual nas três e por isso não aparece.</p>
      <h3>Plano de recuperação</h3>
      <div className="campos">
        <Campo rotulo="Eficiência sobe" depois="%" max={300} valor={pl.eficiencia} onChange={(eficiencia) => set({ eficiencia })} dica={`De ${pct(d.atual.media.eficiencia * 100)} para ${pct(d.recuperada.media.eficiencia * 100)}.`} />
        <Campo rotulo="Casais sobem" depois="%" max={300} valor={pl.casais} onChange={(casais) => set({ casais })} />
        <Campo rotulo="Custo fixo cai" depois="%" max={100} valor={pl.corteFixo} onChange={(corteFixo) => set({ corteFixo })} />
        <Campo rotulo="Custo do plano" antes="R$" casas={0} valor={pl.custo} onChange={(custo) => set({ custo })} dica="Treinamento, mídia, contratação." />
        <Campo rotulo="Prazo para funcionar" depois="meses" casas={0} max={12} valor={pl.meses} onChange={(meses) => set({ meses: Math.round(meses) })} />
      </div></section>
  );
}

function CaminhoTela({ p, r, operando }: { p: P; r: Resultado; operando: boolean }) {
  const [obj, setObj] = useState<Objetivo>('empatar');
  const [combo, setCombo] = useState<Partial<Record<Alavanca, number>>>({});
  const lista = useMemo(() => (operando ? caminhosMes(p, r) : caminhos(p, obj)), [p, r, obj, operando]);
  const esforco = (c: Caminho) => (c.fator === null ? Infinity : Math.abs(Math.log(Math.max(c.fator, 1e-6))));
  const ordenada = [...lista].sort((a, b) => esforco(a) - esforco(b));
  const jaOk = lista.some((c) => c.fator !== null && (ALAVANCAS.find((a) => a.id === c.alavanca)!.sobe ? c.fator < 1 : c.fator > 1));
  const q = useMemo(() => Object.entries(combo).reduce((x, [a, v]) => aplicar(x, a as Alavanca, 1 + v! / 100), p), [p, combo]);
  const rq = useMemo(() => simular(q), [q]);
  return (
    <div className="pagina">
      <h2>{jaOk ? 'Quanto cada número aguenta piorar' : 'O que mudar para dar certo'}</h2>
      <p className="lide">{jaOk ? 'O estudo já atinge o objetivo. Veja até onde cada número pode piorar, sozinho, sem perder isso. O primeiro é o que aguenta menos.' : 'Cada linha resolve sozinha, mantendo o resto igual. A primeira pede a menor mudança.'}</p>
      {!operando && <Escolha rotulo="Objetivo" valor={obj} opcoes={[['empatar', 'Pagar tudo e o retorno exigido'], ['meta', `Cumprir a meta: voltar em ${p.metaPayback} meses, com 20% de folga`]]} onChange={setObj} />}
      <ol className="caminhos">{ordenada.map((c) => <li key={c.alavanca} className={c.fator === null ? 'nao-resolve' : ''}><b>{c.nome}</b>
        {c.fator === null || c.para === null ? <span>{jaOk ? 'Pode piorar bastante sem mudar a resposta.' : 'Sozinho não resolve.'}</span>
          : <><span className="de-para">{mostra(c.alavanca, c.de)}<i aria-hidden="true" /><span className="oculto">para</span><strong>{mostra(c.alavanca, c.para)}</strong></span><span>{jaOk && 'pode '}{c.fator >= 1 ? 'subir' : 'cair'} {pct(Math.abs(c.fator - 1) * 100, 0)}</span></>}
        {c.acimaCapacidade && <em>Passa do que a equipe atende. Some o custo de mais gente.</em>}</li>)}</ol>
      <h2>Combine mudanças menores</h2>
      <p>Na prática é mais fácil melhorar vários números um pouco. Mova e veja o efeito.</p>
      <div className="combo">
        <div>{ALAVANCAS.map((a) => { const v = combo[a.id] ?? 0; return <div className="deslize" key={a.id}><label htmlFor={`c-${a.id}`}>{a.nome}<output>{v > 0 ? '+' : ''}{v}% <small>{mostra(a.id, valorAlavanca(q, rq, a.id))}</small></output></label>
          <input id={`c-${a.id}`} type="range" min={-50} max={50} step={1} value={v} onChange={(e) => setCombo({ ...combo, [a.id]: Number(e.target.value) })} /></div>; })}
          <button className="botao claro" onClick={() => setCombo({})}>Zerar mudanças</button></div>
        <dl className="ficha grande" aria-live="polite">
          <div><dt>Resultado por mês</dt><dd className={rq.resultadoMensal < 0 ? 'neg' : ''}>{reais(rq.resultadoMensal)}<small>antes {reais(r.resultadoMensal)}</small></dd></div>
          {!operando && <><div><dt>O dinheiro volta</dt><dd>{rq.payback === null ? 'não volta' : `mês ${rq.payback}`}<small>antes {r.payback === null ? 'não voltava' : `mês ${r.payback}`}</small></dd></div>
            <div><dt>Valor do projeto (VPL)</dt><dd className={rq.vpl < 0 ? 'neg' : ''}>{reais(rq.vpl)}<small>antes {reais(r.vpl)}</small></dd></div></>}
          <div><dt>Casais para empatar</dt><dd>{rq.equilibrio ? cima(rq.equilibrio.casais) : 'não empata'}<small>atende {cima(rq.media.casais)}</small></dd></div></dl>
      </div>
    </div>
  );
}
/** Na sala aberta o objetivo é o mês parar de dar prejuízo, sem contar investimento antigo. */
function caminhosMes(p: P, r: Resultado): Caminho[] {
  const { casais, eficiencia, ticket } = r.media, u = r.unidade, F = r.custos.total, cc = r.custos.porCasal;
  const vgv = casais * eficiencia * ticket, sobra = vgv * u.margemPorVGV;
  const f: Record<Alavanca, number | null> = {
    casais: r.equilibrio && casais ? r.equilibrio.casais / casais : null,
    eficiencia: r.eficienciaMinima !== null && eficiencia && r.eficienciaMinima <= 1 ? r.eficienciaMinima / eficiencia : null,
    ticket: r.ticketMinimo !== null ? r.ticketMinimo / ticket : null,
    comissao: vgv && u.receitaPct ? (F + casais * cc + vgv * u.comissaoPct) / (vgv * u.receitaPct) : null,
    fixo: F && sobra - casais * cc > 0 ? (sobra - casais * cc) / F : null,
    casal: cc && casais && sobra - F > 0 ? (sobra - F) / (casais * cc) : null,
  };
  return ALAVANCAS.map(({ id, nome }) => { const de = valorAlavanca(p, r, id), k = f[id]; return { alavanca: id, nome, fator: k, de, para: k === null ? null : de * k, acimaCapacidade: id === 'casais' && k !== null && p.capacidade > 0 && de * k > p.capacidade }; });
}

function RiscoTela({ p, r, risco, nivel, setNivel, esperando }: { p: P; r: Resultado; risco: Risco; nivel: Nivel; setNivel: (n: Nivel) => void; esperando: boolean }) {
  const inc = INCERTEZAS[nivel];
  const cen = useMemo(() => ([['Se der errado', simular(cenario(p, inc, -1, 0.5))], ['Como planejado', r], ['Se der certo', simular(cenario(p, inc, 1, 0.5))]] as const), [p, r, inc]);
  const pesos = useMemo(() => sensibilidade(p), [p]);
  const grade = useMemo(() => mapa(p), [p]);
  const lim = Math.max(1, ...grade.flat().map((c) => Math.abs(c.resultado)));
  return (
    <div className="pagina">
      <h2>{Math.round(risco.chanceLucro * 100)} de cada 100 futuros dão o retorno exigido</h2>
      <p className="lide">O app sorteia 500 futuros possíveis, mudando movimento, eficiência, ticket, cancelamento e custo ao mesmo tempo.</p>
      <Escolha rotulo="Quanto você confia nas premissas" valor={nivel} opcoes={[['baixa', 'Muito: tenho histórico'], ['media', 'Mais ou menos'], ['alta', 'Pouco: é palpite']]} onChange={setNivel} />
      <div className={esperando ? 'espera' : ''}><Histograma valores={risco.valores} /></div>
      <dl className="ficha"><div><dt>Se for mal (pior em 10 de 100)</dt><dd className={risco.pior10 < 0 ? 'neg' : ''}>{reais(risco.pior10)}</dd></div><div><dt>No meio</dt><dd className={risco.meio < 0 ? 'neg' : ''}>{reais(risco.meio)}</dd></div><div><dt>Se for bem (melhor em 10 de 100)</dt><dd className={risco.melhor10 < 0 ? 'neg' : ''}>{reais(risco.melhor10)}</dd></div></dl>
      <p className="dica">Valor do projeto em dinheiro de hoje, já descontado o retorno de {pct(p.taxaAnual)} ao ano. Variação usada: casais {inc.casais}%, eficiência {inc.eficiencia}%, ticket {inc.ticket}%, cancelamento {inc.cancelamento}%, custos {inc.custo}%.</p>
      <h2>Três cenários</h2>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Três cenários"><table className="tabela"><thead><tr><td />{cen.map(([n]) => <th scope="col" key={n}>{n}</th>)}</tr></thead><tbody>
        {([['Casais por mês', (x) => cima(x.media.casais)], ['Eficiência', (x) => pct(x.media.eficiencia * 100)], ['Resultado por mês', (x) => reais(x.resultadoMensal)], ['O dinheiro volta', (x) => (x.payback === null ? 'não volta' : `mês ${x.payback}`)], ['Precisa ter em caixa', (x) => reais(x.necessidadeCaixa)], ['Valor do projeto', (x) => reais(x.vpl)]] as [string, (x: Resultado) => string][]).map(([n, f]) => <tr key={n}><th scope="row">{n}</th>{cen.map(([c, x]) => <td key={c}>{f(x)}</td>)}</tr>)}</tbody></table></div>
      <h2>O que mais mexe no resultado</h2>
      <p>Mudança no valor do projeto quando um número varia 10%. O primeiro da lista merece mais cuidado.</p>
      <Tornado pesos={pesos} base={r.vpl} />
      <h2>Movimento e eficiência juntos</h2>
      <p>Resultado do mês em cada combinação. O centro é o seu plano.</p>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Mapa de movimento e eficiência"><table className="mapa"><thead><tr><th scope="col">Eficiência</th>{grade[0].map((c, i) => <th scope="col" key={i}>{cima(c.casais)} casais</th>)}</tr></thead>
        <tbody>{[...grade].reverse().map((l, i) => <tr key={i}><th scope="row">{pct(l[0].eficiencia)}</th>{l.map((c, j) => <td key={j} className={i === 2 && j === 2 ? 'plano' : ''} style={{ backgroundColor: `color-mix(in oklab, var(${c.resultado < 0 ? '--perda' : '--ganho'}) ${Math.round(8 + (Math.abs(c.resultado) / lim) * 34)}%, white)` }}>{reaisCurto(c.resultado)}</td>)}</tr>)}</tbody></table></div>
    </div>
  );
}

function Fluxo({ p, r, operando, exportar }: { p: P; r: Resultado; operando: boolean; exportar: () => void }) {
  const [visao, setVisao] = useState<'sala' | 'dono'>('sala');
  const e = useMemo(() => (visao === 'dono' ? simularEmpreendimento(p, r) : null), [p, r, visao]);
  const L: [string, (m: Resultado['meses'][number]) => number, boolean?][] = [
    ['Casais', (m) => m.casais, true], ['Vendas', (m) => m.vendas, true], ['VGV', (m) => m.vgv], ['Receita', (m) => m.receita], ['Imposto', (m) => m.imposto], ['Atendimento', (m) => m.atendimento], ['Comissões', (m) => m.comissoes],
    ['Salários', (m) => m.salarios], ['Encargos', (m) => m.encargos], ['Custos fixos', (m) => m.fixos], ['Investimento', (m) => m.investimento], ['Total do mês', (m) => m.total], ['Acumulado', (m) => m.acumulado],
  ];
  return (
    <div className="pagina">
      <h2>Mês a mês</h2>
      {operando ? <p className="lide">Projeção de uma sala que começasse hoje com os números reais. A carteira já vendida não entra aqui.</p> : <Escolha rotulo="Caixa de quem" valor={visao} opcoes={[['sala', 'Da sala'], ['dono', 'Do empreendimento']]} onChange={setVisao} />}
      {!e && <><div className="rolagem" tabIndex={0} role="region" aria-label="Fluxo mês a mês"><table className="tabela fluxo"><thead><tr><th scope="col">Item</th>{r.meses.map((m) => <th scope="col" key={m.data}>{mesCurto(m.data)}<small>{m.n < 1 ? 'antes de abrir' : `mês ${m.n}`}</small></th>)}</tr></thead>
        <tbody>{L.map(([n, f, un]) => <tr key={n} className={/Total|Acumulado/.test(n) ? 'total' : ''}><th scope="row">{n}</th>{r.meses.map((m) => { const v = f(m); return <td key={m.data} className={v < 0 && /Total|Acumulado/.test(n) ? 'neg' : ''}>{un ? numero(v, 1) : numero(Math.round(v) || 0)}</td>; })}</tr>)}</tbody></table></div>
        <div className="botoes"><button className="botao claro" onClick={exportar}>Baixar em Excel</button></div></>}
      {e && <><dl className="ficha"><div><dt>VGV vendido</dt><dd>{reais(e.vgvTotal)}</dd></div><div><dt>Recebido dos clientes</dt><dd>{reais(e.recebidoTotal)}</dd></div><div><dt>Devolvido em cancelamentos</dt><dd>{reais(e.devolvidoTotal)}</dd></div><div><dt>Custo de vender</dt><dd>{reais(e.salaTotal)}</dd></div>
        <div><dt>Vira dinheiro de cada R$ 100 vendidos</dt><dd>{reais(e.aproveitamentoVGV)}</dd></div><div><dt>Resultado final</dt><dd className={e.resultado < 0 ? 'neg' : ''}>{reais(e.resultado)}</dd></div><div><dt>Precisa ter em caixa</dt><dd>{reais(e.necessidadeCaixa)}</dd></div><div><dt>O dinheiro volta</dt><dd>{e.payback === null ? 'não volta' : `mês ${e.payback}`}</dd></div></dl>
        <LinhaCaixa titulo="Caixa acumulado do empreendimento" pontos={e.meses.map((m) => ({ rotulo: mesCurto(m.data), valor: m.acumulado, detalhe: `${reaisCurto(m.total)} no mês` }))} />
        {p.empreendimento.custoObra === 0 && <p className="dica">O custo da obra está em zero. Preencha em Premissas, Visão do empreendimento, para o resultado ser completo.</p>}</>}
    </div>
  );
}

function Relatorio({ nome, p, r, risco, d, op }: { nome: string; p: P; r: Resultado; risco: Risco; d: Decisao; op: DecisaoOperacao | null }) {
  const cam = useMemo(() => (op ? caminhosMes(p, r) : caminhos(p, 'empatar')).filter((c) => c.para !== null), [p, r, op]);
  const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date());
  return (
    <main className="pagina relatorio">
      <div className="botoes nao-imprime"><button className="botao" onClick={() => window.print()}>Salvar em PDF ou imprimir</button><button className="botao claro" onClick={() => window.history.back()}>Voltar</button></div>
      <p className="nao-imprime dica">Na janela que abrir, escolha "Salvar como PDF" no destino.</p>
      <header><p>Estudo de viabilidade, {data}</p><h1>{nome}</h1><p className="resposta">{d.titulo}. {d.resumo}</p></header>
      <h2>Números principais</h2>
      <dl className="ficha">
        {([['Resultado por mês', reais(r.resultadoMensal)], ['Casais por mês', cima(r.media.casais)], ['Eficiência', pct(r.media.eficiencia * 100)], ['Ticket médio', reais(r.media.ticket)], ['VGV por mês', reais(r.media.vgv)], ['VGV por casal (VPG)', reais(r.vpg)], ['Casais para empatar', r.equilibrio ? cima(r.equilibrio.casais) : 'não empata'], ['VGV para empatar', r.equilibrio ? reais(r.equilibrio.vgv) : 'não empata'], ['Custo da sala sobre o VGV', pct(r.custoComercialPct)],
          ...(op ? [] : [['Investimento', reais(r.investimento)], ['Precisa ter em caixa', reais(r.necessidadeCaixa)], ['O dinheiro volta', r.payback === null ? 'não volta' : `mês ${r.payback}`], ['Valor do projeto (VPL)', reais(r.vpl)], ['Retorno anual (TIR)', r.tirAnual === null ? 'não calculável' : pct(r.tirAnual)], ['Chance de dar certo', `${Math.round(risco.chanceLucro * 100)} em 100`]])] as string[][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {op && <><h2>As três saídas, em 12 meses</h2><div className="rolagem"><table className="tabela"><tbody>{op.opcoes.map((o) => <tr key={o.id}><th scope="row">{o.nome}{o.id === op.melhor ? ' (recomendada)' : ''}<small>{o.texto}</small></th><td>{reais(o.valor)}</td></tr>)}</tbody></table></div></>}
      <h2>Por que esta resposta</h2>
      <ul className="criterios">{d.criterios.map((c) => <li key={c.titulo}><span className={`selo ${c.nota}`}>{NOTA[c.nota]}</span><div><b>{c.titulo}</b><p>{c.texto}</p></div></li>)}</ul>
      {!op && <><h2>Caixa acumulado</h2><LinhaCaixa titulo="Caixa acumulado" pontos={pontosCaixa(r)} marcos={marcosCaixa(r)} /></>}
      <h2>Limite de cada número para {op ? 'o mês empatar' : 'pagar o projeto'}</h2>
      <div className="rolagem"><table className="tabela"><thead><tr><th scope="col">Número</th><th scope="col">Hoje</th><th scope="col">Limite</th></tr></thead><tbody>{cam.map((c) => <tr key={c.alavanca}><th scope="row">{c.nome}</th><td>{mostra(c.alavanca, c.de)}</td><td>{mostra(c.alavanca, c.para!)}</td></tr>)}</tbody></table></div>
      <h2>Premissas usadas</h2>
      <p>Comissão da sala de {pct(p.receita.pct)} do VGV, {pct(p.receita.entradaPct)} na entrada e o saldo em {p.receita.saldoParcelas} parcelas. Cancelamento de {pct(p.cancelamento.em12)} em 12 meses e {pct(p.cancelamento.em60)} em 60. {p.receita.sofreCancelamento ? 'Cliente que cancela para de gerar comissão.' : 'A comissão é recebida mesmo com cancelamento.'} Imposto de {pct(p.imposto, 2)}. Custo fixo de {reais(r.custos.total)} por mês e {reais(r.custos.porCasal)} por casal. Retorno exigido de {pct(p.taxaAnual)} ao ano.</p>
      <p className="dica">Projeção baseada nas premissas informadas. Não garante resultado.</p>
    </main>
  );
}
