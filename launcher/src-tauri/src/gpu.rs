//! Which graphics cards this edition is for, by the adapter's name.

use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum GpuClass {
    /// GeForce GTX 10, GT 1030, TITAN X (Pascal) and Xp, Quadro P: what this build is for.
    Pascal,
    /// GeForce GTX 16 (Turing without RT cores): never tested with this build.
    Gtx16,
    /// GeForce RTX: the official VODKA suits it better.
    Rtx,
    /// GTX 900 and older, AMD, Intel, anything else.
    Unsupported,
    /// Windows' own display driver ("Microsoft Basic Display Adapter"), or no adapter
    /// read at all: the card's driver is missing, so its model is unknown.
    NoDriver,
}

pub fn classify(name: &str) -> GpuClass {
    let name = name.to_ascii_lowercase();
    if name.starts_with("microsoft basic") {
        return GpuClass::NoDriver;
    }
    if name.contains("rtx") {
        return GpuClass::Rtx;
    }
    // The Pascal TITANs; the Maxwell one is "GeForce GTX TITAN X".
    if name.contains("titan xp") || name.contains("titan x (pascal)") {
        return GpuClass::Pascal;
    }
    if let Some(model) = model_number(&name, "gtx ").or_else(|| model_number(&name, "gt ")) {
        return match model {
            1030 | 1050 | 1060 | 1070 | 1080 => GpuClass::Pascal,
            1630 | 1650 | 1660 => GpuClass::Gtx16,
            _ => GpuClass::Unsupported,
        };
    }
    let quadro_p = name.contains("quadro")
        && name.split_whitespace().any(|word| {
            word.len() > 1 && word.starts_with('p') && word[1..].bytes().all(|b| b.is_ascii_digit())
        });
    if quadro_p {
        return GpuClass::Pascal;
    }
    GpuClass::Unsupported
}

/// The number right after `prefix` ("gtx 1080 ti" → 1080).
fn model_number(name: &str, prefix: &str) -> Option<u32> {
    let rest = &name[name.find(prefix)? + prefix.len()..];
    let digits: String = rest.chars().take_while(char::is_ascii_digit).collect();
    digits.parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cards_are_classified_by_name() {
        use GpuClass::*;
        for (name, class) in [
            ("NVIDIA GeForce GTX 1080", Pascal),
            ("NVIDIA GeForce GTX 1050 Ti", Pascal),
            ("NVIDIA GeForce GT 1030", Pascal),
            ("NVIDIA TITAN Xp", Pascal),
            ("NVIDIA TITAN X (Pascal)", Pascal),
            ("Quadro P4000", Pascal),
            ("NVIDIA GeForce GTX 1660 SUPER", Gtx16),
            ("NVIDIA GeForce GTX 1650", Gtx16),
            ("NVIDIA GeForce RTX 3070", Rtx),
            ("NVIDIA GeForce GTX TITAN X", Unsupported),
            ("NVIDIA GeForce GTX 980 Ti", Unsupported),
            ("AMD Radeon RX 6700 XT", Unsupported),
            ("Intel(R) Arc(TM) A770 Graphics", Unsupported),
        ] {
            assert_eq!(classify(name), class, "{name}");
        }
    }
}
