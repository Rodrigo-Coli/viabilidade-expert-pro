import type { Fracao, Itinerante, MesReal, Operacao, Premissas, Projeto } from './tipos';

// Todos os números deste arquivo são exemplos inventados. O repositório é público:
// nunca colocar aqui dado de empreendimento real.

/** "Hoje" sempre no horário de Brasília. */
export const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
export const mesAtual = () => hoje().slice(0, 7);
export const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function premissasVazias(): Premissas {
  return {
    inicio: mesAtual(), horizonte: 36,
    canais: [{ nome: 'Público do ponto', publico: 12000, ip: 3 }],
    sazonalidade: [120, 100, 90, 90, 90, 90, 125, 90, 95, 105, 95, 110],
    rampa: [50, 75, 90], crescimentoAnual: 0,
    eficiencia: 14, ticket: 62000, capacidade: 0,
    custosCasal: [{ nome: 'Brinde', valor: 90 }, { nome: 'Comida e bebida', valor: 25 }],
    receita: { pct: 14, entradaPct: 40, entradaParcelas: 1, saldoParcelas: 10, sofreCancelamento: true },
    imposto: 16.33,
    comissoes: [
      { nome: 'Promotor', pct: 0.7, parcelas: 1 }, { nome: 'Consultor', pct: 1, parcelas: 4 },
      { nome: 'Fechador', pct: 1, parcelas: 4 }, { nome: 'Gerência e liderança', pct: 0.4, parcelas: 2 },
    ],
    equipe: [
      { nome: 'Promotores e consultores', valor: 2000, qtd: 14, vinculo: 'PJ' },
      { nome: 'Recepção e administrativo', valor: 2400, qtd: 2, vinculo: 'CLT' },
      { nome: 'Líder de promoção', valor: 6000, qtd: 1, vinculo: 'PJ' },
      { nome: 'Gerente de sala', valor: 10000, qtd: 1, vinculo: 'PJ' },
    ],
    encargos: 80,
    fixos: [
      { nome: 'Aluguel, água e luz', valor: 25000 }, { nome: 'Transporte', valor: 5000 }, { nome: 'Limpeza', valor: 1500 },
      { nome: 'Mídia', valor: 3000 }, { nome: 'Sistemas e internet', valor: 1500 }, { nome: 'Despesas administrativas', valor: 2000 },
    ],
    mesesPre: 1,
    investimentos: [
      { nome: 'Tecnologia', valor: 20000, parcelas: 2 }, { nome: 'Marketing de abertura', valor: 30000, parcelas: 2 },
      { nome: 'Obra e montagem', valor: 150000, parcelas: 3 },
    ],
    cancelamento: { em12: 35, em60: 50 },
    cliente: { entradaPct: 12, entradaParcelas: 6, saldoParcelas: 54, inadimplencia: 8 },
    devolucao: { pct: 50, parcelas: 10 },
    empreendimento: { sala: 'comercializadora', custoObra: 0, mesesObra: 24 },
    taxaAnual: 20, metaPayback: 18, lucroDesejado: 30000, capitalDisponivel: 0,
  };
}

export function operacaoVazia(): Operacao {
  return { meses: [], custoFechamento: 0, carteiraReceber: 0, perdaCarteira: 0, plano: { eficiencia: 15, casais: 0, corteFixo: 10, custo: 0, meses: 3 } };
}
export const itineranteVazio = (): Itinerante => ({
  diasVenda: 10, diasMontagem: 4, casaisDia: 14, eficiencia: 11, ticket: 60000, receitaPct: 14, cancelamento: 25, imposto: 16.33, comissaoPct: 3.1,
  pessoas: 20, pessoasMontagem: 4, diariaPessoa: 0, refeicaoDia: 80, pessoasQuarto: 2, quartoDia: 260, custoCasal: 130,
  custos: [{ nome: 'Aluguel do espaço', valor: 14000 }, { nome: 'Móveis e adesivos', valor: 12000 }, { nome: 'Transporte e combustível', valor: 7000 }],
});
export const fracaoVazia = (): Fracao => ({
  custoApto: 450000, aptos: 60, fracoes: 26, vendavel: 95,
  custosUnicos: [{ nome: 'Projeto e registro', valor: 400000 }, { nome: 'Afiliação ao intercâmbio', valor: 120000 }, { nome: 'Estande e maquete', valor: 180000 }],
  custoContrato: 700, salaMes: 0, vendasMes: 40, comercialPct: 18, impostoPct: 4, perdaPct: 12, antecipacaoPct: 6, lucroPct: 20, precoMercado: 55000,
});

export function mesesExemplo(): MesReal[] {
  const casais = [310, 295, 280, 288, 270, 262], vendas = [36, 33, 30, 31, 28, 26];
  const [a, m] = mesAtual().split('-').map(Number);
  return casais.map((c, i) => {
    const t = a * 12 + m - 1 - (6 - i);
    const vgv = vendas[i] * 57000;
    return { mes: `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`, casais: c, vendas: vendas[i], vgv, atendimento: c * 120, folha: 52000, fixos: 43000, comissoes: Math.round(vgv * 0.025) };
  });
}

export function criar(tipo: Projeto['tipo'], nome: string): Projeto {
  const base = { id: novoId(), nome, atualizado: new Date().toISOString() };
  if (tipo === 'nova') return { ...base, tipo, p: premissasVazias() };
  if (tipo === 'operando') return { ...base, tipo, p: { ...premissasVazias(), investimentos: [], mesesPre: 0, rampa: [], horizonte: 12 }, op: operacaoVazia() };
  if (tipo === 'itinerante') return { ...base, tipo, it: itineranteVazio() };
  return { ...base, tipo, fr: fracaoVazia() };
}
export function exemplos(): Projeto[] {
  const nova = criar('nova', 'Exemplo: sala na serra');
  const op = criar('operando', 'Exemplo: sala que caiu de venda');
  if (op.tipo === 'operando') op.op = { ...op.op, meses: mesesExemplo(), custoFechamento: 90000, carteiraReceber: 380000, perdaCarteira: 10, plano: { ...op.op.plano, custo: 25000 } };
  return [nova, op].map((x) => ({ ...x, exemplo: true }) as Projeto);
}
