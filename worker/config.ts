export const HOUR = 3600;
export const DAY = 24 * HOUR;

/** Google's free tier allows 500 a day. At paid prices this cap costs under $2 a day: see ARCHITECTURE.md. */
export const DAILY_INTAKE_CAP = 300;
export const INTAKE_PER_IP = 10;
export const INTAKE_TIMEOUT_MS = 12_000;

export const REPORTS_PER_IP = 30;
export const DAILY_REPORT_CAP = 5_000;

export const LEADS_PER_IP = 5;
/** Stops the form being used to flood someone else's inbox. */
export const MAILS_PER_RECIPIENT = 3;
export const DAILY_MAIL_CAP = 90;

export const MAX_BODY_BYTES = 16 * 1024;
