use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Case {
    pub id: String,
    pub case_no: String,
    pub case_name: String,
    pub case_type: String,
    pub client_unit: String,
    pub requirement: String,
    pub status: String,
    pub operator: String,
    pub create_time: String,
    pub update_time: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Evidence {
    pub id: String,
    pub case_id: String,
    pub file_name: String,
    pub file_path: String,
    pub file_size: i64,
    pub file_type: String,
    pub mime_type: String,
    pub md5: String,
    pub sha1: String,
    pub sha256: String,
    pub category: String,
    pub is_marked: bool,
    pub remark: String,
    pub create_time: String,
    pub create_ts: i64,
    pub modify_ts: i64,
    pub access_ts: i64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct OperationLog {
    pub id: String,
    pub user: String,
    pub action: String,
    pub target: String,
    pub detail: String,
    pub create_time: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SearchRecord {
    pub id: String,
    pub keyword: String,
    pub search_type: String,
    pub file_filter: String,
    pub result_count: i32,
    pub case_id: String,
    pub create_time: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct HashResult {
    pub evidence_id: String,
    pub file_name: String,
    pub md5: String,
    pub sha1: String,
    pub sha256: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SearchResult {
    pub items: Vec<SearchItem>,
    pub total: i32,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SearchItem {
    pub evidence_id: String,
    pub file_name: String,
    pub matches: Vec<MatchInfo>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct MatchInfo {
    pub line_number: i32,
    pub line_content: String,
    pub start_pos: i32,
    pub end_pos: i32,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct TimelineItem {
    pub evidence_id: String,
    pub file_name: String,
    pub timestamp: String,
    pub event_type: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct AnomalyItem {
    pub evidence_id: String,
    pub file_name: String,
    pub anomaly_type: String,
    pub detail: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Report {
    pub id: String,
    pub case_id: String,
    pub title: String,
    pub file_path: String,
    pub create_time: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct SystemInfo {
    pub version: String,
    pub os_name: String,
    pub cpu_info: String,
    pub memory_total: String,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct StorageInfo {
    pub total_space: String,
    pub used_space: String,
    pub evidence_count: i64,
    pub case_count: i64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct PaginatedResult<T> {
    pub items: Vec<T>,
    pub total: i64,
    pub page: i64,
    pub size: i64,
}
