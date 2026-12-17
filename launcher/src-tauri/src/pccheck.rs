//! The wizard's first step: can this PC run VODKA GTX 10?

use std::path::Path;

use serde::Serialize;

use crate::gpu::GpuClass;

/// Free space the install folder's drive needs: the engine and components (~0.2 GB) plus
/// a shader and streaming cache as it grows in play (5.1 GB measured on the GTX 1080
/// package, 17/12/2026), rounded up.
pub const DISK_NEEDED_MB: u64 = 6 * 1024;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PcReport {
    pub gpu: Option<String>,
    pub gpu_class: GpuClass,
    pub vram_mb: u64,
    pub driver: Option<String>,
    pub ram_mb: u64,
    pub avx2: bool,
    pub vcredist: bool,
    pub free_disk_mb: Option<u64>,
    pub multi_gpu: bool,
}

/// One thing the wizard shows: `text` is the English source the UI translates.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Problem {
    pub blocking: bool,
    pub text: &'static str,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PcCheck {
    pub report: PcReport,
    pub problems: Vec<Problem>,
}

pub fn problems(report: &PcReport) -> Vec<Problem> {
    let mut found = Vec::new();
    let mut add = |blocking, text| found.push(Problem { blocking, text });
    match report.gpu_class {
        GpuClass::Pascal => {}
        GpuClass::Gtx16 => add(false, "GTX 16 cards were never tested with this build."),
        GpuClass::Rtx => add(false, "RTX cards run better on the official VODKA."),
        GpuClass::Unsupported => add(
            true,
            "This graphics card is not supported. VODKA GTX 10 needs an NVIDIA GeForce GTX 10 card.",
        ),
        GpuClass::NoDriver => add(
            true,
            "Windows has no graphics driver for this card: install the NVIDIA GeForce driver, restart, then check again.",
        ),
    }
    if !report.avx2 {
        add(true, "This processor has no AVX2, which vodka.exe needs.");
    }
    if !report.vcredist {
        add(true, "The Microsoft Visual C++ 2015–2022 x64 runtime is missing.");
    }
    if report.free_disk_mb.is_some_and(|free| free < DISK_NEEDED_MB) {
        // A warning only: the install folder is chosen at the engine step, maybe on
        // another drive, where check_install_dir enforces the room.
        add(false, "Less than 6 GB free on the drive of the default install folder: choose a folder on another drive at the engine step.");
    }
    // Zero is "could not be read": no warning on a guess.
    if report.vram_mb > 0 && report.vram_mb < 6000 {
        add(false, "Less than 6 GB of video memory: textures may drop.");
    }
    if report.ram_mb > 0 && report.ram_mb < 15000 {
        add(false, "Less than 16 GB of RAM: the game may stutter.");
    }
    found
}

/// What the wizard needs to know about this PC. Anything that cannot be read is left
/// empty (`None`, 0, false for the runtime) rather than failing.
pub fn pc_report(install_dir: Option<&Path>) -> PcReport {
    let facts = crate::pcsetup::facts();
    let gpu = (!facts.gpu.is_empty()).then(|| facts.gpu.clone());
    PcReport {
        gpu_class: gpu.as_deref().map_or(GpuClass::NoDriver, crate::gpu::classify),
        gpu,
        vram_mb: (facts.vram_gb * 1024.0).round() as u64,
        driver: facts.nvidia_driver.map(driver_text),
        ram_mb: (facts.ram_gb * 1024.0).round() as u64,
        avx2: std::arch::is_x86_feature_detected!("avx2"),
        vcredist: vcredist_installed(),
        free_disk_mb: install_dir
            .and_then(crate::pcsetup::free_gb)
            .map(|gb| (gb * 1024.0) as u64),
        multi_gpu: facts.adapters > 1,
    }
}

/// NVIDIA's own spelling of a driver version, such as `581.57`.
fn driver_text((major, minor): (u32, u32)) -> String {
    format!("{major}.{minor:02}")
}

/// The NVIDIA driver's version, when an NVIDIA card is present.
pub fn driver_version() -> Option<String> {
    crate::pcsetup::facts().nvidia_driver.map(driver_text)
}

/// The Visual C++ 2015–2022 x64 runtime's DLLs in System32 (this launcher is 64-bit).
fn vcredist_installed() -> bool {
    let Some(root) = std::env::var_os("SystemRoot") else {
        return false;
    };
    let system = Path::new(&root).join("System32");
    ["vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll"]
        .iter()
        .all(|dll| system.join(dll).is_file())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn gtx1080() -> PcReport {
        PcReport {
            gpu: Some("NVIDIA GeForce GTX 1080".into()),
            gpu_class: GpuClass::Pascal,
            vram_mb: 8192,
            driver: Some("582.78".into()),
            ram_mb: 32 * 1024,
            avx2: true,
            vcredist: true,
            free_disk_mb: Some(100 * 1024),
            multi_gpu: false,
        }
    }

    #[test]
    fn a_gtx_1080_pc_has_no_problems() {
        assert_eq!(problems(&gtx1080()), Vec::new());
    }

    #[test]
    fn missing_visual_cpp_blocks() {
        let report = PcReport { vcredist: false, ..gtx1080() };
        let found = problems(&report);
        assert_eq!(found.len(), 1);
        assert!(found[0].blocking);
    }

    #[test]
    fn a_gtx_16_card_only_warns() {
        let report = PcReport { gpu_class: GpuClass::Gtx16, ..gtx1080() };
        let found = problems(&report);
        assert_eq!(found.len(), 1);
        assert!(!found[0].blocking);
    }

    #[test]
    fn a_full_default_drive_only_warns() {
        // The install folder is chosen two steps later, maybe on another drive.
        let report = PcReport { free_disk_mb: Some(DISK_NEEDED_MB - 1), ..gtx1080() };
        let found = problems(&report);
        assert_eq!(found.len(), 1);
        assert!(!found[0].blocking);
    }

    #[test]
    fn a_pc_without_a_graphics_driver_is_told_to_install_it() {
        for gpu in [Some("Microsoft Basic Display Adapter"), None] {
            let report = PcReport {
                gpu: gpu.map(Into::into),
                gpu_class: gpu.map_or(GpuClass::NoDriver, crate::gpu::classify),
                driver: None,
                ..gtx1080()
            };
            let found = problems(&report);
            assert_eq!(found.len(), 1, "{report:?}");
            assert!(found[0].blocking);
            assert!(found[0].text.contains("install the NVIDIA GeForce driver"), "{}", found[0].text);
        }
    }

    #[test]
    fn unsupported_card_and_no_avx2_block() {
        for report in [
            PcReport { gpu_class: GpuClass::Unsupported, ..gtx1080() },
            PcReport { avx2: false, ..gtx1080() },
        ] {
            let found = problems(&report);
            assert_eq!(found.len(), 1, "{report:?}");
            assert!(found[0].blocking, "{report:?}");
        }
    }
}
