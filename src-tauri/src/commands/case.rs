use tauri::State;

use crate::models::{Case, PaginatedResult};
use crate::utils::database::{self, DbState};

#[tauri::command]
pub fn create_case(
    case_no: String,
    case_name: String,
    case_type: String,
    client_unit: String,
    requirement: String,
    operator: String,
    db: State<'_, DbState>,
) -> Result<Case, String> {
    let conn = database::get_connection(&db)?;
    let id = uuid::Uuid::new_v4().to_string();
    let now = database::now_str();

    conn.execute(
        "INSERT INTO cases (id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        [
            &id, &case_no, &case_name, &case_type, &client_unit, &requirement,
            "进行中", &operator, &now, &now,
        ],
    )
    .map_err(|e| format!("创建案件失败: {}", e))?;

    database::log_and_forget(&conn, &operator, "创建案件", &case_no, &format!("案件名称: {}", case_name));

    Ok(Case {
        id,
        case_no,
        case_name,
        case_type,
        client_unit,
        requirement,
        status: "进行中".to_string(),
        operator,
        create_time: now.clone(),
        update_time: now,
    })
}

#[tauri::command]
pub fn get_cases(
    page: i64,
    size: i64,
    status_filter: String,
    db: State<'_, DbState>,
) -> Result<PaginatedResult<Case>, String> {
    let conn = database::get_connection(&db)?;

    let (where_clause, params): (String, Vec<String>) = if status_filter.is_empty() {
        ("1=1".to_string(), vec![])
    } else {
        ("status = ?1".to_string(), vec![status_filter])
    };

    let total: i64 = conn
        .query_row(
            &format!("SELECT COUNT(*) FROM cases WHERE {}", where_clause),
            rusqlite::params_from_iter(params.iter()),
            |row| row.get(0),
        )
        .map_err(|e| format!("查询案件数量失败: {}", e))?;

    let offset = (page - 1) * size;
    let mut stmt = conn
        .prepare(&format!(
            "SELECT id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time FROM cases WHERE {} ORDER BY create_time DESC LIMIT ? OFFSET ?",
            where_clause
        ))
        .map_err(|e| format!("准备查询失败: {}", e))?;

    let mut query_params = params.clone();
    query_params.push(size.to_string());
    query_params.push(offset.to_string());

    let items = stmt
        .query_map(rusqlite::params_from_iter(query_params.iter()), |row| {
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
        })
        .map_err(|e| format!("查询案件失败: {}", e))?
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
pub fn get_case_by_id(id: String, db: State<'_, DbState>) -> Result<Case, String> {
    let conn = database::get_connection(&db)?;

    conn.query_row(
        "SELECT id, case_no, case_name, case_type, client_unit, requirement, status, operator, create_time, update_time FROM cases WHERE id = ?1",
        [&id],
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
    .map_err(|e| format!("查询案件失败: {}", e))
}

#[tauri::command]
pub fn update_case_status(
    id: String,
    status: String,
    db: State<'_, DbState>,
) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;
    let now = database::now_str();

    conn.execute(
        "UPDATE cases SET status = ?1, update_time = ?2 WHERE id = ?3",
        [&status, &now, &id],
    )
    .map_err(|e| format!("更新案件状态失败: {}", e))?;

    database::log_and_forget(&conn, "system", "更新案件状态", &id, &format!("新状态: {}", status));
    Ok(true)
}

#[tauri::command]
pub fn delete_case(id: String, db: State<'_, DbState>) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;

    // 先删关联证据
    conn.execute("DELETE FROM evidences WHERE case_id = ?1", [&id])
        .map_err(|e| format!("删除关联证据失败: {}", e))?;

    conn.execute("DELETE FROM cases WHERE id = ?1", [&id])
        .map_err(|e| format!("删除案件失败: {}", e))?;

    database::log_and_forget(&conn, "system", "删除案件", &id, "");
    Ok(true)
}
