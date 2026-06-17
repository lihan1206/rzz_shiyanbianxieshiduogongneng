use tauri::State;

use crate::models::{AnomalyItem, TimelineItem};
use crate::utils::database::{self, DbState};

#[tauri::command]
pub fn get_timeline(
    case_id: String,
    time_field: String,
    start_time: String,
    end_time: String,
    db: State<'_, DbState>,
) -> Result<Vec<TimelineItem>, String> {
    let conn = database::get_connection(&db)?;

    // time_field 决定用哪个时间戳字段排序
    let ts_col = match time_field.as_str() {
        "modify" => "modify_ts",
        "access" => "access_ts",
        _ => "create_ts",
    };

    let mut stmt = conn
        .prepare(&format!(
            "SELECT id, file_name, {ts_col}, create_time FROM evidences WHERE case_id = ?1 ORDER BY {ts_col} ASC",
        ))
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let rows: Vec<(String, String, i64, String)> = stmt
        .query_map([&case_id], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })
        .map_err(|e| format!("查询时间线失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    let mut items: Vec<TimelineItem> = Vec::new();
    let start_ts = parse_time_to_ts(&start_time);
    let end_ts = parse_time_to_ts(&end_time);

    for (ev_id, fname, ts, create_time) in rows {
        // 时间范围过滤
        if start_ts > 0 && ts < start_ts {
            continue;
        }
        if end_ts > 0 && ts > end_ts {
            continue;
        }

        let timestamp = if ts > 0 {
            chrono::DateTime::from_timestamp(ts, 0)
                .map(|t| t.format("%Y-%m-%d %H:%M:%S").to_string())
                .unwrap_or(create_time)
        } else {
            chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
        };

        let event_type = match time_field.as_str() {
            "modify" => "文件修改",
            "access" => "文件访问",
            _ => "文件创建",
        };

        items.push(TimelineItem {
            evidence_id: ev_id,
            file_name: fname,
            timestamp,
            event_type: event_type.to_string(),
        });
    }

    Ok(items)
}

#[tauri::command]
pub fn detect_anomaly(case_id: String, db: State<'_, DbState>) -> Result<Vec<AnomalyItem>, String> {
    let conn = database::get_connection(&db)?;
    let mut anomalies: Vec<AnomalyItem> = Vec::new();

    // 检测扩展名与实际类型不匹配的文件
    let mut stmt = conn
        .prepare("SELECT id, file_name, file_path, file_type FROM evidences WHERE case_id = ?1")
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let rows: Vec<(String, String, String, String)> = stmt
        .query_map([&case_id], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })
        .map_err(|e| format!("查询证据失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    for (ev_id, fname, fpath, claimed_ext) in rows {
        if crate::utils::file_classifier::detect_mismatch(&fpath, &claimed_ext) {
            anomalies.push(AnomalyItem {
                evidence_id: ev_id,
                file_name: fname,
                anomaly_type: "扩展名与实际类型不匹配".to_string(),
                detail: format!("声明的扩展名是.{}，但文件头信息与该类型不符", claimed_ext),
            });
        }
    }

    // 检测时间戳异常：创建时间晚于修改时间
    let mut stmt2 = conn
        .prepare(
            "SELECT id, file_name, create_ts, modify_ts FROM evidences WHERE case_id = ?1 AND create_ts > 0 AND modify_ts > 0",
        )
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let ts_rows: Vec<(String, String, i64, i64)> = stmt2
        .query_map([&case_id], |row| {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
        })
        .map_err(|e| format!("查询时间戳失败: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    for (ev_id, fname, create_ts, modify_ts) in ts_rows {
        if modify_ts < create_ts {
            anomalies.push(AnomalyItem {
                evidence_id: ev_id,
                file_name: fname,
                anomaly_type: "时间戳异常".to_string(),
                detail: "文件修改时间早于创建时间".to_string(),
            });
        }
    }

    Ok(anomalies)
}

fn parse_time_to_ts(time_str: &str) -> i64 {
    chrono::NaiveDateTime::parse_from_str(time_str, "%Y-%m-%d %H:%M:%S")
        .ok()
        .and_then(|dt| dt.and_utc().timestamp().into())
        .unwrap_or(0)
}
