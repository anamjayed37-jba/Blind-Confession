import nodemailer from 'nodemailer';

export interface OtpDispatchResult {
  sent: boolean;
  delivery: 'smtp' | 'smtp_unconfigured';
  error?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export async function sendPasswordResetOtpEmail(
  toEmail: string,
  username: string,
  otpCode: string
): Promise<OtpDispatchResult> {
  if (!isSmtpConfigured()) {
    return {
      sent: false,
      delivery: 'smtp_unconfigured',
    };
  }

  try {
    const host = process.env.SMTP_HOST!.trim();
    const port = Number(process.env.SMTP_PORT || 465);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE.trim().toLowerCase() !== 'false'
        : port === 465;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure && port === 587,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim(),
      },
    });

    const from = (process.env.SMTP_FROM || process.env.SMTP_USER || '').trim();

    await transporter.sendMail({
      from: `"Blind Confession" <${from}>`,
      to: toEmail.trim(),
      subject: `${otpCode} is your Blind Confession password reset code`,
      text: [
        `Hi ${username},`,
        '',
        `Your 6-digit password reset OTP is: ${otpCode}`,
        '',
        'This code expires in 10 minutes. If you did not request a password reset, you can safely ignore this email.',
        '',
        '— Blind Confession Safety Team',
      ].join('\n'),
      html: `
        <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #FBF7EF; color: #1E2430; padding: 32px; border-radius: 20px; border: 1px solid #E2D8C7;">
          <h2 style="margin: 0 0 12px; font-size: 22px;">
            <span style="color: #2563EB;">Blind</span> <span style="color: #E11D48;">Confession</span>
          </h2>
          <p style="margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.6;">
            Hi ${escapeHtml(username)}, enter the 6-digit code below to verify your email and reset your password. This code expires in 10 minutes.
          </p>
          <div style="background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 14px; padding: 20px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 8px; font-family: monospace; color: #0F172A;">
            ${escapeHtml(otpCode)}
          </div>
          <p style="margin: 20px 0 0; color: #64748B; font-size: 12px;">
            If you did not request this reset, no changes have been made to your account.
          </p>
        </div>
      `,
    });

    return { sent: true, delivery: 'smtp' };
  } catch (err) {
    console.error('[mailer] OTP send error:', err instanceof Error ? err.message : err);
    return {
      sent: false,
      delivery: 'smtp',
      error:
        'Could not send email via SMTP right now. Please tap Resend OTP or verify SMTP_HOST, SMTP_USER, and SMTP_PASS (use a Gmail App Password for Gmail).',
    };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
