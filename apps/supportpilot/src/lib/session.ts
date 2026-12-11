import "server-only";
import { createSessionKit, isAdmin, type Ctx as BaseCtx } from "@startups/platform/next-session";
import { db } from "./db";

export const PRODUCT = "supportpilot";
export type OrgSettings = Record<string, string | undefined>;
export type Ctx = BaseCtx<OrgSettings>;

export const { startSession, endSession, getCtx, requireCtx, listOrgs, switchOrg } = createSessionKit<OrgSettings>(PRODUCT, db);
export { isAdmin };
