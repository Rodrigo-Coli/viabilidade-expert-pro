// Percentuais são guardados como a pessoa digita: 13 significa 13%.

export interface Canal { nome: string; publico: number; ip: number }
export interface Cargo { nome: string; valor: number; qtd: number; vinculo: 'CLT' | 'PJ'; encargoNoBP?: boolean }
export interface ComissaoEquipe { nome: string; pct: number; parcelas: number; foraDoBP?: boolean }
export interface Item { nome: string; valor: number }
export interface Investimento { nome: string; valor: number; parcelas: number }

export interface Premissas {
  inicio: string; // AAAA-MM, primeiro mês de venda
  horizonte: number; // meses de venda
  canais: Canal[];
  sazonalidade: number[]; // 12 fatores, janeiro a dezembro, 100 = mês normal
  rampa: number[]; // % do movimento normal nos primeiros meses
  crescimentoAnual: number;
  /** Variação mês a mês trazida de um BP importado (média 1). Substitui sazonalidade, rampa e crescimento. */
  forma?: { casais: number[]; eficiencia: number[]; ticket: number[] };
  eficiencia: number;
  ticket: number;
  capacidade: number; // casais por mês que a equipe consegue atender; 0 = não informado
  custosCasal: Item[];
  receita: {
    pct: number; entradaPct: number; entradaParcelas: number; saldoParcelas: number;
    sofreCancelamento: boolean;
  };
  imposto: number;
  comissoes: ComissaoEquipe[];
  equipe: Cargo[];
  encargos: number;
  fixos: Item[];
  mesesPre: number; // meses de custo fixo antes de vender
  investimentos: Investimento[];
  cancelamento: { em12: number; em60: number; curva?: number[] }; // curva: % cancelado em cada mês de vida
  cliente: { entradaPct: number; entradaParcelas: number; saldoParcelas: number; inadimplencia: number };
  devolucao: { pct: number; parcelas: number };
  empreendimento: { sala: 'propria' | 'comercializadora'; custoObra: number; mesesObra: number };
  taxaAnual: number;
  metaPayback: number;
  lucroDesejado: number; // por mês
  capitalDisponivel: number; // 0 = não informado
  modoBP?: boolean; // reproduz as regras da planilha original, só para conferência
}

export interface MesReal {
  mes: string; casais: number; vendas: number; vgv: number;
  atendimento: number; folha: number; fixos: number; comissoes: number;
}
export interface Operacao {
  meses: MesReal[];
  custoFechamento: number;
  carteiraReceber: number;
  perdaCarteira: number; // % da carteira que se perde ao fechar
  plano: { eficiencia: number; casais: number; corteFixo: number; custo: number; meses: number };
}

export interface Itinerante {
  diasVenda: number; diasMontagem: number; casaisDia: number; eficiencia: number; ticket: number;
  receitaPct: number; cancelamento: number; imposto: number; comissaoPct: number;
  pessoas: number; pessoasMontagem: number; diariaPessoa: number; refeicaoDia: number;
  pessoasQuarto: number; quartoDia: number; custoCasal: number; custos: Item[];
}
export interface Fracao {
  custoApto: number; aptos: number; fracoes: number; vendavel: number;
  custosUnicos: Item[]; custoContrato: number; salaMes: number; vendasMes: number;
  comercialPct: number; impostoPct: number; perdaPct: number; antecipacaoPct: number; lucroPct: number;
  precoMercado: number;
}

interface Base { id: string; nome: string; exemplo?: boolean; atualizado: string }
export type Projeto =
  | (Base & { tipo: 'nova'; p: Premissas; origemBP?: { arquivo: string; acumulado: number } })
  | (Base & { tipo: 'operando'; p: Premissas; op: Operacao })
  | (Base & { tipo: 'itinerante'; it: Itinerante })
  | (Base & { tipo: 'fracao'; fr: Fracao });
export type ProjetoSala = Extract<Projeto, { p: Premissas }>;
