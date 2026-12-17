//! The game settings the wizard writes once: the ones tested on a GTX 1080, with XeSS
//! quality and 2x frame generation for the picture.

use std::fs;
use std::path::Path;

use anyhow::{Context, Result};

use crate::gtx::TITLE_ID;

/// The settings `start-gtx10.cmd` writes, with XeSS quality in place of FSR performance.
/// Lines end in `\n` here; they are written with `\r\n`, as the game writes them.
pub const TESTED_SETTINGS: &str = "\
; Written once by the VODKA GTX 10 launcher: Series S profile, XeSS quality and 2x frame generation.
; F10 in the game changes them and writes here.

[picture]
frame_rate = 60
upscaler = xess
upscaler_mode = quality
upscaler_sharpening = 0.3
frame_generation = 2x
frame_generator = fsr
texture_detail = 1 level down
hdr = off
; The player's choice: no darkened corners and no darkened screen edges.
vignette = off
dark_edges = off

[untested]
global_illumination_quality = medium
lod_scale = 0.75
grass_lod = 0.5
directional_shadow_quality = low
shadow_soft_shadows = low
directional_screen_space_shadow_quality = 0
reflection_quality = low
subsurface_scatter_quality = low
volumetrics_quality = low
rt_directional_shadows = low
rt_local_shadows = low
rt_dynamic_shadows = off
rt_lod_light_shadows = off
";

/// Writes `data_dir\7952987A\settings.ini` (UTF-8 without BOM, CRLF) unless it is there.
/// Returns whether it wrote the file: the player's own settings are never replaced.
pub fn write_tested_settings(data_dir: &Path) -> Result<bool> {
    let file = data_dir.join(TITLE_ID).join("settings.ini");
    if file.exists() {
        return Ok(false);
    }
    let dir = file.parent().expect("settings.ini has a folder");
    fs::create_dir_all(dir).with_context(|| format!("creating {}", dir.display()))?;
    let text = TESTED_SETTINGS.replace('\n', "\r\n");
    fs::write(&file, text).with_context(|| format!("writing {}", file.display()))?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn tested_settings_are_written_once() {
        let data = tempfile::tempdir().unwrap();
        assert!(write_tested_settings(data.path()).unwrap());
        let text = fs::read_to_string(data.path().join("7952987A").join("settings.ini")).unwrap();
        assert!(text.contains("upscaler = xess\r\n"), "{text}");
        assert!(text.contains("upscaler_mode = quality\r\n"), "{text}");
        assert!(text.contains("frame_generation = 2x\r\n"), "{text}");
        assert!(!text.contains("upscaler = fsr"), "{text}");
    }

    #[test]
    fn the_picture_starts_without_hdr_vignette_or_dark_edges() {
        let data = tempfile::tempdir().unwrap();
        write_tested_settings(data.path()).unwrap();
        let values = crate::settings::load(data.path()).unwrap();
        for key in ["hdr", "vignette", "dark_edges"] {
            assert_eq!(values.get(key).map(String::as_str), Some("off"), "{key}");
        }
    }

    #[test]
    fn existing_settings_are_kept() {
        let data = tempfile::tempdir().unwrap();
        let file = data.path().join("7952987A").join("settings.ini");
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, "x").unwrap();
        assert!(!write_tested_settings(data.path()).unwrap());
        assert_eq!(fs::read_to_string(&file).unwrap(), "x");
    }
}
