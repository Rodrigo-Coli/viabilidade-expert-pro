import { useMemo, useRef, useState } from 'react';
import { baixar, ir, nomeArquivo, type useProjetos } from '../dados';
import { pct, reais, reaisCurto, cima } from '../formato';
import { decidirOperacao, decidirSalaNova, INCERTEZAS, premissasReais, sortearFuturos, type Veredito } from '../motor/decidir';
import { calcularFracao, calcularItinerante } from '../motor/ferramentas';
import { importarBP, type Importado } from '../motor/importarBP';
import { criar, novoId } from '../motor/modelos';
import { simular, type Resultado } from '../motor/simular';
import type { Projeto } from '../motor/tipos';

const TIPOS: { tipo: Projeto['tipo']; nome: string; texto: string; padrao: string }[] = [
  { tipo: 'nova', nome: 'Abrir uma sala', texto: 'Vale a pena? Quanto precisa vender e quando o dinheiro volta.', padrao: 'Sala nova' },
  { tipo: 'operando', nome: 'Avaliar sala aberta', texto: 'Com os números reais: manter, recuperar ou fechar.', padrao: 'Sala em operação' },
  { tipo: 'itinerante', nome: 'Ação itinerante', texto: 'Evento de poucos dias, com hotel, comida e montagem.', padrao: 'Ação itinerante' },
  { tipo: 'fracao', nome: 'Preço da fração', texto: 'Quanto cobrar para pagar obra, venda e lucro.', padrao: 'Preço da fração' },
];

interface Resumo { tipo: string; resposta: string; nota: Veredito; numeros: [string, string][]; r?: Resultado }
function resumir(x: Projeto): Resumo {
  if (x.tipo === 'nova') {
    const r = simular(x.p), d = decidirSalaNova(x.p, r, sortearFuturos(x.p, INCERTEZAS.media, 300));
    return { tipo: 'Sala nova', resposta: d.titulo, nota: d.veredito, r, numeros: [['Resultado por mês', reaisCurto(r.resultadoMensal)], ['Dinheiro volta', r.payback === null ? 'não volta' : `mês ${r.payback}`]] };
  }
  if (x.tipo === 'operando') {
    const d = decidirOperacao(x.p, x.op);
    if (!d) return { tipo: 'Sala em operação', resposta: 'Preencha os meses', nota: 'condicoes', numeros: [] };
    const r = simular(premissasReais(x.p, x.op));
    return { tipo: 'Sala em operação', resposta: d.titulo, nota: d.veredito, r, numeros: [['Resultado por mês', reaisCurto(r.resultadoMensal)], ['Empata com', r.equilibrio ? `${cima(r.equilibrio.casais)} casais` : 'não empata']] };
  }
  if (x.tipo === 'itinerante') {
    const c = calcularItinerante(x.it), ok = c.resultado >= 0;
    return { tipo: 'Ação itinerante', resposta: ok ? 'Dá lucro' : 'Dá prejuízo', nota: ok ? 'sim' : 'nao', numeros: [['Resultado da ação', reaisCurto(c.resultado)], ['Empata com', c.casaisDiaMinimos === null ? 'não empata' : `${cima(c.casaisDiaMinimos)} casais por dia`]] };
  }
  const c = calcularFracao(x.fr);
  return { tipo: 'Preço da fração', resposta: c.precoMinimo === null ? 'A conta não fecha' : `Mínimo de ${reais(c.precoMinimo)}`, nota: c.lucroNoMercado < 0 ? 'nao' : c.margemNoMercado < x.fr.lucroPct ? 'condicoes' : 'sim', numeros: [['Margem no preço atual', pct(c.margemNoMercado)]] };
}

export function Inicio({ dados }: { dados: ReturnType<typeof useProjetos> }) {
  const { lista, salvar, excluir, juntar } = dados;
  const resumos = useMemo(() => new Map(lista.map((x) => [x.id, resumir(x)])), [lista]);
  const arquivo = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState('');
  const [lendo, setLendo] = useState(false);
  const [bp, setBp] = useState<{ nome: string; imp: Importado } | null>(null);
  const novo = (t: (typeof TIPOS)[number]) => { const x = criar(t.tipo, t.padrao); salvar(x); ir('estudo', x.id, t.tipo === 'operando' ? 'reais' : t.tipo === 'nova' ? 'premissas' : ''); };
  const abrir = async (f: File | undefined) => {
    if (!f) return;
    setErro(''); setBp(null); setLendo(true);
    try {
      if (f.size > 30e6) throw new Error('A planilha passa de 30 MB. Apague as abas que não são do BP, salve e tente de novo.');
      const b = new Uint8Array(await f.arrayBuffer());
      await new Promise((ok) => setTimeout(ok, 30)); // deixa o aviso "Lendo" aparecer
      setBp({ nome: f.name, imp: importarBP(b) });
    } catch (e) { setErro(e instanceof Error ? e.message : 'O arquivo não abriu. Escolha a planilha de novo.'); }
    finally { setLendo(false); if (arquivo.current) arquivo.current.value = ''; }
  };
  const usar = (p: Importado['p'], corrigido: boolean) => {
    if (!bp) return;
    const x = { ...criar('nova', bp.nome.replace(/\.xlsx$/i, '').slice(0, 60)), id: novoId() } as Extract<Projeto, { tipo: 'nova' }>;
    salvar({ ...x, p, origemBP: { arquivo: corrigido ? `${bp.nome} (público corrigido)` : bp.nome, acumulado: bp.imp.acumuladoPlanilha } });
    ir('estudo', x.id, 'resposta');
  };
  const salas = lista.filter((x) => resumos.get(x.id)?.r);
  return (
    <main className="pagina">
      <h1>Esta sala dá lucro?</h1>
      <p className="lide">Escolha o que você quer decidir. A resposta sai na hora e muda enquanto você mexe nos números.</p>
      <div className="comecar">
        {TIPOS.map((t) => <button key={t.tipo} className={t.tipo === 'nova' || t.tipo === 'operando' ? 'forte' : ''} onClick={() => novo(t)}><b>{t.nome}</b><span>{t.texto}</span></button>)}
        <button className="importar" onClick={() => arquivo.current?.click()} disabled={lendo}><b>{lendo ? 'Lendo a planilha' : 'Importar BP do Excel'}</b><span>Confere a conta e aponta o que falta. O arquivo não sai do seu aparelho.</span></button>
        <input ref={arquivo} type="file" accept=".xlsx" hidden onChange={(e) => void abrir(e.target.files?.[0])} />
      </div>
      {erro && <div className="aviso erro" role="alert"><p>{erro}</p></div>}
      {bp && <section className="conferencia" aria-live="polite">
        <h2>{bp.imp.confere ? 'A conta bate com a planilha' : 'A conta não bate com a planilha'}</h2>
        <p>Na planilha, o caixa acumulado termina em <b>{reais(bp.imp.acumuladoPlanilha)}</b>. Refazendo a conta aqui, com as mesmas regras, deu <b>{reais(bp.imp.acumuladoRefeito)}</b>.
          {!bp.imp.confere && ' Alguma fórmula do arquivo foi mudada em relação ao modelo do BP. Confira as premissas depois de importar.'}</p>
        {bp.imp.publicoTrocado && <div className="achado"><h3>Atenção: os casais estão calculados sobre o público errado</h3>
          <p>No primeiro mês a planilha multiplica o público indicado pelo IP. Nos outros meses ela usa outro público. Com isso ela conta {cima(bp.imp.publicoTrocado.casaisPlanilha)} casais por mês, e a conta certa dá {cima(bp.imp.publicoTrocado.casaisCorretos)}.</p></div>}
        <div className="botoes">
          {bp.imp.publicoTrocado && <button className="botao" onClick={() => usar(bp.imp.publicoTrocado!.p, true)}>Usar o público corrigido</button>}
          <button className={bp.imp.publicoTrocado ? 'botao claro' : 'botao'} onClick={() => usar(bp.imp.p, false)}>{bp.imp.publicoTrocado ? 'Usar como está na planilha' : 'Abrir este estudo'}</button>
          <button className="botao claro" onClick={() => setBp(null)}>Cancelar</button>
        </div></section>}

      <h2>Seus estudos</h2>
      {!lista.length && <p>Nenhum estudo ainda. Comece por uma das opções acima.</p>}
      <ul className="estudos">{lista.map((x) => { const s = resumos.get(x.id)!; return (
        <li key={x.id}>
          <button className="estudo" onClick={() => ir('estudo', x.id)}>
            <span className="estudo-nome"><b>{x.nome}</b><small>{s.tipo}</small></span>
            <span className={`selo ${s.nota}`}>{s.resposta}</span>
            {s.numeros.map(([k, v]) => <span className="estudo-n" key={k}><small>{k}</small><b>{v}</b></span>)}
          </button>
          <details className="menu"><summary aria-label={`Mais opções de ${x.nome}`}>Opções</summary><div>
            <button onClick={() => juntar([{ ...structuredClone(x), id: novoId(), nome: `${x.nome} (cópia)`, exemplo: undefined }])}>Duplicar</button>
            <button onClick={() => baixar(`${nomeArquivo(x.nome)}.json`, JSON.stringify([x]), 'application/json')}>Baixar cópia</button>
            <button onClick={() => { if (window.confirm(`Excluir "${x.nome}"? Não dá para desfazer.`)) excluir(x.id); }}>Excluir</button>
          </div></details>
        </li>); })}</ul>

      {salas.length > 1 && <><h2>Comparar salas</h2>
        <div className="rolagem" tabIndex={0} role="region" aria-label="Comparação das salas"><table className="tabela"><thead><tr><th scope="col">Sala</th><th scope="col">Casais por mês</th><th scope="col">Eficiência</th><th scope="col">VPG</th><th scope="col">VGV por mês</th><th scope="col">Resultado por mês</th><th scope="col">Folga</th></tr></thead>
          <tbody>{salas.map((x) => { const r = resumos.get(x.id)!.r!; return <tr key={x.id}><th scope="row">{x.nome}</th><td>{cima(r.media.casais)}</td><td>{pct(r.media.eficiencia * 100)}</td><td>{reais(r.vpg)}</td><td>{reaisCurto(r.media.vgv)}</td><td className={r.resultadoMensal < 0 ? 'neg' : ''}>{reais(r.resultadoMensal)}</td><td>{r.margemSeguranca === null ? 'sem equilíbrio' : pct(r.margemSeguranca * 100, 0)}</td></tr>; })}</tbody></table></div>
        <p className="dica">VPG é o VGV por casal atendido. É a melhor medida para comparar salas de tamanhos diferentes.</p></>}
    </main>
  );
}
