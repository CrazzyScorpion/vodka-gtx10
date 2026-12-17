# Launcher do VODKA para GTX 10 — desenho

**Data:** 17/12/2026 · **Repositório:** github.com/CrazzyScorpion/vodka-gtx10 · **Branch:** `gtx10-launcher` (a partir de `gtx10`, `aae0a7d`)

## Intenção

Hoje, quem tem uma GTX 10 baixa `vodka-gtx10-win64.zip`, extrai e roda `start-gtx10.cmd`. É uma janela de console que pergunta a pasta do jogo, baixa os componentes e abre o jogo. Funciona, mas é um console em inglês, não mostra progresso, não compila os shaders antes de abrir o jogo (a primeira abertura fica uns 20 minutos parada na tela inicial) e não se atualiza.

A meta é um launcher gráfico, baixado nos Releases do fork. Ele leva a pessoa do zero até o jogo aberto, num passo a passo:

1. verificar o PC;
2. escolher a pasta do jogo;
3. instalar o motor;
4. baixar os componentes;
5. aplicar os ajustes testados;
6. compilar os shaders;
7. jogar.

Depois disso, ele vira o launcher do dia a dia.

## Objetivos

- **Um arquivo só para começar.** A pessoa baixa `VODKA-GTX10.exe` nos Releases e abre. Todo o resto vem pelo launcher.
- **Passo a passo linear.** Uma tela por passo, com barra de etapas no topo. O botão **Próximo** só libera quando o passo está certo. Dá para voltar. Se o launcher fechar no meio, ele retoma do passo pendente.
- **Tudo verificado.** O motor e os componentes só são instalados depois de conferido o SHA-256 fixado no código ou no `SHA256SUMS.txt` do release.
- **Shaders compilados antes do jogo,** com progresso (X de Y), tempo estimado e cancelamento. Se for cancelado, o próximo início continua de onde parou.
- **Depois do assistente,** a tela normal tem:
  - Jogar;
  - Ajustes;
  - Logs;
  - Atualizar;
  - Reparar instalação;
  - Gerar relatório.
- **Idioma:** português do Brasil e inglês, escolhido pelo idioma do Windows. O launcher já traz o mecanismo de tradução.

## Fora do escopo

- Mudanças no motor. O `vodka.exe` é o mesmo código do `v0.5.5-gtx10.1`. A correção dos interiores escuros e o trabalho de fundo desligado não entram: são de outra árvore e ainda estão em teste.
- DLSS, geração de quadros do DLSS, Streamline e MFG-Unlocker. Não rodam em GTX, porque precisam de núcleos tensor. O Reflex funciona pelo driver e não precisa de download.
- Placas AMD e Intel, e Linux.
- Instalador MSI ou assinatura de código. O exe sai sem assinatura, e o README explica o aviso do SmartScreen.

## O que seria um fracasso, mesmo funcionando

- Baixar, incluir ou apontar para arquivos do jogo. O launcher só lê a pasta que a pessoa escolhe.
- Mexer numa instalação do VODKA oficial. O launcher usa identificador, pasta de configuração e pasta de instalação próprios.
- Buscar atualização no repositório ou no mirror do skuza. Só `CrazzyScorpion/vodka-gtx10`.
- Pedir administrador para o fluxo básico. Só correções opcionais do PC podem pedir, como hoje.
- A compilação pelo launcher gerar um cache que o jogo não reaproveita, e o jogo traduzir tudo de novo na primeira abertura.

## Restrições

- GPL-3.0: o código do launcher vai para o branch público junto com o release.
- O motor procura os componentes ao lado do `vodka.exe`:
  - `D3D12\D3D12Core.dll`;
  - `fsr\`;
  - `SDL3.dll`;
  - `xess\` para o XeSS.

  A pasta do jogo precisa ter `MicrosoftGame.config` da versão Xbox Series, não a de PC.
- A pasta de instalação precisa poder ser gravada e não pode ter `[` nem `]` no caminho. Não pode ser a pasta do jogo nem ficar dentro dela. Essas regras vêm do `start-gtx10.ps1`.
- O motor precisa do Visual C++ 2015–2022 x64.
- O jogo é aberto como Series S. O perfil Series X estourou a memória de uma placa de 8 GB.

## Abordagens consideradas

| | Abordagem | Custo e risco |
|---|---|---|
| **A (escolhida)** | **Edição GTX do launcher Tauri que já existe** (`launcher/`), com um assistente novo na frente e as partes de RTX removidas ou escondidas | Reaproveita downloads verificados, atualizador, compilação de shaders, PC Setup, ajustes, teclas e tradução. O risco é carregar código de RTX que confunda: ele precisa ser cortado com cuidado. |
| B | Launcher novo e pequeno, só com o assistente | Mais limpo, mas reescreve download, atualizador, processo e logs, que já estão testados. |
| C | Melhorar o `start-gtx10.ps1` com perguntas no console | Barato, mas continua sendo console, sem progresso real nem atualização. É o que existe hoje. |

A abordagem A foi aceita pelo usuário em 17/12/2026, junto com o desenho do assistente.

## Como fica

### Release

O release `v0.5.5-gtx10.2` sai no fork com três arquivos:

- `VODKA-GTX10.exe`: o launcher num arquivo só. A pessoa baixa só ele.
- `vodka-gtx10-win64.zip`: o motor. Contém `vodka.exe`, `shader-replace\`, licenças, READMEs, `start-gtx10.cmd` e `scripts\`, e também o `VODKA-GTX10.exe`, para quem prefere o zip.
- `SHA256SUMS.txt`.

### Instalação

O assistente pergunta a pasta de instalação. O padrão é `%LOCALAPPDATA%\VODKA-GTX10`. Nessa pasta, o launcher:

1. baixa e extrai o motor;
2. se copia para lá;
3. cria um atalho na Área de Trabalho e no Menu Iniciar.

Daí em diante, a pasta base do launcher é essa. Saves (`data\`), cache e logs ficam dentro dela, como no `start-gtx10.ps1`.

### Assistente

| Passo | O que acontece | Libera quando |
|---|---|---|
| 1. PC | Detecta a placa:<br>• GTX 10, GT 1030, TITAN X/Xp e Quadro P: ok.<br>• GTX 16: aviso "não testada".<br>• RTX: recomenda o VODKA oficial, mas permite seguir.<br>• GTX 900 ou anterior, AMD e Intel: bloqueia.<br>Confere também:<br>• driver;<br>• VRAM e RAM;<br>• espaço livre: motor, componentes e cache de cerca de 2 GB, valor a medir;<br>• AVX2;<br>• Visual C++, com link oficial se faltar.<br>Em PC com duas placas, grava a preferência de alto desempenho para o `vodka.exe`. | Nenhum item bloqueante |
| 2. Jogo | A pessoa escolhe a pasta. O launcher:<br>• lê o `MicrosoftGame.config` (lista de executáveis, `Scarlett`, recusa o de PC, `TitleId`), como o `start-gtx10.ps1`;<br>• mostra o executável e o ID encontrados;<br>• recusa a pasta se ela for o local de instalação ou estiver dentro dele. | Jogo válido |
| 3. Motor | Escolhe a pasta de instalação e baixa `vodka-gtx10-win64.zip` do release mais recente, com SHA-256 do `SHA256SUMS.txt`. Barra de download. Se já houver motor verificado, pula. | Motor instalado |
| 4. Componentes | D3D12 Agility 1.620.2, SDL3, FSR e XeSS, com tamanho e licença de cada um. Os quatro são obrigatórios: o XeSS é o upscaler padrão. | Os quatro instalados |
| 5. Ajustes | Escreve uma única vez o `settings.ini` do `start-gtx10.ps1` (texturas um nível abaixo, sombras e reflexos baixos, 60 FPS), mas com **XeSS em qualidade como upscaler e geração de quadros 2× por padrão**, a pedido do usuário em 17/12/2026. O gerador fica no FSR, o único medido nesta placa. Se o FSR não gerar quadros sobre o XeSS, passa para o XeSS FG; a Tarefa 1 do plano verifica. Nunca sobrescreve um arquivo que já existe. Mostra os ajustes principais para mudar ali mesmo: resolução, upscaler (FSR ou XeSS), modo e geração de quadros. | Sempre |
| 6. Shaders | Roda `vodka.exe prepare-shaders <jogo>`, sem `--pipelines` (ver "Medido na GTX 1080" abaixo), com as mesmas pastas do Jogar. Mostra:<br>• progresso;<br>• tempo estimado;<br>• aviso de que o PC fica ocupado.<br>Tem botão Cancelar. Grava a versão do driver e do motor usados. | Compilação concluída, ou "Pular" com o aviso de que a primeira abertura vai demorar |
| 7. Jogar | Resumo do que foi instalado e botão **Jogar**, que abre como Series S, na resolução escolhida, com `-skipToIIS`. | — |

### Tela normal, depois do assistente

- **Jogar.**
- **Ajustes:** os ajustes do jogo que fazem sentido em GTX, as teclas e as pastas.
- **Logs:** mostra o `play.log` e o anterior.
- **PC Setup:** só as verificações úteis em GTX.
- **Sobre.**
- **Atualizar:** procura um release novo no fork, com SHA-256 verificado.
- **Reparar instalação:** confere de novo os hashes do motor e dos componentes e baixa o que estiver errado.
- **Gerar relatório:** um zip com `play.log`, `play-previous.log`, log do launcher, placa, driver, Windows e versão. O nome do usuário é trocado por `%USERNAME%` nos caminhos.
- **Aviso de driver novo:** se o driver mudou desde a última compilação, avisa que a próxima abertura recompila e oferece compilar já.
- **Backup dos saves:** cópia de `data\` com data no nome, antes de atualizar ou reparar.

## Decisões tomadas pelo Claude

Ficam registradas para o usuário conferir:

1. Ponto de partida: `gtx10` do fork, não o branch local `pascal-fallback`.
2. O motor do release `.2` é o mesmo código do `.1`.
3. Pasta padrão `%LOCALAPPDATA%\VODKA-GTX10`, com cópia do launcher para lá e atalhos.
4. Identificador Tauri próprio (`io.github.crazzyscorpion.vodka-gtx10`) e nome de produto "VODKA GTX 10".
5. Versão no formato `0.5.5-gtx10.N`, com comparação numérica do sufixo no atualizador. Hoje `gtx10.10` ficaria abaixo de `gtx10.2`.
6. Fora do assistente:
   - Modo de Desenvolvedor: o motor deste código não tem a opção de trabalho de fundo desligado;
   - os 83 shaders de compute experimentais;
   - os ajustes de janelas de malha, que o motor `.1` já fixa por padrão.
7. Gerador de quadros padrão: FSR, sobre o upscaler XeSS. O usuário pediu 2× sem dizer o gerador, e o FSR 2× é o que já rodou na GTX 1080.
8. PT-BR e inglês completos. Os outros idiomas que o launcher já tem caem no inglês nas frases novas.

## Para quem for construir

### Medido na GTX 1080 em 17/12/2026 (Tarefa 1 do plano)

Motor do `v0.5.5-gtx10.1`, CPU de 12 threads, 31 GB de RAM.

- `prepare-shaders <jogo>`, só tradução: **5 min 18 s**. Traduziu 25.753 de 29.079 shaders; os 3.326 restantes foram pulados. O cache ficou com 798 MB em `shaders\`.
- `prepare-shaders <jogo> --pipelines`: 3.136 de 29.079 em 14 minutos, a 150–290 por minuto. A projeção é de 2 a 3 horas, por isso o passo 6 não usa `--pipelines`.
- O jogo aberto com o cache só de tradução reaproveitou tudo: nenhuma tradução em massa no log. Em 31 s ele criou 60.619 pipelines e chegou à tela inicial com entrada liberada. O cache ganhou 646 MB em `pipelines\` e 117 MB em `images\`. Ressalva: o cache de shaders do driver da NVIDIA, fora da pasta, já estava quente por jogos anteriores nesta máquina. Num PC novo, a primeira tela inicial ainda compila esses pipelines no driver, e esse tempo não foi medido.
- `data\` ficou com 2 MB.
- O log mostra o XeSS como upscaler (1280x720 para 1920x1080, escala 1,5×) e "FSR frame generation: on … (2x)". Por isso o gerador continua FSR. A geração de quadros só roda com o mundo na tela, e o teste parou na tela inicial: ver quadros gerados fica para o teste de ponta a ponta (Tarefa 14).

### Ponta a ponta na GTX 1080 em 17/12/2026 (Tarefa 14 do plano)

O `VODKA-GTX10.exe` do pacote (`dist\gtx10`), copiado sozinho para uma pasta `Downloads` de teste, com `VODKA_GTX10_LOCAL_RELEASE` apontando para o release local. Windows em português, então o assistente abriu em pt-BR. As duas escolhas de pasta (o jogo real e a instalação em `scratchpad\e2e\Instalação GTX`, com acento e espaço) vieram de um `launcher-config.json` semeado, porque os diálogos nativos de pasta não podem ser controlados pela automação.

- **Este PC:** tudo verde (GTX 1080, 7,9 GB de vídeo, driver 582.78, 31,8 GB de RAM, AVX2, Visual C++ instalado).
- **Motor:** instalou a partir do zip local, com o SHA-256 conferido, e reabriu a partir de `Instalação GTX\VODKA-GTX10.exe`. Os atalhos "VODKA GTX 10" apareceram na Área de Trabalho e no menu Iniciar, apontando para o caminho com acento (apagados depois).
- **Componentes:** "Baixar todos" baixou dos fabricantes e verificou Agility SDK, SDL3, FSR e XeSS.
- **Configurações:** gravou o `settings.ini` novo com `upscaler = xess`, `upscaler_mode = quality`, `frame_generation = 2x` e `frame_generator = fsr`.
- **Shaders:** cerca de 5 minutos, como na Tarefa 1: 25.753 traduzidos e 3.326 pulados; o cache ficou com 858 MB. O carimbo foi salvo com o driver 582.78.
- **Jogar:** sem tradução em massa. Em 34 s o jogo criou 60.619 pipelines e chegou à tela inicial a 60 FPS. O log mostra o XeSS (1280x720 para 1920x1080) e "FSR frame generation: on … (2x)". O botão Parar fechou o jogo.
- **Reabrir pelo exe baixado:** ele abriu a instalação existente, já na tela normal, sem reinstalar.
- **Manutenção:** "Gerar um relatório" criou o zip na Área de Trabalho com 55 marcas `%USERPROFILE%` e nenhum `C:\Users\<nome>`. "Reparar a instalação" terminou com o aviso de sucesso e criou `backups\data-20261217-165353\7952987A`. Com `wizard.shaders.driver` trocado para 581.57, a tela normal mostrou o aviso do driver com o botão "Compilar agora".
- **Ainda sem prova visual:** quadros gerados pelo FSR em cima do XeSS. A tela inicial não chama o upscaler, então o FSR não gera quadros nela (as apresentações ficaram em 16,7 ms, com limite de 60). No código, o despacho do XeSS entrega profundidade e vetores de movimento à geração de quadros (`dlss.rs`, `dlssfg::dispatched`), como o do FSR. A confirmação fica para a primeira partida no mundo, com o F9 mostrando a taxa de quadros.

### Ainda em aberto

- Decidir quais ajustes do jogo e verificações do PC Setup ficam visíveis em GTX. Critério: esconder o que não roda nesta placa (DLSS e RT) e manter o resto.
- O README em cinco idiomas ganha uma seção curta: "Baixe `VODKA-GTX10.exe` e abra". O caminho pelo `start-gtx10.cmd` continua documentado.
