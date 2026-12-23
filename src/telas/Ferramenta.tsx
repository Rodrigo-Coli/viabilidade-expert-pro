import { Campo, Lista } from '../ui/campos';
import { cima, numero, pct, reais } from '../formato';
import { calcularFracao, calcularItinerante } from '../motor/ferramentas';
import type { Fracao, Itinerante, Projeto } from '../motor/tipos';

type Simples = Extract<Projeto, { tipo: 'itinerante' | 'fracao' }>;
type Def<T> = [keyof T & string, string, ('R$' | '%' | '')?, string?];
function Campos<T extends object>({ v, defs, onChange }: { v: T; defs: Def<T>[]; onChange: (v: T) => void }) {
  return <div className="campos">{defs.map(([k, n, u, dica]) => <Campo key={k} rotulo={n} dica={dica} antes={u === 'R$' ? 'R$' : undefined} depois={u === '%' ? '%' : undefined} max={u === '%' ? 100 : undefined} valor={Number(v[k as keyof T])} onChange={(x) => onChange({ ...v, [k]: x })} />)}</div>;
}
function Placar({ nota, titulo, texto, itens }: { nota: string; titulo: string; texto: string; itens: [string, string][] }) {
  return <section className={`mesa ${nota}`}><div className="mesa-dentro"><div className="veredito" aria-live="polite"><h1>{titulo}</h1><p>{texto}</p></div><dl className="placar">{itens.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl></div></section>;
}

export function Ferramenta({ proj, salvar }: { proj: Simples; salvar: (p: Projeto) => void }) {
  return (
    <main className="sala">
      <div className="sala-topo"><input className="nome" aria-label="Nome do estudo" value={proj.nome} maxLength={80} onChange={(e) => salvar({ ...proj, nome: e.target.value })} /></div>
      {proj.tipo === 'itinerante' ? <Acao v={proj.it} onChange={(it) => salvar({ ...proj, it })} /> : <Preco v={proj.fr} onChange={(fr) => salvar({ ...proj, fr })} />}
    </main>
  );
}

function Acao({ v, onChange }: { v: Itinerante; onChange: (v: Itinerante) => void }) {
  const c = calcularItinerante(v), ok = c.resultado >= 0;
  return (<>
    <Placar nota={ok ? 'sim' : 'nao'} titulo={ok ? 'A ação dá lucro' : 'A ação dá prejuízo'}
      texto={c.casaisDiaMinimos === null ? 'Cada casal custa mais do que deixa. Mais movimento aumenta a perda: mude eficiência, ticket ou brinde.' : `Precisa de ${cima(c.casaisDiaMinimos)} casais por dia para empatar. O plano tem ${numero(v.casaisDia, 1)}.`}
      itens={[['Resultado da ação', reais(c.resultado)], ['Casais no total', cima(c.casais)], ['Vendas esperadas', numero(c.vendas, 1)], ['VGV esperado', reais(c.vgv)]]} />
    <div className="pagina">
      <p className="lide">Começa com números de exemplo. Troque todos pelos seus.</p>
      <h2>Venda</h2>
      <Campos v={v} onChange={onChange} defs={[['diasVenda', 'Dias de venda'], ['casaisDia', 'Casais por dia'], ['eficiencia', 'Eficiência', '%'], ['ticket', 'Ticket médio', 'R$'], ['receitaPct', 'Comissão sobre o VGV', '%'], ['cancelamento', 'Cancelamento esperado', '%', 'Quem cancela não gera comissão.'], ['imposto', 'Imposto sobre a receita', '%'], ['comissaoPct', 'Comissão da equipe', '%'], ['custoCasal', 'Brinde e consumo por casal', 'R$']]} />
      <h2>Equipe em viagem</h2>
      <Campos v={v} onChange={onChange} defs={[['pessoas', 'Pessoas nos dias de venda'], ['diasMontagem', 'Dias de montagem e desmontagem'], ['pessoasMontagem', 'Pessoas na montagem'], ['refeicaoDia', 'Refeição por pessoa por dia', 'R$'], ['pessoasQuarto', 'Pessoas por quarto'], ['quartoDia', 'Diária do quarto', 'R$'], ['diariaPessoa', 'Ajuda de custo por pessoa por dia', 'R$']]} />
      <h2>Outros custos da ação</h2>
      <Lista itens={v.custos} novo={{ nome: 'Novo custo', valor: 0 }} adicionar="Adicionar custo" onChange={(custos) => onChange({ ...v, custos })} colunas={[{ k: 'valor', rotulo: 'Valor', antes: 'R$' }]} />
      <h2>De onde vem o resultado</h2>
      <table className="tabela"><tbody>
        <tr><th scope="row">Comissão, sem cancelados, imposto e equipe</th><td>{reais(c.margem)}</td></tr><tr><th scope="row">Brinde e consumo</th><td>{reais(-c.brindes)}</td></tr><tr><th scope="row">Hospedagem</th><td>{reais(-c.hospedagem)}</td></tr>
        <tr><th scope="row">Refeições e ajuda de custo</th><td>{reais(-c.refeicao - c.diarias)}</td></tr><tr><th scope="row">Outros custos</th><td>{reais(-c.outros)}</td></tr><tr className="total"><th scope="row">Resultado</th><td className={ok ? '' : 'neg'}>{reais(c.resultado)}</td></tr></tbody></table>
    </div></>);
}

function Preco({ v, onChange }: { v: Fracao; onChange: (v: Fracao) => void }) {
  const c = calcularFracao(v);
  const nota = c.precoMinimo === null || c.lucroNoMercado < 0 ? 'nao' : c.margemNoMercado < v.lucroPct ? 'condicoes' : 'sim';
  return (<>
    <Placar nota={nota} titulo={{ sim: 'O preço paga o projeto', condicoes: 'O preço paga, mas com pouco lucro', nao: 'O preço não paga o projeto' }[nota]}
      texto={c.precoMinimo === null ? 'Os percentuais somam 100% ou mais do preço. Nenhum valor fecha a conta: reduza custo comercial, imposto ou perdas.' : `Abaixo de ${reais(c.precoMinimo)} por fração o projeto dá prejuízo.${c.precoIdeal === null ? ' O lucro desejado não cabe em nenhum preço.' : ` Para ter ${pct(v.lucroPct)} de lucro, venda a ${reais(c.precoIdeal)}.`}`}
      itens={[['Seu preço', reais(v.precoMercado)], ['Lucro por fração', reais(c.lucroNoMercado)], ['Margem', pct(c.margemNoMercado)], ['Resultado do projeto', reais(c.resultadoTotal)]]} />
    <div className="pagina">
      <p className="lide">Começa com números de exemplo. Troque todos pelos seus.</p>
      <h2>Produto</h2>
      <Campos v={v} onChange={onChange} defs={[['precoMercado', 'Preço que o mercado aceita', 'R$'], ['aptos', 'Apartamentos'], ['fracoes', 'Frações por apartamento'], ['custoApto', 'Custo por apartamento, com terreno', 'R$'], ['vendavel', 'Parte do estoque que vai vender', '%'], ['vendasMes', 'Vendas por mês'], ['custoContrato', 'Custo por contrato', 'R$', 'Afiliação, registro, escritura.']]} />
      <h2>Percentuais sobre o preço</h2>
      <Campos v={v} onChange={onChange} defs={[['comercialPct', 'Custo comercial', '%', 'Comissão da comercializadora ou custo da sala.'], ['impostoPct', 'Imposto', '%', '4% no regime especial com patrimônio de afetação. Confirme com seu contador.'], ['perdaPct', 'Perda com cancelamento e inadimplência', '%'], ['antecipacaoPct', 'Antecipação e taxa de cartão', '%'], ['lucroPct', 'Lucro desejado', '%']]} />
      <h2>Custos únicos e mensais</h2>
      <Campos v={v} onChange={onChange} defs={[['salaMes', 'Custo mensal fora do comercial', 'R$', 'Não repita aqui o que já está no custo comercial.']]} />
      <Lista itens={v.custosUnicos} novo={{ nome: 'Novo custo', valor: 0 }} adicionar="Adicionar custo único" onChange={(custosUnicos) => onChange({ ...v, custosUnicos })} colunas={[{ k: 'valor', rotulo: 'Valor', antes: 'R$' }]} />
      <h2>Resumo da conta</h2>
      <dl className="ficha"><div><dt>Frações no total</dt><dd>{numero(c.total)}</dd></div><div><dt>Frações que vai vender</dt><dd>{numero(c.vendaveis)}</dd></div><div><dt>Meses para vender tudo</dt><dd>{c.meses ? cima(c.meses) : 'sem vendas'}</dd></div><div><dt>Custo por fração, sem percentuais</dt><dd>{reais(c.porFracao)}</dd></div><div><dt>Percentuais somados</dt><dd>{pct(c.pct)}</dd></div><div><dt>VGV no seu preço</dt><dd>{reais(c.vgv)}</dd></div></dl>
    </div></>);
}
