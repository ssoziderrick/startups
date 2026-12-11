import Link from "next/link";

/** The required "I agree" checkbox on sign-up forms. The server re-checks it. */
export function TermsConsent() {
  return (
    <label className="flex items-start gap-2.5 text-sm text-ink-2">
      <input type="checkbox" name="terms" value="on" required className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
      <span>
        I agree to the <Link href="/terms" target="_blank" className="underline underline-offset-2 text-ink">terms of service</Link> and have read the{" "}
        <Link href="/privacy" target="_blank" className="underline underline-offset-2 text-ink">privacy policy</Link>.
      </span>
    </label>
  );
}

/**
 * Consent checkbox for public forms that collect someone's details on behalf of one of our
 * customers (booking pages, FlowDesk forms, the SupportPilot contact form). Server re-checks it.
 */
export function DataConsent({ business, product, use }: { business: string; product: string; use: string }) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-ink-2">
      <input type="checkbox" name="consent" value="on" required className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
      <span>
        I agree that {business} may use these details {use}. They are stored by {product} for {business}; see the{" "}
        <a href="/privacy" target="_blank" className="underline underline-offset-2 text-ink">privacy policy</a>.
      </span>
    </label>
  );
}
