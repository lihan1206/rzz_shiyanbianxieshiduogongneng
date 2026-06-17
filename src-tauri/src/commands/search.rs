use regex::Regex;
use tauri::State;

use crate::models::{MatchInfo, PaginatedResult, SearchItem, SearchRecord, SearchResult};
use crate::utils::database::{self, DbState};

#[tauri::command]
pub fn keyword_search(
    case_id: String,
    keyword: String,
    search_type: String,
    file_filter: String,
    db: State<'_, DbState>,
) -> Result<SearchResult, String> {
    let conn = database::get_connection(&db)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, file_path, file_name, file_type FROM evidences WHERE case_id = ?1",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let evidence_rows: Vec<(String, String, String, String)> = stmt
        .query_map([&case_id], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
            ))
        })
        .map_err(|e| format!("查询证据失败: {}", e))?
        .filter_map(|r| r.ok())
        .filter(|(_, _, _, ft)| {
            if file_filter.is_empty() {
                return true;
            }
            file_filter.split(',').any(|f| f.trim().eq_ignore_ascii_case(ft))
        })
        .collect();

    let pattern = Regex::new(&regex::escape(&keyword)).map_err(|e| format!("正则编译失败: {}", e))?;
    let mut items: Vec<SearchItem> = Vec::new();

    for (ev_id, fpath, fname, _) in &evidence_rows {
        let mut matches: Vec<MatchInfo> = Vec::new();

        if search_type == "filename" || search_type == "all" {
            if let Some(mat) = pattern.find(fname) {
                matches.push(MatchInfo {
                    line_number: 0,
                    line_content: fname.clone(),
                    start_pos: mat.start() as i32,
                    end_pos: mat.end() as i32,
                });
            }
        }

        if search_type == "content" || search_type == "all" {
            if is_text_file(fpath) {
                if let Ok(content) = std::fs::read_to_string(fpath) {
                    for (i, line) in content.lines().enumerate() {
                        for mat in pattern.find_iter(line) {
                            matches.push(MatchInfo {
                                line_number: (i + 1) as i32,
                                line_content: truncate_line(line, 200),
                                start_pos: mat.start() as i32,
                                end_pos: mat.end() as i32,
                            });
                            if matches.len() >= 50 {
                                break;
                            }
                        }
                        if matches.len() >= 50 {
                            break;
                        }
                    }
                }
            }
        }

        if !matches.is_empty() {
            items.push(SearchItem {
                evidence_id: ev_id.clone(),
                file_name: fname.clone(),
                matches,
            });
        }
    }

    let total = items.len() as i32;

    let record_id = uuid::Uuid::new_v4().to_string();
    let now = database::now_str();
    let _ = conn.execute(
        "INSERT INTO search_records (id, keyword, search_type, file_filter, result_count, case_id, create_time) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        rusqlite::params![&record_id, &keyword, &search_type, &file_filter, total, &case_id, &now],
    );

    Ok(SearchResult { items, total })
}

#[tauri::command]
pub fn get_search_history(
    page: i64,
    size: i64,
    db: State<'_, DbState>,
) -> Result<PaginatedResult<SearchRecord>, String> {
    let conn = database::get_connection(&db)?;

    let total: i64 = conn
        .query_row("SELECT COUNT(*) FROM search_records", [], |row| row.get(0))
        .map_err(|e| format!("查询搜索记录数量失败: {}", e))?;

    let offset = (page - 1) * size;
    let mut stmt = conn
        .prepare(
            "SELECT id, keyword, search_type, file_filter, result_count, case_id, create_time FROM search_records ORDER BY create_time DESC LIMIT ?1 OFFSET ?2",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let items = stmt
        .query_map(rusqlite::params![size, offset], |row| {
            Ok(SearchRecord {
                id: row.get(0)?,
                keyword: row.get(1)?,
                search_type: row.get(2)?,
                file_filter: row.get(3)?,
                result_count: row.get(4)?,
                case_id: row.get(5)?,
                create_time: row.get(6)?,
            })
        })
        .map_err(|e| format!("查询搜索记录失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(PaginatedResult {
        items,
        total,
        page,
        size,
    })
}

fn is_text_file(path: &str) -> bool {
    let ext = std::path::Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    matches!(
        ext.as_str(),
        "txt" | "log" | "csv" | "json" | "xml" | "html" | "htm" | "css" | "js" | "ts"
            | "py" | "rs" | "java" | "c" | "cpp" | "h" | "go" | "sh" | "bat" | "md"
            | "ini" | "cfg" | "conf" | "yaml" | "yml" | "toml" | "sql"
    )
}

fn truncate_line(line: &str, max_len: usize) -> String {
    if line.len() <= max_len {
        line.to_string()
    } else {
        format!("{}...", &line[..max_len])
    }
}
