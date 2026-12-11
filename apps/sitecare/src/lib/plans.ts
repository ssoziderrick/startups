/** Fair-use cap per workspace on the hosted service. Self-hosted copies can change it. */
export const SITE_LIMIT = 50;



export const PLATFORMS = [
  ["wordpress", "WordPress"],
  ["webflow", "Webflow"],
  ["shopify", "Shopify"],
  ["wix", "Wix"],
  ["squarespace", "Squarespace"],
  ["framer", "Framer"],
  ["custom", "Custom build"],
  ["other", "Other"],
] as const;

export const MAINTENANCE_CATEGORIES = [
  "Updates",
  "Backup",
  "Security",
  "Performance",
  "Content change",
  "Bug fix",
  "Other",
] as const;
