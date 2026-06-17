pub mod commands;
pub mod models;
pub mod utils;

use tauri::Manager;
use utils::database::DbState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let conn = utils::database::init_database(&app.handle()).map_err(|e| {
                eprintln!("数据库初始化失败: {}", e);
                e
            })?;
            app.manage(DbState(std::sync::Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::auth::login,
            commands::auth::change_password,
            commands::case::create_case,
            commands::case::get_cases,
            commands::case::get_case_by_id,
            commands::case::update_case_status,
            commands::case::delete_case,
            commands::evidence::upload_evidence,
            commands::evidence::get_evidences,
            commands::evidence::mark_evidence,
            commands::evidence::delete_evidence,
            commands::evidence::classify_evidence,
            commands::search::keyword_search,
            commands::search::get_search_history,
            commands::hash::calculate_hash,
            commands::hash::batch_hash,
            commands::hash::verify_hash,
            commands::report::generate_report,
            commands::report::get_reports,
            commands::timeline::get_timeline,
            commands::timeline::detect_anomaly,
            commands::system::get_operation_logs,
            commands::system::get_system_info,
            commands::system::get_storage_info,
            commands::system::export_data,
            commands::system::import_data,
        ])
        .run(tauri::generate_context!())
        .unwrap_or_else(|e| {
            eprintln!("应用运行错误: {}", e);
        });
}
