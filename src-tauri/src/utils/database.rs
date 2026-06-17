use rusqlite::Connection;
use sha2::{Digest, Sha256};
use std::sync::Mutex;
use tauri::AppHandle;
use tauri::Manager;

use super::logger;

static DB_NAME: &str = "forensic.db";

pub struct DbState(pub Mutex<Connection>);

fn get_db_path(app: &AppHandle) -> std::path::PathBuf {
    let app_dir = app.path().app_data_dir().unwrap_or_else(|_| {
        std::env::current_dir().unwrap_or_else(|_| std::path::PathBuf::from("."))
    });
    if !app_dir.exists() {
        std::fs::create_dir_all(&app_dir).ok();
    }
    app_dir.join(DB_NAME)
}

pub fn init_database(app: &AppHandle) -> Result<Connection, String> {
    let db_path = get_db_path(app);
    let conn = Connection::open(&db_path).map_err(|e| format!("打开数据库失败: {}", e))?;

    conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")
        .map_err(|e| format!("设置数据库参数失败: {}", e))?;

    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'operator',
            create_time TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS cases (
            id TEXT PRIMARY KEY,
            case_no TEXT NOT NULL UNIQUE,
            case_name TEXT NOT NULL,
            case_type TEXT NOT NULL DEFAULT '',
            client_unit TEXT NOT NULL DEFAULT '',
            requirement TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT '进行中',
            operator TEXT NOT NULL DEFAULT '',
            create_time TEXT NOT NULL,
            update_time TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS evidences (
            id TEXT PRIMARY KEY,
            case_id TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_path TEXT NOT NULL,
            file_size INTEGER NOT NULL DEFAULT 0,
            file_type TEXT NOT NULL DEFAULT '',
            mime_type TEXT NOT NULL DEFAULT '',
            md5 TEXT NOT NULL DEFAULT '',
            sha1 TEXT NOT NULL DEFAULT '',
            sha256 TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT '其他',
            is_marked INTEGER NOT NULL DEFAULT 0,
            remark TEXT NOT NULL DEFAULT '',
            create_time TEXT NOT NULL,
            create_ts INTEGER NOT NULL DEFAULT 0,
            modify_ts INTEGER NOT NULL DEFAULT 0,
            access_ts INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (case_id) REFERENCES cases(id)
        );
        CREATE TABLE IF NOT EXISTS operation_logs (
            id TEXT PRIMARY KEY,
            user TEXT NOT NULL,
            action TEXT NOT NULL,
            target TEXT NOT NULL DEFAULT '',
            detail TEXT NOT NULL DEFAULT '',
            create_time TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS search_records (
            id TEXT PRIMARY KEY,
            keyword TEXT NOT NULL,
            search_type TEXT NOT NULL DEFAULT 'keyword',
            file_filter TEXT NOT NULL DEFAULT '',
            result_count INTEGER NOT NULL DEFAULT 0,
            case_id TEXT NOT NULL DEFAULT '',
            create_time TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS reports (
            id TEXT PRIMARY KEY,
            case_id TEXT NOT NULL,
            title TEXT NOT NULL,
            file_path TEXT NOT NULL,
            create_time TEXT NOT NULL,
            FOREIGN KEY (case_id) REFERENCES cases(id)
        );",
    )
    .map_err(|e| format!("创建表失败: {}", e))?;

    // 默认管理员账户，密码 admin123 的 SHA-256
    let admin_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM users WHERE username = 'admin'", [], |row| row.get(0))
        .map_err(|e| format!("查询用户失败: {}", e))?;

    if admin_count == 0 {
        let mut hasher = Sha256::new();
        hasher.update("admin123".as_bytes());
        let hashed = hex::encode(hasher.finalize());

        let now = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
        conn.execute(
            "INSERT INTO users (id, username, password, role, create_time) VALUES (?1, ?2, ?3, ?4, ?5)",
            [&uuid::Uuid::new_v4().to_string(), "admin", &hashed, "admin", &now],
        )
        .map_err(|e| format!("创建默认用户失败: {}", e))?;
    }

    Ok(conn)
}

pub fn get_connection(db: &DbState) -> Result<std::sync::MutexGuard<'_, Connection>, String> {
    db.0.lock().map_err(|e| format!("获取数据库连接失败: {}", e))
}

pub fn hash_password(password: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(password.as_bytes());
    hex::encode(hasher.finalize())
}

pub fn now_str() -> String {
    chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

pub fn log_and_forget(conn: &Connection, user: &str, action: &str, target: &str, detail: &str) {
    let _ = logger::log_operation(conn, user, action, target, detail);
}
