# Instruções do repositório

1. **Os guarda-corpos mecânicos valem mais que este texto.** `npm run lint` (ESLint e Stylelint), `npm run typecheck`, `npm run dup` e `npm run test:unit` precisam passar. Não contorne uma regra: corrija o código ou crie o componente que falta no design system. Nunca adicione exceção à linha de base (`eslint-suppressions.json`, comentários `stylelint-disable ... baseline`, `threshold` do `.jscpd.json`) para a CI passar; ela só pode diminuir. Veja [docs/design-system.md](docs/design-system.md).
2. **Reutilize antes de criar.** Antes de criar um componente, hook ou utilitário:
   1. Leia `docs/design-system.md` e procure em `src/design-system` e `src/features` (nome, propósito e usos parecidos).
   2. Se algo igual ou similar existir, use-o ou estenda-o por props ou variantes.
   3. Só crie um novo se nenhum existente puder ser adaptado com uma mudança pequena. Na descrição do PR, registre o que foi procurado e por que não serviu (o template de PR tem a seção).
   4. **Regra de três, antecipada:** ao escrever a segunda ocorrência de um padrão de interface (layout de página, link de ação, aviso, lista, painel flutuante, escuta de conectividade), extraia para o design system ou para `src/lib` no mesmo PR, se couber numa mudança pequena. Se não couber, registre a tarefa no plano de manutenção em vez de copiar.
3. **Componente reutilizável nasce no design system.** Vai em `src/design-system/components/<Nome>/`, com tipos, variantes por props, todos os estados (hover, foco, desabilitado, carregando), suporte aos temas, entrada no catálogo (`/dev/design`) e testes, incluindo uma verificação de acessibilidade com axe. O teste `components.contract.test.ts` falha se faltar índice, teste, catálogo ou axe. Um componente de uso único vive na feature e compõe peças do design system.
4. **Harmonia visual antes de tudo.** Todo componente novo precisa parecer da mesma família: mesma escala de espaçamento, mesmos raios, mesma tipografia (Newsreader para o texto de leitura e títulos editoriais, Inter para a interface), transições suaves e discretas, acento terracota. O âmbar é só para grifos e decoração, nunca para texto. Confira nos temas Dia e Noite antes de entregar. O `npm run lint:css` bloqueia, fora do design system, cores e unidades literais e as propriedades que definem a identidade de um componente (foco, raio, sombra, tipografia, alvo de toque, largura de página).
5. **Acessibilidade é requisito.** Contraste mínimo WCAG AA, alvos de toque de pelo menos 44 px, foco visível, rótulo em todo ícone, e respeito a `prefers-reduced-motion`.
6. **Testes acompanham o código.** Unitários para lógica pura (sync, CFI, lematização, parsing); de componente para o design system (render, variantes, interação, a11y); de integração onde camadas se cruzam (sync com Supabase local, políticas RLS, entrada por código); e2e para os fluxos críticos de cada sprint. Corrigiu um bug? Escreva o teste de regressão.
7. **Segurança de dados.** Toda tabela nova nasce com RLS ligada e testes de política (membro lê, não membro não, autor edita só o que é seu). Nunca coloque `service_role` no cliente.
8. **Local-first.** Telas de leitura leem do IndexedDB; nenhuma ação de ler, grifar ou comentar pode ser bloqueada pela rede. Preferências (tema, tamanho, fonte) e posição de leitura são gravadas na hora e nunca se perdem; a sessão de login só termina quando a pessoa sai.
9. **Mudanças pequenas e dentro do escopo.** Um PR por tarefa, dentro da sprint ativa. Sem refatorações não pedidas. Nova dependência só com justificativa de tamanho, licença e manutenção.
10. **Contratos documentados.** Mudou schema, tokens ou API? Atualize este documento no mesmo PR.
11. **Textos de interface em pt-BR**, num arquivo de mensagens único (sem strings soltas nos componentes). Código e comentários em inglês. Esta é uma proposta; ajuste se preferir outro padrão.

**Regra 12: mobile first**

- Toda tela e componente nasce para celular em pé, com largura mínima de 320 px e referência de design de 390 × 844 px. Telas maiores ganham ajustes com media queries `min-width`, nunca o contrário.
- Em tablet e desktop não há layout novo: o conteúdo fica numa coluna centralizada de largura máxima, e as `Sheet` mantêm a largura dessa coluna (proposta).
- Barras e sheets respeitam a área segura do iPhone com `env(safe-area-inset-*)`; o app usa `viewport-fit=cover` e `dvh` no lugar de `vh`.
- Campos de texto dentro de sheets (nota, resposta, código) não podem ficar cobertos pelo teclado virtual; use `visualViewport` e teste isso.
- Celular deitado precisa funcionar sem quebrar o leitor; as barras podem encolher.
- Nenhuma ação depende de hover. Alvos de toque de pelo menos 44 px e ações principais ao alcance do polegar, na metade inferior da tela.

**Checklist antes de abrir um PR**

- [ ] Procurei componentes e utilitários existentes e registrei o resultado
- [ ] `npm run lint`, `npm run typecheck`, `npm run dup` e `npm run test:unit` passam, sem exceção nova na linha de base
- [ ] Nenhum valor visual literal fora dos tokens
- [ ] Testado nos temas Dia e Noite e com texto grande; mudança visual intencional atualiza as capturas de `e2e/visual.spec.ts` (veja `docs/design-system.md`)
- [ ] Testes novos e antigos passam; lint e typecheck limpos
- [ ] Tabelas novas têm RLS e testes de política
- [ ] Este documento reflete qualquer contrato alterado

* [ ] Conferi a tela em 320 px, em celular deitado e em tela grande, com a área segura e o teclado virtual


## Preferência de entrega do Gian

Abra um PR para cada tarefa. Quando os checks de testes unitários, integração e
lint estiverem verdes no PR, o merge e o avanço para a próxima sprint estão
autorizados, sem nova confirmação. A CI também exige typecheck e os demais testes
automáticos aplicáveis. Registre separadamente a aceitação em aparelho real e
qualquer dependência pendente que bloqueie uma tarefa posterior.

## Versão do app

- O número de versão (`MAIOR.MENOR.CORREÇÃO`) fica em `version` no
  `package.json` e aparece só na página da conta ("Versão X.Y.Z"), lido por
  `src/lib/version.ts`. O identificador de build do diagnóstico é outra coisa.
- Todo PR que vai para a `main` sobe a versão com
  `npm version <minor|patch> --no-git-tag-version`: funcionalidade nova é
  `minor` (zera a correção), correção e ajuste são `patch`. Se a `main`
  andou e o `package.json` conflitou, mescle a `main` e suba a partir da
  versão dela.
- Depois de cada merge na `main`, quem mergeou informa ao Gian a versão que
  entrou no ar.

## Contratos da experiência de leitura

- A seleção do leitor mantém alças nas duas extremidades depois do toque
  prolongado. Arrastar uma alça ou usar as setas com ela em foco ajusta o trecho
  por palavra. A ação Definir aparece para qualquer seleção: o trecho vira um
  termo (minúsculas, espaços colapsados, sem pontuação nas pontas) e é procurado
  inteiro no dicionário, que tem entradas com espaço ("de vez em quando"). Sem
  entrada, ou com texto que não pode ser verbete (vírgulas, mais de 100
  caracteres), o painel diz "Nenhuma definição encontrada." sem consultar a rede.
  Não há busca palavra a palavra nem tradução.
  Em livros em português, o painel tem, numa barra embaixo (`TabBar`, altura fixa do
  painel), as abas **Definição** (o dicionário do app,
  sempre a primeira a abrir) e **Michaelis**, que mostra o site deles num iframe
  (`WebFrame` com `tint`, recolorido por `--frame-filter`/`--frame-blend` de cada
  tema). Nada é enviado ao Michaelis antes de tocar na aba. Ela envia a forma base
  que o dicionário resolveu ("casas" → "casa"), não aparece em livros em inglês nem
  para texto que não pode ser verbete, e sem internet avisa em vez de carregar. O
  app não enxerga o conteúdo do iframe; há sempre o link **Abrir no site**.
  A aba **Sinônimos** (só livros em português) lê `public/wordnet/pt.json`
  (OpenWordNet-PT, CC BY-SA 3.0, com crédito em **Créditos e licenças**), que entra no
  precache do app e por isso funciona sem internet. Mostra a forma base, um grupo por
  sentido (3 primeiro, depois **Ver mais sentidos**); tocar numa palavra a consulta na
  aba Definição. O arquivo é gerado à mão por `scripts/wordnet/build.mjs` e versionado.
  A aba **Imagens** (todos os livros) mostra a busca do Bing num iframe, com busca
  segura no modo estrito e sem `tint` (fotos não são recoloridas), e o link **Abrir no
  Google** (o Google não permite iframe). O Bing às vezes responde vazio e o app
  não enxerga isso, então há um botão discreto **Recarregar imagens**, que pede o
  endereço usado pelas abas do próprio Bing. **Ver imagens**, no menu da seleção, abre o
  painel direto nela; sem internet o item fica desativado. O texto selecionado só vai
  ao Bing quando a pessoa pede as imagens.
  Editar grifo: um lápis (só nos seus grifos), no painel do grifo e na lista de
  grifos, abre o editor direto, sem menu; é nele que fica **Apagar grifo**.
- Gestos de página (`src/features/reader/page-gestures.ts`): toque de até 250 ms
  decide pela zona (30% esquerda volta, 40% centro mostra/esconde as barras, 30%
  direita avança); entre 250 ms e 500 ms nada acontece; segurar 500 ms sem mover
  seleciona a palavra e abre as alças, e soltar depois disso nunca vira página.
  Arrastar vira página, mas arrastos que começam nos 24 px das bordas ficam para
  o gesto de voltar do sistema. Toques em sequência rápida são páginas
  independentes. Se o navegador não enviar `click` após um toque rápido (iOS), o
  próprio toque aplica a zona depois de 350 ms.
- Selecionar tem prioridade sobre virar a página: enquanto há seleção em andamento
  (`selectingText` em `word-press.ts`: segurando para selecionar, arrastando uma
  alça ou com a seleção do app aberta e não vazia), nenhum gesto vira a página:
  nem arrastar (o paginador consulta `renderer.pageGesturesBlocked` a cada toque),
  nem as zonas de toque, nem o avanço automático da seleção. A regra lê o próprio
  capítulo, não o estado do menu, que atrasa. Para sair da seleção: tocar no
  texto (fecha a seleção do app e não vira a página), o X do menu ou Escape; os
  botões de página da barra de baixo funcionam sempre. A seleção por arrasto do
  mouse no desktop não é do app e não bloqueia nada. `e2e/reader-selection-priority.spec.ts`
  cobre todos os caminhos de saída: página que não vira com seleção aberta e que
  volta a virar logo depois.
- Seleção por toque prolongado (`src/features/reader/word-press.ts`): o dedo
  seleciona a palavra sob ele ou, entre palavras e linhas, a mais próxima até
  22 px (`wordNearPoint`; o teste estrito só acerta ~53% da área do parágrafo). O
  iOS manda `mousedown`, `mouseup` e `click` ~40 ms depois de uma pressão longa,
  e o efeito padrão deles apaga a seleção recém-criada; por isso, nos 800 ms
  seguintes a uma pressão `hold`, `mousedown` e `mouseup` recebem
  `preventDefault`. O log registra `selection-state` (logo após soltar, +300 ms e
  +1,2 s), as mudanças de recolhida/expandida da seleção e cada `mouse-guard`,
  sem texto. No Android, o Chrome cancela o toque (`touchcancel`, `pointercancel`)
  ~100 ms depois de uma pressão longa que selecionou texto; esse cancelamento
  encerra o `hold` como o `touchend` (a seleção fica) e, nos 800 ms seguintes,
  `contextmenu` e `dragstart` recebem `preventDefault`. Um cancelamento antes
  dos 500 ms só reinicia a pressão. **O trecho selecionado pelo app nunca é uma seleção real do
  navegador** (`src/features/reader/app-selection.ts`): no iPhone uma seleção real faz
  o iOS desenhar alças, lupa e o menu Copiar/Pesquisar/Traduzir por cima do app, e o
  grifo fica impossível. O `Range` fica guardado no app e é pintado com a CSS Custom
  Highlight API (`::highlight(reader-selection)`); `getSelection()` fica vazio.
  `selectedRange` lê o trecho do app ou, onde não há, a seleção real (arrasto do mouse
  no desktop); `rangeText` junta parágrafos com quebra de linha como a seleção real.
  Sem a API (iOS antes do 17.2) o app volta à seleção real. Os e2e leem o trecho por
  `e2e/support/selection.ts`; `getSelection()` não serve mais para isso. `e2e/reader-selection.spec.ts` cobre o iOS no
  WebKit e o cancelamento do Android no Chromium.
- Reações (`reactions`, `src/features/comments`): no próprio grifo (no topo do
  painel dele, depois da nota, se houver) e abaixo de cada resposta. Cada linha
  aponta para um dos dois (`annotation_id` ou `comment_id`, nunca ambos). Um chip por emoji com a contagem; o seu fica em terracota; tocar reage ou
  tira a reação; segurar 500 ms mostra quem reagiu (sem hover); o "+" abre a faixa
  de escolha. A lista oferecida é `reactionEmojis` em `reactions.ts`, **o único
  lugar a editar para oferecer mais emojis**: o banco só confere que o valor é um
  texto curto e sem espaços, então ampliar a lista não exige migration, e reações
  já gravadas com um emoji que saiu da lista continuam aparecendo. Cada reação é
  uma linha por (grifo ou resposta, pessoa, emoji) com `id` derivado desses três
  (`reactionId` no app, `private.reaction_id` no banco; um teste de integração
  confere que os dois concordam); remover marca `deleted_at` e reagir de novo
  restaura a mesma linha. Reagir grava no aparelho e sincroniza depois, como os
  comentários.
- Exclusão de livros: só o organizador exclui, em **Organizar livros** > **Excluir
  livro**, com confirmação. É uma exclusão lógica: `books.deleted_at` esconde o
  livro da estante (a política `books_read` filtra `deleted_at is null`) e o
  arquivo e a capa saem do Storage (`deleteBook`, que chama a RPC `delete_book`
  e depois `storage.remove`). A linha fica, porque grifos, comentários e
  progresso apontam para ela com `on delete cascade` e uma exclusão física os
  apagaria para o grupo inteiro. Publicar o mesmo EPUB de novo restaura o livro
  com tudo o que estava ligado a ele. Se o livro atual for excluído, o primeiro
  da estante passa a ser o atual. Cada aparelho libera a cópia local de livros
  que saíram da estante quando a abre online (`pruneLocalBooks`). Não apague
  `storage.objects` por SQL: o Supabase bloqueia, use a API de Storage.
- Layout do leitor: o texto ocupa quase toda a tela (margens de 28 px em cima
  e embaixo e 5% nas laterais, definidas em `useReaderView.ts`). As barras de
  cima e de baixo aparecem **sobre** o texto quando os controles são abertos e
  não reservam espaço. Com os controles fechados, só resta uma linha discreta
  na margem de baixo: à esquerda, um botão com as páginas restantes do capítulo
  ("7 páginas restantes", "Última página do capítulo"); tocar nele alterna para
  "Página X de Y" (páginas de texto do capítulo atual, `chapterPages` em
  `src/lib/reader/page-status.ts`) e a escolha fica neste aparelho (`localStorage`
  `reader-page-status`); o capítulo ao centro e, à direita, sempre a porcentagem
  do livro. Só o botão da esquerda recebe toques. Sem páginas (capítulo em rolagem), o botão não aparece. Um botão invisível (focável, para teclado e leitor de tela) mostra
  e esconde os controles; para quem toca, valem as zonas da página. As barras
  fecham sozinhas 3 s depois do último toque nelas (`useAutoDismiss`,
  `src/lib/use-auto-dismiss.ts`); não contam enquanto um painel (sumário,
  Aparência) está aberto, nem com o foco de teclado em um controle delas, e
  recomeçam a contar quando o painel fecha. A barra "Grifo salvo / Desfazer"
  também sai sozinha, em 5 s, salvo se estiver ocupada, com erro ou com foco de
  teclado. O menu da seleção, o painel de comentários e os painéis grandes
  (sumário, Aparência, lista de grifos, dicionário, editar grifo) não fecham
  sozinhos. Na primeira
  interação o leitor pede tela cheia (`src/lib/fullscreen.ts`) e a deixa ao
  sair. O painel Aparência tem o botão **Tela cheia** (Ligada por padrão) que
  desliga essa entrada automática e lembra a escolha neste aparelho
  (`localStorage` `reader-fullscreen`); ao ligar, entra na hora. O botão só
  existe onde há a Fullscreen API: o iPhone não tem, e o app instalado já abre
  sem barras do navegador.
- Tela sempre acesa (`src/lib/wake-lock.ts`): enquanto o leitor está aberto ele
  segura um Screen Wake Lock (`navigator.wakeLock.request("screen")`). O painel
  Aparência tem o botão **Tela sempre acesa** (Ligada por padrão), que lembra a
  escolha neste aparelho (`localStorage` `reader-keep-awake`) e só existe onde há
  a API. O navegador solta o bloqueio quando a página fica oculta e pode recusá-lo
  (economia de bateria); o app pede de novo ao voltar à página, ao tocar e ao
  focar a janela. No iPhone a API existe desde o iOS 16.4 e no app instalado
  desde o iOS 18.4. Não há plano B com vídeo escondido (gasta bateria).
- Registro de gestos (`src/lib/gesture-log.ts`): o leitor e o paginador gravam no
  `localStorage` (`e-reader-gesture-log`, até 400 eventos) só tipo de evento,
  coordenadas, tempos e decisões, nunca texto nem posição do livro. A página de
  **Diagnóstico** tem **Copiar diagnóstico**, que junta o estado do app (versão,
  conexão, service worker, falhas), o aparelho e esse registro, com a linha
  `release:` (o número de versão do app, como na conta; `app:` e `version:` são o
  identificador de build), para investigar
  problemas de toque em aparelho real sem ferramentas de desenvolvedor.
  O apagar grifo também deixa rastro (só flags, nunca texto nem ids):
  `annotation-open`, `annotation-edit-open`, `annotation-save` (início e fim,
  com `deleted` e `ok`), `store-save-failed` (nome do erro), `annotation-draw`
  (quantos grifos foram apagados da tela e se algum apagamento falhou) e
  `annotation-draw-stalled` (o desenho dos grifos ficou preso por mais de 3 s).
  As páginas externas do dicionário (Michaelis, imagens) deixam
  `web-frame-open`, `web-frame-load` (um por página carregada no quadro, também
  ao tocar dentro dele; tempo, tamanho e se o painel está aberto) e
  `web-frame-close` (total de cargas), sem o texto nem o endereço. O app não lê
  o conteúdo do quadro, então não sabe se a resposta veio vazia.
- Capítulo do EPUB: o iframe usa `sandbox="allow-same-origin allow-scripts"`
  porque o WebKit (iOS) não executa os ouvintes que o app registra num documento
  cujo frame não pode rodar scripts, o que desativava todo toque no texto. Por
  isso o carregador (`src/vendor/foliate/epub.js`) deixa o conteúdo inerte:
  remove `script`, `iframe`, `object`, `embed`, `base` e `meta[http-equiv]`,
  remove atributos `on*` e URLs `javascript:`, e injeta a CSP
  `default-src 'none'`. O e2e confere que um `onerror` do EPUB nunca executa.
  Não afrouxe nenhuma dessas camadas sem rever as outras.
- Nome do PWA instalado: `Margins` (`messages.appName`), usado no `name` e no
  `short_name` do manifest e em `apple-mobile-web-app-title`. O restante do app
  (título das páginas, logo, textos) continua Shared Margins.
- Instalação do PWA (`src/lib/install`, `src/features/install`): no navegador do
  celular, a primeira abertura da estante logada mostra, uma vez por aparelho
  (`localStorage` `install-hint-seen`), um painel com como instalar. No Android
  com `beforeinstallprompt` há o botão **Instalar** (o evento é guardado desde o
  layout, porque dispara uma vez só); sem o evento, passos pelo menu do
  navegador. No iPhone não existe API: passos Compartilhar > Adicionar à Tela de
  Início. Navegadores embutidos (Instagram, WhatsApp) pedem para abrir no Safari
  ou no Chrome. Nada aparece com o app já instalado (`display-mode` ou
  `navigator.standalone`) nem no desktop. A conta tem a linha **Instalar o app**,
  que leva a `/instalar` (rota pública). O painel fica na estante online, não na
  offline.
- O tema do aplicativo usa `html[data-theme]` e a chave `app-theme` no
  `localStorage`. Sem escolha, segue o sistema.
- Temas do leitor (`user_preferences.theme`): `day` (Dia), `sunset` (Pôr do
  Sol), `night` (Noite), `midnight` (Meia-Noite, preto puro com texto amarelado
  suave) e `custom` (Personalizado). Não existe mais o tema automático: quem o
  usava é convertido uma vez para Dia ou Noite, conforme o sistema, e o antigo
  Sépia (um `custom` com cores fixas) virou `sunset`. O banco ainda aceita
  `auto` só para cópias antigas do app. O `data-theme` da seção do leitor define
  os tokens de cor de **todo** o leitor (capítulo, barras e painéis); no
  `custom`, só `--color-bg` e `--color-ink` são gravados e o restante deriva
  deles. Enquanto o leitor está aberto, o fundo do `html` e o `theme-color`
  seguem a cor do leitor.
- Convites compartilhados usam `/?invite=CODIGO`. A home envia
  `POST /auth/invite` na mesma origem com JSON `{ code }`. O endpoint usa a
  sessão do leitor, devolve `401` para iniciar o fluxo de login da home e
  responde com `{ path }` após uma tentativa autenticada de ingresso. Os
  callbacks OAuth também usam a RPC `join_group` e o cookie de convite
  pendente. Links antigos por `/convite?codigo=CODIGO` continuam válidos.
- Atualização do app (`src/features/diagnostics/UpdateNotice.tsx`): o service worker
  novo espera (`skipWaiting` desligado). O app o aplica sozinho em momento seguro:
  ao abrir e ao voltar para o app, e só se `isSafeToUpdate` (`src/lib/update-safety.ts`)
  for verdadeiro (sem painel `dialog` aberto, sem campo de texto focado, sem seleção).
  Posição e preferências já ficam gravadas, então recarregar na leitura não perde nada.
  O botão **Atualizar agora** continua como plano B nas telas fora do leitor. Enquanto o
  livro abre, o leitor mostra "Abrindo o livro…" e, após 8 s, um botão para tentar de novo.
