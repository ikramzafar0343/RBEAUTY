import nodemailer from "nodemailer";

import { getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

export type MailInput = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string | undefined;
};

const SMTP_TIMEOUT_MS = 10_000;

export function isMailConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.SMTP_HOST && env.SMTP_PORT);
}

/** Sends one email or throws. Bounded by SMTP connection/greeting/socket timeouts. */
export async function deliverMail(input: MailInput): Promise<void> {
  const env = getEnv();
  if (!env.SMTP_HOST || !env.SMTP_PORT) {
    throw new Error("SMTP is not configured");
  }
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: Boolean(env.SMTP_SECURE),
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  try {
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      ...(input.replyTo ? { replyTo: input.replyTo } : {}),
    });
  } finally {
    transporter.close();
  }
}

/** Best-effort send for flows without an outbox; returns false when unconfigured or failed. */
export async function sendMail(input: MailInput): Promise<boolean> {
  if (!isMailConfigured()) {
    return false;
  }
  try {
    await deliverMail(input);
    return true;
  } catch (error) {
    logger.error({ err: error instanceof Error ? error.message : "mail failed" }, "Unable to send email");
    return false;
  }
}
