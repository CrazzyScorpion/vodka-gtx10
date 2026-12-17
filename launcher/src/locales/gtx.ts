// Brazilian Portuguese for the GTX 10 edition: the setup wizard, the new parts of the main
// screen, and the messages the Rust side sends to them. No imports, so node --test can load it.

export const gtxPtBR: Record<string, string> = {
  // Setup wizard: frame and steps
  Setup: 'Configuração',
  'Minimize window': 'Minimizar janela',
  'Close window': 'Fechar janela',
  Back: 'Voltar',
  Next: 'Avançar',
  'This PC': 'Este PC',
  Game: 'Jogo',
  Engine: 'Motor',
  Components: 'Componentes',
  Settings: 'Configurações',
  Shaders: 'Shaders',
  Play: 'Jogar',
  'Check this PC': 'Verificar este PC',
  'Choose the game folder': 'Escolha a pasta do jogo',
  'Install the engine': 'Instalar o motor',
  'Download the components': 'Baixar os componentes',
  'Picture settings': 'Ajustes de imagem',
  'Build the shaders': 'Compilar os shaders',
  'Ready to play': 'Pronto para jogar',

  // This PC
  'Checking this PC…': 'Verificando este PC…',
  'Graphics card': 'Placa de vídeo',
  'Not found': 'Não encontrada',
  'Video memory': 'Memória de vídeo',
  'NVIDIA driver': 'Driver NVIDIA',
  'Memory (RAM)': 'Memória (RAM)',
  'Free disk space': 'Espaço livre em disco',
  AVX2: 'AVX2',
  Yes: 'Sim',
  No: 'Não',
  'Visual C++ runtime': 'Runtime do Visual C++',
  Installed: 'Instalado',
  Missing: 'Ausente',
  'Everything the game needs is here.': 'Tudo o que o jogo precisa está aqui.',
  'VODKA GTX 10 runs the Xbox Series version of the game on NVIDIA GeForce GTX 10 cards. This is what the launcher found.':
    'O VODKA GTX 10 roda a versão de Xbox Series do jogo em placas NVIDIA GeForce GTX 10. Isto é o que o launcher encontrou.',
  'This PC has more than one graphics card: after the components, the launcher sets Windows to run vodka.exe on the NVIDIA card.':
    'Este PC tem mais de uma placa de vídeo: depois dos componentes, o launcher configura o Windows para rodar o vodka.exe na placa NVIDIA.',
  'Download Visual C++': 'Baixar o Visual C++',
  'Check again': 'Verificar de novo',

  // Game folder
  'Found {0}, title {1}.': 'Encontrado: {0}, título {1}.',
  "The folder of the game's Xbox Series version, with game_scarlett_master.exe and MicrosoftGame.config. The launcher never downloads or changes game files.":
    'A pasta da versão de Xbox Series do jogo, com o game_scarlett_master.exe e o MicrosoftGame.config. O launcher nunca baixa nem altera arquivos do jogo.',
  'No folder chosen': 'Nenhuma pasta escolhida',
  'Choose folder…': 'Escolher pasta…',

  // Engine
  'Choose the install folder': 'Escolha a pasta de instalação',
  'The engine is installed in {0}.': 'O motor está instalado em {0}.',
  'Restarting from the install folder…': 'Reabrindo a partir da pasta de instalação…',
  'Starting…': 'Iniciando…',
  'The launcher downloads vodka-gtx10-win64.zip from the latest release of CrazzyScorpion/vodka-gtx10 and checks its SHA-256 before writing anything. Then it starts again from the install folder.':
    'O launcher baixa o vodka-gtx10-win64.zip do release mais recente de CrazzyScorpion/vodka-gtx10 e confere o SHA-256 antes de gravar qualquer coisa. Depois, ele reabre a partir da pasta de instalação.',
  'Install folder': 'Pasta de instalação',
  'Change…': 'Alterar…',
  Install: 'Instalar',

  // Components
  'About {0} · {1}': 'Cerca de {0} · {1}',
  Verified: 'Verificado',
  "Four runtimes the engine needs, each from its maker's official download and checked by SHA-256. DLSS is not here: it needs an RTX card.":
    'Quatro runtimes de que o motor precisa, cada um baixado do site oficial do fabricante e conferido por SHA-256. O DLSS não está aqui: ele precisa de uma placa RTX.',
  'Download all': 'Baixar todos',

  // Picture settings
  'Writing the settings…': 'Gravando os ajustes…',
  'The settings tested on a GTX 1080 were written: XeSS in quality mode, 2× frame generation, 60 FPS, textures one level down, low shadows and reflections, no HDR, vignette or dark screen edges. F10 in the game changes them.':
    'Os ajustes testados em uma GTX 1080 foram gravados: XeSS no modo qualidade, geração de quadros 2×, 60 FPS, texturas um nível abaixo, sombras e reflexos no baixo, sem HDR, vinheta nem bordas escuras. O F10 dentro do jogo muda esses ajustes.',
  'This game already had its settings.ini: it was kept as it is. Change the main ones here, or with F10 in the game.':
    'Este jogo já tinha o próprio settings.ini, que foi mantido como estava. Mude os ajustes principais aqui ou com o F10 dentro do jogo.',
  Resolution: 'Resolução',
  Upscaler: 'Upscaler',
  'Upscaler mode': 'Modo do upscaler',
  'Frame generation': 'Geração de quadros',
  'Ultra quality': 'Ultra qualidade',
  Quality: 'Qualidade',
  Balanced: 'Equilibrado',
  Performance: 'Desempenho',
  'Ultra performance': 'Ultra desempenho',
  Off: 'Desligado',

  // Shaders
  '{0} of {1}': '{0} de {1}',
  '{0} elapsed': '{0} decorridos',
  'about {0} left': 'faltam cerca de {0}',
  "The engine translates the game's shaders once, so the first start does not wait for them: about 5 minutes on a 12-thread processor, and the PC is busy meanwhile. The start screen still prepares the graphics for a while after that.":
    'O motor traduz os shaders do jogo uma única vez, para a primeira abertura não esperar por eles: cerca de 5 minutos em um processador de 12 threads, e o PC fica ocupado nesse tempo. Depois disso, a tela inicial ainda prepara os gráficos por um tempo.',
  'Shaders built for driver {0}.': 'Shaders compilados para o driver {0}.',
  Cancel: 'Cancelar',
  'Build again': 'Compilar de novo',
  'Build shaders': 'Compilar shaders',
  Skip: 'Pular',
  'Skipping is allowed: the first start then stays on the start screen for about 20 minutes while the game builds them.':
    'Dá para pular: nesse caso, a primeira abertura fica na tela inicial por cerca de 20 minutos enquanto o jogo compila os shaders.',

  // Ready to play
  'Console profile': 'Perfil do console',
  Picture: 'Imagem',
  'frame generation {0}': 'geração de quadros {0}',
  'frame generation off': 'geração de quadros desligada',
  'Creating bindings.ini in the install folder': 'Criando o bindings.ini na pasta de instalação',
  Built: 'Compilados',
  'Skipped: the first start takes about 20 minutes': 'Pulados: a primeira abertura leva cerca de 20 minutos',
  'Everything is in place. The launcher also made a "VODKA GTX 10" shortcut on the Desktop and in the Start menu.':
    'Tudo pronto. O launcher também criou um atalho "VODKA GTX 10" na Área de Trabalho e no menu Iniciar.',
  'Open the launcher': 'Abrir o launcher',

  // Main screen
  'Stopping…': 'Parando…',
  'Canceling…': 'Cancelando…',
  Stop: 'Parar',
  'Size of the game window.': 'Tamanho da janela do jogo.',
  'Draws at a lower resolution and upscales the picture.': 'Desenha em resolução menor e amplia a imagem.',
  'The engine changed since the shaders were built: the next start builds them again. Building them now is faster.':
    'O motor mudou desde que os shaders foram compilados: a próxima abertura vai compilá-los de novo. Compilar agora é mais rápido.',
  'Build now': 'Compilar agora',
  Maintenance: 'Manutenção',
  'Repairing…': 'Reparando…',
  'Repair installation': 'Reparar a instalação',
  'Make a report': 'Gerar um relatório',
  'Repair downloads the engine and any changed component again, after a backup of your saves. The report is a zip on the Desktop to attach to an issue; your Windows user name is taken out of it.':
    'O reparo baixa de novo o motor e qualquer componente alterado, depois de um backup dos seus saves. O relatório é um zip na Área de Trabalho para anexar a uma issue; o seu nome de usuário do Windows é retirado dele.',
  'Repairing the installation…': 'Reparando a instalação…',
  'Repaired: the engine and the components are verified. Your saves were backed up in the backups folder.':
    'Reparado: o motor e os componentes foram verificados. Há um backup dos seus saves na pasta backups.',
  'Report saved on the Desktop: {0}': 'Relatório salvo na Área de Trabalho: {0}',
  'Modified from default': 'Alterado em relação ao padrão',
  '<strong>Tested on a GTX 1080:</strong> XeSS in quality mode with FSR 2× frame generation. DLSS needs an RTX card.':
    '<strong>Testado em uma GTX 1080:</strong> XeSS no modo qualidade com a geração de quadros 2× do FSR. O DLSS precisa de uma placa RTX.',
  'Apply the tested setup': 'Aplicar a configuração testada',
  'Auto grows the launcher with its window, so a maximized window on a big screen gets bigger text and controls.':
    'No Auto, o launcher cresce com a janela: maximizado em uma tela grande, o texto e os controles ficam maiores.',
  'Applies to the VODKA launcher and all in-game overlays (F9 performance HUD, F10 menu, pipeline progress). Default: Ember.':
    'Vale para o launcher do VODKA e para todos os overlays do jogo (HUD de desempenho no F9, menu do F10, progresso dos pipelines). Padrão: Ember.',
  'Fine-tune individual background, surface, text, and accent colors for both launcher and overlays.':
    'Ajuste uma a uma as cores de fundo, superfície, texto e destaque do launcher e dos overlays.',
  'Project on GitHub': 'Projeto no GitHub',
  'Report a problem': 'Relatar problema',
  'GitHub issues': 'Issues no GitHub',
  'Based on VODKA by skuza': 'Baseado no VODKA, de skuza',
  'Coming from another port?': 'Vindo de outro port?',
  'Looking for saves of other ports…': 'Procurando saves de outros ports…',
  "No saves of other ports found automatically. Pick that port's folder (the one with its .exe or its data folder).":
    'Nenhum save de outro port foi encontrado automaticamente. Escolha a pasta desse port (a que tem o .exe dele ou a pasta data).',
  'Saves of other ports': 'Saves de outros ports',
  'Select the folder of the other port': 'Selecione a pasta do outro port',

  // Upscaling tab descriptions
  'Render at a lower internal resolution and reconstruct cleanly with XeSS or FSR.':
    'Renderiza em resolução interna menor e reconstrói a imagem com XeSS ou FSR.',
  'Higher quality renders more native pixels; Performance gives more FPS. Native renders at full resolution (Series X only, needs the most VRAM).':
    'Qualidade maior renderiza mais pixels nativos; Desempenho dá mais FPS. O Nativo renderiza em resolução cheia (só no Series X, e pede mais VRAM).',
  'Post-upscale sharpening strength (FSR uses its built-in RCAS).':
    'Intensidade da nitidez depois do upscaling (o FSR usa o próprio RCAS).',
  'FSR works on any GPU (2×); XeSS runs at 2× on NVIDIA/AMD. Auto picks FSR on GTX cards.':
    'O FSR funciona em qualquer GPU (2×); o XeSS roda em 2× em NVIDIA/AMD. O Auto escolhe o FSR em placas GTX.',
  'Reduces input latency, especially helpful with frame generation.':
    'Reduz a latência de entrada, o que ajuda principalmente com geração de quadros.',
  'Locks presents to your display refresh (sync interval 1) to eliminate screen tearing, including with frame generation when supported by your driver.':
    'Trava a apresentação dos quadros na taxa de atualização do monitor (intervalo de sincronia 1) para acabar com o tearing, inclusive com geração de quadros quando o driver permite.',

  // Problems found on this PC (pccheck.rs)
  'GTX 16 cards were never tested with this build.': 'Placas GTX 16 nunca foram testadas com esta versão.',
  'RTX cards run better on the official VODKA.': 'Placas RTX rodam melhor no VODKA oficial.',
  'This graphics card is not supported. VODKA GTX 10 needs an NVIDIA GeForce GTX 10 card.':
    'Esta placa de vídeo não é compatível. O VODKA GTX 10 precisa de uma placa NVIDIA GeForce GTX 10.',
  'Windows has no graphics driver for this card: install the NVIDIA GeForce driver, restart, then check again.':
    'O Windows está sem driver de vídeo para esta placa: instale o driver NVIDIA GeForce, reinicie e verifique de novo.',
  'This processor has no AVX2, which vodka.exe needs.': 'Este processador não tem AVX2, que o vodka.exe exige.',
  'The Microsoft Visual C++ 2015–2022 x64 runtime is missing.': 'Falta o runtime x64 do Microsoft Visual C++ 2015–2022.',
  'Less than 6 GB free on the drive of the default install folder: choose a folder on another drive at the engine step.':
    'Menos de 6 GB livres na unidade da pasta de instalação padrão: no passo do motor, escolha uma pasta em outra unidade.',
  'Less than 6 GB of video memory: textures may drop.': 'Menos de 6 GB de memória de vídeo: as texturas podem perder qualidade.',
  'Less than 16 GB of RAM: the game may stutter.': 'Menos de 16 GB de RAM: o jogo pode engasgar.',

  // Game folder errors (game.rs)
  "No MicrosoftGame.config here. Choose the folder of the game's Xbox Series version.":
    'Não há MicrosoftGame.config aqui. Escolha a pasta da versão de Xbox Series do jogo.',
  'MicrosoftGame.config cannot be read': 'Não foi possível ler o MicrosoftGame.config',
  'MicrosoftGame.config names no .exe.': 'O MicrosoftGame.config não indica nenhum .exe.',
  "This is the PC version's folder. Choose the Xbox Series version.":
    'Esta é a pasta da versão de PC. Escolha a versão de Xbox Series.',

  // Install folder errors (install.rs)
  'Choose a full folder path, with its drive letter.': 'Escolha o caminho completo da pasta, com a letra da unidade.',
  'vodka.exe cannot start from a path with [, ] or `. Choose another folder.':
    'O vodka.exe não abre a partir de um caminho com [, ] ou `. Escolha outra pasta.',
  'Program Files needs administrator rights. Choose another folder, such as C:\\Games\\VODKA-GTX10.':
    'A pasta Program Files (Arquivos de Programas) exige direitos de administrador. Escolha outra pasta, como C:\\Jogos\\VODKA-GTX10.',
  'The install folder cannot be the game folder or inside it.':
    'A pasta de instalação não pode ser a pasta do jogo nem ficar dentro dela.',
  'The game folder cannot be inside the install folder.': 'A pasta do jogo não pode ficar dentro da pasta de instalação.',
  'Not enough free space on this drive: VODKA GTX 10 needs about 6 GB for the engine and its shader cache. Choose a folder on another drive.':
    'Não há espaço livre suficiente nesta unidade: o VODKA GTX 10 precisa de cerca de 6 GB para o motor e o cache de shaders. Escolha uma pasta em outra unidade.',
  'The downloaded launcher could not remember the install ({error:#}): from now on, open VODKA-GTX10.exe from {}.':
    'O launcher baixado não conseguiu guardar onde ficou a instalação ({error:#}): daqui em diante, abra o VODKA-GTX10.exe em {}.',
  'The Desktop and Start menu shortcuts could not be created ({error:#}): open VODKA-GTX10.exe from {}.':
    'Não foi possível criar os atalhos na Área de Trabalho e no menu Iniciar ({error:#}): abra o VODKA-GTX10.exe em {}.',
  'Windows does not let this folder be written to. Choose a folder of your own, such as C:\\Games\\VODKA-GTX10.':
    'O Windows não deixa gravar nesta pasta. Escolha uma pasta sua, como C:\\Jogos\\VODKA-GTX10.',
  'Starting PowerShell to create the shortcuts': 'Abrindo o PowerShell para criar os atalhos',
  'PowerShell could not create the shortcuts': 'O PowerShell não conseguiu criar os atalhos',

  // Components (runtimes.rs)
  'Microsoft’s Direct3D 12 runtime.': 'O runtime do Direct3D 12 da Microsoft.',
  'Window and controller support.': 'Suporte a janela e controle.',
  'FSR upscaling and universal 2× frame generation for any Direct3D 12 GPU.':
    'Upscaling FSR e geração de quadros 2× universal para qualquer GPU Direct3D 12.',
  'XeSS Super Resolution and Frame Generation + XeLL (2× on NVIDIA/AMD, 2×–4× on Intel Arc).':
    'XeSS Super Resolution e Frame Generation + XeLL (2× em NVIDIA/AMD, 2×–4× em Intel Arc).',
  'Downloading official archive': 'Baixando o pacote oficial',
  'Verifying archive files': 'Verificando os arquivos do pacote',
  'Installing verified files': 'Instalando os arquivos verificados',

  // Engine download (updater.rs) and the launcher's own locks (main.rs)
  'Verifying SHA-256 checksum…': 'Verificando o checksum SHA-256…',
  'Installing the engine…': 'Instalando o motor…',
  'Release is missing SHA256SUMS.txt — cannot verify update integrity':
    'O release não tem SHA256SUMS.txt — não dá para verificar a integridade',
  'Another installation or update is already in progress': 'Outra instalação ou atualização já está em andamento',
  'An installation is already in progress': 'Uma instalação já está em andamento',
  'Runtime installation is in progress': 'A instalação dos runtimes está em andamento',
  'Stop the game before installing the engine': 'Feche o jogo antes de instalar o motor',
  'Stop the game before repairing': 'Feche o jogo antes de reparar',
  'Backing up the saves before the repair': 'Fazendo backup dos saves antes do reparo',
  'Backing up the saves before the update': 'Fazendo backup dos saves antes da atualização',
  'The Desktop folder could not be located': 'A pasta da Área de Trabalho não foi encontrada',
  'Choose vodka.exe first': 'Escolha o vodka.exe primeiro',

  // Shader build failures (process.rs)
  'Shader preparation crashed (0xC0000005). Click Prepare Shaders again: finished shaders are kept, so it continues where it stopped. If it keeps crashing, update your GPU driver, set your Windows pagefile to System Managed, and close other heavy apps.':
    'A preparação dos shaders travou (0xC0000005). Clique em Preparar shaders de novo: os shaders prontos são mantidos, então ela continua de onde parou. Se continuar travando, atualize o driver da placa de vídeo, deixe o arquivo de paginação do Windows como Gerenciado pelo sistema e feche outros aplicativos pesados.',
  'Windows ran out of virtual memory / pagefile (os error 1455): Your Windows commit limit was exhausted. Set Windows pagefile to System Managed in PC Setup (with 20+ GB free on your Windows drive), close heavy background apps, and restart Windows.':
    'O Windows ficou sem memória virtual / arquivo de paginação (os error 1455): o limite de memória do Windows se esgotou. Deixe o arquivo de paginação como Gerenciado pelo sistema em Configurar PC (com 20 GB ou mais livres na unidade do Windows), feche aplicativos pesados em segundo plano e reinicie o Windows.',
}

/** Messages with a name or a path inside: the English shape and its translation. */
export const gtxPtBRPatterns: readonly [RegExp, string][] = [
  [/^This launcher is made for (.+); this folder has (.+)\.$/, 'Este launcher é feito para o $1; esta pasta tem o $2.'],
  [/^(.+) is missing in this folder\.$/, 'O $1 não está nesta pasta.'],
  [/^Copying the launcher to (.+)$/, 'Copiando o launcher para $1'],
  [/^Fetching checksums for v(.+)…$/, 'Buscando os checksums da v$1…'],
  [/^Downloading VODKA v(.+)…$/, 'Baixando o VODKA v$1…'],
  [/^Checking (.+) for VODKA updates$/, 'Consultando os releases de $1'],
  [/^SHA-256 mismatch for (.+): expected (\w+), got (\w+)$/, 'O SHA-256 de $1 não confere: esperado $2, obtido $3'],
  [/^The release has no (.+)$/, 'O release não tem $1'],
  [/^Verifying (.+)$/, 'Verificando $1'],
  [/^Downloading (.+)$/, 'Baixando $1'],
  [/^Reading (.+)$/, 'Lendo $1'],
]

const HOLE = /\{[^{}]*\}/g

/** A table entry with `{…}` holes, matched against a text whose holes are filled in. */
interface Template {
  shape: RegExp
  holes: string[]
  translation: string
}

const templateCache = new WeakMap<Record<string, string>, Template[]>()

// Keys with holes and at least three letters around them, the longest first, so
// "Reset {0}" is not tried before "Reset tab {0}" and "{0} · {1}" is never a template.
function templates(table: Record<string, string>): Template[] {
  let list = templateCache.get(table)
  if (list) return list
  const weighed: [number, Template][] = []
  for (const [key, translation] of Object.entries(table)) {
    const holes = key.match(HOLE)
    const literal = key.replace(HOLE, '')
    if (!holes || (literal.match(/[A-Za-z]/g) ?? []).length < 3) continue
    const source = key.split(HOLE).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')
    weighed.push([literal.length, { shape: new RegExp(`^${source}$`, 's'), holes, translation }])
  }
  list = weighed.sort((a, b) => b[0] - a[0]).map(([, template]) => template)
  templateCache.set(table, list)
  return list
}

// The translation with each hole given the value the same hole had in the text; a value
// that is itself an entry (an English setting name) is translated too.
function fill(template: Template, values: string[], table: Record<string, string>): string {
  const used = template.holes.map(() => false)
  return template.translation.replace(HOLE, hole => {
    const index = template.holes.findIndex((name, i) => !used[i] && name === hole)
    if (index < 0) return hole
    used[index] = true
    const value = values[index]
    return Object.hasOwn(table, value) ? table[value] : value
  })
}

function translateOne(text: string, table: Record<string, string>, patterns: readonly [RegExp, string][]): string | null {
  if (Object.hasOwn(table, text)) return table[text]
  for (const [shape, translation] of patterns) {
    if (shape.test(text)) return text.replace(shape, translation)
  }
  for (const template of templates(table)) {
    const values = template.shape.exec(text)
    if (values) return fill(template, values.slice(1), table)
  }
  return null
}


/**
 * Translates a text by the table, then by the patterns. An error chain ("context: cause", as
 * Rust's {:#} writes it) that matches neither as a whole is translated part by part; parts
 * with no translation stay in English.
 */
export function translateText(text: string, table: Record<string, string>, patterns: readonly [RegExp, string][]): string {
  const whole = translateOne(text, table, patterns)
  if (whole !== null) return whole
  // "Section · 15" and "Reading x: error y": each part on its own, the outer separator first.
  for (const separator of [' · ', ': ']) {
    const parts = text.split(separator)
    if (parts.length > 1) return parts.map(part => translateText(part, table, patterns)).join(separator)
  }
  return text
}

/**
 * A text as the screen holds it, with the spaces of the markup around it: translated
 * whole, or else without those spaces, which are put back.
 */
export function translateShown(text: string, table: Record<string, string>, patterns: readonly [RegExp, string][]): string {
  if (!/[A-Za-z]/.test(text)) return text
  const whole = translateText(text, table, patterns)
  if (whole !== text) return whole
  const core = text.trim()
  if (core === text) return text
  const start = text.indexOf(core)
  return text.slice(0, start) + translateText(core, table, patterns) + text.slice(start + core.length)
}

