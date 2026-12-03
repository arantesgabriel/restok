# Restok · Compra Refinada

Implementação de `/app` a partir de `2a3bb68` em `feat/restok-mvp`. Foram consultadas as seis páginas de **Restok - Compra Refinada** no workspace Restok pelo MCP local do OpenPencil. As páginas 03, 06 e 07 definiram a composição da Compra, os menus e o seletor. A página de fluxos definiu os diálogos. As fundações e a biblioteca orientaram medidas, controles e estados.

## Capturas comparativas

Cada imagem mostra **OpenPencil à esquerda** e **fixture local à direita**, na largura original. O rótulo no canto superior direito identifica a fixture. As células vazias indicam que o documento consultado não tinha uma prancheta equivalente naquela largura.

| Estado | 320 × 568 | 390 × 844 | 1440 × 900 | 1920 × 1080 |
| --- | --- | --- | --- | --- |
| Compra ativa | [320](capturas/ativa-320.webp) | [390](capturas/ativa-390.webp) | [1440](capturas/ativa-1440.webp) | [1920](capturas/ativa-1920.webp) |
| Sem compra ativa | [320](capturas/vazia-320.webp) | [390](capturas/vazia-390.webp) | [1440](capturas/vazia-1440.webp) | [1920](capturas/vazia-1920.webp) |
| Busca sem resultados | | [390](capturas/busca-390.webp) | [1440](capturas/busca-1440.webp) | |
| Editar item | | [390](capturas/editar-390.webp) | [1440](capturas/editar-1440.webp) | |
| Trocar casa | [320](capturas/casas-320.webp) | [390](capturas/casas-390.webp) | [1440](capturas/casas-1440.webp) | |
| Compra finalizada | | [390](capturas/finalizada-390.webp) | [1440](capturas/finalizada-1440.webp) | |

## Verificação no navegador

O Edge headless carregou a fixture local de `/app` nos cenários `compra-refinada` e `compra-refinada-vazia`. As quatro larguras passaram sem overflow horizontal e sem exceções JavaScript. No mobile, a última linha scrollada ficou acima da barra de ações. A simulação da redução de `visualViewport` manteve a ação primária do editor acima da área do teclado. [Medições](capturas/verificacao.json)

Foram exercitados a organização por categoria, a busca sem resultado e a restauração de foco ao limpar, a troca e o retorno entre casas fictícias, a edição de item com Mais detalhes, a criação por Enter, a edição da meta e do nome, a inclusão com preço zero, o cancelamento e a confirmação da exclusão e da finalização e o acesso ao histórico. A verificação de teclado cobriu foco inicial, Tab e Shift+Tab dentro do diálogo, Escape com retorno ao acionador e setas no menu desktop. O back-end da fixture é simulado.

## Testes do repositório

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Passou |
| `npm run lint` | 72 erros em cinco arquivos CommonJS de `docs/client-agent-qa`, presentes em `2a3bb68`. O ESLint passou nos arquivos TS e TSX alterados. |
| `npm test` | O Vitest descobre `docs/client-agent-qa/bootstrap.test.cjs`, escrito para `node:test`, e o acusa como arquivo sem suíte do Vitest. |
| `npm test -- --exclude docs/client-agent-qa/bootstrap.test.cjs --maxWorkers=2` | 257 testes passaram em 44 arquivos. |
| `node --test docs/client-agent-qa/bootstrap.test.cjs` | Os dois testes do bootstrap passaram no runner do Node. |

## Diferenças para revisão

- A fundação informa que o OpenPencil usa Inter. A implementação mantém a Manrope local do Restok, conforme o pedido de reaproveitar o sistema visual do projeto.
- Algumas pranchetas da página de fluxos mostram uma barra superior desktop e posicionam o estado sem compra no topo atrás dos diálogos. A implementação usa a composição da página 03 também atrás dos diálogos, com apenas a sidebar no desktop e o estado vazio centralizado.
- O ícone de atualizações aparece conforme o estado real de sincronização. A compra da fixture está conectada, por isso o indicador não aparece nas capturas.
- A edição mantém a escolha explícita de situação quando há preço informado. Preço zero continua conhecido e preço ausente continua distinto. O total considera somente itens comprados com preço. A finalização permite pendências e a criação de outra compra mantém a confirmação de encerramento da compra ativa.

## Arquivos alterados

- Entrada e estrutura da Compra em `components/restok-app.tsx`, `components/app/app-shell.tsx` e `components/app/app-shell.module.css`.
- Testes de ordenação e persistência de preço em `components/restok-app.category-sort.test.tsx` e `components/restok-app.money.test.tsx`.
- Seletor em `components/app/purchase-house-switcher.tsx` e `components/app/purchase-house-switcher.module.css`.
- Lista e resumo em `components/shopping/shopping-view.tsx`, `shopping-view.test.tsx`, `shopping-toolbar.tsx`, `shopping-presentation.test.tsx`, `purchase-context.tsx`, `budget-summary.tsx`, `shopping.module.css`, `shopping-controls.module.css` e `status-toggle.tsx`.
- Diálogos em `components/shopping/add-item-sheet.tsx`, `item-editor-sheet.tsx`, `new-purchase-sheet.tsx`, `budget-editor-sheet.tsx`, `confirm-finish-sheet.tsx`, `complete-sheet.tsx` e `purchase-sheets.module.css`.
- Edição de nome em `components/auth/profile-editor-sheet.tsx` e `auth.module.css`.
- Controles em `components/ui/action-menu.tsx`, `search-field.tsx`, `empty-state.tsx`, `sheet.tsx`, `controls.module.css`, `numeric-fields.module.css` e `overlay.module.css`.
- Dados de verificação em `tests/e2e/data-fixture.ts` e comparações em `docs/compra-refinada/capturas`.
