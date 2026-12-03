# Restok · QA do preview

A missão manual usa a interface publicada, uma conta fictícia dedicada e uma única casa fictícia já preparada no Supabase restok-dev. A fonte do vínculo da build é o deployment da Vercel ou o cabeçalho de commit servido pela publicação.

| Cenário | Criticidade | Expectativa |
| --- | --- | --- |
| RST-AUTH | Crítico | O bootstrap autentica por email e senha e a sessão continua ativa após reload. |
| RST-CASA | Crítico | A casa fictícia aprovada é a única casa disponível e está ativa após reload. |
| RST-NAV | Crítico | A partir de /app, observar Compra, Casa e produtos e Histórico. Identificar dados fictícios ou estados vazios e registrar carregamento ou erro. |

Começar em /app. Repetir uma amostra de navegação em 390 × 844 após verificar a referência desktop em 1440 × 900. A missão permite somente observação. Realtime fica bloqueado pelo proxy e não integra a cobertura. Quantidades e totais esperados dependem de contrato da fixture. Quando a expectativa estiver em aberto, registrar como inconclusiva.

Não abrir telas de administração, convites ou dados de conta. Não registrar nomes, emails, IDs, URLs privadas ou screenshots. Pare se a sessão mudar de casa, apresentar dados reais ou pedir nova autenticação.

