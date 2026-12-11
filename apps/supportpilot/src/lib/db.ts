import "server-only";
import { getDb } from "@startups/platform/db";
import { coreMigrations } from "@startups/platform/schema";
import { productSchema } from "./schema";

export const db = () => getDb([...coreMigrations, { id: "supportpilot-001", sql: productSchema }]);
