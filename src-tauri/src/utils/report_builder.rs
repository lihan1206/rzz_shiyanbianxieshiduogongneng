use crate::models::{Case, Evidence, HashResult, TimelineItem};

pub fn build_html_report(
    case: &Case,
    evidences: &[Evidence],
    hash_results: &[HashResult],
    timeline_items: &[TimelineItem],
) -> String {
    let now = chrono::Local::now().format("%Y-%m-%d %H:%M:%S");

    let evidence_rows = evidences
        .iter()
        .map(|e| {
            format!(
                "<tr><td>{}</td><td>{}</td><td>{}</td><td>{}</td><td>{}</td><td>{}</td></tr>",
                html_escape(&e.file_name),
                html_escape(&e.category),
                format_size(e.file_size),
                html_escape(&e.md5),
                if e.is_marked { "是" } else { "否" },
                html_escape(&e.remark),
            )
        })
        .collect::<Vec<_>>()
        .join("\n");

    let hash_rows = hash_results
        .iter()
        .map(|h| {
            format!(
                "<tr><td>{}</td><td>{}</td><td>{}</td><td>{}</td></tr>",
                html_escape(&h.file_name),
                html_escape(&h.md5),
                html_escape(&h.sha1),
                html_escape(&h.sha256),
            )
        })
        .collect::<Vec<_>>()
        .join("\n");

    let timeline_rows = timeline_items
        .iter()
        .map(|t| {
            format!(
                "<tr><td>{}</td><td>{}</td><td>{}</td><td>{}</td></tr>",
                html_escape(&t.file_name),
                html_escape(&t.timestamp),
                html_escape(&t.event_type),
                html_escape(&t.evidence_id),
            )
        })
        .collect::<Vec<_>>()
        .join("\n");

    format!(
        r#"<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>取证分析报告 - {case_name}</title>
<style>
body {{ font-family: "Microsoft YaHei", sans-serif; margin: 40px; color: #333; }}
h1 {{ text-align: center; border-bottom: 2px solid #c00; padding-bottom: 10px; }}
h2 {{ color: #c00; border-left: 4px solid #c00; padding-left: 10px; margin-top: 30px; }}
table {{ width: 100%; border-collapse: collapse; margin: 10px 0; }}
th, td {{ border: 1px solid #ccc; padding: 8px 12px; text-align: left; font-size: 14px; }}
th {{ background: #f5f5f5; font-weight: bold; }}
.info-row {{ margin: 5px 0; }}
.info-label {{ display: inline-block; width: 120px; font-weight: bold; }}
.signature {{ margin-top: 60px; text-align: right; }}
.signature-line {{ display: inline-block; width: 200px; border-bottom: 1px solid #333; }}
</style>
</head>
<body>
<h1>电子数据取证分析报告</h1>

<h2>案件信息</h2>
<div class="info-row"><span class="info-label">案件编号：</span>{case_no}</div>
<div class="info-row"><span class="info-label">案件名称：</span>{case_name}</div>
<div class="info-row"><span class="info-label">案件类型：</span>{case_type}</div>
<div class="info-row"><span class="info-label">委托单位：</span>{client_unit}</div>
<div class="info-row"><span class="info-label">鉴定要求：</span>{requirement}</div>
<div class="info-row"><span class="info-label">案件状态：</span>{status}</div>
<div class="info-row"><span class="info-label">操作人员：</span>{operator}</div>
<div class="info-row"><span class="info-label">创建时间：</span>{create_time}</div>

<h2>证据清单（共 {evidence_count} 项）</h2>
<table>
<tr><th>文件名</th><th>分类</th><th>大小</th><th>MD5</th><th>标记</th><th>备注</th></tr>
{evidence_rows}
</table>

<h2>哈希校验记录</h2>
<table>
<tr><th>文件名</th><th>MD5</th><th>SHA-1</th><th>SHA-256</th></tr>
{hash_rows}
</table>

<h2>时间线分析</h2>
<table>
<tr><th>文件名</th><th>时间戳</th><th>事件类型</th><th>证据ID</th></tr>
{timeline_rows}
</table>

<div class="signature">
<p>报告生成时间：{now}</p>
<p>鉴定人：<span class="signature-line"></span></p>
<p>审核人：<span class="signature-line"></span></p>
</div>
</body>
</html>"#,
        case_name = html_escape(&case.case_name),
        case_no = html_escape(&case.case_no),
        case_type = html_escape(&case.case_type),
        client_unit = html_escape(&case.client_unit),
        requirement = html_escape(&case.requirement),
        status = html_escape(&case.status),
        operator = html_escape(&case.operator),
        create_time = html_escape(&case.create_time),
        evidence_count = evidences.len(),
        evidence_rows = evidence_rows,
        hash_rows = hash_rows,
        timeline_rows = timeline_rows,
        now = now,
    )
}

fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn format_size(size: i64) -> String {
    if size < 1024 {
        format!("{} B", size)
    } else if size < 1024 * 1024 {
        format!("{:.1} KB", size as f64 / 1024.0)
    } else if size < 1024 * 1024 * 1024 {
        format!("{:.1} MB", size as f64 / (1024.0 * 1024.0))
    } else {
        format!("{:.1} GB", size as f64 / (1024.0 * 1024.0 * 1024.0))
    }
}
