# Launcher do VODKA GTX 10 — plano de implementação

> **Para quem executar:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para implementar este plano tarefa por tarefa. Os passos usam caixas de seleção (`- [ ]`) para acompanhamento.

**Meta:** um `VODKA-GTX10.exe` que leva um dono de GTX 10 do zero ao jogo aberto, por um assistente de 7 passos. Ele é publicado como release `v0.5.5-gtx10.2` em `CrazzyScorpion/vodka-gtx10`.

**Arquitetura:** edição GTX do launcher Tauri 2 que já existe em `launcher/`. O backend Rust ganha módulos pequenos, um por responsabilidade:
- `gpu`;
- `pccheck`;
- `game`;
- `install`;
- `preset`;
- `report`;
- `backup`.

O `updater` passa a apontar para o fork e sabe instalar o motor do zero. O frontend ganha `wizard-steps.ts`, com a regra pura de avanço e testes `node --test`, e `wizard.ts`, a tela do assistente. O `main.ts` só abre a casca normal depois que o assistente termina. O motor (`vodka.exe`, `shader-replace\`) é copiado byte a byte do release `v0.5.5-gtx10.1`. Não há recompilação do motor.

**Tecnologias:**
- Rust 1.98, com Tauri 2, reqwest, zip, sha2 e o novo `roxmltree`;
- TypeScript 5.9 com Vite 7;
- Node 24, com `node --test` e remoção de tipos nativa;
- pnpm 9 via `corepack pnpm`;
- PowerShell 5.1 para os atalhos.

**Spec:** `docs/superpowers/specs/2026-12-17-gtx10-launcher-design.md`

## Restrições globais

- Repositório de releases: `CrazzyScorpion/vodka-gtx10`. Nenhuma URL de `skuza-oss/vodka` nem de `git.gtahub.st` pode sobrar no launcher.
- Versão `0.5.5-gtx10.2` em três lugares: `launcher/src-tauri/Cargo.toml`, `launcher/src-tauri/tauri.conf.json` e `launcher/package.json`.
- O arquivo do motor no release se chama `vodka-gtx10-win64.zip`. O launcher se chama `VODKA-GTX10.exe`. Os checksums ficam em `SHA256SUMS.txt`, no formato `<sha256>  <nome>`.
- O motor é idêntico ao do `v0.5.5-gtx10.1`: zip com SHA-256 `0b445bab313e8a2f9f767f9200e137da714e0457abc64fa75cb6fa093691c800`.
- Identificador Tauri: `io.github.crazzyscorpion.vodka-gtx10`. Nome do produto: `VODKA GTX 10`.
- Pasta de instalação padrão: `%LOCALAPPDATA%\VODKA-GTX10`.
- Componentes: `agility`, `sdl`, `fsr` e `xess`, todos obrigatórios. DLSS, DLSS-RR, DLSS-INT8, Streamline e MFG saem.
- Ajustes padrão de imagem (pedido do usuário): `upscaler = xess`, `upscaler_mode = quality`, `frame_generation = 2x`, `frame_generator = fsr`. O gerador só muda para `xess` se a Tarefa 1 mostrar que o FSR não gera quadros sobre o XeSS.
- Jogo: a pasta tem `game_scarlett_master.exe` e um `MicrosoftGame.config` que não é da versão PC. ID do título `7952987A`.
- O jogo abre como `--console series-s`, resolução `1920x1080` por padrão, com `-skipToIIS`.
- Nada pede administrador fora das correções opcionais que já existem no PC Setup.
- Textos novos da interface entram em inglês, que é a chave do `t()`, e em pt-BR.
- Commits em inglês. Autor: `-c user.name=CrazzyScorpion -c user.email=272905150+CrazzyScorpion@users.noreply.github.com`. Termine com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Comandos de teste:
  - Rust: `cargo test --manifest-path launcher/src-tauri/Cargo.toml`. Antes, rode `corepack pnpm --dir launcher build` uma vez, porque o Tauri exige `launcher/dist`.
  - TypeScript: `node --test launcher/src/*.test.ts`.

## Foco da revisão

1. **Caminhos com acento ou espaço**, como `C:\Users\João\VODKA GTX10`. O público é brasileiro, então instalação, atalho, compilação e jogo precisam funcionar. Teste na Tarefa 6: `check_install_dir` aceita esse caminho e o gerador de atalho passa o caminho sem montar string de script.
2. **Pasta errada do jogo:** a pasta-mãe, uma subpasta, a versão PC ou uma pasta sem `MicrosoftGame.config`. Precisa de uma mensagem clara, não de pânico nem de aceitação silenciosa. Testes na Tarefa 5.
3. **Queda de rede ou hash errado no meio do download do motor:** nada pode ficar meio instalado, e tentar de novo precisa funcionar. Teste na Tarefa 3: hash errado não grava nenhum arquivo.
4. **Launcher fechado no meio de um passo,** inclusive durante a compilação: o próximo início volta ao primeiro passo pendente. Teste na Tarefa 9, com `firstPending`.
5. **A pessoa abre de novo o `VODKA-GTX10.exe` baixado depois de instalar:** ele abre a instalação existente e não reinstala por cima dos saves. Teste na Tarefa 6, com `existing_install`.

---

### Tarefa 1: Paridade do cache de shaders (experimento antes de construir)

Este é o maior risco do desenho. A tarefa decide se o passo 6 funciona como planejado. Ela não gera código.

**Arquivos:** nenhum no repositório. Use `C:\Users\User\AppData\Local\Temp\claude\s\670457214002\scratchpad\parity\`.

- [ ] **Passo 1: Montar o motor numa pasta descartável.**
  1. Extraia `scratchpad\rel-gtx10.1\vodka-gtx10-win64.zip`, já baixado e conferido, para `parity\engine\`.
  2. Rode `.\scripts\get-runtimes.ps1 -Destination <parity\engine> -Components D3D12,FSR,XeSS,SDL3` a partir de `parity\engine`.
  3. Grave em `parity\data\7952987A\settings.ini` o preset do `start-gtx10.ps1`, com as quatro linhas de imagem trocadas pelas das Restrições globais.

  Esperado: os arquivos `D3D12\D3D12Core.dll`, `fsr\amd_fidelityfx_loader_dx12.dll`, `xess\libxess.dll` e `SDL3.dll` existem.
- [ ] **Passo 2: Compilar como o launcher compila.**
  1. Defina só `LARP_LOG=info`, `NO_COLOR=1`, `LARP_GAME_DIR=<jogo>`, `LARP_CACHE_DIR=parity\cache` e `LARP_SHADER_REPLACE=parity\engine\shader-replace`. São as variáveis de `Kind::Shaders` em `launcher/src-tauri/src/process.rs`, função `prepare_command`.
  2. Rode `parity\engine\vodka.exe prepare-shaders <jogo> --pipelines > parity\prepare.log`.

  O jogo está em `C:\Users\User\Downloads\VODKA-GTX1080-SerieS-final\game-dir.txt`.

  Esperado: código de saída 0 e uma última linha `prepared N/N`. Anote a duração.
- [ ] **Passo 3: Abrir o jogo com o mesmo cache.**
  1. Rode o jogo com o ambiente do `start-gtx10.ps1`, nas linhas 220–227 do script, mais `LARP_DATA_DIR=parity\data` e `LARP_XESS_PATH=parity\engine\xess`.
  2. Entre no jogo até aparecer imagem de jogo, sem ser só o menu, e feche.
  3. Salve o stderr em `parity\play.log`.

  Esperado: o `play.log` não mostra tradução em massa. Compare as contagens de `programs N translated of M`: N deve ficar perto de zero e bem abaixo do total do `prepare.log`. A tela inicial deve chegar em minutos, não em ~20. O log deve mostrar o XeSS como upscaler, em escala de qualidade, e a geração de quadros 2× ativa.
- [ ] **Passo 4: Registrar o resultado.**
  - **Se bateu:** anote no fim do spec, em "Para quem for construir":
    - a duração;
    - o tamanho de `parity\cache`, medido com `du -sh`;
    - o tamanho de `parity\data`.
  - **Se não bateu:** PARE. Use superpowers:systematic-debugging. Descubra qual variável ou argumento muda a chave de cache, por exemplo `--console` ou `LARP_RT`, e acrescente essa variável ao ramo `Kind::Shaders` de `prepare_command` como primeiro passo da Tarefa 8. Não siga para a Tarefa 9 sem paridade.
- [ ] **Passo 5: Commit do spec atualizado.** Mensagem: `docs: record prepare-shaders cache parity on GTX 1080`.

### Tarefa 2: Identidade da edição GTX

**Arquivos:**
- Criar: `launcher/src-tauri/src/gtx.rs`.
- Modificar:
  - `launcher/src-tauri/src/main.rs`, para incluir `mod gtx` e trocar o texto do `expect`;
  - `launcher/src-tauri/src/config.rs`, na função `is_launcher_exe`;
  - `launcher/src-tauri/tauri.conf.json`;
  - `launcher/src-tauri/Cargo.toml`;
  - `launcher/package.json`;
  - `CHANGELOG.md`.

**Interfaces:**
- Produz, em `gtx.rs`:
  - `pub const LAUNCHER_EXE: &str = "VODKA-GTX10.exe";`
  - `pub const REPO: &str = "CrazzyScorpion/vodka-gtx10";`
  - `pub const ENGINE_ZIP: &str = "vodka-gtx10-win64.zip";`
  - `pub const TITLE_ID: &str = "7952987A";`
  - `pub const LOCAL_RELEASE_ENV: &str = "VODKA_GTX10_LOCAL_RELEASE";`
  - `pub const INSTALL_FOLDER: &str = "VODKA-GTX10";`

- [ ] **Passo 1: Teste que falha.** Em `config.rs`, no `mod tests`, escreva `is_launcher_exe_recognizes_gtx_launcher`:

```rust
assert!(is_launcher_exe(Path::new(r"C:\x\VODKA-GTX10.exe")));
assert!(is_launcher_exe(Path::new(r"C:\x\vodka-gtx10.EXE")));
assert!(!is_launcher_exe(Path::new(r"C:\x\vodka.exe")));
```

- [ ] **Passo 2:** rode `cargo test ... is_launcher_exe_recognizes_gtx_launcher`. Esperado: FALHA.
- [ ] **Passo 3: Implementar.**
  1. Crie `gtx.rs` com as constantes acima.
  2. Faça `is_launcher_exe` aceitar `gtx::LAUNCHER_EXE`, sem diferenciar maiúsculas.
  3. Em `tauri.conf.json`:
     - `productName` = `VODKA GTX 10`;
     - `identifier` = `io.github.crazzyscorpion.vodka-gtx10`;
     - `version` = `0.5.5-gtx10.2`;
     - título da janela `VODKA GTX 10`.
  4. Use a mesma versão em `Cargo.toml` e `package.json`.
  5. No `CHANGELOG.md`, acrescente no topo `## GTX 10 launcher, 0.5.5-gtx10.2 — 2026-12-17`, com três tópicos:
     - o assistente;
     - o download verificado do motor;
     - a ausência de DLSS em GTX.
- [ ] **Passo 4:** rode o mesmo teste. Esperado: PASSA. Rode `cargo test` completo. Esperado: tudo passa.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: GTX 10 edition identity`.

### Tarefa 3: Atualizador do fork e instalação do motor do zero

**Arquivos:**
- Modificar: `launcher/src-tauri/src/updater.rs`.
- Testes: no `mod tests` do mesmo arquivo.

**Interfaces:**
- Consome: as constantes de `gtx`.
- Produz:
  - `pub fn install_engine(app: &AppHandle, install_dir: &Path) -> Result<UpdateInfo>`. Baixa e verifica o zip do release mais recente e aplica no `install_dir`. Grava `VODKA-GTX10.exe` do zip em `install_dir`. Não reinicia nada. Aceita versão igual à atual, para servir ao Reparar.
  - `fn install_engine_from(source: &ReleaseSource, install_dir: &Path, progress: impl FnMut(&str, u64, Option<u64>)) -> Result<UpdateInfo>`. É o núcleo testável. `ReleaseSource` é `GitHub(UpdateInfo)` ou `LocalDir(PathBuf)`.
  - `install_and_restart` continua existindo, agora com o nome `gtx::LAUNCHER_EXE` em vez de `vodka-launcher.exe`.
- Regras:
  - Remova o enum `Source::Mirror` e toda a lógica de mirror.
  - `REPO` e `ASSET_NAME` passam a vir de `gtx`.
  - Com `VODKA_GTX10_LOCAL_RELEASE=<pasta>` definida, `install_engine` lê `<pasta>\vodka-gtx10-win64.zip` e `<pasta>\SHA256SUMS.txt`, em vez do GitHub. Serve para os testes de ponta a ponta antes de publicar e para instalar sem internet.

- [ ] **Passo 1: Testes que falham.**

```rust
#[test]
fn gtx_suffix_compares_numerically() {
    assert!(is_newer("0.5.5-gtx10.2", "v0.5.5-gtx10.10"));
    assert!(!is_newer("0.5.5-gtx10.2", "v0.5.5-gtx10.2"));
    assert!(!is_newer("0.5.5-gtx10.2", "v0.5.5-gtx10.1"));
    assert!(is_newer("0.5.5-gtx10.9", "v0.5.6-gtx10.1"));
}
#[test]
fn gtx_release_entries_are_allowed() {
    for ok in ["VODKA-GTX10.exe", "README.pt-BR.md", "start-gtx10.cmd",
               "shader-replace/no-rt/0123456789abcdef.compute.dxil", "scripts/start-gtx10.ps1"] {
        assert!(allowed_release_entry(ok).is_some(), "{ok}");
    }
    for bad in ["data/7952987A/settings.ini", "cache/x", "D3D12/D3D12Core.dll", "../x.exe", "launcher-config.json"] {
        assert!(allowed_release_entry(bad).is_none(), "{bad}");
    }
}
```

Mais dois testes, com um zip montado num tempdir contendo `vodka.exe` (`b"engine"`), `VODKA-GTX10.exe` (`b"launcher"`) e `shader-replace/no-rt/a.dxil` (`b"dxil"`):
- `local_release_installs_engine_and_launcher`: `SHA256SUMS.txt` com o hash certo. `install_engine_from(&ReleaseSource::LocalDir(dir), &install, |_, _, _| {})` dá `Ok`, e os três arquivos em `install` têm exatamente esses bytes.
- `wrong_checksum_writes_nothing`: `SHA256SUMS.txt` com 64 zeros. Dá `Err`, com `format!("{e:#}")` contendo `"SHA-256"`, e `!install.join("vodka.exe").exists()`.

- [ ] **Passo 2:** rode `cargo test ... updater`. Esperado: os 4 testes novos falham.
- [ ] **Passo 3: Implementar.**
  - No `parse_semver` ou no `Ord`, quando os dois sufixos têm a forma `gtx10.N`, compare `N` como número.
  - Acrescente em `allowed_release_entry`:
    - na raiz: `README.*.md`, `start-gtx10.cmd` e `gtx::LAUNCHER_EXE`;
    - em `shader-replace`, qualquer profundidade cujos componentes sejam normais.
  - `apply_archive` reconhece `gtx::LAUNCHER_EXE` como os bytes do launcher.
  - `install_engine_from` reaproveita `download_verified_zip`, para o GitHub, e a mesma verificação de `parse_checksum` com hash, para a pasta local. Depois chama `apply_archive` e grava os bytes do launcher com `write_atomic_file` em `install_dir.join(LAUNCHER_EXE)`, a menos que esse seja o executável em uso.
  - `install_engine` emite `update-progress` como `install_and_restart` já faz.
- [ ] **Passo 4:** rode `cargo test`. Esperado: tudo passa. O teste antigo `mirror_release_is_usable` é removido junto com o mirror.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: update from the GTX 10 fork and install the engine from scratch`.

### Tarefa 4: Placa, driver e verificação do PC

**Arquivos:**
- Criar: `launcher/src-tauri/src/gpu.rs` e `launcher/src-tauri/src/pccheck.rs`.
- Modificar:
  - `launcher/src-tauri/src/hardware.rs`, para expor a versão UMD do adaptador;
  - `launcher/src-tauri/Cargo.toml`, acrescentando à lista de features da crate `windows` as features `Win32_System_SystemInformation`, que já existe, e `Win32_Storage_FileSystem`, para o espaço livre.

**Interfaces:**
- Produz:
  - `#[serde(rename_all = "lowercase")] pub enum GpuClass { Pascal, Gtx16, Rtx, Unsupported }`
  - `pub fn classify(name: &str) -> GpuClass`
  - `pub fn nvidia_driver(umd: [u16; 4]) -> String`. Usa os últimos 5 dígitos de `umd[2]*10000 + umd[3]`, no formato `XXX.YY`.
  - `#[serde(rename_all = "camelCase")] pub struct PcReport { pub gpu: Option<String>, pub gpu_class: GpuClass, pub vram_mb: u64, pub driver: Option<String>, pub ram_mb: u64, pub avx2: bool, pub vcredist: bool, pub free_disk_mb: Option<u64>, pub multi_gpu: bool }`
  - `pub fn pc_report(install_dir: Option<&Path>) -> PcReport`
  - `pub fn problems(r: &PcReport) -> Vec<Problem>`, com `#[derive(Serialize)] pub struct Problem { pub blocking: bool, pub text: &'static str }`. O `text` é a frase em inglês que o `t()` traduz.
  - Comando Tauri `pc_check(install_dir: Option<PathBuf>) -> PcCheck`, com `#[serde(rename_all = "camelCase")] pub struct PcCheck { pub report: PcReport, pub problems: Vec<Problem> }`.
  - Em `COMMUNITY_LINKS` (`main.rs`), a chave nova `vcredist` → `https://aka.ms/vs/17/release/vc_redist.x64.exe`.
- Regras de `problems`:
  - Bloqueiam:
    - `Unsupported` → `"This graphics card is not supported. VODKA GTX 10 needs an NVIDIA GeForce GTX 10 card."`;
    - `!avx2` → `"This processor has no AVX2, which vodka.exe needs."`;
    - `!vcredist` → `"The Microsoft Visual C++ 2015–2022 x64 runtime is missing."`;
    - `free_disk_mb < DISK_NEEDED_MB` → `"Not enough free disk space."`.
  - Avisam:
    - `Gtx16` → `"GTX 16 cards were never tested with this build."`;
    - `Rtx` → `"RTX cards run better on the official VODKA."`;
    - `vram_mb < 6000` → `"Less than 6 GB of video memory: textures may drop."`;
    - `ram_mb < 15000` → `"Less than 16 GB of RAM: the game may stutter."`.
  - `DISK_NEEDED_MB` vem da medição da Tarefa 1: tamanho do cache + `data` + 500 MB, arredondado para cima em GB.

- [ ] **Passo 1: Testes que falham** (`gpu.rs`):

```rust
use GpuClass::*;
for (n, c) in [("NVIDIA GeForce GTX 1080", Pascal), ("NVIDIA GeForce GTX 1050 Ti", Pascal),
    ("NVIDIA GeForce GT 1030", Pascal), ("NVIDIA TITAN Xp", Pascal), ("NVIDIA TITAN X (Pascal)", Pascal),
    ("Quadro P4000", Pascal), ("NVIDIA GeForce GTX 1660 SUPER", Gtx16), ("NVIDIA GeForce GTX 1650", Gtx16),
    ("NVIDIA GeForce RTX 3070", Rtx), ("NVIDIA GeForce GTX TITAN X", Unsupported),
    ("NVIDIA GeForce GTX 980 Ti", Unsupported), ("AMD Radeon RX 6700 XT", Unsupported),
    ("Intel(R) Arc(TM) A770 Graphics", Unsupported)] { assert_eq!(classify(n), c, "{n}"); }
assert_eq!(nvidia_driver([32, 0, 15, 8278]), "582.78");
```

  E em `pccheck.rs`: com um `PcReport` de GTX 1080, 8 GB de VRAM, 32 GB de RAM, avx2, vcredist e disco folgado, `problems` volta vazio. Mudando só `vcredist=false`, volta um único problema com `blocking`. Mudando só `gpu_class=Gtx16`, volta um único problema sem `blocking`.
- [ ] **Passo 2:** rode os testes. Esperado: FALHAM.
- [ ] **Passo 3: Implementar.**
  - `classify` trabalha com o nome em minúsculas. Placas AMD e Intel são `Unsupported`.
  - `pc_report` lê as fontes abaixo, e qualquer falha de leitura vira `None`, `0` ou `false`, nunca pânico:

    | Dado | Fonte |
    |---|---|
    | GPU e VRAM | `hardware::detect` |
    | UMD | `IDXGIAdapter::CheckInterfaceSupport(&IDXGIDevice::IID)` |
    | RAM | `GlobalMemoryStatusEx` |
    | AVX2 | `is_x86_feature_detected!("avx2")` |
    | Visual C++ | `vcruntime140.dll`, `vcruntime140_1.dll` e `msvcp140.dll` em System32 |
    | Disco livre | `GetDiskFreeSpaceExW` na unidade do `install_dir` |
    | `multi_gpu` | mais de um adaptador que não é software |
- [ ] **Passo 4:** rode os testes. Esperado: PASSAM.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: classify GTX cards and check the PC for the wizard`.

### Tarefa 5: Validação da pasta do jogo

**Arquivos:**
- Criar: `launcher/src-tauri/src/game.rs`.
- Modificar: `launcher/src-tauri/Cargo.toml`, acrescentando `roxmltree = "0.20"`.

**Interfaces:**
- Produz:
  - `#[serde(rename_all = "camelCase")] pub struct GameInfo { pub dir: PathBuf, pub exe: PathBuf, pub title_id: Option<String> }`
  - `pub fn inspect(dir: &Path) -> Result<GameInfo>`
  - `fn parse_config(xml: &str) -> Result<(String, Option<String>)>`, que devolve o nome do exe e o ID do título.
  - Comando Tauri `inspect_game(dir: PathBuf) -> Reply<GameInfo>`, registrado em `main.rs`.
- As regras repetem `Find-Game` de `scripts/start-gtx10.ps1`:
  - entre os `Executable` de `ExecutableList`, escolhe `TargetDeviceFamily="Scarlett"`, senão o primeiro;
  - recusa `PC`;
  - o `TitleId` sai em hexadecimal de 8 dígitos maiúsculos.
- O launcher só aceita o exe `config::GAME_EXE`. Outro nome dá `"This launcher is made for {GAME_EXE}; this folder has {name}."`.
- Mensagens de erro:

  | Caso | Mensagem |
  |---|---|
  | Sem `MicrosoftGame.config` | `"No MicrosoftGame.config here. Choose the folder of the game's Xbox Series version."` |
  | Versão PC | `"This is the PC version's folder. Choose the Xbox Series version."` |
  | Exe ausente | `"{name} is missing in this folder."` |

- [ ] **Passo 1: Testes que falham.** Use XML fixo nos testes:
  - **Scarlett:** `parse_config` de um XML com `<Game><TitleId>7952987A</TitleId><ExecutableList><Executable Name="game_scarlett_master.exe" TargetDeviceFamily="Scarlett"/></ExecutableList></Game>` dá `("game_scarlett_master.exe", Some("7952987A"))`.
  - **PC:** o mesmo XML com `TargetDeviceFamily="PC"` dá erro que contém `"PC version"`.
  - **Pasta vazia:** `inspect(tempdir)` dá erro que contém `"No MicrosoftGame.config"`.
  - **Exe ausente:** tempdir com o config Scarlett e sem o exe dá erro que contém `"missing"`.
  - **Pasta válida:** tempdir com o config e um `game_scarlett_master.exe` vazio dá `Ok`, com `title_id == Some("7952987A")`.
- [ ] **Passo 2:** rode os testes. Esperado: FALHAM.
- [ ] **Passo 3: Implementar** com `roxmltree`, comparando nomes locais para ignorar namespace.
- [ ] **Passo 4:** rode os testes. Esperado: PASSAM.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: validate the game folder from MicrosoftGame.config`.

### Tarefa 6: Pasta de instalação, entrega para a instalação e atalhos

**Arquivos:**
- Criar: `launcher/src-tauri/src/install.rs`.
- Modificar:
  - `launcher/src-tauri/src/config.rs`, com os campos novos;
  - `launcher/src-tauri/src/main.rs`, no `setup` e nos comandos.

**Interfaces:**
- Produz, em `config.rs`:
  - `#[serde(default, rename_all = "camelCase")] pub struct Wizard { pub step: String, pub done: bool, pub install_dir: PathBuf, pub shaders: Option<ShaderStamp>, pub shaders_skipped: bool }`. O `step` usa os mesmos nomes de `WizardStep` da Tarefa 9 e começa em `"pc"`.
  - `#[serde(rename_all = "camelCase")] pub struct ShaderStamp { pub driver: String, pub engine_sha256: String }`.
  - `Config` ganha `pub wizard: Wizard`.
  - `language` passa a ter como padrão o idioma do Windows (`GetUserDefaultLocaleName`): `pt-*` dá `pt-BR`, qualquer outro dá `en`.
- Produz, em `install.rs`:
  - `pub fn default_install_dir(running_exe: &Path) -> PathBuf`. Devolve a pasta do exe em uso quando há um `vodka.exe` ao lado dele (quem baixou o zip). Senão, `%LOCALAPPDATA%\VODKA-GTX10`.
  - `pub fn check_install_dir(dir: &Path, game_dir: &Path) -> Result<()>`. Exige caminho absoluto e sem `[`, `]` nem `` ` ``. Recusa a pasta se ela estiver dentro do jogo ou se o jogo estiver dentro dela, e se ficar em `Program Files`. Cria a pasta e grava e apaga um `write-test.tmp`.
  - `pub fn installed_config(install_dir: &Path, game_dir: &Path, language: &str) -> Config`. Preenche:
    - `paths.larp_exe = install_dir\vodka.exe`;
    - `paths.data_dir = install_dir\data`;
    - `paths.cache_dir = install_dir\cache`;
    - `wizard.step = "components"` e `wizard.install_dir`;
    - `launch.console = "series-s"` e `launch.resolution = "1920x1080"`.
  - `pub fn existing_install(cfg: &Config) -> Option<PathBuf>`. Devolve `wizard.install_dir\VODKA-GTX10.exe` quando o arquivo existe e não é o exe em uso.
  - `pub fn create_shortcuts(target: &Path) -> Result<()>`. Cria atalhos na Área de Trabalho e em `Programs` do Menu Iniciar. Usa `powershell -NoProfile -Command` com `WScript.Shell`, mas o caminho vai em variável de ambiente (`$env:VODKA_TARGET`), nunca interpolado no texto do script.
- Comandos Tauri, em `main.rs`:
  - `default_install_dir() -> PathBuf`;
  - `check_install_dir(dir, game_dir) -> Reply<()>`;
  - `install_engine(install_dir) -> Reply<UpdateInfo>`, que segura `operations`;
  - `finish_install(install_dir, game_dir, language) -> Reply<()>`. Grava `install_dir\launcher-config.json` com `installed_config`, chama `create_shortcuts` (falha vira aviso, não erro), inicia `install_dir\VODKA-GTX10.exe` e chama `app.exit(0)`.
- No `setup` de `main.rs`:
  - remova o caso `F:/UserData`;
  - se não estiver em modo portátil e `Config::load(app_config_dir)` tiver uma `existing_install`, inicie esse exe e saia.

- [ ] **Passo 1: Testes que falham.**
  - `check_install_dir`:
    - aceita `tempdir\João\VODKA GTX10`;
    - recusa `tempdir\a[1]`;
    - recusa `game\sub` com o jogo em `game`;
    - recusa `parent` com o jogo em `parent\game`.
  - `installed_config(...)` dá `paths.larp_exe` que termina em `vodka.exe` e `wizard.step == "components"`.
  - `existing_install`:
    - dá `Some` quando o arquivo existe em `install_dir`;
    - dá `None` quando o `install_dir` está vazio ou o arquivo não existe.
  - Um `launcher-config.json` antigo, sem `wizard`, carrega com `wizard.step == "pc"` e `done == false`.
- [ ] **Passo 2:** rode os testes. Esperado: FALHAM.
- [ ] **Passo 3: Implementar.**
- [ ] **Passo 4:** rode os testes. Esperado: PASSAM.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: install folder, hand-off to the installed launcher and shortcuts`.

### Tarefa 7: Só os componentes de GTX e os ajustes testados

**Arquivos:**
- Modificar: `launcher/src-tauri/src/runtimes.rs`.
- Criar: `launcher/src-tauri/src/preset.rs`.

**Interfaces:**
- Produz:
  - `runtimes::list` e `runtimes::install(app, root, None)` passam a cobrir só `agility`, `sdl`, `fsr` e `xess`. Os outros `Package` saem de `PACKAGES`.
  - `Status` ganha `pub required: bool`, `true` nos quatro. O campo fica para componentes opcionais no futuro.
  - `pub const TESTED_SETTINGS: &str`. É o texto do here-string `$preset` de `scripts/start-gtx10.ps1`, linhas 182–209, com quatro mudanças:
    - a primeira linha passa a ser `; Written once by the VODKA GTX 10 launcher: Series S profile, XeSS quality and 2x frame generation.`;
    - `upscaler = xess`;
    - `upscaler_mode = quality`;
    - `frame_generator` com o valor que a Tarefa 1 confirmou (`fsr` por padrão).

    `frame_generation = 2x` e as demais linhas ficam como estão.
  - `pub fn write_tested_settings(data_dir: &Path) -> Result<bool>`. Grava `data_dir\7952987A\settings.ini` com CRLF e UTF-8 sem BOM, só quando o arquivo não existe. Devolve `true` quando gravou.
  - Comando Tauri `apply_tested_settings(data_dir) -> Reply<bool>`.

- [ ] **Passo 1: Testes que falham.**
  - `list(None)` devolve os ids `["agility","sdl","fsr","xess"]`, e `required` é `[true,true,true,true]`.
  - Num tempdir, `write_tested_settings` devolve `true`, e o arquivo contém `"upscaler = xess\r\n"`, `"upscaler_mode = quality\r\n"` e `"frame_generation = 2x\r\n"`, e não contém `"upscaler = fsr"`.
  - Com um arquivo que já existe, contendo `"x"`, a função devolve `false` e o conteúdo continua `"x"`.
- [ ] **Passo 2:** rode os testes. Esperado: FALHAM.
- [ ] **Passo 3: Implementar.**
- [ ] **Passo 4:** rode os testes. Esperado: PASSAM.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: GTX runtimes only, and the settings tested on a GTX 1080`.

### Tarefa 8: Carimbo da compilação, relatório, backup e reparo

**Arquivos:**
- Criar: `launcher/src-tauri/src/report.rs` e `launcher/src-tauri/src/backup.rs`.
- Modificar:
  - `launcher/src-tauri/src/install.rs`, com o carimbo;
  - `launcher/src-tauri/src/process.rs`, no ramo `Kind::Shaders`, só se a Tarefa 1 tiver pedido;
  - `launcher/src-tauri/src/main.rs`.

**Interfaces:**
- Produz:
  - `pub fn current_stamp(larp_exe: &Path) -> Result<ShaderStamp>`, em `install.rs`. Junta o driver de `pccheck` e o SHA-256 do `vodka.exe`.
  - `pub fn stamp_is_stale(saved: &ShaderStamp, now: &ShaderStamp) -> bool`.
  - `pub fn scrub(text: &str, profile: &str, user: &str) -> String`. Troca o perfil por `%USERPROFILE%` e depois qualquer `\<user>\` restante por `\%USERNAME%\`.
  - `pub fn write_report(base: &Path, report: &PcReport, dest_dir: &Path) -> Result<PathBuf>`. Gera `VODKA-GTX10-report-YYYYMMDD-HHMMSS.zip` com:
    - `logs/play.log` e `logs/play-previous.log`, se existirem;
    - `system.txt`, com o `PcReport` em JSON e a versão do launcher;
    - `launcher-config.json`.

    Todos os textos passam por `scrub`.
  - `pub fn backup_saves(data_dir: &Path, backups: &Path) -> Result<Option<PathBuf>>`. Copia `data_dir` inteiro para `backups\data-YYYYMMDD-HHMMSS`. Devolve `None` quando `data_dir` não existe ou está vazio.
  - Comandos Tauri:
    - `shader_stamp(larp_exe) -> Reply<ShaderStamp>`;
    - `shader_stamp_stale(config) -> Reply<bool>`. Dá `true` só quando `config.wizard.shaders` existe e `stamp_is_stale` diz que mudou;
    - `make_report(config) -> Reply<PathBuf>`, que grava na Área de Trabalho e abre o Explorer com o arquivo selecionado;
    - `repair(config) -> Reply<()>`, que faz `backup_saves`, depois `updater::install_engine` no `install_dir` e depois `runtimes::install` para cada status que não está `Verified`.
  - `install_update` passa a chamar `backup_saves` antes de baixar.

- [ ] **Passo 1: Testes que falham.**
  - `scrub(r"C:\Users\Bob\x C:\Users\Bob\y", r"C:\Users\Bob", "Bob")` dá `r"%USERPROFILE%\x %USERPROFILE%\y"`.
  - `stamp_is_stale` é `true` quando o driver muda e `false` quando nada muda.
  - `backup_saves` de um tempdir com `7952987A\save.bin` cria a cópia com o mesmo conteúdo.
  - `backup_saves` de uma pasta inexistente dá `Ok(None)`.
- [ ] **Passo 2:** rode os testes. Esperado: FALHAM.
- [ ] **Passo 3: Implementar.**
- [ ] **Passo 4:** rode os testes. Esperado: PASSAM.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: shader stamp, report, save backups and repair`.

### Tarefa 9: Regra de avanço do assistente (TypeScript puro)

**Arquivos:**
- Criar: `launcher/src/wizard-steps.ts` e `launcher/src/wizard-steps.test.ts`.
- Modificar:
  - `launcher/tsconfig.json`, acrescentando `"exclude": ["src/**/*.test.ts"]`;
  - `launcher/package.json`, com o script `"test": "node --test src/*.test.ts"`.

**Interfaces:**
- Produz, sem importar nada:
  - `export type WizardStep = 'pc' | 'game' | 'engine' | 'components' | 'settings' | 'shaders' | 'play'`
  - `export const STEPS: readonly WizardStep[]`, nessa ordem.
  - `export interface WizardFacts { pcBlocking: number; gameOk: boolean; engineOk: boolean; requiredRuntimesOk: boolean; shadersDone: boolean; shadersSkipped: boolean }`
  - `export function canAdvance(step: WizardStep, f: WizardFacts): boolean`
  - `export function firstPending(f: WizardFacts): WizardStep`

- [ ] **Passo 1: Testes que falham**, com `node:test` e `node:assert/strict`. O teste importa `./wizard-steps.ts` com a extensão.

```ts
const ok = { pcBlocking: 0, gameOk: true, engineOk: true, requiredRuntimesOk: true, shadersDone: true, shadersSkipped: false }
assert.equal(canAdvance('pc', { ...ok, pcBlocking: 1 }), false)
assert.equal(canAdvance('game', { ...ok, gameOk: false }), false)
assert.equal(canAdvance('settings', { ...ok, shadersDone: false }), true)
assert.equal(canAdvance('shaders', { ...ok, shadersDone: false }), false)
assert.equal(canAdvance('shaders', { ...ok, shadersDone: false, shadersSkipped: true }), true)
assert.equal(firstPending({ ...ok, engineOk: false, requiredRuntimesOk: false }), 'engine')
assert.equal(firstPending({ ...ok, shadersDone: false }), 'shaders')
assert.equal(firstPending(ok), 'play')
```

- [ ] **Passo 2:** rode `node --test launcher/src/wizard-steps.test.ts`. Esperado: FALHA, porque o módulo não existe.
- [ ] **Passo 3: Implementar.** `settings` sempre avança. `play` é o último passo.
- [ ] **Passo 4:** rode o mesmo comando. Esperado: PASSA. Rode também `corepack pnpm --dir launcher build`. Esperado: o `tsc` passa.
- [ ] **Passo 5: Commit.** Mensagem: `launcher: wizard step rules`.

### Tarefa 10: Tela do assistente e entrada no `main.ts`

**Arquivos:**
- Criar: `launcher/src/wizard.ts`.
- Modificar:
  - `launcher/src/main.ts`, em `main()`, antes de `wireEvents()`;
  - `launcher/src/types.ts`, com `Wizard`, `ShaderStamp`, `PcReport`, `GpuClass`, `GameInfo` e `Problem`, espelhando o serde da Tarefa 4 à Tarefa 8;
  - `launcher/src/style.css`.

**Interfaces:**
- Consome:
  - os comandos `pc_check`, `default_install_dir`, `check_install_dir`, `inspect_game`, `install_engine`, `finish_install`, `install_runtimes`, `runtime_status`, `apply_tested_settings`, `start_process` (com `kind: 'shaders'` e depois `kind: 'play'`), `shader_stamp` e `save_config`;
  - os eventos `update-progress`, `runtime-progress`, `process-status` e `process-log`.
- Produz:
  - `export async function runWizard(root: HTMLElement, cfg: Config, save: (c: Config) => Promise<void>): Promise<void>`. Resolve quando a pessoa clica **Jogar** no passo 7 ou **Ir para o launcher**, com `cfg.wizard.done = true` já salvo.
  - `main.ts` faz `if (!config.wizard.done) await runWizard(app, config, saveConfigNow)` antes de montar a casca.
- O layout segue o esboço do spec: barra de etapas no topo, uma tela por passo, **Voltar** e **Próximo**, com o **Próximo** liberado por `canAdvance`.
- A cada passo concluído, grave `cfg.wizard.step = <próximo>` com `save_config`.
- O que é específico de cada passo:
  - **PC:** lista `problems`, com os bloqueantes em vermelho e os avisos em amarelo. Mostra o link do Visual C++, `https://aka.ms/vs/17/release/vc_redist.x64.exe`, aberto via `open_link` com a chave nova `vcredist`. Em `multi_gpu`, oferece o conserto `gpupref` do `pc_fix`, que já existe.
  - **Jogo:** usa o seletor de pasta (`open({ directory: true })`) e mostra o exe e o ID encontrados, ou a mensagem de erro.
  - **Motor:**
    1. Mostra o campo da pasta, com o valor padrão e o botão **Alterar**.
    2. Chama `check_install_dir`.
    3. Chama `install_engine`, com barra de progresso.
    4. Chama `finish_install`. O processo reinicia e retoma em `components`.
  - **Componentes:** mostra o tamanho e a licença de cada um e o botão **Baixar tudo**.
  - **Ajustes:** chama `apply_tested_settings`. Mostra resolução, upscaler (XeSS selecionado; FSR como opção), modo (qualidade selecionado) e geração de quadros (2× selecionado), reaproveitando `renderResolutionSelectHtml` e `renderUpscalerModeSelectHtml`, que precisam ser exportadas.
  - **Shaders:** mostra progresso X de Y por `process-status`, tempo estimado (decorrido × restante / feito, depois de 2% concluídos), **Cancelar** e **Pular**, que marca `shaders_skipped`. Ao terminar, chama `shader_stamp` e grava `cfg.wizard.shaders`.
  - **Jogar:** mostra o resumo e o botão **Jogar**.

- [ ] **Passo 1:** rode `corepack pnpm --dir launcher build`. Esperado: o `tsc` e o Vite passam.
- [ ] **Passo 2: Executar.**
  1. Rode `corepack pnpm --dir launcher tauri dev` com `VODKA_GTX10_LOCAL_RELEASE` apontando para uma pasta com o zip `.1` e o `SHA256SUMS.txt` dele.
  2. Percorra os passos 1 a 5 com a pasta de instalação `scratchpad\e2e\install`.
  3. Tire uma captura de cada passo, com a skill `run` ou com uma captura de tela.

  Esperado:
  - o **Próximo** só libera conforme as regras;
  - o processo reinicia depois do passo 3;
  - fechar e abrir de novo retoma no passo pendente.
- [ ] **Passo 3: Commit.** Mensagem: `launcher: setup wizard`.

### Tarefa 11: Corte do que é de RTX e tela normal da GTX

**Arquivos:**
- Modificar:
  - `launcher/src/main.ts`;
  - `launcher/src/controls.ts`;
  - `launcher/src-tauri/src/main.rs`, em `COMMUNITY_LINKS`;
  - `launcher/src-tauri/src/pcsetup.rs`.

**Interfaces:**
- `COMMUNITY_LINKS` passa a ser:
  - `project` → `https://github.com/CrazzyScorpion/vodka-gtx10`;
  - `issues` → `https://github.com/CrazzyScorpion/vodka-gtx10/issues`;
  - `upstream` → `https://github.com/skuza-oss/vodka`, só para crédito no Sobre;
  - `nvidia-driver`;
  - `vcredist`, que já entrou na Tarefa 4.

  Saem `fluxer`, `kofi` e `larpcity-releases`.

- [ ] **Passo 1: Remover ou esconder da interface:**
  - os banners de MFG e de DLSS (`renderMfgBannerOnPlay`, `renderDlssRuntimeCallouts`);
  - os campos de DLSS, DLSS-INT8, MFG e Ray Reconstruction;
  - as opções `dlss` de upscaler e de gerador;
  - as dicas da DualSense podem ficar.

  Na tela Jogar, acrescente:
  - os botões **Reparar instalação** e **Gerar relatório**;
  - o aviso de driver novo quando `shader_stamp_stale` der `true`, com o botão **Compilar agora**.

  No PC Setup, mantenha só as verificações úteis em GTX: `pagefile`, `hags`, `nvprofile`, `gpupref` e `shaders`.
- [ ] **Passo 2:** rode `grep -rn "dlss\|mfg\|fluxer\|kofi\|gtahub" launcher/src launcher/src-tauri/src`. Esperado: nenhuma ocorrência na interface visível. Os tipos ou campos de config que só restam para ler arquivos antigos ficam registrados no commit.
- [ ] **Passo 3:** rode o build e o `cargo test`. Esperado: PASSAM.
- [ ] **Passo 4: Commit.** Mensagem: `launcher: GTX main screen, without RTX-only features`.

### Tarefa 12: Traduções pt-BR

**Arquivos:**
- Criar: `launcher/src/locales/gtx.ts`, com `export const gtxPtBR: Record<string, string>`.
- Modificar: `launcher/src/locales/extra.ts`, para mesclar `gtxPtBR` em `extraLocales['pt-BR']`.

- [ ] **Passo 1:** rode `grep -o "t('[^']*'" launcher/src/wizard.ts launcher/src/main.ts`. Compare com as frases de `problems`, `game.rs` e `install.rs`, que vão ao `t()` como chaves. Liste as chaves que faltam no pt-BR.
- [ ] **Passo 2:** traduza todas para português do Brasil, com acentuação correta.
- [ ] **Passo 3: Verificar.** Abra o `tauri dev` com `language = pt-BR` e confira que o assistente não mostra nenhuma frase em inglês.
- [ ] **Passo 4: Commit.** Mensagem: `launcher: Brazilian Portuguese for the GTX 10 wizard`.

### Tarefa 13: Empacotamento do release

**Arquivos:**
- Criar: `scripts/package-gtx10.ps1`.
- Modificar:
  - `README.md` e `README.pt-BR.md`, com a seção completa;
  - `README.es.md`, `README.ru.md` e `README.zh-CN.md`, com a seção curta traduzida.

**Interfaces:**
- O script recebe `-EngineZip <caminho do .1>` e `-ExpectedEngineSha256 0b445bab…c800`. Ele:
  1. confere o hash do motor;
  2. exige o checkout limpo, como `build-release.ps1`;
  3. roda `corepack pnpm --dir launcher install --frozen-lockfile`, depois `build`, depois `cargo build --release --locked` em `launcher/src-tauri`, com `VODKA_BUILD_ID=<commit12>-<UTC>`;
  4. monta `dist\gtx10\vodka-gtx10-win64.zip` com:
     - todas as entradas do zip `.1`, exceto `README*.md` e `CHANGELOG.md`;
     - os `README*.md` e o `CHANGELOG.md` do checkout;
     - `VODKA-GTX10.exe`, que é o `larp-launcher.exe` renomeado;
  5. copia `VODKA-GTX10.exe` para `dist\gtx10\`;
  6. escreve `dist\gtx10\SHA256SUMS.txt`, com uma linha para cada um dos dois arquivos;
  7. confere de novo que o `vodka.exe` dentro do zip novo tem o mesmo SHA-256 do `vodka.exe` do zip `.1`.
- A seção nova do README, em pt-BR: "Baixe `VODKA-GTX10.exe` em Releases e abra. O assistente baixa o resto." Ela explica:
  - o aviso do SmartScreen ("Mais informações → Executar assim mesmo");
  - os ~20 min da compilação;
  - que o `start-gtx10.cmd` continua valendo.

- [ ] **Passo 1:** rode `.\scripts\package-gtx10.ps1 -EngineZip <scratchpad\rel-gtx10.1\vodka-gtx10-win64.zip> -ExpectedEngineSha256 0b445bab313e8a2f9f767f9200e137da714e0457abc64fa75cb6fa093691c800`. Esperado: três arquivos em `dist\gtx10` e a mensagem final com os dois hashes.
- [ ] **Passo 2:** confira os hashes com `Get-FileHash` e compare com o `SHA256SUMS.txt`. Esperado: são iguais.
- [ ] **Passo 3: Commit** do script e dos READMEs. Mensagem: `release: package the GTX 10 launcher with the gtx10.1 engine`.

### Tarefa 14: Teste de ponta a ponta nesta GTX 1080

Sem código. Segue o caminho de quem baixou só o launcher, usando o release local.

- [ ] **Passo 1: Preparar.**
  1. Copie `dist\gtx10\VODKA-GTX10.exe` para `scratchpad\e2e\Downloads\`.
  2. Defina `VODKA_GTX10_LOCAL_RELEASE=<repo>\dist\gtx10`.
  3. Abra o exe.
- [ ] **Passo 2: Percorrer o assistente.**
  1. Use uma pasta de instalação de teste: `scratchpad\e2e\Instalação GTX`. O nome com acento e espaço é proposital.
  2. Use o jogo real.
  3. Compile os shaders até o fim.
  4. Clique em **Jogar**.

  Esperado:
  - o passo 1 está todo verde nesta máquina;
  - a instalação reinicia a partir da pasta nova;
  - aparecem atalhos na Área de Trabalho e no Menu Iniciar (apague-os ao final);
  - o jogo chega à tela inicial sem a tradução de ~20 min, como na Tarefa 1.
- [ ] **Passo 3: Reabrir pelo exe baixado.** Abra de novo `e2e\Downloads\VODKA-GTX10.exe`. Esperado: ele abre a instalação existente.
- [ ] **Passo 4: Testar as funções de manutenção.** Teste **Gerar relatório**, **Reparar instalação** e o aviso de driver. Para o aviso, edite `wizard.shaders.driver` no `launcher-config.json`. Esperado:
  - o relatório contém `%USERPROFILE%` e não contém `C:\Users\User`;
  - o reparo cria `backups\data-*`.
- [ ] **Passo 5: Registrar.** Anote o resultado no spec. Se houver falha, volte à tarefa dona com superpowers:systematic-debugging.

### Tarefa 15: Publicar `v0.5.5-gtx10.2`

Este passo é público. Confirme com o usuário antes de executá-lo.

- [ ] **Passo 1: Enviar o branch.** Rode `git push fork gtx10-launcher:gtx10`. Esperado: avanço simples, porque o `gtx10` remoto ainda está em `aae0a7d`. Se não for, pare e pergunte.
- [ ] **Passo 2: Marcar a versão.**
  1. Crie a tag anotada `v0.5.5-gtx10.2` no commit enviado.
  2. Rode `git push fork v0.5.5-gtx10.2`.
- [ ] **Passo 3: Criar o release.**
  - Título: `VODKA for GTX 10 (Pascal), v0.5.5-gtx10.2 — launcher`.
  - Corpo: a seção do CHANGELOG mais a linha "Baixe só `VODKA-GTX10.exe`".
  - Anexos: `VODKA-GTX10.exe`, `vodka-gtx10-win64.zip` e `SHA256SUMS.txt`.
  - Marque como mais recente e não como pré-release.
  - Use `gh release create`. Se o `gh` faltar, instale com `winget install GitHub.cli`, e o usuário roda `gh auth login` uma vez.
- [ ] **Passo 4: Verificar.**
  1. Consulte `https://api.github.com/repos/CrazzyScorpion/vodka-gtx10/releases/latest`. Esperado: `tag_name` `v0.5.5-gtx10.2` e os três anexos.
  2. Abra o exe da Tarefa 14 sem a variável `VODKA_GTX10_LOCAL_RELEASE`. Esperado: o botão Atualizar diz que está em dia.
