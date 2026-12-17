#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bindings;
mod backup;
mod config;
mod game;
mod gpu;
mod gtx;
mod hardware;
mod install;
mod pccheck;
mod preset;
mod report;
mod pcsetup;
mod process;
mod runtimes;
mod settings;
mod updater;

use std::{
    fs,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

use anyhow::{Context, Result, ensure};
use config::{Config, LaunchOptions, validate_path};
use serde::Serialize;
use settings::Values;
use tauri::{AppHandle, Manager, State, WindowEvent, async_runtime};

#[derive(Clone)]
struct Launcher {
    base: PathBuf,
    /// What the launcher that handed off to this one could not do (`install::note_args`).
    notes: Vec<String>,
    operations: Arc<Mutex<()>>,
    settings_io: Arc<Mutex<()>>,
    runner: process::Runner,
}

type Reply<T> = std::result::Result<T, String>;

fn reply<T>(result: Result<T>) -> Reply<T> {
    result.map_err(|error| format!("{error:#}"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Bootstrap {
    app_version: String,
    config: Config,
    config_path: PathBuf,
    default_launch: LaunchOptions,
    definitions: Vec<settings::Definition>,
    notice: Option<String>,
    notes: Vec<String>,
}

#[tauri::command]
fn bootstrap(state: State<'_, Launcher>) -> Bootstrap {
    let (config, notice) = match Config::load(&state.base) {
        Ok(config) => (config, None),
        Err(error) => (Config::initial(&state.base), Some(format!("{error:#}"))),
    };
    Bootstrap {
        app_version: updater::CURRENT_VERSION.to_owned(),
        config,
        config_path: state.base.join("launcher-config.json"),
        default_launch: LaunchOptions::default(),
        definitions: settings::definitions(),
        notice,
        notes: state.notes.clone(),
    }
}

#[tauri::command]
fn hardware_info() -> hardware::Hardware {
    hardware::detect()
}

/// The wizard's PC step: what this PC has, and what blocks or deserves a warning.
#[tauri::command]
async fn pc_check(install_dir: Option<PathBuf>) -> Reply<pccheck::PcCheck> {
    async_runtime::spawn_blocking(move || {
        let report = pccheck::pc_report(install_dir.as_deref());
        let problems = pccheck::problems(&report);
        pccheck::PcCheck { report, problems }
    })
    .await
    .map_err(|error| error.to_string())
}

/// The wizard's game step: the folder's executable and title ID, or why it is refused.
#[tauri::command]
fn inspect_game(dir: PathBuf) -> Reply<game::GameInfo> {
    reply(game::inspect(&dir))
}

/// The wizard's settings step: writes the settings tested on a GTX 1080 unless the
/// player already has a settings.ini. Returns whether it wrote one.
#[tauri::command]
fn apply_tested_settings(data_dir: PathBuf) -> Reply<bool> {
    reply(preset::write_tested_settings(&data_dir))
}

#[tauri::command]
fn check_path(key: String, path: PathBuf) -> Reply<()> {
    reply(validate_path(&key, &path))
}

#[tauri::command]
fn save_config(state: State<'_, Launcher>, config: Config) -> Reply<()> {
    let _lock = state.settings_io.lock().unwrap();
    reply(config.save(&state.base))
}

#[tauri::command]
fn load_settings(state: State<'_, Launcher>, data_dir: PathBuf) -> Reply<Values> {
    let _lock = state.settings_io.lock().unwrap();
    reply(config::data_dir(&data_dir).and_then(|dir| settings::load(&dir)))
}

#[tauri::command]
fn save_settings(state: State<'_, Launcher>, data_dir: PathBuf, changes: Values) -> Reply<Values> {
    let _lock = state.settings_io.lock().unwrap();
    reply(config::data_dir(&data_dir).and_then(|dir| settings::save(&dir, &changes)))
}

#[tauri::command]
fn load_bindings(
    state: State<'_, Launcher>,
    bindings_path: PathBuf,
    game_dir: PathBuf,
) -> Reply<bindings::BindingsPayload> {
    let _lock = state.settings_io.lock().unwrap();
    let target = bindings::resolve_path(&bindings_path, &game_dir, &state.base);
    reply(bindings::load(&target))
}

#[tauri::command]
fn save_bindings(
    state: State<'_, Launcher>,
    bindings_path: PathBuf,
    game_dir: PathBuf,
    bindings: bindings::Bindings,
) -> Reply<bindings::BindingsPayload> {
    let _lock = state.settings_io.lock().unwrap();
    let target = bindings::resolve_path(&bindings_path, &game_dir, &state.base);
    reply(bindings::save(&target, bindings))
}

#[tauri::command]
fn reset_bindings(
    state: State<'_, Launcher>,
    bindings_path: PathBuf,
    game_dir: PathBuf,
) -> Reply<bindings::BindingsPayload> {
    let _lock = state.settings_io.lock().unwrap();
    let target = bindings::resolve_path(&bindings_path, &game_dir, &state.base);
    reply(bindings::save(&target, bindings::Bindings::default()))
}

#[tauri::command]
fn start_process(
    app: AppHandle,
    state: State<'_, Launcher>,
    config: Config,
    kind: process::Kind,
    changes: Values,
) -> Reply<()> {
    let _operation = state
        .operations
        .try_lock()
        .map_err(|_| "Runtime installation is in progress".to_owned())?;
    let _settings = state.settings_io.lock().unwrap();
    reply(state.runner.start(app, &state.base, config, kind, changes))
}

#[tauri::command]
fn stop_process(state: State<'_, Launcher>) -> Reply<()> {
    reply(state.runner.stop())
}

#[tauri::command]
async fn runtime_status(larp_exe: PathBuf) -> Reply<Vec<runtimes::Status>> {
    async_runtime::spawn_blocking(move || {
        let root = process::runtime_dir(&larp_exe).ok();
        runtimes::list(root.as_deref())
    })
    .await
    .map_err(|error| error.to_string())
}

fn runtime_operation(
    state: &Launcher,
    exe: &Path,
    action: impl FnOnce(&Path) -> Result<()>,
) -> Result<Vec<runtimes::Status>> {
    let _operation = state
        .operations
        .try_lock()
        .map_err(|_| anyhow::anyhow!("An installation is already in progress"))?;
    ensure!(
        !state.runner.busy(),
        "Stop the current LARP operation before installing runtimes"
    );
    let root = process::runtime_dir(exe)?;
    action(&root)?;
    Ok(runtimes::list(Some(&root)))
}

#[tauri::command]
async fn install_runtimes(
    app: AppHandle,
    state: State<'_, Launcher>,
    larp_exe: PathBuf,
    id: Option<String>,
) -> Reply<Vec<runtimes::Status>> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply(runtime_operation(&state, &larp_exe, |root| {
            runtimes::install(&app, root, id.as_deref())
        }))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn import_runtime(
    app: AppHandle,
    state: State<'_, Launcher>,
    larp_exe: PathBuf,
    id: String,
    files: Vec<PathBuf>,
) -> Reply<Vec<runtimes::Status>> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply(runtime_operation(&state, &larp_exe, |root| {
            runtimes::import(&app, root, &id, &files)
        }))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn check_update() -> Reply<updater::UpdateInfo> {
    async_runtime::spawn_blocking(|| reply(updater::check()))
        .await
        .map_err(|error| error.to_string())?
}

/// The wizard's engine step: the folder it offers first.
#[tauri::command]
fn default_install_dir() -> Reply<PathBuf> {
    reply(
        std::env::current_exe()
            .context("Locating the launcher")
            .map(|exe| install::default_install_dir(&exe)),
    )
}

/// The folder the engine goes in when the person picks `dir` (a `VODKA-GTX10` folder of
/// its own inside a folder that holds other things).
#[tauri::command]
fn install_target(dir: PathBuf) -> PathBuf {
    install::install_target(&dir)
}

#[tauri::command]
fn check_install_dir(dir: PathBuf, game_dir: PathBuf) -> Reply<()> {
    reply(install::check_install_dir(&dir, &game_dir))
}

/// Downloads, checks and installs the engine into `install_dir` (also Repair's engine part).
#[tauri::command]
async fn install_engine(
    app: AppHandle,
    state: State<'_, Launcher>,
    install_dir: PathBuf,
) -> Reply<updater::UpdateInfo> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let _operation = state
                .operations
                .try_lock()
                .map_err(|_| anyhow::anyhow!("Another installation or update is already in progress"))?;
            ensure!(!state.runner.busy(), "Stop the game before installing the engine");
            updater::install_engine(&app, &install_dir, updater::EngineRelease::Latest)
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Ends the engine step: the installed launcher's config, shortcuts, and a restart from
/// the install folder, where the wizard goes on at the components step.
#[tauri::command]
fn finish_install(
    app: AppHandle,
    state: State<'_, Launcher>,
    install_dir: PathBuf,
    game_dir: PathBuf,
    language: String,
) -> Reply<()> {
    reply((|| {
        let _settings = state.settings_io.lock().unwrap();
        // Installing again over an earlier install keeps that install's settings.
        let earlier = install_dir
            .join("launcher-config.json")
            .is_file()
            .then(|| Config::load(&install_dir).ok())
            .flatten();
        match earlier {
            Some(earlier) => install::reinstalled_config(earlier, &install_dir, &game_dir, &language),
            None => install::installed_config(&install_dir, &game_dir, &language),
        }
        .save(&install_dir)?;
        // The launcher that started from elsewhere (Downloads) remembers the install, so
        // opening it again opens the installed one.
        let remembered = if state.base != install_dir {
            let mut here = Config::load(&state.base).unwrap_or_else(|_| Config::initial(&state.base));
            here.wizard.install_dir = install_dir.clone();
            here.language = language.clone();
            here.save(&state.base)
        } else {
            Ok(())
        };
        let running = std::env::current_exe().context("Locating the launcher")?;
        let target = install::ensure_launcher(&install_dir, &running)?;
        // Neither failure stops the install: the installed launcher shows them.
        let notes = install::handoff_notes(remembered, install::create_shortcuts(&target), &install_dir);
        process::command(&target)
            .args(install::note_args(&notes))
            .current_dir(&install_dir)
            .spawn()
            .with_context(|| format!("Starting {}", target.display()))?;
        app.exit(0);
        Ok(())
    })())
}

#[tauri::command]
async fn install_update(
    app: AppHandle,
    state: State<'_, Launcher>,
    larp_exe: PathBuf,
) -> Reply<updater::UpdateInfo> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let _operation = state
                .operations
                .try_lock()
                .map_err(|_| anyhow::anyhow!("Another installation or update is already in progress"))?;
            ensure!(
                !state.runner.busy(),
                "Stop VODKA before installing an update"
            );
            if let Ok(config) = Config::load(&state.base) {
                backup::backup_saves(&config.paths.data_dir, &state.base.join("backups"))
                    .context("Backing up the saves before the update")?;
            }
            updater::install_and_restart(&app, &state.base, &larp_exe)
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// The driver and engine the shaders are being built for, saved when the build ends.
#[tauri::command]
async fn shader_stamp(larp_exe: PathBuf) -> Reply<config::ShaderStamp> {
    async_runtime::spawn_blocking(move || reply(install::current_stamp(&larp_exe)))
        .await
        .map_err(|error| error.to_string())?
}

/// Whether the shaders were built for another driver or engine than the ones here now.
/// `false` when they were never built: the wizard's shader step handles that.
#[tauri::command]
async fn shader_stamp_stale(config: Config) -> Reply<bool> {
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let Some(saved) = &config.wizard.shaders else {
                return Ok(false);
            };
            let now = install::current_stamp(&config.paths.larp_exe)?;
            Ok(install::stamp_is_stale(saved, &now))
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// The install folder a config names: the wizard's, else `vodka.exe`'s own folder.
fn install_dir_of(config: &Config) -> Option<PathBuf> {
    if !config.wizard.install_dir.as_os_str().is_empty() {
        return Some(config.wizard.install_dir.clone());
    }
    config.paths.larp_exe.parent().map(Path::to_path_buf)
}

/// Writes the issue report on the Desktop and shows it in Explorer.
#[tauri::command]
async fn make_report(app: AppHandle, state: State<'_, Launcher>, config: Config) -> Reply<PathBuf> {
    let base = state.base.clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let pc = pccheck::pc_report(install_dir_of(&config).as_deref());
            let desktop = app.path().desktop_dir().context("The Desktop folder could not be located")?;
            // An empty data folder means the engine's default: its own folder.
            let data_dir = if config.paths.data_dir.as_os_str().is_empty() {
                config.paths.larp_exe.parent().map(Path::to_path_buf).unwrap_or_default()
            } else {
                config.paths.data_dir.clone()
            };
            let path = report::write_report(&base, &data_dir, &pc, &desktop)?;
            let explorer = std::env::var_os("WINDIR")
                .map(PathBuf::from)
                .context("The Windows folder could not be located")?
                .join("explorer.exe");
            let mut select = std::ffi::OsString::from("/select,");
            select.push(&path);
            process::command(explorer)
                .arg(select)
                .spawn()
                .context("Showing the report")?;
            Ok(path)
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Puts the install back as released: backs up the saves, installs the engine again and
/// any runtime whose files are missing or changed.
#[tauri::command]
async fn repair(app: AppHandle, state: State<'_, Launcher>, config: Config) -> Reply<()> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let _operation = state
                .operations
                .try_lock()
                .map_err(|_| anyhow::anyhow!("Another installation or update is already in progress"))?;
            ensure!(!state.runner.busy(), "Stop the game before repairing");
            let install_dir = install_dir_of(&config).context("Choose vodka.exe first")?;
            backup::backup_saves(&config.paths.data_dir, &state.base.join("backups"))
                .context("Backing up the saves before the repair")?;
            // The installed version again, not the latest: a repair is not an update.
            updater::install_engine(&app, &install_dir, updater::EngineRelease::Running)?;
            let root = process::runtime_dir(&config.paths.larp_exe)?;
            runtimes::repair(&app, &root)
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Community links the launcher may open. Only these fixed URLs are accepted.
const COMMUNITY_LINKS: &[(&str, &str)] = &[
    ("project", "https://github.com/CrazzyScorpion/vodka-gtx10"),
    ("issues", "https://github.com/CrazzyScorpion/vodka-gtx10/issues"),
    // Credit only: the VODKA this edition is built on.
    ("upstream", "https://github.com/skuza-oss/vodka"),
    ("nvidia-driver", "https://www.nvidia.com/en-us/geforce/drivers/"),
    ("vcredist", "https://aka.ms/vs/17/release/vc_redist.x64.exe"),
];

/// The folder `vodka.exe` runs from (its runtimes, the MFG ini), or the
/// launcher's own folder when vodka.exe is not chosen yet.
fn runtime_root(state: &Launcher, config: &Config) -> PathBuf {
    process::runtime_dir(&config.paths.larp_exe).unwrap_or_else(|_| state.base.clone())
}

#[tauri::command]
async fn pc_checks(state: State<'_, Launcher>, config: Config, console: String, texture: String) -> Reply<Vec<pcsetup::Check>> {
    let root = runtime_root(&state, &config);
    async_runtime::spawn_blocking(move || pcsetup::run_checks(&config, &root, &console, &texture))
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn pc_fix(state: State<'_, Launcher>, config: Config, id: String) -> Reply<String> {
    let root = runtime_root(&state, &config);
    let result = async_runtime::spawn_blocking(move || pcsetup::apply(&id, &config, &root))
        .await
        .map_err(|error| error.to_string())?;
    reply(result)
}

#[tauri::command]
fn find_saves(data_dir: PathBuf, extra: Option<PathBuf>) -> Vec<pcsetup::SaveSource> {
    pcsetup::find_saves(&data_dir, extra.as_deref())
}

#[tauri::command]
fn import_saves(state: State<'_, Launcher>, source: PathBuf, data_dir: PathBuf) -> Reply<String> {
    let _settings = state.settings_io.lock().unwrap();
    reply(pcsetup::import_saves(&source, &data_dir))
}

#[tauri::command]
fn open_link(name: String) -> Reply<()> {
    reply((|| {
        let url = COMMUNITY_LINKS
            .iter()
            .find(|(key, _)| *key == name)
            .map(|(_, url)| *url)
            .context("Unknown link")?;
        let explorer = std::env::var_os("WINDIR")
            .map(PathBuf::from)
            .context("The Windows folder could not be located")?
            .join("explorer.exe");
        process::command(explorer)
            .arg(url)
            .spawn()
            .context("Opening the link in your browser")?;
        Ok(())
    })())
}

#[tauri::command]
fn open_logs(state: State<'_, Launcher>) -> Reply<()> {
    reply((|| {
        let logs = state.base.join("logs");
        fs::create_dir_all(&logs).context("Creating the logs folder")?;
        let explorer = std::env::var_os("WINDIR")
            .map(PathBuf::from)
            .context("The Windows folder could not be located")?
            .join("explorer.exe");
        process::command(explorer)
            .arg(logs)
            .spawn()
            .context("Opening the logs folder")?;
        Ok(())
    })())
}

/// The build's identity (`build.rs`), kept in the executable as
/// `VODKA-BUILD-ID:<id>;` for scripts/build-release.ps1 to check.
#[used]
static BUILD_ID: &str = concat!("VODKA-BUILD-ID:", env!("VODKA_BUILD_ID"), ";");

fn main() {
    std::hint::black_box(BUILD_ID);
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            updater::cleanup_old_launcher();
            let portable = std::env::current_exe()
                .ok()
                .and_then(|exe| exe.parent().map(Path::to_owned))
                .filter(|dir| dir.join("launcher-config.json").is_file());
            let base = match portable {
                Some(dir) => dir,
                None => {
                    let base = app.path().app_config_dir()?;
                    // Opened again from where it was downloaded: open the installed one.
                    if let Some(installed) = Config::load(&base).ok().as_ref().and_then(install::existing_install) {
                        let dir = installed.parent().map(Path::to_owned).unwrap_or_default();
                        if process::command(&installed).current_dir(dir).spawn().is_ok() {
                            std::process::exit(0);
                        }
                    }
                    base
                }
            };
            let webview_data = base.join("webview");
            fs::create_dir_all(&webview_data)?;
            app.manage(Launcher {
                base,
                notes: install::notes_from_args(std::env::args_os().map(|arg| arg.to_string_lossy().into_owned())),
                operations: Arc::default(),
                settings_io: Arc::default(),
                runner: process::Runner::default(),
            });
            let window = &app.config().app.windows[0];
            tauri::WebviewWindowBuilder::from_config(app, window)?
                .data_directory(webview_data)
                .build()?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if matches!(event, WindowEvent::CloseRequested { .. }) {
                let _ = window.state::<Launcher>().runner.stop();
            }
        })
        .invoke_handler(tauri::generate_handler![
            bootstrap,
            hardware_info,
            pc_check,
            inspect_game,
            default_install_dir,
            install_target,
            check_install_dir,
            install_engine,
            finish_install,
            apply_tested_settings,
            shader_stamp,
            shader_stamp_stale,
            make_report,
            repair,
            check_path,
            save_config,
            load_settings,
            save_settings,
            load_bindings,
            save_bindings,
            reset_bindings,
            start_process,
            stop_process,
            runtime_status,
            install_runtimes,
            import_runtime,
            check_update,
            install_update,
            open_logs,
            open_link,
            pc_checks,
            pc_fix,
            find_saves,
            import_saves,
        ])
        .run(tauri::generate_context!())
        .expect("VODKA GTX 10 launcher failed to start");
}
