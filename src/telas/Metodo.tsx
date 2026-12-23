const F = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
export function Metodo() {
  return (
    <main className="pagina estreita texto">
      <h1>Como o app calcula</h1>
      <p className="lide">A base é o BP: público, IP, eficiência, ticket, comissão parcelada e custos mês a mês. O app corrige o que faltava e acrescenta risco e decisão.</p>
      <h2>A conta do mês</h2>
      <ol><li>Público vezes IP dá os casais atendidos.</li><li>Casais vezes eficiência dá as vendas. Vendas vezes ticket dá o VGV.</li><li>A sala recebe uma comissão sobre o VGV, em parcelas, a partir do mês seguinte.</li><li>Saem imposto, comissão da equipe, brinde, comida, folha, encargos e custos fixos.</li></ol>
      <h2>Resultado do mês e caixa são diferentes</h2>
      <p>O <b>resultado por mês</b> conta tudo que a venda de um mês vai render ao longo da vida dela, já sem os cancelados. O <b>caixa</b> mostra quando o dinheiro entra. Uma sala boa pode ficar meses sem caixa, e uma sala ruim pode parecer boa enquanto recebe vendas antigas.</p>
      <h2>Quando empata</h2>
      <p>Cada casal deixa uma sobra: VPG vezes a margem da comissão, menos o custo de atender. O custo fixo dividido por essa sobra é o número de casais para empatar. Se a sobra é negativa, nenhum movimento resolve.</p>
      <h2>Quando vale abrir</h2>
      <ul><li><b>Vale abrir:</b> dá o retorno exigido, tem 20% de folga ou mais, o dinheiro volta dentro da meta, dá certo em 80 de cada 100 futuros e o dinheiro disponível cobre o caixa com reserva.</li><li><b>Vale, com condições:</b> dá retorno, com algum ponto fraco.</li><li><b>Não abra assim:</b> não dá o retorno exigido, não devolve o investimento, ou tem dois pontos ruins.</li></ul>
      <p>Os limites de 20% e 80 em 100 são critérios de prudência deste app, não uma regra do mercado.</p>
      <h2>Quando manter, recuperar ou fechar</h2>
      <p>O que já foi investido não entra, porque não volta com nenhuma das escolhas. O app compara, em 12 meses e em dinheiro de hoje: seguir igual, aplicar o plano de recuperação, ou fechar pagando multas e perdendo parte da carteira. A recuperação vem sempre com prazo e número a atingir.</p>
      <h2>Dinheiro de hoje</h2>
      <p>Receber R$ 100 daqui a um ano vale menos que receber agora. O valor do projeto (VPL) desconta cada mês pelo retorno mínimo que você exige. VPL positivo quer dizer que o projeto rende mais que isso.</p>
      <h2>Referências de mercado</h2>
      <p>Pesquisa feita em dezembro de 2026. Use para se situar e troque pelos seus números sempre que tiver.</p>
      <ul>
        <li>O estudo da Caio Calfat de 2026 aponta 224 empreendimentos e VGV potencial de R$ 100,5 bilhões, com 34% de estoque disponível. <F href="https://turismocompartilhado.com.br/multipropriedade-atinge-r-1005/">Turismo Compartilhado</F></li>
        <li>Há projetos específicos com 70% de cancelamento, segundo a imprensa do setor. Não é média nacional. <F href="https://revistahoteis.com.br/multipropriedade-continua-em-ritmo-acelerado-de-crescimento/">Revista Hotéis</F></li>
        <li>Um fundo do setor registrou R$ 80 milhões de distratos para R$ 251 milhões vendidos no primeiro trimestre de 2026. <F href="https://brfiis.com.br/fundos/TGAR11/documentos/1345919-release-31-03-2026">TGAR11</F></li>
        <li>A lei limita a retenção no distrato a 25% do valor pago, ou até 50% com patrimônio de afetação, e a Justiça ainda discute os 50%. <F href="https://www2.camara.leg.br/legin/fed/lei/2018/lei-13786-27-dezembro-2018-787542-publicacaooriginal-157118-pl.html">Lei 13.786</F></li>
        <li>A Selic está em 13,75% ao ano desde a reunião de 9 de dezembro de 2026. <F href="https://www.suno.com.br/noticias/copom-mantem-selic-dezembro-2026/">Suno</F></li>
        <li>PIS e Cofins dão lugar à CBS em 2027. Reveja o campo de imposto com seu contador.</li>
      </ul>
      <p>Não encontramos média pública confiável de eficiência ou de custo comercial das salas brasileiras. Os valores iniciais do app são exemplos inventados.</p>
      <h2>O que o app não faz</h2>
      <p>Ele não verifica se o público existe nem se a equipe entrega a eficiência digitada. Resposta boa depende de premissa boa: use histórico, teste o ponto antes de assinar e refaça o estudo todo mês.</p>
    </main>
  );
}
