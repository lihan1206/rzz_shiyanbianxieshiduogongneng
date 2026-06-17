use rusqlite::Connection;
use std::io::Write;

use crate::utils::database::now_str;

pub fn log_operation(
    conn: &Connection,
    user: &str,
    action: &str,
    target: &str,
    detail: &str,
) -> Result<(), String> {
    let id = uuid::Uuid::new_v4().to_string();
    let now = now_str();

    conn.execute(
        "INSERT INTO operation_logs (id, user, action, target, detail, create_time) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        [&id, user, action, target, detail, &now],
    )
    .map_err(|e| format!("写入操作日志失败: {}", e))?;

    // 日志文件放在可执行文件同级的 logs 目录
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let log_dir = exe_dir.join("logs");
            std::fs::create_dir_all(&log_dir).ok();
            let log_file = log_dir.join(format!("{}.log", &now[..7]));
            let line = format!("[{}] {} - {} | {} | {}\n", &now, user, action, target, detail);
            if let Ok(mut f) = std::fs::OpenOptions::new().append(true).create(true).open(&log_file) {
                let _ = f.write_all(line.as_bytes());
            }
        }
    }

    Ok(())
}
