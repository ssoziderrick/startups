import "server-only";
import { createSessionKit, isAdmin, type Ctx as BaseCtx } from "@startups/platform/next-session";
import { db } from "./db";

export const PRODUCT = "sitecare";
export type OrgSettings = { brandColor?: string; reportFooter?: string; agencyWebsite?: string };
export type Ctx = BaseCtx<OrgSettings>;

export const { startSession, endSession, getCtx, requireCtx, listOrgs, switchOrg } = createSessionKit<OrgSettings>(PRODUCT, db);

export function can(ctx: Ctx, action: "manage_sites" | "delete" | "manage_org") {
  return action === "manage_sites" ? true : isAdmin(ctx);
}
