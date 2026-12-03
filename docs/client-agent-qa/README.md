# Client Agent QA do Restok

O cadastro instalado em D:\Gabriel\ClientAgentQA\projects\restok usa o escopo manual smoke. O preview informado está registrado como candidato, sem a parte privada do link. O vínculo ao commit e o isolamento do backend ainda precisam ser confirmados.

## Preparar o ambiente

1. No projeto Restok da Vercel, consulte Deployments e use o endereço fixo mostrado no deployment. Registre o SHA completo e a referência do painel que associa aquele SHA à URL. No caso de URL estável, a publicação precisa servir o cabeçalho **x-restok-commit** com o SHA completo tanto na raiz quanto em /login. O launcher confere o cabeçalho em torno da missão e interrompe a execução se houver divergência.
2. Confirme que o deployment é Preview e que a configuração efetiva de NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY pertence ao projeto **restok-dev**, com hostname gweynnnjcqafkhpynmrx.supabase.co. Se for necessário ajustar a Vercel, restrinja as variáveis à branch de QA no ambiente Preview. Variáveis atualizadas só valem para novas publicações. [Ambientes e variáveis na Vercel](https://vercel.com/docs/environment-variables)
3. Confirme que a autenticação, o envio de email e demais integrações apontam para recursos de teste. Use uma conta fictícia dedicada com apenas uma casa fictícia já ativa, perfil já criado e categorias padrão preenchidas. Se a interface exigir onboarding ou tenta popular dados, o smoke deve bloquear. O login permitido é por email e senha.
4. Copie build.example.json para build.json e baseline.example.json para baseline.json na pasta D:\Gabriel\ClientAgentQA\projects\restok. Inclua na baseline somente origens HTTPS aprovadas de Preview, com barra final, o nome da casa fictícia, a identificação do aprovador e a referência da evidência de isolamento. Use enabled igual a true após a aprovação e false para revogá-la. Na build, preencha deployment, commit, identity e evidence com as informações da publicação. Use immutable-vercel apenas para URLs fixas verificadas no painel da Vercel.
5. Em access, use unprotected para acesso público ou vercel-share para preview protegido por link de compartilhamento. O link compartilhado na conversa deve ser substituído por um novo, provisionado somente no terminal.

Para outro build, faça um novo build.json a partir da publicação real. O mesmo registro de baseline pode ser reutilizado enquanto o isolamento, as integrações, a conta e a casa permanecerem aprovados. Uma nova origem precisa ser acrescentada explicitamente à lista do ambiente. Uma URL estável, se servir o commit verificável, permite trocar de build mantendo a origem.

## Provisionar localmente

Abra PowerShell 7 como a conta Windows que possui o Docker Desktop e o volume Codex dedicado. Os prompts criam arquivos DPAPI com ACL restrita em D:\Gabriel\ClientAgentQA-restok-private.

~~~powershell
Set-Location D:\Gabriel\ClientAgentQA
.\projects\restok\provision.ps1 -Kind Accounts
.\projects\restok\provision.ps1 -Kind PreviewShare
~~~

Execute PreviewShare apenas para preview protegido. O bootstrap troca o link por cookies efêmeros sem seguir o redirect que acompanha o link. A conta e o link ficam fora das montagens do agente. O navegador recebe somente os cookies da sessão do preview, em um volume temporário. O Supabase de teste aceita pelo proxy somente leituras indispensáveis e o POST de autenticação durante o bootstrap. Os dois RPCs de leitura de membros são autorizados pelos caminhos exatos. Realtime fica fora da missão.

## Comandos

~~~powershell
Set-Location D:\Gabriel\ClientAgentQA
$build = 'D:\Gabriel\ClientAgentQA\projects\restok\build.json'
$baseline = 'D:\Gabriel\ClientAgentQA\projects\restok\baseline.json'
.\qa.ps1 audit-readiness restok smoke -RunContext $build -AttestationFile $baseline
.\qa.ps1 audit restok smoke -RunContext $build -AttestationFile $baseline -AccountsFile 'D:\Gabriel\ClientAgentQA-restok-private\accounts.dpapi'
~~~

A prontidão valida a documentação local sem iniciar Docker ou abrir cofres. Antes da auditoria, confirme que o engine Linux do Docker está disponível e que a sessão dedicada do Codex está autenticada. Use qa.ps1 login conforme o guia do framework se a sessão expirar. O launcher usa o lock de autenticação compartilhado com Loti. Execute por PowerShell 7, inclusive via pwsh -NoProfile -File, com caminhos absolutos quando estiver fora do diretório do framework.

Os relatórios são gravados em D:\Gabriel\ClientAgentQA\reports\restok\<execução>. Uma conclusão válida inclui summary.md, bugs.md, coverage.json, execution.json, isolation.json e o contexto da build. Revise os artefatos antes de compartilhar. Para validar novamente o relatório, use qa.ps1 report-check restok -Report <diretório> com os mesmos argumentos de contexto e baseline. O smoke jamais recomenda promoção. Bloqueios, erro ou interrupção durante o launcher devem ser examinados antes de uma nova execução manual.

Em qa_auth_volume_busy, aguarde a execução que possui o lock. Em falha de identidade, obtenha novamente a evidência da build ou aguarde a próxima publicação. Após uma interrupção abrupta do Docker, inspecione somente os recursos caqa da execução interrompida e remova os que comprovadamente ficaram órfãos. O launcher remove o container, o volume efêmero e as redes em encerramento normal. As sondas sintéticas deste pacote não substituem uma missão autenticada.


## Missão Compra

Com o mesmo build, baseline e cofre do smoke, use o escopo compra-ui:

~~~powershell
.\qa.ps1 audit-readiness restok compra-ui -RunContext $build -AttestationFile $baseline
.\qa.ps1 audit restok compra-ui -RunContext $build -AttestationFile $baseline -AccountsFile 'D:\Gabriel\ClientAgentQA-restok-private\accounts.dpapi'
~~~

A missão usa 1440 × 900 e 390 × 844. O relatório valida a presença da captura inicial de cada viewport. A captura adicional é reservada para uma interação local de leitura, como foco de teclado visível. O agente exporta somente PNGs com nomes permitidos e o diretório dos relatórios permanece montado para leitura. Revise as imagens antes de repassá-las ao agente de prototipagem.

## Missão dos demais menus

A missão menus-ui usa o mesmo Preview, baseline e conta fictícia do smoke. Ela avalia Casa e produtos, Histórico, Casas e pessoas e o menu de perfil em desktop e mobile por snapshots. Os modais podem ser abertos e fechados sem salvar. Qualquer estado que exija dados indisponíveis fica registrado como lacuna.

```powershell
.\qa.ps1 audit-readiness restok menus-ui -RunContext $build -AttestationFile $baseline
.\qa.ps1 audit restok menus-ui -RunContext $build -AttestationFile $baseline -AccountsFile 'D:\Gabriel\ClientAgentQA-restok-private\accounts.dpapi'
```
