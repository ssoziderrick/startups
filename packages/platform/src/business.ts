/**
 * The legal business details shown on the legal pages and in footers.
 * Set them as environment variables per app; nothing is invented when they are missing:
 * the pages show a visible "not set" marker instead, and `missingBusinessDetails()`
 * lets the deploy check fail loudly.
 */
export type BusinessDetails = {
  name: string | null; // registered business or company name
  address: string | null; // physical or postal address
  email: string | null; // contact email for legal and privacy requests
  registration: string | null; // company registration number, if any
  country: string; // country whose law governs the terms
};

const v = (k: string) => (process.env[k] ?? "").trim() || null;

export function businessDetails(): BusinessDetails {
  return {
    name: v("LEGAL_BUSINESS_NAME"),
    address: v("LEGAL_BUSINESS_ADDRESS"),
    email: v("LEGAL_CONTACT_EMAIL"),
    registration: v("LEGAL_REGISTRATION_NUMBER"),
    country: v("LEGAL_COUNTRY") ?? "Uganda",
  };
}

export function missingBusinessDetails(): string[] {
  const b = businessDetails();
  return [
    !b.name && "LEGAL_BUSINESS_NAME",
    !b.address && "LEGAL_BUSINESS_ADDRESS",
    !b.email && "LEGAL_CONTACT_EMAIL",
  ].filter(Boolean) as string[];
}
