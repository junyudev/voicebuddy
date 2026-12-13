//! VoiceBuddy speech providers and enhanced dictation.
use super::{Key, Kind, key, optional};
use crate::app_settings::HotkeySlot;

pub const SPEECH_KEYS: &[Key] = &[
    key(
        "dictation_backend",
        Kind::Choice(&["voice_buddy", "gpt", "local"]),
        "Who turns dictation into text: the VoiceBuddy Cloud speech service, GPT through your Codex sign-in, or the local model",
    ),
    key(
        "gpt.connected",
        Kind::Bool,
        "Hex may use your Codex sign-in to dictate with GPT, which sends audio to OpenAI",
    ),
    key(
        "gpt.fallback",
        Kind::Bool,
        "When VoiceBuddy Cloud can't finish a dictation, GPT transcribes the recording",
    ),
    key("gpt.model", Kind::Text, "The model GPT dictation uses"),
    key(
        "gpt.service_tier",
        Kind::Choice(&["fast", "standard"]),
        "OpenAI's service tier for GPT dictation: fast (priority, about twice as quick, uses more of the plan's usage) or standard",
    ),
    key(
        "gpt.live_words",
        Kind::Bool,
        "While a GPT dictation records, VoiceBuddy Cloud shows the words heard so far (macOS)",
    ),
    key(
        "gpt.buddy",
        Kind::Bool,
        "Say Buddy in GPT dictation to edit it or teach reusable rules (macOS)",
    ),
    key(
        "voice_buddy.polish",
        Kind::Bool,
        "VoiceBuddy Cloud polishes the final text",
    ),
    key(
        "voice_buddy.traditional",
        Kind::Bool,
        "VoiceBuddy Cloud returns Traditional Chinese",
    ),
    key(
        "voice_buddy.paragraph",
        Kind::Bool,
        "VoiceBuddy Cloud breaks long text into paragraphs",
    ),
    key(
        "voice_buddy.reduce_redundancy",
        Kind::Bool,
        "VoiceBuddy Cloud removes repetition",
    ),
    key(
        "enhanced_trigger",
        Kind::Choice(&["both", "double_tap", "hold_to_finish", "shortcut", "off"]),
        "Ask GPT to finish a VoiceBuddy Cloud recording with a Tap gesture or a separate shortcut (macOS)",
    ),
    optional(
        "enhanced_dictation_hotkey",
        Kind::Shortcut(HotkeySlot::EnhancedDictation),
        "Separate GPT dictation shortcut when enhanced_trigger is shortcut (macOS). Use none to clear it",
    ),
];
