//! What makes this the GTX 10 edition of the launcher: where it is published,
//! what its files are called and where it installs.

/// The launcher's own file name, in the release and in the install folder.
pub const LAUNCHER_EXE: &str = "VODKA-GTX10.exe";
/// The GitHub repository whose releases carry the engine and the launcher.
pub const REPO: &str = "CrazzyScorpion/vodka-gtx10";
/// The engine archive in each release.
pub const ENGINE_ZIP: &str = "vodka-gtx10-win64.zip";
/// The title's ID: its settings live in `data\<TITLE_ID>\settings.ini`.
pub const TITLE_ID: &str = "7952987A";
/// A folder holding `ENGINE_ZIP` and `SHA256SUMS.txt` to install from instead of GitHub
/// (tests before a release is published, installs without internet).
pub const LOCAL_RELEASE_ENV: &str = "VODKA_GTX10_LOCAL_RELEASE";
/// The install folder's name under `%LOCALAPPDATA%`.
pub const INSTALL_FOLDER: &str = "VODKA-GTX10";
