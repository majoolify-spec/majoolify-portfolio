import "server-only";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth";
import { isDevelopmentAdminEnvironment } from "../admin-environment";
import { isOwnerEmail } from "./owner";

/** Every page, action and read goes through this check. */
export async function isOwner(): Promise<boolean> {
  if (isDevelopmentAdminEnvironment()) return true;
  // Without its own secret a session could be forged, so nobody gets in.
  if (!process.env.AUTH_SECRET) return false;
  const session = await getServerSession(authOptions);
  return isOwnerEmail(session?.user?.ownerEmail);
}

export async function requireOwner(): Promise<void> {
  if (!(await isOwner())) throw new Error("Not signed in");
}
