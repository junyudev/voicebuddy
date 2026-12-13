//! Capture and Annotate scene setup.
use super::*;

/// Unified Capture settings with every fold resting closed, or all open.
#[cfg(all(target_os = "macos", hex_capture))]
pub(super) fn capture_fixture(ui: &mut Ui, expanded: bool) {
    *ui = mac_fixture();
    ui.platform.scrawl = Some(platform::ScrawlView::preview());
    ui.settings.labs.capture = true;
    ui.settings.screenshots.intro_seen = true;
    ui.settings.capture.enabled = true;
    ui.pane = Pane::Capture;
    if expanded {
        ui.capture_folds.direct_shortcuts = true;
        ui.capture_folds.picker_window = true;
        ui.capture_folds.how_it_works = true;
    }
}

/// The Annotate pane with captures `enabled`, a 3-day video retention, and
/// `adjust` applied to what the host shows.
#[cfg(hex_capture)]
pub(super) fn scrawl_fixture(ui: &mut Ui, enabled: bool, adjust: fn(&mut platform::ScrawlView)) {
    *ui = mac_fixture();
    ui.settings.capture.enabled = enabled;
    ui.settings.capture.media_days = Some(3);
    let mut view = platform::ScrawlView::preview();
    adjust(&mut view);
    ui.platform.scrawl = Some(view);
    ui.pane = Pane::Annotate;
}

/// The mixed History over fixture dictations and captures, as the pane draws it.
#[cfg(hex_capture)]
pub(super) fn unified_history(ui: &mut Ui) {
    *ui = mac_fixture();
    ui.settings.labs.capture = true;
    ui.settings.capture.enabled = true;
    ui.history = history::HistoryPane::fixture();
    ui.history.unified.enabled = true;
    ui.history.reload(ui.settings.labs.history_stats);
    ui.captures = captures::CapturesPane::fixture();
    ui.pane = Pane::History;
}

/// Filter to one independent Lab; a replay can press Start and Stop without
/// touching the real listener, microphone, display, or output folder.
#[cfg(hex_capture)]
pub(super) fn recording_fixture(ui: &mut Ui, caps: platform::Capabilities) {
    *ui = fixture(DesktopShortcuts::Registered);
    ui.platform = platform::PlatformState::preview(caps);
    ui.host = platform::PlatformHost::Fixture(Vec::new());
    ui.settings.labs.capture = true;
    ui.settings.capture.enabled = false;
    ui.settings.screenshots.record_hotkey = None;
    ui.settings.screenshots.folder = Some(
        if caps.os == platform::Os::Windows {
            r"C:\Videos\Hex"
        } else {
            "/home/demo/Videos/Hex"
        }
        .into(),
    );
    ui.labs_open = true;
    ui.lab_store.search = rune::TextEdit::new("screen recording".to_owned());
}
