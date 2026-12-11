"use server";

import { redirect } from "next/navigation";
import { loginWithForm, signupWithForm } from "@startups/platform/accounts";
import { callerKey } from "@startups/platform/next-request";
import { db } from "@/lib/db";
import { endSession, PRODUCT, startSession } from "@/lib/session";

export type AuthState = { error?: string; values?: Record<string, string> } | undefined;

export async function signup(_: AuthState, fd: FormData): Promise<AuthState> {
  const r = await signupWithForm(await db(), PRODUCT, fd, await callerKey());
  if ("error" in r) return r;
  await startSession(r.userId);
  redirect("/app");
}

export async function login(_: AuthState, fd: FormData): Promise<AuthState> {
  const r = await loginWithForm(await db(), PRODUCT, fd, await callerKey());
  if ("error" in r) return r;
  await startSession(r.userId);
  redirect("/app");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
