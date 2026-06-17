use std::path::Path;

pub fn classify_file(file_path: &str) -> (String, String) {
    let path = Path::new(file_path);

    // 先用 infer 检测真实类型
    if let Ok(data) = std::fs::read(file_path) {
        if let Some(kind) = infer::get(&data) {
            let mime = kind.mime_type().to_string();
            let category = mime_to_category(&mime);
            return (category, mime);
        }
    }

    // infer 无法识别时，退回到扩展名判断
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    let (category, mime) = ext_to_category_mime(&ext);
    (category, mime)
}

fn mime_to_category(mime: &str) -> String {
    if mime.starts_with("image/") {
        return "图片".to_string();
    }
    if mime.starts_with("video/") {
        return "视频".to_string();
    }
    if mime.starts_with("audio/") {
        return "音频".to_string();
    }
    if mime.starts_with("text/")
        || mime.contains("pdf")
        || mime.contains("word")
        || mime.contains("spreadsheet")
        || mime.contains("presentation")
    {
        return "文档".to_string();
    }
    if mime.contains("zip") || mime.contains("rar") || mime.contains("tar") || mime.contains("7z") {
        return "压缩包".to_string();
    }
    if mime.contains("executable") || mime.contains("x-dosexec") {
        return "可执行文件".to_string();
    }
    if mime.contains("sqlite") || mime.contains("database") {
        return "数据库".to_string();
    }
    "其他".to_string()
}

fn ext_to_category_mime(ext: &str) -> (String, String) {
    match ext {
        "txt" | "log" => ("文档".into(), "text/plain".into()),
        "pdf" => ("文档".into(), "application/pdf".into()),
        "doc" | "docx" => ("文档".into(), "application/msword".into()),
        "xls" | "xlsx" => ("文档".into(), "application/vnd.ms-excel".into()),
        "ppt" | "pptx" => ("文档".into(), "application/vnd.ms-powerpoint".into()),
        "jpg" | "jpeg" => ("图片".into(), "image/jpeg".into()),
        "png" => ("图片".into(), "image/png".into()),
        "gif" => ("图片".into(), "image/gif".into()),
        "bmp" => ("图片".into(), "image/bmp".into()),
        "mp4" | "avi" | "mkv" | "mov" => ("视频".into(), "video/mp4".into()),
        "mp3" | "wav" | "flac" | "aac" => ("音频".into(), "audio/mpeg".into()),
        "zip" | "rar" | "7z" | "tar" | "gz" => ("压缩包".into(), "application/zip".into()),
        "exe" | "dll" | "msi" => ("可执行文件".into(), "application/x-msdownload".into()),
        "db" | "sqlite" | "mdb" => ("数据库".into(), "application/x-sqlite3".into()),
        "rs" | "py" | "js" | "ts" | "java" | "c" | "cpp" | "h" | "go" | "html" | "css" => {
            ("代码".into(), "text/plain".into())
        }
        _ => ("其他".into(), "application/octet-stream".into()),
    }
}

/// 扩展名与实际文件类型是否一致
pub fn detect_mismatch(file_path: &str, claimed_ext: &str) -> bool {
    let data = match std::fs::read(file_path) {
        Ok(d) => d,
        Err(_) => return false,
    };

    let inferred = match infer::get(&data) {
        Some(k) => k,
        None => return false,
    };

    let inferred_exts = inferred.extension();
    let claimed = claimed_ext.to_lowercase();

    // inferred.extension() 可能返回 "zip" 这样的单扩展名，也可能返回 "docx" 等
    // 只要 claimed 扩展名不在推断的扩展名范围内就判定为不匹配
    !inferred_exts.split(',')
        .any(|e| e.trim().eq_ignore_ascii_case(&claimed))
}
