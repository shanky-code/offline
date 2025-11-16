use std::fs;
use anyhow::Context;
use escposify::device::File;
use escposify::printer::Printer;
use serde_json::Value;
use tauri::ipc::InvokeError;

// So, in real world, there are things called printers. They take digital
// representations of text and use some voodoo magic to write them onto a
// piece of paper. To be fair, I have never looked inside a printer, so I
// don't know if it is just a tiny person writing, maybe even Syed.
// This function utilizes that ground breaking technology.
async fn do_print(name: &str, lines: Vec<String>) -> anyhow::Result<()> {
    // This might be Windows specific.
    // https://github.com/local-group/rust-escposify/issues/10
    let file = File::<fs::File>::from_path(name).context("Could not open printer")?;
    let mut printer = Printer::new(file, None, None);

    // Feed the lines.
    let mut fed = &mut printer;
    for line in lines.iter() {
        fed = printer.chain_text(line).context("Could not write line")?;
    }

    // Issue commands to finish it.
    fed.chain_feed(1)
        .context("Could not feed")?
        .chain_cut(false)
        .context("Could not cut")?
        .flush()
        .context("Could not flush")?;

    Ok(())
}

#[tauri::command]
pub async fn escpos_print(name: &str, lines: Vec<String>) -> Result<(), tauri::ipc::InvokeError> {
    match do_print(name, lines).await {
        Ok(()) => Ok(()),
        Err(e) => Err(InvokeError(Value::String(e.to_string()))),
    }
}
