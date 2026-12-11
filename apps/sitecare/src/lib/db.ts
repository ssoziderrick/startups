import "server-only";
import { getDb } from "@startups/platform/db";
import { coreMigrations } from "@startups/platform/schema";
import { sitecareReportEmails, sitecareSchema } from "./schema";

export const db = () => getDb([...coreMigrations, { id: "sitecare-001", sql: sitecareSchema }, { id: "sitecare-002-report-emails", sql: sitecareReportEmails }]);
