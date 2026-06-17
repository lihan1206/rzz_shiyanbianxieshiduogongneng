use tauri::State;

use crate::utils::database::{self, DbState};

#[tauri::command]
pub fn login(username: String, password: String, db: State<'_, DbState>) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;
    let hashed = database::hash_password(&password);

    let count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE username = ?1 AND password = ?2",
            [&username, &hashed],
            |row| row.get(0),
        )
        .map_err(|e| format!("查询用户失败: {}", e))?;

    if count > 0 {
        database::log_and_forget(&conn, &username, "登录", "系统", "用户登录成功");
        Ok(true)
    } else {
        Ok(false)
    }
}

#[tauri::command]
pub fn change_password(
    old_pwd: String,
    new_pwd: String,
    username: String,
    db: State<'_, DbState>,
) -> Result<bool, String> {
    let conn = database::get_connection(&db)?;
    let old_hashed = database::hash_password(&old_pwd);

    let count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM users WHERE username = ?1 AND password = ?2",
            [&username, &old_hashed],
            |row| row.get(0),
        )
        .map_err(|e| format!("验证旧密码失败: {}", e))?;

    if count == 0 {
        return Ok(false);
    }

    let new_hashed = database::hash_password(&new_pwd);
    conn.execute(
        "UPDATE users SET password = ?1 WHERE username = ?2",
        [&new_hashed, &username],
    )
    .map_err(|e| format!("更新密码失败: {}", e))?;

    database::log_and_forget(&conn, &username, "修改密码", "系统", "密码修改成功");
    Ok(true)
}
