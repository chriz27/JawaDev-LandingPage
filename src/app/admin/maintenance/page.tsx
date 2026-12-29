import { redirect } from "next/navigation";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminMaintenancePage() {
  await requireAdmin(PERMISSIONS.MAINTENANCE_MANAGE);
  redirect("/admin/settings#maintenance");
}
