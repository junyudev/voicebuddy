//! General's local model, including download progress and remote usage.
use super::*;
use crate::rune_ui::{model_import, picker};

pub(super) fn row_for_model(ui: &Ui, p: Paint, remote_available: bool) -> CardRow {
    let remote_enabled = crate::app_settings::remote_transcription_enabled(&ui.settings);
    let local_note = |missing: bool| {
        let used = picker::remote::local_usage_summary(ui);
        if missing {
            format!("{} · {}", tr("Not installed"), used)
        } else {
            used.to_owned()
        }
    };
    let model = transcription_models::definition(ui.settings.transcription.model);
    let picker_button = value_button(
        p,
        "transcription-control",
        tr("Speech model"),
        model.name.as_ref(),
        &rune_theme_opencode::icons::CHEVRON_RIGHT,
        picker::open,
    );
    // A model whose file is already here is checked, not downloaded: say
    // that instead of showing a download bar at zero.
    let checking = ui.view.as_ref().and_then(|view| {
        (view.transcription.preparing == Some(ui.settings.transcription.model))
            .then_some(view.transcription.preparation_stage)
            .flatten()
    });
    let checking = match checking {
        Some(transcription_models::ModelPreparationStage::Verifying) => Some(tr("Verifying model")),
        Some(transcription_models::ModelPreparationStage::Loading) => Some(tr("Loading model")),
        _ => None,
    };
    let (description, control) = match (missing_model(ui), checking) {
        (Some(_), Some(label)) if !remote_enabled => {
            (Some((label.to_string(), p.muted())), picker_button)
        }
        // Hex can't listen without the selected model: say so, with the
        // download's progress, or Download and Add model file… when none
        // runs, as after Continue without a model (#894).
        (Some(progress), _) if !remote_enabled => {
            let description = match (progress.downloading, model_import::download_failure(ui)) {
                (Some(_), _) => (
                    tr("Hex can't listen until the speech model has downloaded").to_string(),
                    p.muted(),
                ),
                (None, Some(error)) => {
                    (tr_fill("No speech model installed: {}", &error), p.danger())
                }
                (None, None) => (
                    tr("No speech model installed. Download one or add a model file.").to_string(),
                    p.danger(),
                ),
            };
            let controls = row().key("transcription-controls").gap(8.0).center_y();
            let controls = match progress.downloading {
                Some(fraction) => controls.child(
                    rune_kit::Progress::new(Some(fraction))
                        .show_value()
                        .build(p.k)
                        .key("transcription-progress")
                        .w(120.0),
                ),
                None => controls
                    .child(row_button(
                        p,
                        "transcription-download",
                        tr("Download"),
                        ButtonKind::Secondary,
                        |ui: &mut Ui, _| {
                            let selection = ui.settings.transcription.clone();
                            ui.send(Request::ChooseModel {
                                model: selection.model,
                                language: selection.language,
                            });
                        },
                    ))
                    .child(model_import::use_file_button(ui, p)),
            };
            (Some(description), controls.child(picker_button))
        }
        (Some(_), _) => (Some((local_note(true), p.muted())), picker_button),
        (None, _) if remote_available => (
            s::transcription_status(ui, p).or_else(|| Some((local_note(false), p.muted()))),
            picker_button,
        ),
        (None, _) => (s::transcription_status(ui, p), picker_button),
    };

    icon_described_row(
        p,
        "transcription",
        &WAVE,
        tr("Speech model"),
        description,
        control,
    )
    .into()
}
