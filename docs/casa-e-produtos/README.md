# Casa e produtos

Referência visual no OpenPencil Cloud, workspace Restok, documento **Restok - Casa e produtos**, página **Casa e produtos** (`813168887:23299`). As capturas mostram os componentes de `/app` com dados da fixture local.

| Estado | Desktop 1440 × 900 | Mobile 390 × 844 |
| --- | --- | --- |
| Catálogo | [Desktop](evidencias/1440-catalogo.png) | [Mobile](evidencias/390-catalogo.png) |
| Categorias | [Desktop](evidencias/1440-categorias.png) | [Mobile](evidencias/390-categorias.png) |
| Organizar produtos | [Desktop](evidencias/1440-organizar.png) | [Mobile](evidencias/390-organizar.png) |
| Catálogo vazio | [Desktop](evidencias/1440-catalogo-vazio.png) | [Mobile](evidencias/390-catalogo-vazio.png) |
| Busca sem resultados | [Desktop](evidencias/1440-busca-vazia.png) | [Mobile](evidencias/390-busca-vazia.png) |
| Novo produto | [Desktop](evidencias/1440-novo.png) | [Mobile](evidencias/390-novo.png) |
| Editar produto | [Desktop](evidencias/1440-edicao.png) | [Mobile](evidencias/390-edicao.png) |
| Seleção alterada | [Desktop](evidencias/1440-selecao.png) | [Mobile](evidencias/390-selecao.png) |
| Seleção desfeita | [Desktop](evidencias/1440-desfazer.png) | [Mobile](evidencias/390-desfazer.png) |

Adaptação conferida também em [320 px](evidencias/320-catalogo.png), [768 px](evidencias/768-catalogo.png) e [1920 px](evidencias/1920-catalogo.png). A verificação em Chromium cobriu criação, edição, filtro por categoria, agrupamento, busca vazia, seleção pelo teclado, Desfazer, falha de gravação simulada, foco, fechamento por Escape e rolagem até a última linha no mobile.

## Diferenças para revisão

- A interface usa a fonte Manrope e as cores do sistema do Restok. O trilho desligado tem contraste maior que na prancheta.
- Os filtros refletem as categorias dos produtos cadastrados. Uma casa sem produtos exibe apenas **Todos**. A fixture acrescenta um item de Higiene para exercitar esse filtro.
- A ordenação A–Z/Z–A segue disponível no cabeçalho de cada categoria. O contorno nas capturas de busca e seleção mostra o foco de teclado.
- O aviso de sincronização depende do estado da conexão. A fixture está conectada nas capturas de referência da implementação.
