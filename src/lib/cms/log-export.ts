export interface ExportableAuditLog {
  id: string;
  category: string;
  level: string;
  module: string;
  action: string;
  details: string;
  actorUsername: string;
  ipAddress: string;
  userAgent?: string;
  metaJson?: unknown;
  createdAt: string;
}

/**
 * Mencegah CSV Formula Injection (=, +, -, @, tab, CR) saat dibuka di Excel/Sheets.
 */
export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatAuditLogsCsv(rows: ExportableAuditLog[]): string {
  const headers = [
    "id",
    "created_at",
    "category",
    "level",
    "module",
    "action",
    "actor",
    "ip_address",
    "user_agent",
    "details",
    "meta_json",
  ];

  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.id,
        r.createdAt,
        r.category,
        r.level,
        r.module,
        r.action,
        r.actorUsername,
        r.ipAddress,
        r.userAgent ?? "-",
        r.details,
        r.metaJson ? JSON.stringify(r.metaJson) : "",
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  return lines.join("\n");
}
