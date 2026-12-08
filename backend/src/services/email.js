import nodemailer from "nodemailer";

function getMailer() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM;
  if (!host || !user || !pass || !from) {
    const error = new Error("Email delivery is not configured.");
    error.status = 503;
    throw error;
  }
  const port = Number(process.env.SMTP_PORT) || 587;
  return {
    from,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: { user, pass },
    }),
  };
}

function customerUrl(path, token) {
  const baseUrl = process.env.CUSTOMER_APP_URL;
  if (!baseUrl) {
    const error = new Error("Customer website URL is not configured for email links.");
    error.status = 503;
    throw error;
  }
  const url = new URL(path, baseUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

async function sendActionEmail({ email, path, token, subject, action }) {
  const { from, transporter } = getMailer();
  const url = customerUrl(path, token);
  await transporter.sendMail({
    from,
    to: email,
    subject,
    text: `${action}\n\n${url}\n\nThis link expires in 30 minutes. If you did not request this, you can ignore this email.`,
    html: `<p>${action}</p><p><a href="${url}">Continue</a></p><p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p>`,
  });
}

export async function sendVerificationEmail(email, token) {
  await sendActionEmail({
    email,
    token,
    path: "/verify-email",
    subject: "Verify your Party Pop email",
    action: "Confirm your email address to secure your Party Pop account.",
  });
}

export async function sendPasswordResetEmail(email, token) {
  await sendActionEmail({
    email,
    token,
    path: "/reset-password",
    subject: "Reset your Party Pop password",
    action: "Use this link to reset your Party Pop password.",
  });
}
