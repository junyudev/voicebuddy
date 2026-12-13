//! Enhanced dictation gestures and shortcut availability.
use super::{AppSettings, RuntimeHotkeys};
use serde::{Deserialize, Serialize};

/// How the main Tap shortcut (and Labs › Second dictation shortcut) asks for
/// GPT, or a separate shortcut instead.
#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EnhancedTrigger {
    #[default]
    Both,
    DoubleTap,
    HoldToFinish,
    Shortcut,
    Off,
}

impl EnhancedTrigger {
    pub const ALL: [Self; 5] = [
        Self::Both,
        Self::DoubleTap,
        Self::HoldToFinish,
        Self::Shortcut,
        Self::Off,
    ];
}

impl AppSettings {
    pub fn active_enhanced_trigger(&self) -> Option<EnhancedTrigger> {
        use crate::dictation::{ShortcutMode, backend::DictationBackend};
        if !cfg!(target_os = "macos")
            || !self.gpt.connected
            || super::remote_transcription_enabled(self)
            || self.dictation_backend != DictationBackend::VoiceBuddy
        {
            return None;
        }
        match self.enhanced_trigger {
            EnhancedTrigger::Off => None,
            EnhancedTrigger::Shortcut => Some(EnhancedTrigger::Shortcut),
            gesture if self.shortcut_mode == ShortcutMode::Toggle => Some(gesture),
            _ => None,
        }
    }

    /// Resolve service availability when settings or setup change. Input
    /// callbacks only read the cached bindings and never touch the store.
    pub(super) fn configured_hotkeys(&self) -> RuntimeHotkeys {
        let keys = self.runtime_hotkeys();
        #[cfg(target_os = "macos")]
        if keys.enhanced_trigger.is_some()
            && !matches!(
                crate::dictation::voice_buddy::setup(),
                crate::dictation::backend::Setup::Ready { .. }
            )
        {
            return RuntimeHotkeys {
                enhanced_trigger: None,
                enhanced_dictation: None,
                ..keys
            };
        }
        keys
    }
}
