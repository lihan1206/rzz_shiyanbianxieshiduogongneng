use std::path::Path;
use tauri::State;

use crate::models::{Evidence, PaginatedResult};
use crate::utils::database::{self, DbState};
use crate::utils::file_classifier;
use crate::utils::hash as hash_util;

#[tauri::command]
pub fn upload_evidence(
    case_id: String,
    file_name: String,
    file_path: String,
    file_size: i64,
    db: State<'_, DbState>,
) -> Result<Evidence, String> {
    let conn = database::get_connection(&db)?;
    let id = uuid::Uuid::new_v4().to_string();
    let now = database::now_str();

    let (category, mime_type) = file_classifier::classify_file(&file_path);

    let ext = Path::new(&file_name)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_string();

    // 计算哈希值
    let md5_val = hash_util::calc_md5(&file_path).unwrap_or_default();
    let sha1_val = hash_util::calc_sha1(&file_path).unwrap_or_default();
    let sha256_val = hash_util::calc_sha256(&file_path).unwrap_or_default();

    // 获取文件时间戳
    let metadata = std::fs::metadata(&file_path).ok();
    let create_ts = metadata
        .as_ref()
        .and_then(|m| m.created().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let modify_ts = metadata
        .as_ref()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let access_ts = metadata
        .as_ref()
        .and_then(|m| m.accessed().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);

    conn.execute(
        "INSERT INTO evidences (id, case_id, file_name, file_path, file_size, file_type, mime_type, md5, sha1, sha256, category, is_marked, remark, create_time, create_ts, modify_ts, access_ts) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
        rusqlite::params![
            &id, &case_id, &file_name, &file_path, file_size, &ext, &mime_type,
            &md5_val, &sha1_val, &sha256_val, &category, 0, "", &now, create_ts, modify_ts, access_ts
        ],
    )
    .map_err(|e| format!("添加证据失败: {}", e))?;

    database::log_and_forget(&conn, "system", "上传证据", &case_id, &format!("文件: {}", file_name));

    Ok(Evidence {
        id,
        case_id,
        file_name,
        file_path,
        file_size,
        file_type: ext,
        mime_type,
        md5: md5_val,
        sha1: sha1_val,
        sha256: sha256_val,
        category,
        is_marked: false,
        remark: String::new(),
        create_time: now,
        create_ts,
        modify_ts,
        access_ts,
    })
}

#[tauri::command]
pub fn get_evidences(
    case_id: String,
    page: i64,
    size: i64,
    db: State<'_, DbState>,
) -> Result<PaginatedResult<Evidence>, String> {
    let conn = database::get_connection(&db)?;

    let total: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM evidences WHERE case_id = ?1",
            [&case_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("查询证据数量失败: {}", e))?;

    let offset = (page - 1) * size;
    let mut stmt = conn
        .prepare(
            "SELECT id, case_id, file_name, file_path, file_size, file_type, mime_type, md5, sha1, sha256, category, is_marked, remark, create_time, create_ts, modify_ts, access_ts FROM evidences WHERE case_id = ?1 ORDER BY create_time DESC LIMIT ?2 OFFSET ?3",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let items = stmt
        .query_map(rusqlite::params![&case_id, size, offset], |row| {
            Ok(Evidence {
                id: row.get(0)?,
                case_id: row.get(1)?,
                file_name: row.get(2)?,
                file_path: row.get(3)?,
                file_size: row.get(4)?,
                file_type: row.get(5)?,
                mime_type: row.get(6)?,
                md5: row.get(7)?,
                sha1: row.get(8)?,
                sha256: row.get(9)?,
                category: row.get(10)?,
                is_marked: row.get::<_, i32>(11)? != 0,
                remark: row.get(12)?,
                create_time: row.get(13)?,
                create_ts: row.get(14)?,
                modify_ts: row.get(15)?,
                access_ts: row.get(16)?,
            })
        })
        .map_err(|e| format!("查询证据失败: {}", e))?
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
pub fn mark_evidence(
    id: String,
    marked: bool,
    remark: String,
    db: State<'_, DbState>,
) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;
    let marked_int = if marked { 1 } else { 0 };

    conn.execute(
        "UPDATE evidences SET is_marked = ?1, remark = ?2 WHERE id = ?3",
        rusqlite::params![marked_int, &remark, &id],
    )
    .map_err(|e| format!("标记证据失败: {}", e))?;

    database::log_and_forget(&conn, "system", "标记证据", &id, &format!("标记: {}, 备注: {}", marked, remark));
    Ok(true)
}

#[tauri::command]
pub fn delete_evidence(id: String, db: State<'_, DbState>) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;

    conn.execute("DELETE FROM evidences WHERE id = ?1", [&id])
        .map_err(|e| format!("删除证据失败: {}", e))?;

    database::log_and_forget(&conn, "system", "删除证据", &id, "");
    Ok(true)
}

#[tauri::command]
pub fn classify_evidence(id: String, db: State<'_, DbState>) -> Result<Evidence, String> {
    let conn = database::get_connection(&db)?;

    let file_path: String = conn
        .query_row(
            "SELECT file_path FROM evidences WHERE id = ?1",
            [&id],
            |row| row.get(0),
        )
        .map_err(|e| format!("查询证据路径失败: {}", e))?;

    let (category, mime_type) = file_classifier::classify_file(&file_path);

    conn.execute(
        "UPDATE evidences SET category = ?1, mime_type = ?2 WHERE id = ?3",
        rusqlite::params![&category, &mime_type, &id],
    )
    .map_err(|e| format!("更新分类失败: {}", e))?;

    // 重新查询完整记录
    conn.query_row(
        "SELECT id, case_id, file_name, file_path, file_size, file_type, mime_type, md5, sha1, sha256, category, is_marked, remark, create_time, create_ts, modify_ts, access_ts FROM evidences WHERE id = ?1",
        [&id],
        |row| {
            Ok(Evidence {
                id: row.get(0)?,
                case_id: row.get(1)?,
                file_name: row.get(2)?,
                file_path: row.get(3)?,
                file_size: row.get(4)?,
                file_type: row.get(5)?,
                mime_type: row.get(6)?,
                md5: row.get(7)?,
                sha1: row.get(8)?,
                sha256: row.get(9)?,
                category: row.get(10)?,
                is_marked: row.get::<_, i32>(11)? != 0,
                remark: row.get(12)?,
                create_time: row.get(13)?,
                create_ts: row.get(14)?,
                modify_ts: row.get(15)?,
                access_ts: row.get(16)?,
            })
        },
    )
    .map_err(|e| format!("查询分类后证据失败: {}", e))
}
