import { NextResponse } from "next/server";
import type { AuditCategory } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { formatAuditLogsCsv } from "@/lib/cms/log-export";
import { logAuditEvent } from "@/lib/audit";

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.LOGS_EXPORT)) {
    return NextResponse.json(
      { error: "Hanya role berizin (Superadmin) yang dapat mengekspor log." },
      { status: 403 }
    );
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "json" ? "json" : "csv";
  const categoryParam = url.searchParams.get("category") ?? "";
  const validCategories: AuditCategory[] = [
    "audit_admin",
    "publish",
    "info",
    "auth",
    "warning",
  ];
  const category = validCategories.includes(categoryParam as AuditCategory)
    ? (categoryParam as AuditCategory)
    : undefined;

  const db = getDb();
  const logs = await db.auditLog.findMany({
    where: category ? { category } : {},
    orderBy: { createdAt: "desc" },
    take: 1000,
    include: { actor: { select: { username: true } } },
  });

  const rows = logs.map((l) => ({
    id: l.id,
    category: l.category,
    level: l.level,
    module: l.module,
    action: l.action,
    details: l.details,
    actorUsername: l.actor?.username ?? "system",
    ipAddress: l.ipAddress ?? "-",
    userAgent: l.userAgent ?? "-",
    metaJson: l.metaJson ?? null,
    createdAt: l.createdAt.toISOString(),
  }));

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "logs",
    action: "logs_exported",
    details: `Ekspor ${rows.length} baris audit log dalam format ${format.toUpperCase()} oleh @${admin.username}.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  const dateStamp = new Date().toISOString().slice(0, 10);

  if (format === "json") {
    return new NextResponse(JSON.stringify(rows, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="jawadev-audit-logs-${dateStamp}.json"`,
      },
    });
  }

  const csv = formatAuditLogsCsv(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jawadev-audit-logs-${dateStamp}.csv"`,
    },
  });
}
