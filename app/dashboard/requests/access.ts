import { requirePersonalAccess } from "@/lib/auth/context";

export async function requireRequestAccess() {
  const access = await requirePersonalAccess();
  return { ...access, isLogisticsContact: access.roleCode !== "volunteer" && access.profile.is_logistics_contact === true };
}
