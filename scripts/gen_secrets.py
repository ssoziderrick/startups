"""Prints fresh secrets for each app. Paste each into that app's Vercel environment settings; never commit them.
CRON_SECRET: only for apps with scheduled jobs. IP_HASH_SALT: every app (hashes IP addresses for rate limits)."""
import secrets
CRON = {"sitecare", "bookflow", "invoiceflow"}
for app in ["sitecare", "supportpilot", "bookflow", "stockpilot", "invoiceflow", "flowdesk"]:
    line = f"{app:12} IP_HASH_SALT={secrets.token_hex(24)}"
    if app in CRON: line += f"  CRON_SECRET={secrets.token_hex(24)}"
    print(line)
