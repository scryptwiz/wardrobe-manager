const REQUIRED = [
  "DATABASE_URL",
  "NEON_AUTH_BASE_URL",
  "NEON_AUTH_COOKIE_SECRET",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_ENDPOINT_URL_S3",
  "AWS_REGION",
  "OWNER_EMAIL",
] as const;

export function missingEnv() {
  return REQUIRED.filter((key) => !process.env[key]);
}

export function isBackendConfigured() {
  return missingEnv().length === 0;
}

export function env(key: (typeof REQUIRED)[number]) {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set.`);
  return value;
}

export function isOwner(email: string) {
  return email.trim().toLowerCase() === env("OWNER_EMAIL").trim().toLowerCase();
}
