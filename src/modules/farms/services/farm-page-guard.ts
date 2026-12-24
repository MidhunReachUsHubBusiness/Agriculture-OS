import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/auth/permissions";
import { getOptionalServerSession } from "@/lib/auth/server-session";
import { buildTenantContext, type TenantContext } from "@/lib/auth/tenant-context";
import type { Permission } from "@/lib/auth/types";

export async function resolveFarmPageContext(
  requiredPermission: Permission
): Promise<
  | { authorized: true; context: TenantContext }
  | { authorized: false; missingPermission: Permission }
> {
  const sessionUser = await getOptionalServerSession();
  if (!sessionUser) {
    redirect("/login");
  }
  if (!sessionUser.activeOrganizationId) {
    redirect("/organizations/select");
  }

  if (!hasPermission(sessionUser.permissions, requiredPermission)) {
    return { authorized: false, missingPermission: requiredPermission };
  }

  const context = buildTenantContext(sessionUser, requiredPermission);
  return { authorized: true, context };
}
