//! The game folder the wizard accepts: the Xbox Series version, as its
//! `MicrosoftGame.config` describes it (the rules of `Find-Game` in
//! `scripts/start-gtx10.ps1`).

use std::{
    fs,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result, ensure};
use serde::Serialize;

use crate::config::GAME_EXE;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameInfo {
    pub dir: PathBuf,
    pub exe: PathBuf,
    pub title_id: Option<String>,
}

pub fn inspect(dir: &Path) -> Result<GameInfo> {
    let config = dir.join("MicrosoftGame.config");
    ensure!(
        config.is_file(),
        "No MicrosoftGame.config here. Choose the folder of the game's Xbox Series version."
    );
    let bytes = fs::read(&config).with_context(|| format!("Reading {}", config.display()))?;
    let text = decode(&bytes);
    let (name, title_id) = parse_config(&text)?;
    ensure!(
        name.eq_ignore_ascii_case(GAME_EXE),
        "This launcher is made for {GAME_EXE}; this folder has {name}."
    );
    let exe = dir.join(&name);
    ensure!(exe.is_file(), "{name} is missing in this folder.");
    Ok(GameInfo {
        dir: dir.to_owned(),
        exe,
        title_id,
    })
}

/// The config's text: UTF-16 with its byte-order mark, else UTF-8 (with or without one).
fn decode(bytes: &[u8]) -> String {
    let utf16 = |rest: &[u8], le: bool| {
        let units: Vec<u16> = rest
            .chunks_exact(2)
            .map(|c| if le { u16::from_le_bytes([c[0], c[1]]) } else { u16::from_be_bytes([c[0], c[1]]) })
            .collect();
        String::from_utf16_lossy(&units)
    };
    match bytes {
        [0xFF, 0xFE, rest @ ..] => utf16(rest, true),
        [0xFE, 0xFF, rest @ ..] => utf16(rest, false),
        [0xEF, 0xBB, 0xBF, rest @ ..] => String::from_utf8_lossy(rest).into_owned(),
        _ => String::from_utf8_lossy(bytes).into_owned(),
    }
}

/// The executable's name and the title ID from a `MicrosoftGame.config`: among the
/// `ExecutableList` entries the Scarlett one, else the first; the PC version is refused.
fn parse_config(xml: &str) -> Result<(String, Option<String>)> {
    // The declaration may still name UTF-16 after decoding; the parser only needs the text.
    let body = match xml.find("?>") {
        Some(end) if xml.trim_start().starts_with("<?xml") => &xml[end + 2..],
        _ => xml,
    };
    let doc = roxmltree::Document::parse(body).context("MicrosoftGame.config cannot be read")?;
    let executables: Vec<_> = doc
        .descendants()
        .filter(|n| n.tag_name().name() == "Executable")
        .filter(|n| n.parent().is_some_and(|p| p.tag_name().name() == "ExecutableList"))
        .collect();
    let entry = executables
        .iter()
        .find(|n| {
            n.attribute("TargetDeviceFamily")
                .is_some_and(|f| f.eq_ignore_ascii_case("Scarlett"))
        })
        .or_else(|| executables.first())
        .context("MicrosoftGame.config names no .exe.")?;
    ensure!(
        !entry
            .attribute("TargetDeviceFamily")
            .is_some_and(|f| f.eq_ignore_ascii_case("PC")),
        "This is the PC version's folder. Choose the Xbox Series version."
    );
    let name = entry
        .attribute("Name")
        .filter(|n| !n.trim().is_empty())
        .context("MicrosoftGame.config names no .exe.")?
        .trim()
        .to_owned();
    let title_id = doc
        .root_element()
        .children()
        .find(|n| n.tag_name().name() == "TitleId")
        .and_then(|n| n.text())
        .and_then(|t| u32::from_str_radix(t.trim().trim_start_matches("0x"), 16).ok())
        .map(|id| format!("{id:08X}"));
    Ok((name, title_id))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCARLETT: &str = r#"<?xml version="1.0" encoding="utf-8"?>
<Game configVersion="1"><TitleId>7952987A</TitleId><ExecutableList>
<Executable Name="game_scarlett_master.exe" TargetDeviceFamily="Scarlett"/>
</ExecutableList></Game>"#;

    #[test]
    fn scarlett_config_names_the_exe_and_title() {
        let (exe, title) = parse_config(SCARLETT).unwrap();
        assert_eq!(exe, "game_scarlett_master.exe");
        assert_eq!(title.as_deref(), Some("7952987A"));
    }

    #[test]
    fn pc_config_is_refused() {
        let error = parse_config(&SCARLETT.replace("Scarlett", "PC")).unwrap_err();
        assert!(format!("{error:#}").contains("PC version"), "{error:#}");
    }

    #[test]
    fn folder_without_config_is_refused() {
        let dir = tempfile::tempdir().unwrap();
        let error = inspect(dir.path()).unwrap_err();
        assert!(format!("{error:#}").contains("No MicrosoftGame.config"), "{error:#}");
    }

    #[test]
    fn folder_without_the_exe_is_refused() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("MicrosoftGame.config"), SCARLETT).unwrap();
        let error = inspect(dir.path()).unwrap_err();
        assert!(format!("{error:#}").contains("missing"), "{error:#}");
    }

    #[test]
    fn game_folder_is_accepted() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("MicrosoftGame.config"), SCARLETT).unwrap();
        fs::write(dir.path().join("game_scarlett_master.exe"), b"").unwrap();
        let info = inspect(dir.path()).unwrap();
        assert_eq!(info.title_id.as_deref(), Some("7952987A"));
        assert!(info.exe.ends_with("game_scarlett_master.exe"));
    }
}
