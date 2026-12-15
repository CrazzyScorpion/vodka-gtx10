# VODKA para GTX 10 (Pascal)

[English](README.md) · **Português** · [Español](README.es.md) · [Русский](README.ru.md) · [简体中文](README.zh-CN.md)

O VODKA é um fork para Windows x64 do `larp`, uma camada de compatibilidade para Xbox Series. **Este fork faz o VODKA rodar em placas NVIDIA GeForce GTX 10 (Pascal).** Elas não têm três recursos de que a camada precisa: mesh shaders, baricêntricas nos shaders e ray tracing inline (DXR 1.1). O fork é o VODKA v0.5.5 mais as alternativas para a GTX 10 descritas abaixo.

**Este repositório não contém arquivos, código ou recursos do jogo, nem saves, caches ou binários de SDKs proprietários.** Você usa a sua própria cópia do título de Xbox Series. O projeto não tem ligação com o desenvolvedor nem com a distribuidora do jogo.

**Situação: testado em um PC só** (GTX 1080 8 GB, driver 582.78, Core i5-12400F, 32 GB de RAM, Windows 11, perfil Series S). Ali ele foi jogado por horas. As outras GTX 10 devem seguir o mesmo caminho, mas ninguém testou ainda. Relatos são bem-vindos em Issues.

---

## O que esperar numa GTX 1080

| | Medido no PC de teste |
|---|---|
| Quadros por segundo, cenas leves | cerca de 24–30 FPS |
| Quadros por segundo, cenas pesadas | cerca de 16–25 FPS |
| Primeira abertura (cache de shaders vazio) | cerca de 20 minutos, uma vez |
| Aberturas seguintes | de 12 segundos a cerca de um minuto |

São quadros realmente renderizados: perfil Series S, saída em 1920×1080, FSR em modo desempenho. A geração de quadros do FSR (2×) dobra os quadros exibidos e custa cerca de 4 ms por quadro real.

- **Os efeitos de ray tracing ficam desligados.** Todo raio erra, então não há sombras nem oclusão por ray tracing. As passadas continuam rodando e escrevem um resultado definido.
- **Memória de vídeo:** o Series S usou cerca de 6,5–6,7 GB da placa de 8 GB. A própria alternativa ocupa cerca de 900 MB disso.
- **RAM:** o processo usou cerca de 20 GB. Um arquivo de paginação grande ajuda (o PC Setup do VODKA pede um limite de confirmação de pelo menos 36 GB).

## Início rápido

### 1. O que você precisa

- Uma placa GTX 10. Foi testada uma de 8 GB; placas com menos memória não foram testadas.
- Windows 10 ou 11, 64 bits (só o Windows 11 foi testado), e o [Microsoft Visual C++ 2015–2022 x64](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist).
- [Rust](https://rustup.rs/) e o Visual Studio Build Tools com a carga de trabalho **C++ x64** e o **Windows SDK**. O SDK traz o `dxc.exe`, que compila os shaders de substituição. A versão do Rust está fixada em `rust-toolchain.toml` e o rustup a instala sozinho.
- [Git](https://git-scm.com/).

Ainda não há download pronto: você mesmo compila, e isso leva poucos minutos.

### 2. Compilar

```powershell
git clone -b gtx10 https://github.com/CrazzyScorpion/vodka-gtx10
cd vodka-gtx10
cargo build --release --locked -p larp
```

Isso gera `target\release\vodka.exe` e os shaders de substituição em `target\shader-replace\`. Eles incluem `target\shader-replace\no-rt\`, as passadas de sombra sem ray tracing de que uma GTX 10 precisa.

### 3. Montar uma pasta para jogar

Escolha uma pasta gravável **fora** da pasta do jogo e fora do código-fonte:

```powershell
$play = 'F:\vodka-gtx10'
New-Item -ItemType Directory -Force $play | Out-Null
Copy-Item target\release\vodka.exe $play
Copy-Item -Recurse target\shader-replace $play
.\scripts\get-runtimes.ps1 -Destination $play -Components D3D12,FSR,SDL3
```

O `get-runtimes.ps1` baixa o runtime do Direct3D 12 Agility SDK (obrigatório), o FidelityFX FSR (escala e geração de quadros) e o SDL3 (controles DualShock e DualSense), e confere os hashes SHA-256. DLSS, Streamline e MFG-Unlocker precisam de uma placa RTX, então deixe-os de fora.

### 4. Rodar

```powershell
cd F:\vodka-gtx10
$env:LARP_FSR_PATH   = Join-Path $PWD.Path 'fsr'
$env:LARP_RESOLUTION = '1920x1080'
Start-Process .\vodka.exe -NoNewWindow -Wait `
  -ArgumentList 'run', '"F:\Games\Xbox Series Title\game_scarlett_master.exe"', '--execute', '--console', 'series-s', '--', '-skipToIIS' `
  -RedirectStandardOutput play.log -RedirectStandardError play-errors.log
```

- Troque o caminho do jogo pelo seu.
- `--console series-s` é obrigatório nessas placas, porque o padrão é o Series X, que estourou a memória da placa de 8 GB nos testes.
- Tire o `-skipToIIS` se quiser ver o vídeo de abertura.
- Os saves e o cache de shaders ficam em `%LOCALAPPDATA%\larp\`. Use `LARP_DATA_DIR` e `LARP_CACHE_DIR` para outras pastas.

**A primeira abertura compila shaders por cerca de 20 minutos.** Não está travado. As aberturas seguintes levam segundos.

No jogo, **F10** abre as configurações gráficas e **F9** mostra os quadros por segundo. Nos testes foram usadas estas configurações:

- Escala FSR em modo desempenho, com a geração de quadros do FSR (2×) se você gostar.
- Iluminação global em **média**: em *baixa* apareceram manchas escuras piscando na GTX 1080.
- Detalhe de texturas um nível abaixo, a maioria das opções de iluminação em baixa e distância de detalhe em 0,75.

### O launcher gráfico

O launcher do VODKA (`vodka-launcher.exe`) é gerado pelo `scripts\build-release.ps1`, que também precisa de Node.js e pnpm. Ele **não foi testado** numa GTX 10. Pelo código, nada nele barra essas placas. Dois avisos para quem usar:

- **Não aceite a oferta de atualização.** Ela instala o VODKA original, que não tem suporte à GTX 10.
- Use um só jeito de abrir o jogo para cada pasta de cache. O launcher define outras variáveis, e alternar entre os dois faz a abertura seguinte descrever os pipelines de novo, o que demora uma vez.

## Deu algo errado?

| O que você vê | O que fazer |
|---|---|
| Fecha na hora, ou o log diz que não há dispositivo D3D12 | `D3D12\D3D12Core.dll` precisa estar ao lado do `vodka.exe`. Rode de novo o `get-runtimes.ps1` do passo 3. |
| Para no início e o log cita `shader-replace` | Copie `target\shader-replace` (com a pasta `no-rt`) para o lado do `vodka.exe`. |
| Faltam sombras de luzes | Falta `shader-replace\no-rt\`. Copie de novo. |
| A primeira abertura demora muito | É normal: cerca de 20 minutos, uma vez. Acontece de novo depois de atualizar o driver. |
| Não aparece FSR nas configurações | Defina `LARP_FSR_PATH` apontando para a pasta `fsr`, como no passo 4. |
| Um controle DualShock ou DualSense não responde | `SDL3.dll` precisa estar ao lado do `vodka.exe`. Controles de Xbox funcionam sem ele. |
| Triângulos pontudos ou faltando | Não ponha `LARP_MESH_WINDOW_MIB` abaixo de 32 (veja abaixo). Se não for isso, abra uma issue com o `play.log`. |
| Travadas ou falta de memória de vídeo numa placa com menos de 8 GB | Não testado. Tente `LARP_MESH_WINDOWS=12`, que libera cerca de 400 MB, e feche overlays e navegadores. |

Ao relatar um problema, diga a placa, o driver, a versão do Windows e o perfil de console, e anexe o `play.log` e o `play-errors.log`.

## Como funciona

Numa placa sem esses recursos, o VODKA escolhe as alternativas sozinho. A escolha segue o que a placa informa, não o nome dela.

- **Mesh shaders rodam como compute.** Um programa de mesh é traduzido como compute shader e escreve vértices e triângulos num buffer. Depois, um vertex shader de passagem da camada os desenha. As execuções são gravadas em lotes: todos os dispatches do lote, uma barreira, depois todos os draws. Execuções indiretas, cujo tamanho só a placa conhece, ganham cada uma uma janela de um buffer reservado (tiled).
- **O caminho híbrido.** Um programa de mesh cujas lanes trabalham de forma independente é traduzido duas vezes: uma passada compute pequena, que só escreve um buffer de índices, e o próprio programa como vertex shader, desenhado com índices. Programas que não podem usar esse caminho ficam no compute completo.
- **Baricêntricas por um geometry shader.** Pixel shaders que leem `SV_Barycentrics` ou chamam `attributeAtVertex` passam a ler entradas substitutas. Um geometry shader da camada as escreve, ou o vertex shader de passagem quando há um programa de mesh antes.
- **Ray tracing abaixo do DXR 1.1.** Nenhum programa é traduzido com ray queries. Cada teste de nó do percurso de um raio erra, e os shaders de sombra de substituição usam suas versões `no-rt`.
- **Ganhos de velocidade para essas placas:**
  - As tabelas que os shaders leem a cada acesso ficam na memória da placa quando a CPU não consegue mapeá-la (sem Resizable BAR ou GPU upload heaps).
  - Um dispatch só escreve os cabeçalhos de draw de um lote.
  - As saídas de mesh ficam em colunas, para que as escritas de uma wave caiam lado a lado.
  - Programas compute leem a tabela de deslocamentos de views por uma view do heap.
  - Nessas placas, programas de pixel e de vértice leem constantes como linhas de 16 bytes.

Este fork é para placas GTX 10. **Numa placa RTX, use o [VODKA original](https://github.com/skuza-oss/vodka).** Algumas mudanças valem também para outras placas: programas compute leem os deslocamentos por uma tabela, e as tabelas na placa são usadas onde faltam GPU upload heaps. Elas só foram testadas na GTX 1080.

### Chaves

Nenhuma é necessária para jogar. Cada uma é lida quando o jogo abre.

| Variável | Padrão | O que faz |
|---|---|---|
| `LARP_MESH_VS_MODE` | ligado | `0` desliga o caminho híbrido: todo programa de mesh passa a rodar como compute completo. |
| `LARP_MESH_WINDOWS` | 24 | Janelas para execuções indiretas de mesh, de 0 a 256. Cada janela ocupa `LARP_MESH_WINDOW_MIB` de memória de vídeo. |
| `LARP_MESH_WINDOW_MIB` | 32 | Memória por janela: 1, 2, 4, 8, 16 ou 32 MiB. Uma execução que escreve mais perde o resto dos triângulos. A maior vista no jogo escreveu 30 MiB. |
| `LARP_MESH_BATCH` | ligado | `0` grava cada execução de mesh sozinha. Serve para confirmar ou descartar os lotes ao procurar um bug. |
| `LARP_CARD_TABLES` | ligado* | `0` deixa as tabelas dos shaders na memória de upload, como no original. *Só liga onde a CPU não consegue mapear a memória da placa. |
| `LARP_MESH_COMPUTE` | desligado | `1` força mesh shaders como compute em qualquer placa. Para desenvolvedores. |
| `LARP_BARY_FALLBACK` | desligado | `1` força as entradas substitutas de baricêntricas (e, com isso, mesh como compute) em qualquer placa. Para desenvolvedores. |
| `LARP_RT` | — | `0`, `false` ou `no` desliga as ray queries inline em qualquer placa, como na GTX 10. Não é o `off` do original, que mantém as queries com uma cena vazia. |
| `LARP_BARY_WHY` | desligado | `1` mostra por que um pixel shader com entradas demais para as substitutas foi recusado. |

`LARP_BARY` e `LARP_VTX` também aparecem no código. São os nomes semânticos das entradas substitutas dos shaders, não chaves.

## Gerar um pacote de release

O `.\scripts\build-release.ps1` compila o `vodka.exe` (com `-C target-cpu=x86-64-v3`, então a CPU precisa de AVX2) e o launcher, e monta `dist\vodka-win64.zip` com os shaders `no-rt`. Para o launcher, ele precisa de Node.js, pnpm e WebView2. Os detalhes estão no [README do VODKA](https://github.com/skuza-oss/vodka/blob/v0.5.5/README.md#build-from-source). Esse build e o launcher não foram testados numa GTX 10.

Pela GPL-3.0, quem publicar um binário deve publicar junto o código exato usado para gerá-lo.

## Créditos

Este trabalho se apoia no trabalho de outras pessoas. Aqui está quem fez o quê e o que este fork usa de cada um.

**Código usado**

- **qhukz13**, pull request 2581: as duas alternativas das quais todo o port nasceu. Programas de mesh são traduzidos como compute e desenhados por um vertex shader de passagem (`mesh_vs`). As baricêntricas vêm de um geometry shader (`bary_gs`, `rect_bary_gs`). O PR também trouxe os testes e a chave do cache de shaders. Aqui ele foi portado à mão, renomeado e estendido.
- **timbot103**: uma auditoria dos pull requests 2580 e 2581. Os achados viraram correções que fazem parte do código portado: o slot sumidouro que não desenha nada, a topologia restaurada depois de um draw da alternativa, a interpolação tirada do vertex shader, o geometry shader de baricêntricas limitado a triângulos e as entradas movidas para o registrador livre mais baixo.
- **kazmc99**, pull request 1918 do [larpcity/larp](https://github.com/larpcity/larp): ray tracing abaixo do DXR 1.1 com todo raio errando, e shaders de substituição compilados sem ray queries (`no-rt`). Foi adaptado a esta árvore. A redução automática das opções de ray tracing do jogo, que o PR também faz, não foi portada.

**As bases deste fork**

- **[VODKA](https://github.com/skuza-oss/vodka), de skuza**, v0.5.5: a árvore em que este fork se baseia, com todos os que o VODKA credita no [README dele](https://github.com/skuza-oss/vodka/blob/v0.5.5/README.md#license-and-credits).
- **[larpcity/larp](https://github.com/larpcity/larp)** e seus colaboradores: a própria camada. O port foi integrado ao larp v1.3.0 antes de vir para o VODKA.
- **[larp-amd](https://github.com/iceboerg00/larp-amd), de iceboerg00**: a árvore onde as alternativas foram escritas pela primeira vez como código do larp.
- **[VIctory-LITE](https://github.com/vix0e0e/VIctory-LITE), de vix0e0e**: a árvore em que o pull request 2581 foi portado à mão pela primeira vez.
- **[VIctory](https://github.com/Marvisak/VIctory), de Marvisak**, e colaboradores: a camada de compatibilidade original por baixo de todas essas.
- **[gamingwithhomie/larp](https://github.com/gamingwithhomie/larp)** (Community Enhanced larp) e seus colaboradores, parte da base do larp.

**Ideias usadas**

- Anotações sobre emulação de mesh na GTX 10 ("meshemu") deram duas ideias: rodar programas de mesh com lanes independentes como vertex shaders (o caminho híbrido) e pular execuções indiretas vazias pelo buffer de contagem do ExecuteIndirect. Quem escreveu essas anotações não está registrado aqui. Se foi você, abra uma issue que o crédito passa a ter o seu nome.

**Estudados, não usados**

- [gleb4456/LARP-no-rtx-fix](https://github.com/gleb4456/LARP-no-rtx-fix): a opção que pula as cascatas de sombra do sol mais distantes foi medida em cerca de +0,7 FPS. Nos testes ela também deixou a luz do sol atravessar paredes, por isso não está neste build.
- cgz12345/larp-nomesh-patch, Mikulovefirefly/VIctory-GTX1080Ti e DanShag/deVIant foram lidos para comparação. Os lotes de mesh deste fork foram escritos de forma independente.

**Pessoas e ferramentas**

- **CrazzyScorpion** (este repositório) dirigiu o trabalho e fez todos os testes no jogo na GTX 1080.
- A maior parte do código foi escrita com o **Claude** (Anthropic), pelo Claude Code. Isso inclui o port à mão do pull request 2581, as mudanças para o larp e para o VODKA, lotes e janelas, tabelas na placa, cabeçalhos de mesh, colunas, deslocamentos de views, a correção que mantém exatas as posições dos meshes (sem ela, apareciam manchas pretas piscando nos meshes) e a metade do tradutor das constantes em linhas.
- O **Codex** (OpenAI) escreveu a metade da camada das constantes em linhas.
- Partes do código das janelas e do caminho híbrido vieram de sessões anteriores de agentes no OpenCode e em outras ferramentas, cujo modelo nem sempre ficou registrado.
- **Microsoft**: o Direct3D 12 Agility SDK, o DirectX Shader Compiler e o crate `windows` (usado nas verificações de dispositivo do `vodka translate --pipelines`).

## Licença

GPL-3.0 ou posterior, como o VODKA e o larp. Veja [LICENSE](LICENSE). Código de terceiros mantém os próprios avisos.

---

## Para quem quiser continuar

### Primeira tarefa: alcançar o original

Este fork se baseia no VODKA **v0.5.5**, e o original já avançou desde então. As alternativas estão quase todas em arquivos novos, mais ganchos no caminho de draw, no construtor de pipelines e no tradutor. Trazê-las para a versão nova é trabalho mecânico, mas grande. Espere conflitos em `draw.rs`, `pipeline/host.rs` e `lower.rs`. Depois do port, teste no jogo de novo.

### Onde está o código

| Parte | Arquivos | Comece por |
|---|---|---|
| Quais alternativas ligam | `crates/larp-gpu/src/host.rs` (criação do dispositivo), `crates/larp-gpu/src/rt.rs` | `set_host_barycentrics`, `set_host_mesh_shaders`, `rt::inline_rt` |
| Mesh como compute (tradutor) | `crates/larp-shader/src/emit/lower.rs`, `shader.rs` (`MeshOut`), `mesh_vs.rs` | `mesh_as_compute`, `MeshOut` |
| Caminho híbrido | `crates/larp-shader/src/emit/mod.rs` (`hybrid_mesh`), `lower.rs` (`MeshPass`, `hybrid_blocked`), `crates/larp-gpu/src/pipeline.rs` | `Shader::indexed_mesh`, `HostPipeline::mesh_compute` |
| Lotes e janelas | `crates/larp-gpu/src/mesh_fallback.rs` (comece pelo comentário do módulo), `draw.rs` | `mesh_batch_slot`, `flush_mesh_batch_for` |
| Cabeçalhos de mesh | `crates/larp-gpu/src/mesh_headers.rs` | `write` |
| Baricêntricas | `crates/larp-shader/src/emit/bary_gs.rs`, `rect.rs`, `lower.rs` | `bary_gs`, `place_fallback_inputs` |
| Sem ray tracing inline | `crates/larp-gpu/src/rt.rs`, `crates/larp-shader/src/emit/intersect.rs`, `apps/larp/build.rs`, `shader_replace.rs` | `inline_rt`, o erro de raio em `intersect.rs` |
| Tabelas na placa | `crates/larp-gpu/src/cardtables.rs`, `host.rs` | `cardtables::on`, `Host::tables_send` |
| Deslocamentos de views, constantes em linhas | `crates/larp-gpu/src/pipeline/host.rs`, `descriptor/host.rs`, `draw.rs`, `crates/larp-shader/src/emit/lower.rs` | `by_table`, `constants_as_rows` |
| Verificação offline | `apps/larp/src/translate.rs` | `vodka translate --pipelines <path>` monta os pipelines das alternativas na sua placa |
| Testes | `crates/larp-shader/src/emit/fallback_tests.rs`, mais testes ao lado do código | `cargo test --release -p larp-shader -p larp-gpu -p larp` |

### Pistas abertas, mais ou menos por potencial

1. **Arranjo das janelas.** Com 24 janelas de 32 MiB, os lotes terminaram por falta de janela livre 56–220 vezes por quadro. Mais janelas e menores (por exemplo 48 × 16 MiB) foram um pouco mais rápidas numa comparação, mas execuções maiores que uma janela perdem triângulos. Meça os arranjos um contra o outro dentro de uma mesma sessão. Sessões diferem em cerca de 1 FPS, então comparar sessões diferentes não resolve.
2. **Meshes empacotados.** A própria placa poderia pôr todas as execuções num buffer só: um dispatch pequeno lê a contagem de grupos de cada execução e escreve os argumentos de dispatch e de draw. Isso eliminaria as janelas e liberaria cerca de 700 MB. Ficou pela metade e não está neste branch. Ganho estimado: 1–8 % do quadro.
3. **Draws com índices para os meshes do compute completo.** Ali cada canto é um vértice próprio: 3 execuções de vertex shader por triângulo, contra cerca de 0,9 com um buffer de índices. O caminho híbrido já desenha com índices. Estimativa: 0,3–1,2 ms por quadro em cenas pesadas.
4. **Leituras largas onde o alinhamento é garantido.** Na Pascal, uma leitura bruta de N dwords faz N buscas, e leituras estruturadas buscam dois dwords por vez. Estimativa: 0,6–0,9 ms por quadro.
5. **Memória que o Windows tira da placa.** O DXGI conta como se ainda estivesse na placa a memória que o Windows moveu para a RAM. Compare os contadores *GPU Process Memory* do Windows com `LARP_MEM_LOG=1` num ponto lento. Heaps menores e prioridade de residência maior para os buffers lidos a cada quadro são o que vale tentar.
6. **Mais lento em sessões longas.** Numa sessão de 93 minutos, a mesma carga ficou 10–25 % mais lenta perto do fim. Recarregue o save num ponto lento: se voltar a ficar rápido, algo se acumula.
7. **Duas threads que ficam sem espaço no heap ao mesmo tempo** criam cada uma um heap novo de 128 MiB, e o que sobra fica até o fim. Visto uma vez.

### Testado e descartado

- Código de shader frio como causa principal: no máximo 2,5 ms por quadro.
- Sobrepor o trabalho numa segunda fila: todos os pares testados ficaram mais lentos (3–33 %).
- Root views contra tabelas de descritores no caminho de mesh: sem diferença. O custo era o arranjo das saídas, já resolvido pelas colunas.
- Reordenar dispatches dentro de um lote: cerca de 0,3 ms no melhor caso.
- Deslocamentos por tabela em programas de vértice: sem ganho, então só em compute.
- Janelas pequenas ao lado das grandes: reduziram os lotes, mas perderam FPS.
- Pular as cascatas de sombra do sol mais distantes: +0,7 FPS, mas a luz do sol atravessava paredes.
- Desligar a matemática rápida contra as manchas pretas: só as escondia. A causa era aritmética inexata na posição, corrigida pela flag `exact`.

### Como medir

- A linha de quadro do log vem a cada 5 segundos, com fps, ms por quadro, draws por quadro e as contagens de mesh (lotes, por que terminaram, execuções híbridas, tamanhos amostrados). Compare medianas por faixa de draws por quadro: os draws explicam a maior parte da variação.
- `LARP_CARD_TIMES=1` mede o tempo da placa por tipo de trabalho. Ele mesmo custa 6–9 ms por quadro, então compare medições com timers só com medições com timers.
- Para sessões repetíveis, comece da mesma cópia do save (`LARP_DATA_DIR`), com cache próprio (`LARP_CACHE_DIR`), e segure a câmera com um script de entrada (`LARP_INPUT_SCRIPT`). Rode cada configuração duas vezes, em ordem invertida.

### Armadilhas

- Qualquer mudança em `crates/larp-shader` muda a identidade do tradutor, e todos os shaders são traduzidos de novo na abertura seguinte (cerca de 20 minutos). Junte as mudanças do tradutor. Registre todo módulo novo do `larp-shader` em `larp_shader::sources()`, ou traduções velhas serão reaproveitadas.
- Mantenha a flag `exact` dos programas de mesh rodando como compute (`lower.rs`) e o teste dela. Sem ela, as passadas de profundidade e de cor divergem no último bit e o teste de profundidade EQUAL descarta pixels.
- Mantenha cada buffer reservado de janelas dentro de 4 GiB de endereço. Acima disso, a GTX 1080 desenhou geometria quebrada.
- Os testes de dispositivo do `cardtables` (`#[ignore]`) exigem uma placa sem GPU upload heaps, então falham nas placas que têm. Rode testes de dispositivo com `--test-threads=1`.
- Julgue imagens por muitos quadros em tamanho cheio, nunca por uma captura pequena.
- Nunca compile nem rode testes com o jogo aberto no mesmo PC.
