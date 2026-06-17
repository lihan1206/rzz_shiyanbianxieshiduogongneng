use tauri::State;

use crate::models::{Case, Evidence, HashResult, Report, TimelineItem};
use crate::utils::database::{self, DbState};
use crate::utils::report_builder;

#[tauri::command]
pub fn generate_report(case_id: String, db: State<'_, DbState>) -> Result<String, String> {
    let conn = database::get_connection(&db)?;

    let case: Case = conn
        .query_row(
            "SELECT id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time FROM cases WHERE id = ?1",
            [&case_id],
            |row| {
                Ok(Case {
                    id: row.get(0)?,
                    case_no: row.get(1)?,
                    case_name: row.get(2)?,
                    case_type: row.get(3)?,
                    client_unit: row.get(4)?,
                    requirement: row.get(5)?,
                    status: row.get(6)?,
                    operator: row.get(7)?,
                    create_time: row.get(8)?,
                    update_time: row.get(9)?,
                })
            },
        )
        .map_err(|e| format!("查询案件失败: {}", e))?;

    // 证据列表
    let mut stmt = conn
        .prepare(
            "SELECT id, case_id, file_name, file_path, file_size, file_type, mime_type, md5, sha1, sha256, category, is_marked, remark, create_time, create_ts, modify_ts, access_ts FROM evidences WHERE case_id = ?1",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let evidences: Vec<Evidence> = stmt
        .query_map([&case_id], |row| {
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

    // 哈希结果直接从证据记录提取
    let hash_results: Vec<HashResult> = evidences
        .iter()
        .map(|e| HashResult {
            evidence_id: e.id.clone(),
            file_name: e.file_name.clone(),
            md5: e.md5.clone(),
            sha1: e.sha1.clone(),
            sha256: e.sha256.clone(),
        })
        .collect();

    // 时间线
    let timeline_items: Vec<TimelineItem> = evidences
        .iter()
        .map(|e| {
            let ts = if e.modify_ts > 0 {
                chrono::DateTime::from_timestamp(e.modify_ts, 0)
                    .map(|t| t.format("%Y-%m-%d %H:%M:%S").to_string())
                    .unwrap_or_default()
            } else {
                e.create_time.clone()
            };
            TimelineItem {
                evidence_id: e.id.clone(),
                file_name: e.file_name.clone(),
                timestamp: ts,
                event_type: "文件修改".to_string(),
            }
        })
        .collect();

    let html = report_builder::build_html_report(&case, &evidences, &hash_results, &timeline_items);

    // 保存为 HTML 报告
    let report_dir = std::path::Path::new("reports");
    std::fs::create_dir_all(report_dir).ok();
    let report_file_name = format!("{}_{}.html", case.case_no, chrono::Local::now().format("%Y%m%d%H%M%S"));
    let report_path = report_dir.join(&report_file_name);
    std::fs::write(&report_path, &html).map_err(|e| format!("写入报告文件失败: {}", e))?;

    let report_path_str = report_path.to_string_lossy().to_string();

    // 记录到数据库
    let id = uuid::Uuid::new_v4().to_string();
    let now = database::now_str();
    let title = format!("取证分析报告 - {}", case.case_name);
    conn.execute(
        "INSERT INTO reports (id, case_id, title, file_path, create_time) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![&id, &case_id, &title, &report_path_str, &now],
    )
    .map_err(|e| format!("保存报告记录失败: {}", e))?;

    database::log_and_forget(&conn, "system", "生成报告", &case_id, &title);
    Ok(report_path_str)
}

#[tauri::command]
pub fn get_reports(case_id: String, db: State<'_, DbState>) -> Result<Vec<Report>, String> {
    let conn = database::get_connection(&db)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, case_id, title, file_path, create_time FROM reports WHERE case_id = ?1 ORDER BY create_time DESC",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let items = stmt
        .query_map([&case_id], |row| {
            Ok(Report {
                id: row.get(0)?,
                case_id: row.get(1)?,
                title: row.get(2)?,
                file_path: row.get(3)?,
                create_time: row.get(4)?,
            })
        })
        .map_err(|e| format!("查询报告失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(items)
}
