//! Where the GTX 10 edition installs, and the hand-off from the downloaded launcher to
//! the installed one.

use std::{
    fs,
    path::{Component, Path, PathBuf},
    process::Command,
};

use anyhow::{Context, Result, bail, ensure};

use crate::{
    config::{Config, ShaderStamp},
    gtx,
};

/// The folder the wizard offers: the running launcher's own when `vodka.exe` is beside it
/// (the zip was extracted there), else `%LOCALAPPDATA%\VODKA-GTX10`.
pub fn default_install_dir(running_exe: &Path) -> PathBuf {
    let beside = running_exe.parent().unwrap_or(Path::new(""));
    if beside.join("vodka.exe").is_file() {
        return beside.to_owned();
    }
    std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| beside.to_owned())
        .join(gtx::INSTALL_FOLDER)
}

/// Lower-case path text ending in a separator, to compare folders by prefix.
fn folder_key(path: &Path) -> String {
    let mut text = path.to_string_lossy().replace('/', "\\").to_lowercase();
    if !text.ends_with('\\') {
        text.push('\\');
    }
    text
}

/// Refuses a folder the engine cannot run from or should not live in, then creates it and
/// checks it can be written to. The messages are the UI's English sources.
pub fn check_install_dir(dir: &Path, game_dir: &Path) -> Result<()> {
    ensure!(dir.is_absolute(), "Choose a full folder path, with its drive letter.");
    ensure!(
        !dir.to_string_lossy().contains(['[', ']', '`']),
        "vodka.exe cannot start from a path with [, ] or `. Choose another folder."
    );
    let program_files = dir.components().any(|part| match part {
        Component::Normal(name) => {
            let name = name.to_string_lossy();
            name.eq_ignore_ascii_case("Program Files") || name.eq_ignore_ascii_case("Program Files (x86)")
        }
        _ => false,
    });
    ensure!(
        !program_files,
        "Program Files needs administrator rights. Choose another folder, such as C:\\Games\\VODKA-GTX10."
    );
    if !game_dir.as_os_str().is_empty() {
        let (install, game) = (folder_key(dir), folder_key(game_dir));
        ensure!(!install.starts_with(&game), "The install folder cannot be the game folder or inside it.");
        ensure!(!game.starts_with(&install), "The game folder cannot be inside the install folder.");
    }
    let writable = fs::create_dir_all(dir).is_ok() && {
        let probe = dir.join("write-test.tmp");
        let written = fs::write(&probe, b"").is_ok();
        let _ = fs::remove_file(&probe);
        written
    };
    if !writable {
        bail!("Windows does not let this folder be written to. Choose a folder of your own, such as C:\\Games\\VODKA-GTX10.");
    }
    let free_mb = crate::pcsetup::free_gb(dir).map(|gb| (gb * 1024.0) as u64);
    ensure!(
        space_is_enough(free_mb, dir.join("vodka.exe").is_file()),
        "Not enough free space on this drive: VODKA GTX 10 needs about 6 GB for the engine and its shader cache. Choose a folder on another drive."
    );
    Ok(())
}

/// Whether the install folder's drive has room for the engine and its cache. Free space
/// that cannot be read does not block, and an install already in the folder keeps its room.
fn space_is_enough(free_mb: Option<u64>, installed: bool) -> bool {
    installed || free_mb.is_none_or(|free| free >= crate::pccheck::DISK_NEEDED_MB)
}

/// The folder the engine goes in when the person picks `chosen`. A folder that already
/// holds other things (such as `D:\Jogos`) gets a `VODKA-GTX10` folder of its own, so the
/// engine's files do not spread among them. An empty or new folder, one already named
/// `VODKA-GTX10`, or an install is used as it is.
pub fn install_target(chosen: &Path) -> PathBuf {
    let named = chosen
        .file_name()
        .is_some_and(|name| name.to_string_lossy().eq_ignore_ascii_case(gtx::INSTALL_FOLDER));
    let holds_other_things = fs::read_dir(chosen).is_ok_and(|mut entries| entries.next().is_some());
    if holds_other_things && !named && !chosen.join("vodka.exe").is_file() {
        chosen.join(gtx::INSTALL_FOLDER)
    } else {
        chosen.to_owned()
    }
}

/// The installed launcher's config: everything in `install_dir`, the game as chosen,
/// Series S at 1920x1080, and the wizard resuming at the components step.
pub fn installed_config(install_dir: &Path, game_dir: &Path, language: &str) -> Config {
    let mut cfg = Config::default();
    cfg.launch.console = "series-s".into();
    cfg.launch.resolution = "1920x1080".into();
    reinstalled_config(cfg, install_dir, game_dir, language)
}

/// `existing`, the config an earlier install left in `install_dir`, pointed at this
/// install: the player's launch options, theme and shader stamp stay, and the wizard
/// resumes at the components step.
pub fn reinstalled_config(existing: Config, install_dir: &Path, game_dir: &Path, language: &str) -> Config {
    let mut cfg = existing;
    cfg.paths.game_dir = game_dir.to_owned();
    cfg.paths.larp_exe = install_dir.join("vodka.exe");
    cfg.paths.data_dir = install_dir.join("data");
    cfg.paths.cache_dir = install_dir.join("cache");
    // Beside vodka.exe, as the engine keeps it on its own: never in the game folder.
    cfg.paths.bindings = install_dir.join("bindings.ini");
    cfg.language = language.into();
    cfg.wizard.step = "components".into();
    cfg.wizard.done = false;
    cfg.wizard.install_dir = install_dir.to_owned();
    cfg
}

/// The installed launcher, when this config names an install that has one and it is
/// not the launcher running now.
pub fn existing_install(cfg: &Config) -> Option<PathBuf> {
    if cfg.wizard.install_dir.as_os_str().is_empty() {
        return None;
    }
    let target = cfg.wizard.install_dir.join(gtx::LAUNCHER_EXE);
    if !target.is_file() {
        return None;
    }
    let running = std::env::current_exe().and_then(|exe| exe.canonicalize()).ok();
    let same = running.is_some_and(|exe| target.canonicalize().is_ok_and(|t| t == exe));
    (!same).then_some(target)
}

/// The launcher in `install_dir`, copied there from `running` when the release had none
/// (an engine zip without `VODKA-GTX10.exe`): the installed config is only read by a
/// launcher that starts from the install folder.
pub fn ensure_launcher(install_dir: &Path, running: &Path) -> Result<PathBuf> {
    let target = install_dir.join(gtx::LAUNCHER_EXE);
    if !target.is_file() {
        fs::copy(running, &target)
            .with_context(|| format!("Copying the launcher to {}", target.display()))?;
    }
    Ok(target)
}

/// Desktop and Start menu shortcuts to `target`. The path reaches PowerShell in the
/// environment, never inside the script's text, so no character in it needs quoting.
pub fn create_shortcuts(target: &Path) -> Result<()> {
    let status = shortcut_command(target)
        .status()
        .context("Starting PowerShell to create the shortcuts")?;
    ensure!(status.success(), "PowerShell could not create the shortcuts");
    Ok(())
}

const SHORTCUT_SCRIPT: &str = "$ErrorActionPreference = 'Stop'; \
$target = $env:VODKA_TARGET; $shell = New-Object -ComObject WScript.Shell; \
foreach ($folder in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) { \
$link = $shell.CreateShortcut((Join-Path $folder 'VODKA GTX 10.lnk')); \
$link.TargetPath = $target; $link.WorkingDirectory = Split-Path -Parent $target; $link.Save() }";

fn shortcut_command(target: &Path) -> Command {
    let mut command = crate::process::command("powershell.exe");
    command
        .args(["-NoProfile", "-NonInteractive", "-Command", SHORTCUT_SCRIPT])
        .env("VODKA_TARGET", target);
    command
}

/// What the installed launcher tells the player when the hand-off half worked: the
/// download could not remember the install, or the shortcuts could not be made.
pub fn handoff_notes(remembered: Result<()>, shortcuts: Result<()>, install_dir: &Path) -> Vec<String> {
    let mut notes = Vec::new();
    if let Err(error) = remembered {
        notes.push(format!(
            "The downloaded launcher could not remember the install ({error:#}): from now on, open VODKA-GTX10.exe from {}.",
            install_dir.display()
        ));
    }
    if let Err(error) = shortcuts {
        notes.push(format!(
            "The Desktop and Start menu shortcuts could not be created ({error:#}): open VODKA-GTX10.exe from {}.",
            install_dir.display()
        ));
    }
    notes
}

const NOTE_ARG: &str = "--note";

/// The command-line arguments that carry `notes` to the installed launcher.
pub fn note_args(notes: &[String]) -> Vec<String> {
    notes.iter().flat_map(|note| [NOTE_ARG.to_owned(), note.clone()]).collect()
}

/// The notes a launcher was started with (`note_args`), in order.
pub fn notes_from_args(args: impl IntoIterator<Item = String>) -> Vec<String> {
    let mut args = args.into_iter();
    let mut notes = Vec::new();
    while let Some(arg) = args.next() {
        if arg == NOTE_ARG {
            notes.extend(args.next());
        }
    }
    notes
}

/// The driver and engine the shaders are built for now: the NVIDIA driver version (empty
/// when it cannot be read) and the SHA-256 of `vodka.exe`.
pub fn current_stamp(larp_exe: &Path) -> Result<ShaderStamp> {
    use sha2::{Digest, Sha256};
    let mut file = fs::File::open(larp_exe)
        .with_context(|| format!("Reading {}", larp_exe.display()))?;
    let mut hash = Sha256::new();
    std::io::copy(&mut file, &mut hash).with_context(|| format!("Reading {}", larp_exe.display()))?;
    Ok(ShaderStamp {
        driver: crate::pccheck::driver_version().unwrap_or_default(),
        engine_sha256: format!("{:x}", hash.finalize()),
    })
}

/// Whether shaders built for `saved` need building again on `now`: a new engine only.
/// The translation does not depend on the driver; a new driver rebuilds its own pipeline
/// cache at the next start, which no build here can do ahead of time.
pub fn stamp_is_stale(saved: &ShaderStamp, now: &ShaderStamp) -> bool {
    saved.engine_sha256 != now.engine_sha256
}

#[cfg(test)]
mod tests {
    use super::*;
    use anyhow::anyhow;
    use std::fs;

    fn stamp(driver: &str) -> ShaderStamp {
        ShaderStamp { driver: driver.into(), engine_sha256: "ab".repeat(32) }
    }

    #[test]
    fn the_install_drive_needs_room_unless_it_holds_the_install() {
        let needed = crate::pccheck::DISK_NEEDED_MB;
        assert!(!space_is_enough(Some(needed - 1), false));
        assert!(space_is_enough(Some(needed), false));
        // Unknown free space does not block; an install already there keeps its room.
        assert!(space_is_enough(None, false));
        assert!(space_is_enough(Some(needed - 1), true));
    }

    #[test]
    fn a_folder_with_other_files_gets_a_vodka_gtx10_folder() {
        let temp = tempfile::tempdir().unwrap();
        let games = temp.path().join("Jogos");
        fs::create_dir_all(games.join("Outro jogo")).unwrap();
        assert_eq!(install_target(&games), games.join("VODKA-GTX10"));
        // An empty or new folder, or one that holds an install, is used as it is.
        let empty = temp.path().join("Vazia");
        fs::create_dir_all(&empty).unwrap();
        assert_eq!(install_target(&empty), empty);
        let new = temp.path().join("Nova");
        assert_eq!(install_target(&new), new);
        let named = temp.path().join("VODKA-GTX10");
        fs::create_dir_all(named.join("cache")).unwrap();
        assert_eq!(install_target(&named), named);
        let installed = temp.path().join("Instalação GTX");
        fs::create_dir_all(&installed).unwrap();
        fs::write(installed.join("vodka.exe"), b"").unwrap();
        assert_eq!(install_target(&installed), installed);
    }

    #[test]
    fn the_installed_config_keeps_the_bindings_in_the_install() {
        let cfg = installed_config(Path::new(r"C:\VODKA-GTX10"), Path::new(r"D:\Game"), "pt-BR");
        assert_eq!(cfg.paths.bindings, Path::new(r"C:\VODKA-GTX10").join("bindings.ini"));
    }

    #[test]
    fn a_missing_launcher_is_copied_into_the_install() {
        let temp = tempfile::tempdir().unwrap();
        let running = temp.path().join("Downloads").join("VODKA-GTX10.exe");
        fs::create_dir_all(running.parent().unwrap()).unwrap();
        fs::write(&running, b"launcher").unwrap();
        let install = temp.path().join("install");
        fs::create_dir_all(&install).unwrap();
        let target = ensure_launcher(&install, &running).unwrap();
        assert_eq!(target, install.join(gtx::LAUNCHER_EXE));
        assert_eq!(fs::read(&target).unwrap(), b"launcher");
    }

    #[test]
    fn an_installed_launcher_is_kept() {
        let temp = tempfile::tempdir().unwrap();
        let running = temp.path().join("old.exe");
        fs::write(&running, b"old").unwrap();
        let install = temp.path().join("install");
        fs::create_dir_all(&install).unwrap();
        fs::write(install.join(gtx::LAUNCHER_EXE), b"new").unwrap();
        let target = ensure_launcher(&install, &running).unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"new");
    }

    #[test]
    fn a_hand_off_that_half_worked_leaves_notes() {
        let install = Path::new(r"C:\Jogos\VODKA-GTX10");
        assert!(handoff_notes(Ok(()), Ok(()), install).is_empty());
        let notes = handoff_notes(Err(anyhow!("disk full")), Err(anyhow!("PowerShell could not create the shortcuts")), install);
        assert_eq!(notes.len(), 2);
        assert!(notes[0].contains("disk full") && notes[0].contains(r"C:\Jogos\VODKA-GTX10"), "{}", notes[0]);
        assert!(notes[1].contains("shortcuts could not be created") && notes[1].contains(r"C:\Jogos\VODKA-GTX10"), "{}", notes[1]);
    }

    #[test]
    fn notes_travel_to_the_installed_launcher_as_arguments() {
        let notes = vec!["first: a".to_owned(), "second".to_owned()];
        let mut args = vec!["VODKA-GTX10.exe".to_owned(), "--other".to_owned()];
        args.extend(note_args(&notes));
        assert_eq!(notes_from_args(args), notes);
    }

    #[test]
    fn reinstalling_keeps_the_players_settings() {
        let mut before = installed_config(Path::new(r"C:\Old"), Path::new(r"D:\Game"), "pt-BR");
        before.launch.resolution = "2560x1440".into();
        before.theme.preset = "paper".into();
        before.wizard.done = true;
        before.wizard.shaders = Some(stamp("581.57"));
        let cfg = reinstalled_config(before, Path::new(r"C:\VODKA-GTX10"), Path::new(r"E:\Game"), "en");
        assert_eq!(cfg.launch.resolution, "2560x1440");
        assert_eq!(cfg.theme.preset, "paper");
        assert_eq!(cfg.wizard.shaders, Some(stamp("581.57")));
        assert_eq!(cfg.paths.larp_exe, Path::new(r"C:\VODKA-GTX10\vodka.exe"));
        assert_eq!(cfg.paths.data_dir, Path::new(r"C:\VODKA-GTX10\data"));
        assert_eq!(cfg.paths.game_dir, Path::new(r"E:\Game"));
        assert_eq!(cfg.language, "en");
        assert_eq!((cfg.wizard.step.as_str(), cfg.wizard.done), ("components", false));
    }

    #[test]
    fn only_a_new_engine_makes_the_shaders_stale() {
        // The translated shaders do not depend on the driver: building again after a
        // driver update would translate nothing.
        assert!(!stamp_is_stale(&stamp("581.57"), &stamp("591.44")));
        assert!(!stamp_is_stale(&stamp("581.57"), &stamp("581.57")));
        let new_engine = ShaderStamp { driver: "581.57".into(), engine_sha256: "cd".repeat(32) };
        assert!(stamp_is_stale(&stamp("581.57"), &new_engine));
    }

    #[test]
    fn the_stamp_hashes_the_engine() {
        let temp = tempfile::tempdir().unwrap();
        let exe = temp.path().join("vodka.exe");
        fs::write(&exe, b"abc").unwrap();
        let stamp = current_stamp(&exe).unwrap();
        assert_eq!(
            stamp.engine_sha256,
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn accented_folder_with_spaces_is_accepted() {
        let temp = tempfile::tempdir().unwrap();
        let game = temp.path().join("game");
        fs::create_dir_all(&game).unwrap();
        let dir = temp.path().join("João").join("VODKA GTX10");
        check_install_dir(&dir, &game).unwrap();
        assert!(dir.is_dir());
    }

    #[test]
    fn brackets_are_refused() {
        let temp = tempfile::tempdir().unwrap();
        assert!(check_install_dir(&temp.path().join("a[1]"), &temp.path().join("game")).is_err());
    }

    #[test]
    fn install_inside_the_game_or_around_it_is_refused() {
        let temp = tempfile::tempdir().unwrap();
        let game = temp.path().join("game");
        fs::create_dir_all(&game).unwrap();
        assert!(check_install_dir(&game.join("sub"), &game).is_err());
        assert!(check_install_dir(&game, &game).is_err());
        let parent = temp.path().join("parent");
        let inner_game = parent.join("game");
        fs::create_dir_all(&inner_game).unwrap();
        assert!(check_install_dir(&parent, &inner_game).is_err());
    }

    #[test]
    fn installed_config_points_at_the_install_folder() {
        let cfg = installed_config(Path::new(r"C:\VODKA-GTX10"), Path::new(r"D:\Game"), "pt-BR");
        assert!(cfg.paths.larp_exe.ends_with("vodka.exe"));
        assert_eq!(cfg.paths.data_dir, Path::new(r"C:\VODKA-GTX10\data"));
        assert_eq!(cfg.paths.game_dir, Path::new(r"D:\Game"));
        assert_eq!(cfg.wizard.step, "components");
        assert_eq!(cfg.wizard.install_dir, Path::new(r"C:\VODKA-GTX10"));
        assert_eq!(cfg.launch.console, "series-s");
        assert_eq!(cfg.launch.resolution, "1920x1080");
        assert_eq!(cfg.language, "pt-BR");
        cfg.validate().unwrap();
    }

    #[test]
    fn existing_install_needs_the_installed_launcher() {
        let temp = tempfile::tempdir().unwrap();
        let mut cfg = Config::default();
        assert_eq!(existing_install(&cfg), None);
        cfg.wizard.install_dir = temp.path().to_owned();
        assert_eq!(existing_install(&cfg), None);
        fs::write(temp.path().join(crate::gtx::LAUNCHER_EXE), b"").unwrap();
        assert_eq!(existing_install(&cfg), Some(temp.path().join(crate::gtx::LAUNCHER_EXE)));
    }

    #[test]
    fn shortcut_path_travels_in_the_environment() {
        let target = Path::new(r"C:\Users\João\VODKA GTX10\VODKA-GTX10.exe");
        let command = shortcut_command(target);
        let env: Vec<_> = command.get_envs().collect();
        assert!(env.iter().any(|(k, v)| *k == "VODKA_TARGET" && *v == Some(target.as_os_str())));
        assert!(command.get_args().all(|arg| !arg.to_string_lossy().contains("João")));
    }
}
