# Metodologia

O código das contas fica em `src/motor`, separado das telas e coberto por testes. A versão para o usuário está na tela "Cálculo". Exemplos usam só dados inventados.

## Do público ao caixa

1. Casais = público x IP, ajustados por sazonalidade, ritmo de início e crescimento.
2. Vendas = casais x eficiência. VGV = vendas x ticket. VPG = VGV / casais.
3. Comissão da sala = % do VGV, parte na entrada e saldo parcelado. A primeira parcela entra no mês seguinte.
4. Parcela com cancelamento ligado = parcela x contratos vivos naquele mês. A curva passa pelos percentuais de 12 e 60 meses, ou é a do BP importado.
5. Saídas: imposto sobre o recebido, comissões, custo por casal, folha, encargos só sobre CLT, fixos e investimento.

## Indicadores

- **Resultado por mês:** margem da vida toda das vendas de um mês típico, menos custo fixo. Não é o caixa do mês.
- **Equilíbrio em casais:** custo fixo / (VPG x margem sobre o VGV - custo por casal). Sobra negativa: não há equilíbrio.
- **Folga:** 1 - casais de equilíbrio / casais previstos.
- **Necessidade de caixa:** ponto mais baixo do acumulado.
- **Payback:** primeiro mês em que o acumulado fica positivo e não volta a ficar negativo, incluindo recebimentos depois da última venda.
- **VPL e TIR:** fluxo mensal, pela taxa anual exigida.
- **Chance de dar certo:** sorteio de futuros com semente fixa, variando casais, eficiência, ticket, cancelamento e custos. Sucesso = VPL maior ou igual a zero.

## Veredito

Critérios de prudência escolhidos para este app, não padrões do setor: folga de 20%, chance de 80 em 100, prazo da meta, VPL positivo e caixa disponível com reserva. Falha que inviabiliza, ou dois critérios ruins, resulta em "não".

Sala aberta: investimento passado não entra. Compara em 12 meses, a valor presente, manter, recuperar (com custo e prazo) e fechar (multas e carteira perdida).

## Importação do BP

Lê as abas Premissas, Premissas Vendas e Fluxo Sala de Vendas, refaz a conta com as regras da planilha e compara com o acumulado dela. Depois mostra, uma a uma, as correções: encargo só sobre CLT, comissões que ficaram fora da soma, comissão que para com o cancelamento e imposto. Também detecta quando os meses usam um público diferente do primeiro mês.

## Preço da fração

Preço = (custos por fração vendável) / (1 - soma dos percentuais sobre o preço). Somar percentuais sobre o custo dá um preço menor que o necessário.

## Valores que envelhecem

Revisar ao menos uma vez por ano: Selic e referências de mercado (`src/telas/Metodo.tsx`), imposto padrão de 16,33% (Lucro Presumido com ISS de 5%) e a troca de PIS e Cofins pela CBS em 2027.
