// 3ncrypted desktop shell. All cryptography happens in the web frontend
// (typage / age); the Rust side only provides a native window plus a
// "save file" dialog. No network access, no telemetry.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running 3ncrypted");
}
