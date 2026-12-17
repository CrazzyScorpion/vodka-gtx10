//! Copies of the player's saves, made before anything replaces the engine.

use std::{
    fs,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result, ensure};

/// Copies `data_dir` whole to `backups\data-YYYYMMDD-HHMMSS` (local time; `-2`, `-3`… when
/// that name is taken). `None` when there is nothing to keep: no `data_dir`, or an empty one.
pub fn backup_saves(data_dir: &Path, backups: &Path) -> Result<Option<PathBuf>> {
    let empty = match fs::read_dir(data_dir) {
        Ok(mut entries) => entries.next().is_none(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error).with_context(|| format!("Reading {}", data_dir.display())),
    };
    if empty {
        return Ok(None);
    }
    ensure!(
        !backups.starts_with(data_dir),
        "The backups folder cannot be inside the saves folder"
    );
    fs::create_dir_all(backups).with_context(|| format!("Creating {}", backups.display()))?;
    let name = format!("data-{}", local_stamp());
    let mut target = backups.join(&name);
    let mut n = 2;
    while target.exists() {
        target = backups.join(format!("{name}-{n}"));
        n += 1;
    }
    copy_tree(data_dir, &target)
        .with_context(|| format!("Copying the saves to {}", target.display()))?;
    Ok(Some(target))
}

fn copy_tree(from: &Path, to: &Path) -> std::io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_tree(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), &target)?;
        }
    }
    Ok(())
}

/// `YYYYMMDD-HHMMSS` in local time, for backup and report names.
#[cfg(windows)]
pub fn local_stamp() -> String {
    let t = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() };
    format!(
        "{:04}{:02}{:02}-{:02}{:02}{:02}",
        t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond
    )
}

/// Seconds since 1970, for backup and report names (the launcher ships for Windows only).
#[cfg(not(windows))]
pub fn local_stamp() -> String {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
        .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn saves_are_copied_whole() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        fs::create_dir_all(data.join("7952987A")).unwrap();
        fs::write(data.join("7952987A").join("save.bin"), b"slot 1").unwrap();
        let backups = temp.path().join("backups");
        let copy = backup_saves(&data, &backups).unwrap().expect("a backup");
        assert!(copy.starts_with(&backups), "{}", copy.display());
        let name = copy.file_name().unwrap().to_string_lossy().into_owned();
        assert!(name.starts_with("data-") && name.len() == "data-20261217-153000".len(), "{name}");
        assert_eq!(fs::read(copy.join("7952987A").join("save.bin")).unwrap(), b"slot 1");
    }

    #[test]
    fn a_missing_data_folder_is_no_backup() {
        let temp = tempfile::tempdir().unwrap();
        assert!(backup_saves(&temp.path().join("data"), &temp.path().join("backups")).unwrap().is_none());
    }

    #[test]
    fn two_backups_in_one_second_both_survive() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        fs::create_dir_all(&data).unwrap();
        fs::write(data.join("a"), b"1").unwrap();
        let backups = temp.path().join("backups");
        let first = backup_saves(&data, &backups).unwrap().unwrap();
        let second = backup_saves(&data, &backups).unwrap().unwrap();
        assert_ne!(first, second);
        assert!(first.join("a").is_file() && second.join("a").is_file());
    }
}
