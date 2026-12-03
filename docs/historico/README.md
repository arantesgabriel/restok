# Histórico de compras

O documento **Restok - Histórico**, no workspace Restok do OpenPencil Cloud, é a referência visual. As capturas mostram os componentes reais de `/app` com dados fictícios.

| Estado | Desktop 1440 × 900 | Mobile 390 × 844 |
| --- | --- | --- |
| Extrato | [Desktop](evidencias/1440-extrato.png) | [Mobile](evidencias/390-extrato.png) |
| Seletor aberto | [Desktop](evidencias/1440-seletor.png) | [Mobile](evidencias/390-seletor.png) |
| Selecionar mês e ano | [Desktop](evidencias/1440-mes-e-ano.png) | [Mobile](evidencias/390-mes-e-ano.png) |
| Período vazio | [Desktop](evidencias/1440-periodo-vazio.png) | [Mobile](evidencias/390-periodo-vazio.png) |
| Primeiro uso | [Desktop](evidencias/1440-primeiro-uso.png) | [Mobile](evidencias/390-primeiro-uso.png) |
| Detalhe com itens mistos | [Desktop](evidencias/1440-detalhe.png) | [Mobile](evidencias/390-detalhe.png) |

Adaptação do extrato e do detalhe conferida também em [320 px](evidencias/320-extrato.png), [768 px](evidencias/768-extrato.png) e [1920 px](evidencias/1920-extrato.png). A verificação em Chromium usou 28 de outubro de 2026 como data de referência e conferiu os cinco períodos, Aplicar e Cancelar, Escape, restauração de foco, totais, contagens e o último item acima da navegação.

## Regras de período

Os limites seguem o calendário local do navegador, assim como o agrupamento por mês. Cada compra usa a data de conclusão e, na ausência dela, a data de início. O limite inicial inclui a meia-noite do primeiro dia. O limite superior é exclusivo.

- **Últimos 30 dias** inclui hoje e os 29 dias anteriores.
- **Últimos 3 meses** começa no dia correspondente de três meses atrás e termina no fim de hoje. Se o mês inicial for mais curto, começa no último dia daquele mês.
- **Ano atual** e **Selecionar mês e ano** abrangem o ano e o mês completos, respectivamente.

O filtro é compartilhado pela lista, pelo total registrado e pela contagem. Ao voltar do detalhe, o extrato mantém o período e devolve o foco à compra aberta.

## Diferenças para revisão

- A fonte e as cores são as do Restok. As capturas mostram dados sintéticos e incluem um item com preço zero para tornar verificável a distinção de “Sem preço informado”.
- O detalhe segue as colunas e exceções das pranchetas. A comparação histórica por unidade da tela anterior saiu da apresentação. O cálculo do total continua somando os subtotais dos itens comprados com preço informado, inclusive zero.
