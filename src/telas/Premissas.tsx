import type { ReactNode } from 'react';
import { Campo, Chave, Escolha, Lista, Texto } from '../ui/campos';
import { NOMES_MESES, cima, pct, reais } from '../formato';
import type { Resultado } from '../motor/simular';
import type { Premissas as P } from '../motor/tipos';

function Bloco({ titulo, resumo, aberto, children }: { titulo: string; resumo: string; aberto?: boolean; children: ReactNode }) {
  return <details className="bloco" open={aberto}><summary><h3>{titulo}</h3><span>{resumo}</span></summary><div className="bloco-corpo">{children}</div></details>;
}

export function Premissas({ p, r, onChange, operando, importado }: { p: P; r: Resultado; onChange: (p: P) => void; operando: boolean; importado: boolean }) {
  const set = (m: Partial<P>) => onChange({ ...p, ...m });
  return (
    <div className="premissas">
      {operando && <p className="lide">Movimento, equipe e custos vêm dos números reais. Aqui ficam as regras do contrato e do cancelamento.</p>}
      {!operando && !importado && <p className="lide">Um estudo novo começa com números de exemplo. Troque todos pelos seus antes de decidir.</p>}
      {!operando && <Bloco aberto titulo="Movimento e venda" resumo={`${cima(r.media.casais)} casais e ${cima(r.media.vendas)} vendas por mês`}>
        <p className="dica">O IP é a parte do público que vira casal na mesa. Se passam 10.000 pessoas e o IP é 3%, são 300 casais.</p>
        <Lista itens={p.canais} novo={{ nome: 'Novo ponto', publico: 1000, ip: 2 }} adicionar="Adicionar ponto de captação" onChange={(canais) => set({ canais })}
          colunas={[{ k: 'publico', rotulo: 'Público por mês', casas: 0 }, { k: 'ip', rotulo: 'IP', depois: '%' }]} />
        <div className="campos">
          <Campo rotulo="Eficiência" valor={p.eficiencia} depois="%" max={100} onChange={(eficiencia) => set({ eficiencia })} dica="Vendas divididas por casais atendidos." />
          <Campo rotulo="Ticket médio" valor={p.ticket} antes="R$" casas={0} onChange={(ticket) => set({ ticket })} />
          <Campo rotulo="Casais que a equipe atende por mês" valor={p.capacidade} casas={0} onChange={(capacidade) => set({ capacidade })} dica="Deixe 0 se não souber." />
          <Texto rotulo="Primeiro mês de venda" tipo="month" valor={p.inicio} onChange={(inicio) => /^\d{4}-\d{2}$/.test(inicio) && set({ inicio })} />
          <Campo rotulo="Meses de venda" valor={p.horizonte} casas={0} min={1} max={120} onChange={(h) => set({ horizonte: Math.round(h) })} />
        </div>
        {p.forma ? <div className="achado neutro"><p>As altas e baixas de cada mês vieram do BP importado. Os campos acima mudam a média.</p><button className="botao claro" onClick={() => set({ forma: undefined })}>Usar sazonalidade simples</button></div>
          : <details className="extra"><summary>Sazonalidade, início e crescimento</summary>
            <p className="dica">100 é um mês normal. Um mês 20% mais cheio é 120.</p>
            <div className="campos doze">{p.sazonalidade.map((s, i) => <Campo key={i} rotulo={NOMES_MESES[i]} valor={s} casas={0} onChange={(v) => set({ sazonalidade: p.sazonalidade.map((x, j) => (j === i ? v : x)) })} />)}</div>
            <div className="campos">{[0, 1, 2].map((i) => <Campo key={i} rotulo={`Ritmo no ${i + 1}º mês`} depois="%" casas={0} valor={p.rampa[i] ?? 100} onChange={(v) => set({ rampa: [0, 1, 2].map((j) => (j === i ? v : p.rampa[j] ?? 100)) })} />)}
              <Campo rotulo="Crescimento por ano" depois="%" min={-90} valor={p.crescimentoAnual} onChange={(crescimentoAnual) => set({ crescimentoAnual })} /></div>
          </details>}
      </Bloco>}
      <Bloco aberto={operando} titulo="Quanto a sala recebe" resumo={`${pct(p.receita.pct)} do VGV, sobram ${pct(r.unidade.receitaPct * 100)} depois de cancelamento e imposto`}>
        <div className="campos">
          <Campo rotulo="Comissão sobre o VGV" depois="%" max={100} valor={p.receita.pct} onChange={(pct) => set({ receita: { ...p.receita, pct } })} />
          <Campo rotulo="Parte recebida na entrada" depois="%" max={100} valor={p.receita.entradaPct} onChange={(entradaPct) => set({ receita: { ...p.receita, entradaPct } })} />
          <Campo rotulo="Parcelas da entrada" casas={0} min={1} max={60} valor={p.receita.entradaParcelas} onChange={(entradaParcelas) => set({ receita: { ...p.receita, entradaParcelas } })} />
          <Campo rotulo="Parcelas do saldo" casas={0} min={0} max={120} valor={p.receita.saldoParcelas} onChange={(saldoParcelas) => set({ receita: { ...p.receita, saldoParcelas } })} />
          <Campo rotulo="Imposto sobre a receita" depois="%" max={60} valor={p.imposto} onChange={(imposto) => set({ imposto })} dica="16,33% é o Lucro Presumido com ISS de 5%. Confirme com seu contador." />
        </div>
        <Chave rotulo="Cliente que cancela para de gerar comissão" dica="Ligado: a parcela só entra se o contrato estiver ativo. Desligue se o contrato garante a comissão inteira. Esta regra muda muito a resposta." valor={p.receita.sofreCancelamento} onChange={(sofreCancelamento) => set({ receita: { ...p.receita, sofreCancelamento } })} />
      </Bloco>
      <Bloco titulo="Cancelamento" resumo={`${pct(p.cancelamento.em12)} em 12 meses, ${pct(p.cancelamento.em60)} em 60`}>
        {p.cancelamento.curva ? <div className="achado neutro"><p>A curva mês a mês veio do BP importado.</p><button className="botao claro" onClick={() => set({ cancelamento: { em12: p.cancelamento.em12, em60: p.cancelamento.em60 } })}>Usar curva simples</button></div>
          : <div className="campos"><Campo rotulo="Cancelados em 12 meses" depois="%" max={95} valor={p.cancelamento.em12} onChange={(em12) => set({ cancelamento: { em12, em60: Math.max(em12, p.cancelamento.em60) } })} />
            <Campo rotulo="Cancelados em 60 meses" depois="%" max={95} valor={p.cancelamento.em60} onChange={(em60) => set({ cancelamento: { ...p.cancelamento, em60 } })} dica="Troque pelo histórico da sua carteira." /></div>}
      </Bloco>
      {!operando && <>
        <Bloco titulo="Custo para atender e vender" resumo={`${reais(r.custos.porCasal)} por casal e ${pct(p.comissoes.reduce((s, c) => s + c.pct, 0), 2)} de comissão`}>
          <h4>Por casal atendido</h4>
          <Lista itens={p.custosCasal} novo={{ nome: 'Novo custo', valor: 0 }} adicionar="Adicionar custo por casal" onChange={(custosCasal) => set({ custosCasal })} colunas={[{ k: 'valor', rotulo: 'Valor', antes: 'R$' }]} />
          <h4>Comissões da equipe</h4>
          <Lista itens={p.comissoes} novo={{ nome: 'Novo cargo', pct: 0.1, parcelas: 1 }} adicionar="Adicionar comissão" onChange={(comissoes) => set({ comissoes })} colunas={[{ k: 'pct', rotulo: 'Sobre o VGV', depois: '%', casas: 3 }, { k: 'parcelas', rotulo: 'Parcelas', casas: 0, min: 1 }]} />
        </Bloco>
        <Bloco titulo="Equipe fixa" resumo={`${reais(r.custos.salarios + r.custos.encargos)} por mês com encargos`}>
          <Lista itens={p.equipe} novo={{ nome: 'Novo cargo', valor: 2000, qtd: 1, vinculo: 'PJ' }} adicionar="Adicionar cargo" onChange={(equipe) => set({ equipe })}
            colunas={[{ k: 'valor', rotulo: 'Valor por pessoa', antes: 'R$' }, { k: 'qtd', rotulo: 'Pessoas', casas: 0 }, { k: 'vinculo', rotulo: 'Vínculo', opcoes: ['CLT', 'PJ'] }]} />
          <div className="campos"><Campo rotulo="Encargos sobre CLT" depois="%" max={200} valor={p.encargos} onChange={(encargos) => set({ encargos })} /></div>
        </Bloco>
        <Bloco titulo="Custos fixos do mês" resumo={reais(r.custos.outros)}>
          <Lista itens={p.fixos} novo={{ nome: 'Novo custo', valor: 0 }} adicionar="Adicionar custo fixo" onChange={(fixos) => set({ fixos })} colunas={[{ k: 'valor', rotulo: 'Por mês', antes: 'R$' }]} />
          <div className="campos"><Campo rotulo="Meses de custo antes de abrir" casas={0} max={24} valor={p.mesesPre} onChange={(m) => set({ mesesPre: Math.round(m) })} /></div>
        </Bloco>
        <Bloco titulo="Investimento para abrir" resumo={reais(r.investimento)}>
          <Lista itens={p.investimentos} novo={{ nome: 'Novo investimento', valor: 0, parcelas: 1 }} adicionar="Adicionar investimento" onChange={(investimentos) => set({ investimentos })} colunas={[{ k: 'valor', rotulo: 'Valor', antes: 'R$' }, { k: 'parcelas', rotulo: 'Parcelas', casas: 0, min: 1 }]} />
        </Bloco>
      </>}
      <Bloco titulo="Suas metas" resumo={`${pct(p.taxaAnual)} ao ano, retorno em ${p.metaPayback} meses`}>
        <div className="campos">
          <Campo rotulo="Retorno mínimo por ano" depois="%" max={200} valor={p.taxaAnual} onChange={(taxaAnual) => set({ taxaAnual })} dica="Tem de ser maior que a Selic (13,75% em dezembro de 2026), porque uma sala tem mais risco." />
          <Campo rotulo="Dinheiro de volta em até" depois="meses" casas={0} min={1} max={120} valor={p.metaPayback} onChange={(metaPayback) => set({ metaPayback })} />
          <Campo rotulo="Lucro desejado por mês" antes="R$" casas={0} valor={p.lucroDesejado} onChange={(lucroDesejado) => set({ lucroDesejado })} />
          {!operando && <Campo rotulo="Dinheiro que você tem para o projeto" antes="R$" casas={0} valor={p.capitalDisponivel} onChange={(capitalDisponivel) => set({ capitalDisponivel })} dica="Deixe 0 para não avaliar." />}
        </div>
      </Bloco>
      {!operando && <Bloco titulo="Visão do empreendimento" resumo="Parcelas do cliente, devolução e obra">
        <Escolha rotulo="Quem opera a sala" valor={p.empreendimento.sala} opcoes={[['comercializadora', 'Comercializadora'], ['propria', 'O próprio empreendimento']]} onChange={(sala) => set({ empreendimento: { ...p.empreendimento, sala } })} />
        <div className="campos">
          <Campo rotulo="Entrada do cliente" depois="%" max={100} valor={p.cliente.entradaPct} onChange={(entradaPct) => set({ cliente: { ...p.cliente, entradaPct } })} />
          <Campo rotulo="Parcelas da entrada" casas={0} min={1} max={120} valor={p.cliente.entradaParcelas} onChange={(entradaParcelas) => set({ cliente: { ...p.cliente, entradaParcelas } })} />
          <Campo rotulo="Parcelas do saldo" casas={0} min={1} max={240} valor={p.cliente.saldoParcelas} onChange={(saldoParcelas) => set({ cliente: { ...p.cliente, saldoParcelas } })} />
          <Campo rotulo="Inadimplência" depois="%" max={95} valor={p.cliente.inadimplencia} onChange={(inadimplencia) => set({ cliente: { ...p.cliente, inadimplencia } })} />
          <Campo rotulo="Devolvido ao cliente que cancela" depois="%" max={100} valor={p.devolucao.pct} onChange={(pct) => set({ devolucao: { ...p.devolucao, pct } })} dica="Parte do que ele já pagou. A lei limita a retenção; confirme com seu advogado." />
          <Campo rotulo="Parcelas da devolução" casas={0} min={1} max={60} valor={p.devolucao.parcelas} onChange={(parcelas) => set({ devolucao: { ...p.devolucao, parcelas } })} />
          <Campo rotulo="Custo da obra" antes="R$" casas={0} valor={p.empreendimento.custoObra} onChange={(custoObra) => set({ empreendimento: { ...p.empreendimento, custoObra } })} />
          <Campo rotulo="Meses de obra" casas={0} min={1} max={120} valor={p.empreendimento.mesesObra} onChange={(mesesObra) => set({ empreendimento: { ...p.empreendimento, mesesObra } })} />
        </div>
      </Bloco>}
    </div>
  );
}
