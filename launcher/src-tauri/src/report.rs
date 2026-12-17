//! The report a player attaches to an issue: logs, this PC and the config, with their
//! Windows user name taken out of every path.

use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result};
use zip::{ZipWriter, write::SimpleFileOptions};

use crate::pccheck::PcReport;

/// The most of each log a report keeps: its end, where the problem is.
const LOG_TAIL: usize = 4 << 20;

/// Takes the Windows user out of `text`: `profile` (as written, JSON-escaped, or with
/// forward slashes, as in a `file:///` URL) becomes `%USERPROFILE%`, then any other
/// `\<user>\` or `/<user>/` folder becomes `\%USERNAME%\`. ASCII letters match in any case,
/// as Windows paths do.
pub fn scrub(text: &str, profile: &str, user: &str) -> String {
    let mut text = text.to_owned();
    if !profile.is_empty() {
        text = replace_any_case(&text, &profile.replace('\\', r"\\"), "%USERPROFILE%");
        text = replace_any_case(&text, profile, "%USERPROFILE%");
        text = replace_any_case(&text, &profile.replace('\\', "/"), "%USERPROFILE%");
    }
    if !user.is_empty() {
        text = replace_any_case(&text, &format!(r"\\{user}\\"), r"\\%USERNAME%\\");
        text = replace_any_case(&text, &format!(r"\{user}\"), r"\%USERNAME%\");
        text = replace_any_case(&text, &format!("/{user}/"), "/%USERNAME%/");
    }
    text
}

fn replace_any_case(text: &str, needle: &str, with: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while !rest.is_empty() {
        if rest
            .get(..needle.len())
            .is_some_and(|head| head.eq_ignore_ascii_case(needle))
        {
            out.push_str(with);
            rest = &rest[needle.len()..];
        } else {
            let c = rest.chars().next().expect("rest is not empty");
            out.push(c);
            rest = &rest[c.len_utf8()..];
        }
    }
    out
}

/// Writes `VODKA-GTX10-report-<time>.zip` into `dest_dir`: the launcher's and the game's
/// logs from `base\logs`, the engine's `crashes.log` from `data_dir`, `system.txt` (this
/// PC, the launcher and Windows versions) and `launcher-config.json`, every text scrubbed
/// of the Windows user.
pub fn write_report(base: &Path, data_dir: &Path, report: &PcReport, dest_dir: &Path) -> Result<PathBuf> {
    let profile = std::env::var("USERPROFILE").unwrap_or_default();
    let user = std::env::var("USERNAME").unwrap_or_default();
    let clean = |text: &str| scrub(text, &profile, &user);

    fs::create_dir_all(dest_dir).with_context(|| format!("Creating {}", dest_dir.display()))?;
    let path = dest_dir.join(format!(
        "VODKA-GTX10-report-{}.zip",
        crate::backup::local_stamp()
    ));
    let file = fs::File::create(&path).with_context(|| format!("Creating {}", path.display()))?;
    let mut zip = ZipWriter::new(file);
    let options = SimpleFileOptions::default();
    let mut add = |name: &str, text: String| -> Result<()> {
        zip.start_file(name, options)?;
        zip.write_all(text.as_bytes())?;
        Ok(())
    };

    // play*.log come from start-gtx10.cmd; the launcher writes the game's output to
    // launcher.log; the engine keeps each crash in crashes.log beside the title's data.
    let logs = ["play.log", "play-previous.log", "launcher.log"].map(|log| (log, base.join("logs").join(log)));
    let crashes = ("crashes.log", data_dir.join(crate::gtx::TITLE_ID).join("crashes.log"));
    for (log, file) in logs.into_iter().chain([crashes]) {
        if let Ok(bytes) = fs::read(&file) {
            let tail = &bytes[bytes.len().saturating_sub(LOG_TAIL)..];
            add(&format!("logs/{log}"), clean(&String::from_utf8_lossy(tail)))?;
        }
    }
    let system = format!(
        "VODKA GTX 10 launcher {}\r\n{}\r\n\r\n{}\r\n",
        env!("CARGO_PKG_VERSION"),
        windows_version(),
        serde_json::to_string_pretty(report)?
    );
    add("system.txt", clean(&system))?;
    if let Ok(config) = fs::read_to_string(base.join("launcher-config.json")) {
        add("launcher-config.json", clean(&config))?;
    }
    zip.finish().context("Finishing the report")?;
    Ok(path)
}

/// `Microsoft Windows [Version 10.0.…]`, as `ver` prints it.
fn windows_version() -> String {
    crate::process::command("cmd.exe")
        .args(["/d", "/c", "ver"])
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_owned())
        .unwrap_or_else(|_| "Windows version unknown".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn user_folders_are_scrubbed() {
        assert_eq!(
            scrub(r"C:\Users\Bob\x C:\Users\Bob\y", r"C:\Users\Bob", "Bob"),
            r"%USERPROFILE%\x %USERPROFILE%\y"
        );
    }

    #[test]
    fn paths_with_forward_slashes_are_scrubbed() {
        let text = "url file:///C:/Users/João/AppData/Local/VODKA-GTX10/index.html and D:/Users/João/x";
        let clean = scrub(text, r"C:\Users\João", "João");
        assert_eq!(clean, "url file:///%USERPROFILE%/AppData/Local/VODKA-GTX10/index.html and D:/Users/%USERNAME%/x");
    }

    #[test]
    fn json_escaped_paths_are_scrubbed() {
        assert_eq!(
            scrub(r#""C:\\Users\\Bob\\x" "D:\\Bob\\y""#, r"C:\Users\Bob", "Bob"),
            r#""%USERPROFILE%\\x" "D:\\%USERNAME%\\y""#
        );
    }

    #[test]
    fn the_report_holds_the_logs_without_the_user_folder() {
        let temp = tempfile::tempdir().unwrap();
        let base = temp.path().join("install");
        let profile = std::env::var("USERPROFILE").unwrap();
        std::fs::create_dir_all(base.join("logs")).unwrap();
        std::fs::write(
            base.join("logs").join("launcher.log"),
            format!(r"cache at {profile}\cache"),
        )
        .unwrap();
        std::fs::write(base.join("launcher-config.json"), "{}").unwrap();
        let data = base.join("data");
        std::fs::create_dir_all(data.join("7952987A")).unwrap();
        std::fs::write(data.join("7952987A").join("crashes.log"), format!(r"fault in {profile}\game")).unwrap();
        let report = PcReport {
            gpu: Some("NVIDIA GeForce GTX 1080".into()),
            gpu_class: crate::gpu::GpuClass::Pascal,
            vram_mb: 8192,
            driver: Some("581.57".into()),
            ram_mb: 32768,
            avx2: true,
            vcredist: true,
            free_disk_mb: Some(100_000),
            multi_gpu: false,
        };
        let path = write_report(&base, &data, &report, &temp.path().join("desk")).unwrap();
        let name = path.file_name().unwrap().to_string_lossy().into_owned();
        assert!(name.starts_with("VODKA-GTX10-report-") && name.ends_with(".zip"), "{name}");
        let mut zip = zip::ZipArchive::new(std::fs::File::open(&path).unwrap()).unwrap();
        let mut names: Vec<_> = zip.file_names().map(str::to_owned).collect();
        names.sort();
        assert_eq!(names, ["launcher-config.json", "logs/crashes.log", "logs/launcher.log", "system.txt"]);
        let mut crashes = String::new();
        std::io::Read::read_to_string(&mut zip.by_name("logs/crashes.log").unwrap(), &mut crashes).unwrap();
        assert_eq!(crashes, r"fault in %USERPROFILE%\game");
        let mut log = String::new();
        std::io::Read::read_to_string(&mut zip.by_name("logs/launcher.log").unwrap(), &mut log)
            .unwrap();
        assert_eq!(log, r"cache at %USERPROFILE%\cache");
        let mut system = String::new();
        std::io::Read::read_to_string(&mut zip.by_name("system.txt").unwrap(), &mut system)
            .unwrap();
        assert!(system.contains("GTX 1080") && system.contains("581.57"), "{system}");
    }

    #[test]
    fn the_user_name_is_scrubbed_from_other_drives_and_any_case() {
        assert_eq!(
            scrub(r"c:\users\bob\a D:\Bob\b E:\Bobby\c", r"C:\Users\Bob", "Bob"),
            r"%USERPROFILE%\a D:\%USERNAME%\b E:\Bobby\c"
        );
    }
}
