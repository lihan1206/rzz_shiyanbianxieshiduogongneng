use std::path::Path;
use tauri::State;

use crate::models::{OperationLog, PaginatedResult, StorageInfo, SystemInfo};
use crate::utils::database::{self, DbState};

#[tauri::command]
pub fn get_operation_logs(
    page: i64,
    size: i64,
    db: State<'_, DbState>,
) -> Result<PaginatedResult<OperationLog>, String> {
    let conn = database::get_connection(&db)?;

    let total: i64 = conn
        .query_row("SELECT COUNT(*) FROM operation_logs", [], |row| row.get(0))
        .map_err(|e| format!("查询日志数量失败: {}", e))?;

    let offset = (page - 1) * size;
    let mut stmt = conn
        .prepare(
            "SELECT id, user, action, target, detail, create_time FROM operation_logs ORDER BY create_time DESC LIMIT ?1 OFFSET ?2",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let items = stmt
        .query_map(rusqlite::params![size, offset], |row| {
            Ok(OperationLog {
                id: row.get(0)?,
                user: row.get(1)?,
                action: row.get(2)?,
                target: row.get(3)?,
                detail: row.get(4)?,
                create_time: row.get(5)?,
            })
        })
        .map_err(|e| format!("查询操作日志失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(PaginatedResult {
        items,
        total,
        page,
        size,
    })
}

#[tauri::command]
pub fn get_system_info() -> Result<SystemInfo, String> {
    let os_name = format!("{} {}", std::env::consts::OS, std::env::consts::ARCH);
    let cpu_info = std::env::var("PROCESSOR_IDENTIFIER").unwrap_or_else(|_| "未知".to_string());

    // 简单获取内存信息
    let memory_total = get_memory_info();

    Ok(SystemInfo {
        version: "1.0.0".to_string(),
        os_name,
        cpu_info,
        memory_total,
    })
}

#[tauri::command]
pub fn get_storage_info(db: State<'_, DbState>) -> Result<StorageInfo, String> {
    let conn = database::get_connection(&db)?;

    let evidence_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM evidences", [], |row| row.get(0))
        .map_err(|e| format!("查询证据数量失败: {}", e))?;

    let case_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM cases", [], |row| row.get(0))
        .map_err(|e| format!("查询案件数量失败: {}", e))?;

    let (total_space, used_space) = get_disk_info();

    Ok(StorageInfo {
        total_space,
        used_space,
        evidence_count,
        case_count,
    })
}

#[tauri::command]
pub fn export_data(
    case_id: String,
    export_path: String,
    db: State<'_, DbState>,
) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;

    let case: String = conn
        .query_row(
            "SELECT case_no FROM cases WHERE id = ?1",
            [&case_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("查询案件失败: {}", e))?;

    let export_dir = Path::new(&export_path);
    std::fs::create_dir_all(export_dir).map_err(|e| format!("创建导出目录失败: {}", e))?;

    // 导出案件信息为JSON
    let case_json = conn
        .query_row(
            "SELECT id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time FROM cases WHERE id = ?1",
            [&case_id],
            |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, String>(0)?,
                    "case_no": row.get::<_, String>(1)?,
                    "case_name": row.get::<_, String>(2)?,
                    "case_type": row.get::<_, String>(3)?,
                    "client_unit": row.get::<_, String>(4)?,
                    "requirement": row.get::<_, String>(5)?,
                    "status": row.get::<_, String>(6)?,
                    "operator": row.get::<_, String>(7)?,
                    "create_time": row.get::<_, String>(8)?,
                    "update_time": row.get::<_, String>(9)?,
                }))
            },
        )
        .map_err(|e| format!("查询案件信息失败: {}", e))?;

    let case_file = export_dir.join(format!("{}_case.json", case));
    std::fs::write(&case_file, serde_json::to_string_pretty(&case_json).unwrap())
        .map_err(|e| format!("写入案件文件失败: {}", e))?;

    // 导出证据列表
    let mut stmt = conn
        .prepare("SELECT id, case_id, file_name, file_path, file_size, file_type, mime_type, md5, sha1, sha256, category, is_marked, remark, create_time, create_ts, modify_ts, access_ts FROM evidences WHERE case_id = ?1")
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let evidences: Vec<serde_json::Value> = stmt
        .query_map([&case_id], |row| {
            Ok(serde_json::json!({
                "id": row.get::<_, String>(0)?,
                "case_id": row.get::<_, String>(1)?,
                "file_name": row.get::<_, String>(2)?,
                "file_path": row.get::<_, String>(3)?,
                "file_size": row.get::<_, i64>(4)?,
                "file_type": row.get::<_, String>(5)?,
                "mime_type": row.get::<_, String>(6)?,
                "md5": row.get::<_, String>(7)?,
                "sha1": row.get::<_, String>(8)?,
                "sha256": row.get::<_, String>(9)?,
                "category": row.get::<_, String>(10)?,
                "is_marked": row.get::<_, i32>(11)? != 0,
                "remark": row.get::<_, String>(12)?,
                "create_time": row.get::<_, String>(13)?,
                "create_ts": row.get::<_, i64>(14)?,
                "modify_ts": row.get::<_, i64>(15)?,
                "access_ts": row.get::<_, i64>(16)?,
            }))
        })
        .map_err(|e| format!("查询证据失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    let ev_file = export_dir.join(format!("{}_evidences.json", case));
    std::fs::write(&ev_file, serde_json::to_string_pretty(&evidences).unwrap())
        .map_err(|e| format!("写入证据文件失败: {}", e))?;

    database::log_and_forget(&conn, "system", "导出数据", &case_id, &export_path);
    Ok(true)
}

#[tauri::command]
pub fn import_data(import_path: String, db: State<'_, DbState>) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;

    let case_file = Path::new(&import_path);
    if !case_file.exists() {
        return Err("导入文件不存在".to_string());
    }

    let content = std::fs::read_to_string(case_file)
        .map_err(|e| format!("读取导入文件失败: {}", e))?;

    let case_data: serde_json::Value =
        serde_json::from_str(&content).map_err(|e| format!("解析JSON失败: {}", e))?;

    // 导入案件
    if let Some(obj) = case_data.as_object() {
        let id = obj.get("id").and_then(|v| v.as_str()).unwrap_or("");
        let case_no = obj.get("case_no").and_then(|v| v.as_str()).unwrap_or("");
        let case_name = obj.get("case_name").and_then(|v| v.as_str()).unwrap_or("");
        let case_type = obj.get("case_type").and_then(|v| v.as_str()).unwrap_or("");
        let client_unit = obj.get("client_unit").and_then(|v| v.as_str()).unwrap_or("");
        let requirement = obj.get("requirement").and_then(|v| v.as_str()).unwrap_or("");
        let status = obj.get("status").and_then(|v| v.as_str()).unwrap_or("进行中");
        let operator = obj.get("operator").and_then(|v| v.as_str()).unwrap_or("");
        let create_time = obj.get("create_time").and_then(|v| v.as_str()).unwrap_or("");
        let update_time = obj.get("update_time").and_then(|v| v.as_str()).unwrap_or("");

        conn.execute(
            "INSERT OR REPLACE INTO cases (id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            rusqlite::params![id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time],
        )
        .map_err(|e| format!("导入案件失败: {}", e))?;
    }

    database::log_and_forget(&conn, "system", "导入数据", &import_path, "");
    Ok(true)
}

fn get_memory_info() -> String {
    // Windows 下通过系统调用获取内存
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        if let Ok(output) = Command::new("wmic").args(["OS", "get", "TotalVisibleMemorySize", "/value"]).output() {
            let s = String::from_utf8_lossy(&output.stdout);
            for line in s.lines() {
                if line.starts_with("TotalVisibleMemorySize=") {
                    if let Ok(kb) = line.split('=').nth(1).unwrap_or("0").trim().parse::<u64>() {
                        return format!("{:.1} GB", kb as f64 / 1024.0 / 1024.0);
                    }
                }
            }
        }
    }
    "未知".to_string()
}

fn get_disk_info() -> (String, String) {
    // 获取当前磁盘空间
    if let Ok(exe) = std::env::current_exe() {
        if let Some(root) = exe.components().next() {
            let root_path = root.as_os_str().to_string_lossy();
            if let Ok(size_info) = fs_info(&root_path) {
                return size_info;
            }
        }
    }
    ("未知".to_string(), "未知".to_string())
}

fn fs_info(_path: &str) -> Result<(String, String), String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        if let Ok(output) = Command::new("fsutil")
            .args(["volume", "diskfree", _path])
            .output()
        {
            let s = String::from_utf8_lossy(&output.stdout);
            let mut total: u64 = 0;
            let mut free: u64 = 0;
            for line in s.lines() {
                if line.contains("Total # of free bytes") {
                    free = line.split(':').nth(1).unwrap_or("0").trim().parse().unwrap_or(0);
                } else if line.contains("Total # of bytes") && !line.contains("free") {
                    total = line.split(':').nth(1).unwrap_or("0").trim().parse().unwrap_or(0);
                }
            }
            if total > 0 {
                return Ok((
                    format!("{:.1} GB", total as f64 / 1024.0 / 1024.0 / 1024.0),
                    format!("{:.1} GB", (total - free) as f64 / 1024.0 / 1024.0 / 1024.0),
                ));
            }
        }
    }
    Err("无法获取磁盘信息".to_string())
}
