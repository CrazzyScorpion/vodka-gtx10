# VODKA for GTX 10 (Pascal)

**English** · [Português](README.pt-BR.md) · [Español](README.es.md) · [Русский](README.ru.md) · [简体中文](README.zh-CN.md)

VODKA is a Windows x64 fork of `larp`, an Xbox Series compatibility layer. **This fork lets it run on NVIDIA GeForce GTX 10 cards (Pascal)**, which lack three features the layer needs: mesh shaders, shader barycentrics and inline ray tracing (DXR 1.1). It is VODKA v0.5.5 plus the GTX 10 fallbacks described below.

**This repository contains no game files, game code, game assets, saves, caches or proprietary SDK binaries.** You supply your own copy of the Xbox Series title. The project is not affiliated with or endorsed by the game's developer or publisher.

**Status: tested on one PC only** (GTX 1080 8 GB, driver 582.78, Core i5-12400F, 32 GB RAM, Windows 11, Series S profile). It was played there for hours. Other GTX 10 cards should take the same path, but nobody has tried them yet. Reports are welcome in Issues.

---

## What to expect on a GTX 1080

| | Measured on the test PC |
|---|---|
| Frame rate, light scenes | about 24–30 FPS |
| Frame rate, busy scenes | about 16–25 FPS |
| First start (empty shader cache) | about 20 minutes, once |
| Later starts | from 12 seconds to about a minute |

These are real rendered frames: Series S profile, 1920×1080 output, FSR upscaling in performance mode. FSR frame generation 2× doubles the frames shown and costs about 4 ms per real frame.

- **Ray-traced effects are off.** Every ray misses, so there are no ray-traced shadows or occlusion. The passes still run and write a defined result.
- **Video memory:** Series S used about 6.5–6.7 GB of the 8 GB card. The fallback itself takes about 900 MB of it.
- **RAM:** the process used about 20 GB. A large page file helps (VODKA's PC Setup asks for a commit limit of at least 36 GB).

## Quick start

### 1. What you need

- A GTX 10 card. 8 GB was tested; cards with less memory are untested.
- Windows 10 or 11, 64-bit (only Windows 11 was tested), and the [Microsoft Visual C++ 2015–2022 x64 redistributable](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist).
- [Rust](https://rustup.rs/) and Visual Studio Build Tools with the **C++ x64** workload and the **Windows SDK**. The SDK brings `dxc.exe`, which compiles the replacement shaders. The Rust version is pinned in `rust-toolchain.toml`, and rustup installs it by itself.
- [Git](https://git-scm.com/).

There is no release download yet: you build it yourself. It takes a few minutes.

### 2. Build

```powershell
git clone -b gtx10 https://github.com/CrazzyScorpion/vodka-gtx10
cd vodka-gtx10
cargo build --release --locked -p larp
```

This makes `target\release\vodka.exe` and the replacement shaders in `target\shader-replace\`. They include `target\shader-replace\no-rt\`, the shadow passes without ray tracing that a GTX 10 card needs.

### 3. Make a folder to play from

Choose a writable folder **outside** your game folder and outside the source checkout:

```powershell
$play = 'F:\vodka-gtx10'
New-Item -ItemType Directory -Force $play | Out-Null
Copy-Item target\release\vodka.exe $play
Copy-Item -Recurse target\shader-replace $play
.\scripts\get-runtimes.ps1 -Destination $play -Components D3D12,FSR,SDL3
```

`get-runtimes.ps1` downloads the Direct3D 12 Agility SDK runtime (required), FidelityFX FSR (upscaling and frame generation) and SDL3 (DualShock and DualSense pads), and checks their SHA-256 hashes. DLSS, Streamline and MFG-Unlocker need an RTX card, so leave them out.

### 4. Run

```powershell
cd F:\vodka-gtx10
$env:LARP_FSR_PATH   = Join-Path $PWD.Path 'fsr'
$env:LARP_RESOLUTION = '1920x1080'
Start-Process .\vodka.exe -NoNewWindow -Wait `
  -ArgumentList 'run', '"F:\Games\Xbox Series Title\game_scarlett_master.exe"', '--execute', '--console', 'series-s', '--', '-skipToIIS' `
  -RedirectStandardOutput play.log -RedirectStandardError play-errors.log
```

- Replace the game path with your own.
- `--console series-s` is required on these cards, because the default is Series X, which ran out of the 8 GB card's memory in testing.
- Leave out `-skipToIIS` to keep the intro video.
- Saves and the shader cache go to `%LOCALAPPDATA%\larp\`. Set `LARP_DATA_DIR` and `LARP_CACHE_DIR` to use other folders.

**The first start compiles shaders for about 20 minutes.** It is not frozen. Later starts take seconds.

In the game, **F10** opens the graphics settings and **F9** shows the frame rate. These settings were used in testing:

- FSR upscaler in performance mode, with FSR frame generation 2× if you like it.
- Global illumination **medium**: with *low*, flickering dark patches appeared on the GTX 1080.
- Texture detail one level down, most lighting options low, detail distance 0.75.

### The GUI launcher

VODKA's launcher (`vodka-launcher.exe`, built by `scripts\build-release.ps1`, which also needs Node.js and pnpm) was **not tested** on a GTX 10 card. Reading its code, nothing in it blocks these cards. Two warnings if you use it:

- **Do not accept its update offer.** It installs upstream VODKA, which has no GTX 10 support.
- Use one way to start the game per cache folder. The launcher sets other variables, and changing between the two makes the next start describe its pipelines again, which takes a while once.

## Something goes wrong?

| What you see | What to do |
|---|---|
| It closes at once, or the log says no D3D12 device | `D3D12\D3D12Core.dll` must sit beside `vodka.exe`. Run step 3's `get-runtimes.ps1` again. |
| It stops at the start and the log names `shader-replace` | Copy `target\shader-replace` (with its `no-rt` folder) beside `vodka.exe`. |
| Light shadows are missing | `shader-replace\no-rt\` is missing. Copy it again. |
| The first start takes very long | That is normal, about 20 minutes once. It also happens again after a driver update. |
| No FSR in the settings | Set `LARP_FSR_PATH` to the `fsr` folder, as in step 4. |
| A DualShock or DualSense pad does nothing | `SDL3.dll` must sit beside `vodka.exe`. Xbox pads work without it. |
| Spiky or missing triangles | Do not set `LARP_MESH_WINDOW_MIB` below 32 (see below). Otherwise, open an issue with `play.log`. |
| Stutter or out of video memory on a card under 8 GB | Untested. Try `LARP_MESH_WINDOWS=12`, which frees about 400 MB, and close overlays and browsers. |

When you report a problem, say which card, driver, Windows version and console profile you used, and attach `play.log` and `play-errors.log`.

## How it works

On a card without these features, VODKA chooses the fallbacks by itself. Each one is chosen by what the card reports, not by its name.

- **Mesh shaders run as compute.** A mesh program is translated as a compute shader that writes its vertices and triangles to a buffer. A pass-through vertex shader of the layer then draws them. Runs are recorded in batches: all of a batch's dispatches, one barrier, then all its draws. Indirect runs, whose size only the card knows, each get a window of a reserved (tiled) buffer.
- **The hybrid path.** A mesh program whose lanes work independently is translated twice instead: a small compute pass that writes only an index buffer, and the program itself as a vertex shader, drawn indexed. Programs that cannot use it keep the full compute path.
- **Barycentrics through a geometry stage.** Pixel shaders that read `SV_Barycentrics` or call `attributeAtVertex` read stand-in inputs instead. A geometry shader of the layer writes them, or the pass-through vertex shader behind a mesh program does.
- **Ray tracing below DXR 1.1.** No program is translated with ray queries. Each node test of a ray's walk misses, and the replacement shadow shaders use their `no-rt` builds.
- **Speed work for these cards:**
  - Tables the shaders read at every access live in the card's memory when the CPU cannot map it (no Resizable BAR or GPU upload heaps).
  - One dispatch writes a batch's draw headers.
  - Mesh outputs are stored in columns, so a wave's stores land side by side.
  - Compute programs read the view-shift table through a heap view.
  - On these cards, pixel and vertex programs read constants as 16-byte rows.

This fork is meant for GTX 10 cards. **On an RTX card, use [upstream VODKA](https://github.com/skuza-oss/vodka).** A few of the changes also apply to other cards: compute programs read view shifts through a table, and card tables are used wherever GPU upload heaps are missing. They were tested only on the GTX 1080.

### Switches

You need none of these to play. Each one is read when the game starts.

| Variable | Default | What it does |
|---|---|---|
| `LARP_MESH_VS_MODE` | on | `0` turns the hybrid path off: every mesh program then runs as full compute. |
| `LARP_MESH_WINDOWS` | 24 | Windows for indirect mesh runs, 0 to 256. Each window takes `LARP_MESH_WINDOW_MIB` of video memory. |
| `LARP_MESH_WINDOW_MIB` | 32 | Memory behind each window: 1, 2, 4, 8, 16 or 32 MiB. A run that writes more loses the rest of its triangles. The largest run seen in play wrote 30 MiB. |
| `LARP_MESH_BATCH` | on | `0` records each mesh run by itself. Use it to rule batching in or out when you look for a bug. |
| `LARP_CARD_TABLES` | on* | `0` keeps the shader tables in upload memory, as upstream does. *On only where the CPU cannot map the card's memory. |
| `LARP_MESH_COMPUTE` | off | `1` forces mesh shaders as compute on any card. For developers. |
| `LARP_BARY_FALLBACK` | off | `1` forces the barycentrics stand-ins (and so mesh shaders as compute) on any card. For developers. |
| `LARP_RT` | — | `0`, `false` or `no` turns inline ray queries off on any card, as on GTX 10. This is not upstream's `off`, which keeps the queries and gives them an empty scene. |
| `LARP_BARY_WHY` | off | `1` prints why a pixel shader with too many inputs for the stand-ins was refused. |

`LARP_BARY` and `LARP_VTX` also appear in the code. They are the semantic names of the stand-in shader inputs, not switches.

## Building a release package

`.\scripts\build-release.ps1` builds `vodka.exe` (with `-C target-cpu=x86-64-v3`, so the CPU needs AVX2) and the launcher, then packs `dist\vodka-win64.zip` with the `no-rt` shaders. It needs Node.js, pnpm and WebView2 for the launcher. See [VODKA's README](https://github.com/skuza-oss/vodka/blob/v0.5.5/README.md#build-from-source) for the details. That build and the launcher were not tested on a GTX 10 card.

Under GPL-3.0, if you publish a binary, publish the exact source it was built from alongside it.

## Credits

This work stands on other people's work. Here is who did what, and what this fork uses of it.

**Code used**

- **qhukz13**, pull request 2581: the two fallbacks the whole port grows from. Mesh programs are translated as compute and drawn through a pass-through vertex shader (`mesh_vs`). Barycentrics come from a geometry stage (`bary_gs`, `rect_bary_gs`). The PR also brought its tests and its shader-cache keying. It was ported by hand, renamed and extended here.
- **timbot103**: an audit of pull requests 2580 and 2581. Its findings became fixes that are part of the ported code: the sink slot that draws nothing, the topology restored after a fallback draw, interpolation taken from the vertex shader, the barycentrics stage limited to triangles, and moved inputs placed in the lowest free register.
- **kazmc99**, [larpcity/larp](https://github.com/larpcity/larp) pull request 1918: ray tracing below DXR 1.1 with every ray a miss, and shader replacements built without ray queries (`no-rt`). It was adapted to this tree. The PR's automatic lowering of the game's ray-tracing settings was not ported.

**The bases this fork builds on**

- **[VODKA](https://github.com/skuza-oss/vodka) by skuza**, v0.5.5: the tree this fork is based on, with everyone VODKA credits in [its README](https://github.com/skuza-oss/vodka/blob/v0.5.5/README.md#license-and-credits).
- **[larpcity/larp](https://github.com/larpcity/larp)** and its contributors: the layer itself. The port was merged onto larp v1.3.0 before it moved to VODKA.
- **[larp-amd](https://github.com/iceboerg00/larp-amd) by iceboerg00**: the tree where the fallbacks were first written as larp code.
- **[VIctory-LITE](https://github.com/vix0e0e/VIctory-LITE) by vix0e0e**: the tree pull request 2581 was first hand-ported onto.
- **[VIctory](https://github.com/Marvisak/VIctory) by Marvisak** and contributors: the original compatibility layer under all of these.
- **[gamingwithhomie/larp](https://github.com/gamingwithhomie/larp)** (Community Enhanced larp) and its contributors, part of the larp base.

**Ideas used**

- Notes on GTX 10 mesh emulation ("meshemu") gave two ideas: running lane-independent mesh programs as vertex shaders (the hybrid path), and skipping empty indirect runs through ExecuteIndirect's count buffer. Who wrote those notes is not recorded here. If they are yours, open an issue and this credit will name you.

**Studied, not used**

- [gleb4456/LARP-no-rtx-fix](https://github.com/gleb4456/LARP-no-rtx-fix): its option that skips the far sun-shadow cascades was measured at about +0.7 FPS. It also let sunlight through walls in testing, so it is not in this build.
- cgz12345/larp-nomesh-patch, Mikulovefirefly/VIctory-GTX1080Ti and DanShag/deVIant were read for comparison. This fork's mesh batching was written independently.

**People and tools**

- **CrazzyScorpion** (this repository) directed the work and ran every in-game test on the GTX 1080.
- Most of the code was written with **Claude** (Anthropic), through Claude Code. That includes the hand-port of pull request 2581, the moves to larp and to VODKA, batches and windows, card tables, mesh headers, columns, view shifts, the fix that keeps mesh positions exact (without it, flickering black spots appeared on meshes) and the translator half of constants as rows.
- **Codex** (OpenAI) wrote the layer half of constants as rows.
- Parts of the window code and of the hybrid path came from earlier agent sessions in OpenCode and other tools, whose model is not always recorded.
- **Microsoft**: the Direct3D 12 Agility SDK, the DirectX Shader Compiler, and the `windows` crate (used for the device checks of `vodka translate --pipelines`).

## License

GPL-3.0-or-later, like VODKA and larp. See [LICENSE](LICENSE). Third-party code keeps its own notices.

---

## For whoever wants to continue

### First job: catch up with upstream

This fork is based on VODKA **v0.5.5**, and upstream has moved on since. The fallbacks live mostly in new files, plus hooks in the draw path, the pipeline builder and the translator. Porting them forward is mechanical but large. Expect conflicts in `draw.rs`, `pipeline/host.rs` and `lower.rs`. After the port, test in the game again.

### Where the code is

| Part | Files | Start at |
|---|---|---|
| Which fallbacks are on | `crates/larp-gpu/src/host.rs` (device creation), `crates/larp-gpu/src/rt.rs` | `set_host_barycentrics`, `set_host_mesh_shaders`, `rt::inline_rt` |
| Mesh as compute (translator) | `crates/larp-shader/src/emit/lower.rs`, `shader.rs` (`MeshOut`), `mesh_vs.rs` | `mesh_as_compute`, `MeshOut` |
| Hybrid path | `crates/larp-shader/src/emit/mod.rs` (`hybrid_mesh`), `lower.rs` (`MeshPass`, `hybrid_blocked`), `crates/larp-gpu/src/pipeline.rs` | `Shader::indexed_mesh`, `HostPipeline::mesh_compute` |
| Batches and windows | `crates/larp-gpu/src/mesh_fallback.rs` (start with its module comment), `draw.rs` | `mesh_batch_slot`, `flush_mesh_batch_for` |
| Mesh headers | `crates/larp-gpu/src/mesh_headers.rs` | `write` |
| Barycentrics | `crates/larp-shader/src/emit/bary_gs.rs`, `rect.rs`, `lower.rs` | `bary_gs`, `place_fallback_inputs` |
| No inline ray tracing | `crates/larp-gpu/src/rt.rs`, `crates/larp-shader/src/emit/intersect.rs`, `apps/larp/build.rs`, `shader_replace.rs` | `inline_rt`, the miss in `intersect.rs` |
| Card tables | `crates/larp-gpu/src/cardtables.rs`, `host.rs` | `cardtables::on`, `Host::tables_send` |
| View shifts, constants as rows | `crates/larp-gpu/src/pipeline/host.rs`, `descriptor/host.rs`, `draw.rs`, `crates/larp-shader/src/emit/lower.rs` | `by_table`, `constants_as_rows` |
| Offline check | `apps/larp/src/translate.rs` | `vodka translate --pipelines <path>` builds the fallback pipelines on your card |
| Tests | `crates/larp-shader/src/emit/fallback_tests.rs`, plus tests beside the code | `cargo test --release -p larp-shader -p larp-gpu -p larp` |

### Open leads, roughly by promise

1. **Window layout.** With 24 windows of 32 MiB, batches ended for want of a free window 56–220 times a frame. More, smaller windows (for example 48 × 16 MiB) were slightly faster in one comparison, but runs larger than a window lose triangles. Time the layouts against each other inside one session. Sessions differ by about 1 FPS, so a comparison across sessions cannot settle it.
2. **Packed meshes.** The card itself could place every run in one buffer: a small dispatch reads each run's group count and writes the dispatch and draw arguments. That would remove the windows and free about 700 MB. It was half built and is not in this branch. Estimated gain: 1–8 % of the frame.
3. **Indexed draws for the meshes on the full compute path.** There every corner is its own vertex: 3 vertex-shader runs per triangle against about 0.9 with an index buffer. The hybrid path already draws indexed. Estimate: 0.3–1.2 ms a frame in busy scenes.
4. **Wide loads where alignment is proven.** On Pascal a raw load of N dwords takes N fetches, while structured loads fetch two dwords at a time. Estimate: 0.6–0.9 ms a frame.
5. **Memory Windows moves off the card.** DXGI counts memory that Windows has moved to system RAM as still on the card. Compare Windows' *GPU Process Memory* counters with `LARP_MEM_LOG=1` at a slow spot. Smaller heaps and higher residency priority for buffers read every frame are the things to try.
6. **Slower over long sessions.** In one 93-minute session the same load got 10–25 % slower near the end. Reload the save at a slow spot: if it is fast again, something accumulates.
7. **Two threads that run out of heap room at once** each make a new 128 MiB heap, and the extra one stays until exit. This was seen once.

### Tried and refuted

- Cold shader code as the main cost: at most 2.5 ms a frame.
- Overlapping the work on a second queue: every pairing tried was slower (3–33 %).
- Root views against descriptor tables for the mesh path: no difference. The cost was the output layout, which is now fixed by columns.
- Reordering dispatches within a batch: about 0.3 ms at best.
- View shifts through a table in vertex programs: no gain, so compute programs only.
- Small windows beside the large ones: they cut batches but lost FPS.
- Skipping the far sun-shadow cascades: +0.7 FPS, but sunlight came through walls.
- Turning fast math off against the black spots: that only hid them. The cause was inexact position arithmetic, now fixed by the `exact` flag.

### How to measure

- The log's frame line comes every 5 seconds, with fps, ms per frame, draws per frame and the mesh counts (batches, why they ended, hybrid runs, sampled run sizes). Compare medians in bands of draws per frame: draws explain most of the variation.
- `LARP_CARD_TIMES=1` times the card's work by kind. It costs 6–9 ms a frame itself, so compare timed runs only with timed runs.
- For repeatable sessions, start from the same save copy (`LARP_DATA_DIR`), with its own cache (`LARP_CACHE_DIR`), and hold the camera with an input script (`LARP_INPUT_SCRIPT`). Run each setting twice, in reversed order.

### Pitfalls

- Any change under `crates/larp-shader` changes the translator's identity, so every shader is translated again at the next start (about 20 minutes). Batch translator changes. Register any new `larp-shader` module in `larp_shader::sources()`, or stale translations are reused.
- Keep the `exact` flag for mesh programs run as compute (`lower.rs`) and its test. Without it the depth and colour passes disagree in the last bit, and the EQUAL depth test drops pixels.
- Keep each reserved window buffer within 4 GiB of address. Past that, the GTX 1080 drew broken geometry.
- The `cardtables` device tests (`#[ignore]`) assert a card without GPU upload heaps, so they fail on cards that have them. Run device tests with `--test-threads=1`.
- Judge pictures by many full-size frames, never by one small screenshot.
- Never build or run tests while the game is running on the same PC.
