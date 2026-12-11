"""Fails if two apps create a table with the same name. All apps can share one database only while this passes.

usage: python scripts/check_tables.py
"""
import glob, os, re, sys
root = os.path.join(os.path.dirname(__file__), "..")
core = set(re.findall(r"CREATE TABLE IF NOT EXISTS (\w+)", open(os.path.join(root, "packages/platform/src/schema.ts"), encoding="utf-8").read()))
seen, bad = {t: "platform" for t in core}, []
for f in sorted(glob.glob(os.path.join(root, "apps/*/src/lib/schema.ts"))):
    app = f.replace("\\", "/").split("/apps/")[1].split("/")[0]
    for t in sorted(set(re.findall(r"CREATE TABLE IF NOT EXISTS (\w+)", open(f, encoding="utf-8").read()))):
        if t in seen: bad.append(f"{t}: {seen[t]} and {app}")
        seen.setdefault(t, app)
print("\n".join(bad) if bad else f"OK: {len(seen)} tables, no clashes")
sys.exit(1 if bad else 0)
