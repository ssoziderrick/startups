"use client";
import { useEffect } from "react";

/**
 * Wakes the database in the background while the visitor reads the page.
 * Free-tier databases sleep when idle; this makes the first real action (sign up, log in) fast.
 */
export function Warm() {
  useEffect(() => {
    fetch("/api/warm", { cache: "no-store", credentials: "omit" }).catch(() => {});
  }, []);
  return null;
}
