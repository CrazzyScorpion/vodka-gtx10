# 适用于 GTX 10 (Pascal) 的 VODKA

[English](README.md) · [Português](README.pt-BR.md) · [Español](README.es.md) · [Русский](README.ru.md) · **简体中文**

VODKA 是 `larp`（一个 Xbox Series 兼容层）的 Windows x64 fork。**这个 fork 让它能在 NVIDIA GeForce GTX 10 系列显卡（Pascal）上运行**，这些显卡缺少兼容层所需的三项功能：mesh shader、着色器重心坐标（shader barycentrics）和内联光线追踪（DXR 1.1）。它就是 VODKA v0.5.5 加上下文所述的 GTX 10 回退方案（fallback）。

**本仓库不包含任何游戏文件、游戏代码、游戏资源、存档、缓存或专有 SDK 二进制文件。** 你需要自备该 Xbox Series 游戏的副本。本项目与该游戏的开发商或发行商没有关联，也未获得其认可。

**状态：仅在一台 PC 上测试过**（GTX 1080 8 GB，驱动 582.78，Core i5-12400F，32 GB 内存，Windows 11，Series S 配置）。在这台机器上已经玩了好几个小时。其他 GTX 10 显卡应该会走同样的路径，但目前还没有人试过。欢迎在 Issues 中反馈。

---

## 在 GTX 1080 上的预期表现

| | 在测试 PC 上的实测结果 |
|---|---|
| 帧率，轻负载场景 | 约 24–30 FPS |
| 帧率，高负载场景 | 约 16–25 FPS |
| 首次启动（着色器缓存为空） | 约 20 分钟，仅此一次 |
| 之后的启动 | 12 秒到约一分钟 |

以上都是真实渲染的帧：Series S 配置，1920×1080 输出，FSR 超分辨率（性能模式）。FSR 帧生成 2× 可让显示的帧数翻倍，代价是每个真实帧约 4 ms。

- **光线追踪效果已关闭。** 每条光线都判为未命中（miss），因此没有光线追踪阴影或遮蔽。这些 pass 仍会执行，并写出确定的结果。
- **显存：** Series S 配置占用了这张 8 GB 显卡约 6.5–6.7 GB 显存。其中回退方案本身占用约 900 MB。
- **内存：** 进程占用约 20 GB。较大的页面文件会有帮助（VODKA 的 PC Setup 要求提交限制至少为 36 GB）。

## 快速开始

### 1. 所需条件

- 一张 GTX 10 系列显卡。测试的是 8 GB 版本；显存更小的显卡未经测试。
- 64 位 Windows 10 或 11（仅测试过 Windows 11），以及 [Microsoft Visual C++ 2015–2022 x64 可再发行组件](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist)。
- [Rust](https://rustup.rs/)，以及安装了 **C++ x64** 工作负载和 **Windows SDK** 的 Visual Studio Build Tools。SDK 自带 `dxc.exe`，用于编译替换着色器。Rust 版本已在 `rust-toolchain.toml` 中固定，rustup 会自动安装。
- [Git](https://git-scm.com/)。

目前还没有可下载的发布版本：需要你自己构建。只需几分钟。

### 2. 构建

```powershell
git clone -b gtx10 https://github.com/CrazzyScorpion/vodka-gtx10
cd vodka-gtx10
cargo build --release --locked -p larp
```

这会生成 `target\release\vodka.exe`，以及位于 `target\shader-replace\` 的替换着色器。其中包括 `target\shader-replace\no-rt\`，即 GTX 10 显卡所需的、不使用光线追踪的阴影 pass。

### 3. 创建一个用于运行游戏的文件夹

选择一个可写的文件夹，它要位于游戏文件夹**之外**，也要位于源代码检出目录之外：

```powershell
$play = 'F:\vodka-gtx10'
New-Item -ItemType Directory -Force $play | Out-Null
Copy-Item target\release\vodka.exe $play
Copy-Item -Recurse target\shader-replace $play
.\scripts\get-runtimes.ps1 -Destination $play -Components D3D12,FSR,SDL3
```

`get-runtimes.ps1` 会下载 Direct3D 12 Agility SDK 运行时（必需）、FidelityFX FSR（超分辨率和帧生成）以及 SDL3（用于 DualShock 和 DualSense 手柄），并校验它们的 SHA-256 哈希值。DLSS、Streamline 和 MFG-Unlocker 需要 RTX 显卡，所以不要加上它们。

### 4. 运行

```powershell
cd F:\vodka-gtx10
$env:LARP_FSR_PATH   = Join-Path $PWD.Path 'fsr'
$env:LARP_RESOLUTION = '1920x1080'
Start-Process .\vodka.exe -NoNewWindow -Wait `
  -ArgumentList 'run', '"F:\Games\Xbox Series Title\game_scarlett_master.exe"', '--execute', '--console', 'series-s', '--', '-skipToIIS' `
  -RedirectStandardOutput play.log -RedirectStandardError play-errors.log
```

- 把游戏路径换成你自己的。
- 在这些显卡上必须使用 `--console series-s`，因为默认是 Series X，而 Series X 在测试中耗尽了这张 8 GB 显卡的显存。
- 去掉 `-skipToIIS` 可以保留开场视频。
- 存档和着色器缓存保存在 `%LOCALAPPDATA%\larp\`。设置 `LARP_DATA_DIR` 和 `LARP_CACHE_DIR` 可以改用其他文件夹。

**首次启动时会编译着色器，大约需要 20 分钟。** 程序并没有卡死。之后的启动只需几秒。

在游戏中，**F10** 打开图形设置，**F9** 显示帧率。测试时使用了以下设置：

- FSR 超分辨率，性能模式；喜欢的话可以再开启 FSR 帧生成 2×。
- 全局光照设为**中**：设为*低*时，GTX 1080 上出现了闪烁的暗斑。
- 纹理细节降低一档，大多数光照选项设为低，细节距离 0.75。

### 图形界面启动器

VODKA 的启动器（`vodka-launcher.exe`，由 `scripts\build-release.ps1` 构建，该脚本还需要 Node.js 和 pnpm）在 GTX 10 显卡上**未经测试**。从代码来看，其中没有任何会阻止这些显卡运行的内容。如果你要使用它，请注意两点：

- **不要接受它提示的更新。** 它会安装上游 VODKA，而上游版本不支持 GTX 10。
- 同一个缓存文件夹只用一种方式启动游戏。启动器会设置不同的变量，在两种方式之间切换会让下一次启动重新描述其 pipeline，这一次会花上一段时间。

## 出问题了？

| 你看到的现象 | 解决办法 |
|---|---|
| 程序立即关闭，或日志显示没有 D3D12 设备 | `D3D12\D3D12Core.dll` 必须放在 `vodka.exe` 旁边。重新运行第 3 步中的 `get-runtimes.ps1`。 |
| 程序在启动时停住，日志中提到 `shader-replace` | 把 `target\shader-replace`（连同其中的 `no-rt` 文件夹）复制到 `vodka.exe` 旁边。 |
| 光源阴影缺失 | 缺少 `shader-replace\no-rt\`。重新复制一次。 |
| 首次启动耗时很长 | 这是正常的，约 20 分钟，仅此一次。更新驱动后也会再出现一次。 |
| 设置中没有 FSR | 按第 4 步的做法，将 `LARP_FSR_PATH` 设为 `fsr` 文件夹。 |
| DualShock 或 DualSense 手柄没有反应 | `SDL3.dll` 必须放在 `vodka.exe` 旁边。Xbox 手柄不需要它也能用。 |
| 三角形出现尖刺或缺失 | 不要把 `LARP_MESH_WINDOW_MIB` 设得低于 32（见下文）。否则，请附上 `play.log` 提交 issue。 |
| 显存低于 8 GB 的显卡出现卡顿或显存不足 | 未经测试。可以试试 `LARP_MESH_WINDOWS=12`（可释放约 400 MB），并关闭叠加层（overlay）和浏览器。 |

报告问题时，请说明你使用的显卡、驱动、Windows 版本和主机配置（console profile），并附上 `play.log` 和 `play-errors.log`。

## 工作原理

在不具备这些功能的显卡上，VODKA 会自动选择回退方案。每一项都依据显卡自身报告的信息来选择，而不是依据显卡名称。

- **mesh shader 以 compute 方式运行。** mesh 程序被翻译成一个 compute shader，由它把顶点和三角形写入缓冲区。随后由兼容层的一个直通（pass-through）顶点着色器把它们绘制出来。各次运行按批次录制：先是一个批次的全部 dispatch，然后是一个 barrier，再是该批次的全部 draw。间接运行的规模只有显卡知道，每个间接运行各分到一个预留（tiled）缓冲区中的一个窗口。
- **混合路径。** 如果一个 mesh 程序的各个 lane 彼此独立工作，它会改为被翻译两次：一个只写入索引缓冲区的小型 compute pass，以及作为顶点着色器的程序本身，以索引方式绘制。无法使用这条路径的程序则保留完整的 compute 路径。
- **通过几何阶段提供重心坐标。** 读取 `SV_Barycentrics` 或调用 `attributeAtVertex` 的像素着色器改为读取替代输入。这些输入由兼容层的一个几何着色器写入，或由 mesh 程序背后的直通顶点着色器写入。
- **低于 DXR 1.1 时的光线追踪。** 不会有任何程序在翻译时使用 ray query。光线遍历中的每一次节点测试都判为未命中，替换的阴影着色器使用它们的 `no-rt` 版本。
- **针对这些显卡的速度优化：**
  - 着色器每次访问都要读取的表，在 CPU 无法映射显存时（没有 Resizable BAR 或 GPU upload heaps）存放在显卡显存中。
  - 一个批次的 draw 头（header）由一次 dispatch 写入。
  - mesh 输出按列存储，这样一个 wave 的写入会落在相邻的位置。
  - compute 程序通过一个堆视图（heap view）读取视图偏移（view shift）表。
  - 在这些显卡上，像素程序和顶点程序以 16 字节行的方式读取常量。

本 fork 面向 GTX 10 显卡。**在 RTX 显卡上，请使用[上游 VODKA](https://github.com/skuza-oss/vodka)。** 部分改动也适用于其他显卡：compute 程序通过表读取视图偏移，并且凡是缺少 GPU upload heaps 的地方都会使用显存表（card tables）。这些改动只在 GTX 1080 上测试过。

### 开关

正常游玩不需要以下任何开关。每个开关都在游戏启动时读取。

| 变量 | 默认值 | 作用 |
|---|---|---|
| `LARP_MESH_VS_MODE` | 开 | `0` 关闭混合路径：此时所有 mesh 程序都以完整 compute 方式运行。 |
| `LARP_MESH_WINDOWS` | 24 | 间接 mesh 运行所用的窗口数，0 到 256。每个窗口占用 `LARP_MESH_WINDOW_MIB` 的显存。 |
| `LARP_MESH_WINDOW_MIB` | 32 | 每个窗口背后的内存：1、2、4、8、16 或 32 MiB。写入量超过这个值的运行会丢失其余的三角形。游戏中观察到的最大一次运行写入了 30 MiB。 |
| `LARP_MESH_BATCH` | 开 | `0` 让每次 mesh 运行单独录制。排查 bug 时，可用它确认或排除批处理是否为原因。 |
| `LARP_CARD_TABLES` | 开* | `0` 让着色器表留在 upload 内存中，与上游的做法相同。*仅在 CPU 无法映射显存时开启。 |
| `LARP_MESH_COMPUTE` | 关 | `1` 在任何显卡上强制以 compute 方式运行 mesh shader。供开发者使用。 |
| `LARP_BARY_FALLBACK` | 关 | `1` 在任何显卡上强制使用重心坐标替代输入（因而也强制 mesh shader 以 compute 方式运行）。供开发者使用。 |
| `LARP_RT` | — | `0`、`false` 或 `no` 会在任何显卡上关闭内联 ray query，与 GTX 10 上的情况相同。这与上游的 `off` 不同：后者保留 query，只是给它们一个空场景。 |
| `LARP_BARY_WHY` | 关 | `1` 会打印某个像素着色器因输入过多、无法使用替代输入而被拒绝的原因。 |

代码中还会出现 `LARP_BARY` 和 `LARP_VTX`。它们是替代着色器输入的语义名，不是开关。

## 构建发布包

`.\scripts\build-release.ps1` 会构建 `vodka.exe`（使用 `-C target-cpu=x86-64-v3`，因此 CPU 需要支持 AVX2）和启动器，然后打包出包含 `no-rt` 着色器的 `dist\vodka-win64.zip`。启动器需要 Node.js、pnpm 和 WebView2。详情请见 [VODKA 的 README](https://github.com/skuza-oss/vodka/blob/v0.5.5/README.md#build-from-source)。该构建方式和启动器都未在 GTX 10 显卡上测试过。

根据 GPL-3.0，如果你发布二进制文件，请同时发布构建它所用的完全一致的源代码。

## 致谢

这项工作建立在他人的工作之上。下面列出了谁做了什么，以及本 fork 用到了其中哪些内容。

**使用的代码**

- **qhukz13**，pull request 2581：整个移植工作所依托的两个回退方案。mesh 程序被翻译成 compute，并通过一个直通顶点着色器（`mesh_vs`）绘制。重心坐标来自一个几何阶段（`bary_gs`、`rect_bary_gs`）。该 PR 还带来了它的测试和着色器缓存的键计算方式。它在这里经过了手工移植、重命名和扩展。
- **timbot103**：对 pull request 2580 和 2581 的审计。其中的发现转化成了修复，这些修复已包含在移植的代码中：不绘制任何内容的 sink 槽位、回退绘制之后恢复图元拓扑、插值方式取自顶点着色器、重心坐标阶段仅限于三角形，以及把被移动的输入放到最低的空闲寄存器中。
- **kazmc99**，[larpcity/larp](https://github.com/larpcity/larp) pull request 1918：低于 DXR 1.1 时的光线追踪（所有光线都判为未命中），以及不使用 ray query 构建的着色器替换（`no-rt`）。它被适配到了本代码树。该 PR 中自动降低游戏光线追踪设置的功能没有被移植。

**本 fork 所基于的项目**

- **skuza 的 [VODKA](https://github.com/skuza-oss/vodka)**，v0.5.5：本 fork 所基于的代码树，连同 VODKA 在[其 README](https://github.com/skuza-oss/vodka/blob/v0.5.5/README.md#license-and-credits) 中致谢的所有人。
- **[larpcity/larp](https://github.com/larpcity/larp)** 及其贡献者：兼容层本身。在迁移到 VODKA 之前，移植工作先合并到了 larp v1.3.0 上。
- **iceboerg00 的 [larp-amd](https://github.com/iceboerg00/larp-amd)**：回退方案最早以 larp 代码形式写成的代码树。
- **vix0e0e 的 [VIctory-LITE](https://github.com/vix0e0e/VIctory-LITE)**：pull request 2581 最初被手工移植到的代码树。
- **Marvisak 的 [VIctory](https://github.com/Marvisak/VIctory)** 及其贡献者：以上所有项目底层最初的兼容层。
- **[gamingwithhomie/larp](https://github.com/gamingwithhomie/larp)**（Community Enhanced larp）及其贡献者，它是 larp 基础的一部分。

**借鉴的思路**

- 关于 GTX 10 mesh 模拟（“meshemu”）的笔记提供了两个思路：把各 lane 相互独立的 mesh 程序作为顶点着色器运行（即混合路径），以及通过 ExecuteIndirect 的 count 缓冲区跳过空的间接运行。这里没有记录这些笔记的作者。如果它们出自你手，请提交 issue，这条致谢会写上你的名字。

**研究过但未采用**

- [gleb4456/LARP-no-rtx-fix](https://github.com/gleb4456/LARP-no-rtx-fix)：它那个跳过远处太阳阴影级联的选项，实测约 +0.7 FPS。但在测试中它也让阳光穿透了墙壁，因此没有放进这个版本。
- 还阅读了 cgz12345/larp-nomesh-patch、Mikulovefirefly/VIctory-GTX1080Ti 和 DanShag/deVIant 作为比较。本 fork 的 mesh 批处理是独立编写的。

**人员与工具**

- **CrazzyScorpion**（本仓库）主导了这项工作，并在 GTX 1080 上完成了所有游戏内测试。
- 大部分代码是通过 Claude Code 借助 **Claude**（Anthropic）编写的。其中包括 pull request 2581 的手工移植、向 larp 和 VODKA 的迁移、批次与窗口、显存表、mesh 头、列式存储、视图偏移、让 mesh 位置保持精确的修复（没有它，mesh 上会出现闪烁的黑斑），以及“常量按行读取”中翻译器的那一半。
- **Codex**（OpenAI）编写了“常量按行读取”中兼容层的那一半。
- 窗口代码和混合路径的部分内容来自更早的、在 OpenCode 和其他工具中进行的 agent 会话，所用的模型并不总有记录。
- **Microsoft**：Direct3D 12 Agility SDK、DirectX Shader Compiler，以及 `windows` crate（用于 `vodka translate --pipelines` 的设备检查）。

## 许可证

GPL-3.0-or-later，与 VODKA 和 larp 相同。见 [LICENSE](LICENSE)。第三方代码保留其各自的声明。

---

## 写给想继续这项工作的人

### 首要任务：跟上上游

本 fork 基于 VODKA **v0.5.5**，而上游此后已经继续发展。回退方案主要位于新文件中，另外在绘制路径、pipeline 构建器和翻译器中加了一些钩子（hook）。把它们移植到新版本是机械性的工作，但工作量很大。预计 `draw.rs`、`pipeline/host.rs` 和 `lower.rs` 中会出现冲突。移植之后，请重新在游戏中测试。

### 代码位置

| 部分 | 文件 | 从这里看起 |
|---|---|---|
| 启用哪些回退方案 | `crates/larp-gpu/src/host.rs`（设备创建）、`crates/larp-gpu/src/rt.rs` | `set_host_barycentrics`、`set_host_mesh_shaders`、`rt::inline_rt` |
| mesh 以 compute 方式运行（翻译器） | `crates/larp-shader/src/emit/lower.rs`、`shader.rs`（`MeshOut`）、`mesh_vs.rs` | `mesh_as_compute`、`MeshOut` |
| 混合路径 | `crates/larp-shader/src/emit/mod.rs`（`hybrid_mesh`）、`lower.rs`（`MeshPass`、`hybrid_blocked`）、`crates/larp-gpu/src/pipeline.rs` | `Shader::indexed_mesh`、`HostPipeline::mesh_compute` |
| 批次与窗口 | `crates/larp-gpu/src/mesh_fallback.rs`（先看它的模块注释）、`draw.rs` | `mesh_batch_slot`、`flush_mesh_batch_for` |
| mesh 头 | `crates/larp-gpu/src/mesh_headers.rs` | `write` |
| 重心坐标 | `crates/larp-shader/src/emit/bary_gs.rs`、`rect.rs`、`lower.rs` | `bary_gs`、`place_fallback_inputs` |
| 无内联光线追踪 | `crates/larp-gpu/src/rt.rs`、`crates/larp-shader/src/emit/intersect.rs`、`apps/larp/build.rs`、`shader_replace.rs` | `inline_rt`、`intersect.rs` 中的 miss |
| 显存表 | `crates/larp-gpu/src/cardtables.rs`、`host.rs` | `cardtables::on`、`Host::tables_send` |
| 视图偏移、常量按行读取 | `crates/larp-gpu/src/pipeline/host.rs`、`descriptor/host.rs`、`draw.rs`、`crates/larp-shader/src/emit/lower.rs` | `by_table`、`constants_as_rows` |
| 离线检查 | `apps/larp/src/translate.rs` | `vodka translate --pipelines <path>` 会在你的显卡上构建回退 pipeline |
| 测试 | `crates/larp-shader/src/emit/fallback_tests.rs`，以及代码旁边的测试 | `cargo test --release -p larp-shader -p larp-gpu -p larp` |

### 待跟进的线索，大致按潜力排序

1. **窗口布局。** 使用 24 个 32 MiB 的窗口时，每帧有 56–220 次批次因为没有空闲窗口而结束。更多、更小的窗口（例如 48 × 16 MiB）在一次对比中略快，但大于窗口的运行会丢失三角形。请在同一次会话内对各种布局计时比较。不同会话之间相差约 1 FPS，所以跨会话的比较无法得出结论。
2. **打包的 mesh。** 显卡本身就可以把每次运行都放进同一个缓冲区：由一个小 dispatch 读取每次运行的 group 数量，并写出 dispatch 和 draw 参数。这样可以去掉窗口，并释放约 700 MB。这部分只做了一半，不在这个分支中。预计收益：帧时间的 1–8 %。
3. **为完整 compute 路径上的 mesh 使用索引绘制。** 在这条路径上，每个角都是单独的顶点：每个三角形需要 3 次顶点着色器运行，而使用索引缓冲区时约为 0.9 次。混合路径已经使用索引绘制。估计：高负载场景中每帧 0.3–1.2 ms。
4. **在已证明对齐的地方使用宽加载。** 在 Pascal 上，N 个 dword 的 raw load 需要 N 次读取，而 structured load 每次读取两个 dword。估计：每帧 0.6–0.9 ms。
5. **被 Windows 移出显卡的内存。** DXGI 会把 Windows 已移到系统内存中的那部分内存仍算作在显卡上。请在帧率较低的地点，将 Windows 的 *GPU Process Memory*（GPU 进程内存）计数器与 `LARP_MEM_LOG=1` 的结果进行比较。值得尝试的是更小的堆，以及为每帧都会读取的缓冲区设置更高的驻留优先级。
6. **长时间游玩后变慢。** 在一次 93 分钟的会话中，同样的负载在接近结束时慢了 10–25 %。在变慢的地点重新载入存档：如果又变快了，就说明有东西在累积。
7. **两个线程同时耗尽堆空间时**，会各自新建一个 128 MiB 的堆，多出来的那个会一直保留到程序退出。这种情况只见过一次。

### 已尝试并被否定的思路

- 着色器冷代码是主要开销：最多只占每帧 2.5 ms。
- 在第二个队列上重叠执行工作：尝试过的每种组合都更慢（3–33 %）。
- mesh 路径中 root view 与描述符表的对比：没有差别。开销来自输出布局，现在已通过列式存储解决。
- 在批次内重新排列 dispatch 顺序：最多约 0.3 ms。
- 在顶点程序中通过表读取视图偏移：没有收益，所以只用于 compute 程序。
- 在大窗口之外再加小窗口：批次数减少了，但 FPS 下降了。
- 跳过远处的太阳阴影级联：+0.7 FPS，但阳光会穿透墙壁。
- 关闭 fast math 来消除黑斑：这只是把黑斑掩盖了。真正的原因是位置运算不精确，现已通过 `exact` 标志修复。

### 如何测量

- 日志中的帧信息行每 5 秒输出一次，包含 fps、每帧毫秒数、每帧 draw 数以及 mesh 计数（批次数、批次结束的原因、混合路径运行次数、抽样的运行大小）。按每帧 draw 数分区间比较中位数：draw 数可以解释大部分波动。
- `LARP_CARD_TIMES=1` 按类别统计显卡工作的耗时。它本身每帧就要花 6–9 ms，所以开启计时的测试只能与同样开启计时的测试比较。
- 要让会话可重复，请从同一份存档副本（`LARP_DATA_DIR`）开始，使用它自己的缓存（`LARP_CACHE_DIR`），并用输入脚本（`LARP_INPUT_SCRIPT`）固定镜头。每种设置各运行两次，第二轮按相反顺序进行。

### 常见陷阱

- `crates/larp-shader` 下的任何改动都会改变翻译器的标识，因此下次启动时所有着色器都会重新翻译（约 20 分钟）。请把翻译器的改动集中起来一起做。任何新的 `larp-shader` 模块都要在 `larp_shader::sources()` 中注册，否则会复用过时的翻译结果。
- 保留以 compute 方式运行的 mesh 程序所用的 `exact` 标志（`lower.rs`）及其测试。没有它，深度 pass 和颜色 pass 会在最低位上不一致，EQUAL 深度测试就会丢弃像素。
- 每个预留的窗口缓冲区都要保持在 4 GiB 的地址范围之内。超出这个范围时，GTX 1080 画出了错误的几何体。
- `cardtables` 设备测试（`#[ignore]`）断言显卡不支持 GPU upload heaps，因此在支持它们的显卡上会失败。运行设备测试时请使用 `--test-threads=1`。
- 判断画面要看大量全尺寸帧，绝不能只看一张小截图。
- 游戏在同一台 PC 上运行时，绝不要构建或运行测试。
