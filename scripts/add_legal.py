"""Adds legal pages, consent checkboxes, skip links and sign-in rate limits to every app. Idempotent.
usage: python scripts/add_legal.py"""
import glob, os, re
root = os.path.join(os.path.dirname(__file__), "..")
def rw(path, fn):
    s = open(path, encoding="utf-8").read(); n = fn(s)
    if n != s: open(path, "w", encoding="utf-8", newline="\n").write(n)
for app_dir in sorted(glob.glob(os.path.join(root, "apps", "*"))):
    app = os.path.basename(app_dir); src = os.path.join(app_dir, "src", "app")
    # 1. legal pages
    for kind in ["privacy", "terms", "cookies", "refunds"]:
        d = os.path.join(src, "(legal)", kind); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "page.tsx"), "w", newline="\n").write(f'''import {{ LegalPage, legalTitle }} from "@startups/ui/legal";

export const metadata = {{ title: legalTitle("{kind}") }};

export default function Page() {{
  return <LegalPage product="{app}" kind="{kind}" />;
}}
''')
    # 2. signup consent
    rw(os.path.join(src, "(auth)", "signup", "form.tsx"), lambda s: s if "TermsConsent" in s else
        s.replace('import { Submit } from "@startups/ui/submit";', 'import { Submit } from "@startups/ui/submit";\nimport { TermsConsent } from "@startups/ui/legal";').replace("      <FormMessage state={state} />", "      <TermsConsent />\n      <FormMessage state={state} />", 1))
    # 3. caller key in auth actions
    for f in ["auth-actions.ts", "actions.ts"]:
        p = os.path.join(src, f)
        if os.path.exists(p) and "signupWithForm(" in open(p, encoding="utf-8").read():
            def fix(s):
                if "callerKey" in s: return s
                s = s.replace("signupWithForm(await db(), PRODUCT, fd)", "signupWithForm(await db(), PRODUCT, fd, await callerKey())")
                s = s.replace("loginWithForm(await db(), PRODUCT, fd)", "loginWithForm(await db(), PRODUCT, fd, await callerKey())")
                return s.replace('import { loginWithForm, signupWithForm } from "@startups/platform/accounts";', 'import { loginWithForm, signupWithForm } from "@startups/platform/accounts";\nimport { callerKey } from "@startups/platform/next-request";')
            rw(p, fix)
    def acct(s):
        if "callerKey" in s: return s
        s = s.replace('productName: PRODUCT_NAME });\n  return "error" in r ? { error: r.error, values: { email: s(fd, "email") } } : { ok: r.ok };', 'productName: PRODUCT_NAME, caller: await callerKey() });\n  return "error" in r ? { error: r.error, values: { email: s(fd, "email") } } : { ok: r.ok };')
        s = s.replace('acceptInvite(d, PRODUCT, s(fd, "token"), fd, signedIn)', 'acceptInvite(d, PRODUCT, s(fd, "token"), fd, signedIn, await callerKey())')
        return s.replace('import { appOrigin } from "@startups/platform/origin";', 'import { appOrigin } from "@startups/platform/origin";\nimport { callerKey } from "@startups/platform/next-request";')
    rw(os.path.join(src, "account-actions.ts"), acct)
    # 4. auth layout: main landmark + legal footer; app layout main id
    def auth(s):
        if "LegalFooter" in s: return s
        s = s.replace('<div className="w-full max-w-sm mx-auto py-10">{children}</div>', '<main id="main" className="w-full max-w-sm mx-auto py-10">{children}</main>')
        s = s.replace('import { Logo } from "@startups/ui/ui";', 'import { Logo } from "@startups/ui/ui";\nimport { LegalFooter } from "@startups/ui/legal";')
        return s.replace('          <div className="w-full max-w-sm', '          <div className="w-full max-w-sm') .replace('</main>\n        </div>\n      </div>', '</main>\n        </div>\n        <LegalFooter className="mt-0" />\n      </div>', 1)
    rw(os.path.join(src, "(auth)", "layout.tsx"), auth)
    rw(os.path.join(src, "app", "layout.tsx"), lambda s: s.replace('<main className="flex-1 min-w-0', '<main id="main" className="flex-1 min-w-0') if 'id="main"' not in s else s)
    # 5. skip link in root layout
    def root_layout(s):
        if "Skip to content" in s: return s
        return s.replace('<body className="min-h-full flex flex-col">{children}</body>', '<body className="min-h-full flex flex-col">\n        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-white">Skip to content</a>\n        {children}\n      </body>')
    rw(os.path.join(src, "layout.tsx"), root_layout)
print("done")
