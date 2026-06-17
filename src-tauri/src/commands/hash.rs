use tauri::State;

use crate::models::HashResult;
use crate::utils::database::{self, DbState};
use crate::utils::hash as hash_util;

#[tauri::command]
pub fn calculate_hash(
    file_path: String,
    algorithms: Vec<String>,
    db: State<'_, DbState>,
) -> Result<HashResult, String> {
    let conn = database::get_connection(&db)?;
    let file_name = std::path::Path::new(&file_path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_string();

    let mut result = HashResult {
        evidence_id: String::new(),
        file_name: file_name.clone(),
        md5: String::new(),
        sha1: String::new(),
        sha256: String::new(),
    };

    for algo in &algorithms {
        match algo.as_str() {
            "md5" => result.md5 = hash_util::calc_md5(&file_path)?,
            "sha1" => result.sha1 = hash_util::calc_sha1(&file_path)?,
            "sha256" => result.sha256 = hash_util::calc_sha256(&file_path)?,
            _ => {}
        }
    }

    database::log_and_forget(&conn, "system", "计算哈希", &file_name, &format!("算法: {}", algorithms.join(",")));
    Ok(result)
}

#[tauri::command]
pub fn batch_hash(
    evidence_ids: Vec<String>,
    algorithms: Vec<String>,
    db: State<'_, DbState>,
) -> Result<Vec<HashResult>, String> {
    let conn = database::get_connection(&db)?;
    let mut results = Vec::new();

    for eid in &evidence_ids {
        let file_path: String = conn
            .query_row(
                "SELECT file_path FROM evidences WHERE id = ?1",
                [eid],
                |row| row.get(0),
            )
            .map_err(|e| format!("查询证据路径失败: {}", e))?;

        let file_name = std::path::Path::new(&file_path)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();

        let mut result = HashResult {
            evidence_id: eid.clone(),
            file_name: file_name.clone(),
            md5: String::new(),
            sha1: String::new(),
            sha256: String::new(),
        };

        for algo in &algorithms {
            match algo.as_str() {
                "md5" => result.md5 = hash_util::calc_md5(&file_path)?,
                "sha1" => result.sha1 = hash_util::calc_sha1(&file_path)?,
                "sha256" => result.sha256 = hash_util::calc_sha256(&file_path)?,
                _ => {}
            }
        }

        results.push(result);
    }

    database::log_and_forget(&conn, "system", "批量哈希", &format!("{}个文件", evidence_ids.len()), &algorithms.join(","));
    Ok(results)
}

#[tauri::command]
pub fn verify_hash(
    file_path: String,
    expected_hash: String,
    algorithm: String,
    db: State<'_, DbState>,
) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;
    let actual = match algorithm.as_str() {
        "md5" => hash_util::calc_md5(&file_path)?,
        "sha1" => hash_util::calc_sha1(&file_path)?,
        "sha256" => hash_util::calc_sha256(&file_path)?,
        _ => return Err(format!("不支持的算法: {}", algorithm)),
    };

    let file_name = std::path::Path::new(&file_path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_string();

    let matched = actual.eq_ignore_ascii_case(&expected_hash);
    database::log_and_forget(
        &conn,
        "system",
        "校验哈希",
        &file_name,
        &format!("算法: {}, 结果: {}", algorithm, if matched { "匹配" } else { "不匹配" }),
    );

    Ok(matched)
}
