import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";

export const mailEnabled = Boolean(env.SMTP_URL);

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendMail(input: {
  to: string;
  subject: string;
  heading: string;
  body: string;
  action: { label: string; url: string };
}) {
  if (!env.SMTP_URL) {
    if (env.NODE_ENV !== "production") {
      console.info(`[mail] ${input.subject} for ${input.to}: ${input.action.url}`);
    }
    return;
  }
  const url = escape(input.action.url);
  await nodemailer.createTransport(env.SMTP_URL).sendMail({
    from: env.MAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: `${input.heading}\n\n${input.body}\n\n${input.action.label}: ${input.action.url}`,
    html: `<div style="background:#f5f1e8;padding:40px 16px;font-family:Helvetica,Arial,sans-serif;color:#1f1e1d">
<div style="max-width:480px;margin:0 auto;background:#fffdf8;border-radius:20px;padding:36px">
<h1 style="font-family:Georgia,serif;font-weight:500;font-size:26px;margin:0 0 12px">${escape(input.heading)}</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 28px">${escape(input.body)}</p>
<a href="${url}" style="display:inline-block;background:#b8532f;color:#fff;text-decoration:none;padding:13px 22px;border-radius:12px;font-size:15px">${escape(input.action.label)}</a>
</div></div>`,
  });
}
