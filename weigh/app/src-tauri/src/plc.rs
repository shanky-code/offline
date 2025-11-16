use std::time::Duration;

use anyhow::{bail, Context};
use serde_json::Value;
use tauri::ipc::InvokeError;

// Read the weight from a PLC connected on the named port.
/// The PLC needs to be put in a Continuous communication mode.
async fn do_read_weight(name: &str) -> anyhow::Result<String> {
    let mut port = serialport::new(name, 9600)
        .timeout(Duration::from_millis(250))
        .open()
        .context("Could not open port")?;

    let mut buf: Vec<u8> = vec![0; 19 * 3];
    port.read_exact(buf.as_mut_slice())
        .context("Could not read data")?;

    let start = buf
        .windows(2)
        .position(|item| item.eq(&[b'\r', b'\n']))
        .context("Could not find delimiter")?
        + 2;

    // It should look like,
    // ST,GS,    2260,kg
    let report = str::from_utf8(&buf[start..start + 17])
        .context("Could not decode report")?;

    // Check if the reported value has the correct unit.
    if !report.ends_with("kg") {
        bail!("Reading unit is not kg");
    }

    // Check if the reported value is stable.
    if !report.starts_with("ST") {
        bail!("Reading not ST");
    }

    // We do not care about transformation.
    Ok(report[6..14].trim().to_owned())
}

#[tauri::command]
pub async fn read_weight(name: &str) -> Result<String, tauri::ipc::InvokeError> {
    match do_read_weight(name).await {
        Ok(weight) => Ok(weight),
        Err(e) => Err(InvokeError(Value::String(e.to_string()))),
    }
}
