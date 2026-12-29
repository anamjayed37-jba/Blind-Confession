import nodemailer from 'nodemailer';

export interface OtpDispatchResult {
  sent: boolean;
  delivery: 'resend' | 'smtp' | 'smtp_unconfigured';
  error?: string;
}

type OtpPurpose = 'registration' | 'password_reset';

export function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export function isEmailConfigured(): boolean {
  const resendConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.MAIL_FROM?.trim()
  );
  return resendConfigured || isSmtpConfigured();
}

export async function sendPasswordResetOtpEmail(
  toEmail: string,
  username: string,
  otpCode: string
): Promise<OtpDispatchResult> {
  return sendOtpEmail(toEmail, username, otpCode, 'password_reset');
}

export async function sendRegistrationOtpEmail(
  toEmail: string,
  username: string,
  otpCode: string
): Promise<OtpDispatchResult> {
  return sendOtpEmail(toEmail, username, otpCode, 'registration');
}

async function sendOtpEmail(
  toEmail: string,
  username: string,
  otpCode: string,
  purpose: OtpPurpose
): Promise<OtpDispatchResult> {
  const isRegistration = purpose === 'registration';
  const subject = isRegistration
    ? otpCode + ' is your Blind Confession verification code'
    : otpCode + ' is your Blind Confession password reset code';
  const purposeText = isRegistration
    ? 'verify your email address and finish creating your account'
    : 'reset your password';
  const text = [
    'Hi ' + username + ',',
    '',
    'Your 6-digit code to ' + purposeText + ' is: ' + otpCode,
    '',
    'This code expires in 10 minutes. If you did not request this code, you can safely ignore this email.',
    '',
    '— Blind Confession Safety Team',
  ].join('\n');
  const html = [
    '<div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; background: #FBF7EF; color: #1E2430; padding: 32px; border-radius: 20px; border: 1px solid #E2D8C7;">',
    '<h2 style="margin: 0 0 12px; font-size: 22px;"><span style="color: #2563EB;">Blind</span> <span style="color: #E11D48;">Confession</span></h2>',
    '<p style="margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.6;">Hi ' + escapeHtml(username) + ', use this 6-digit code to ' + escapeHtml(purposeText) + '. The code expires in 10 minutes.</p>',
    '<div style="background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 14px; padding: 20px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 8px; font-family: monospace; color: #0F172A;">' + escapeHtml(otpCode) + '</div>',
    '<p style="margin: 20px 0 0; color: #64748B; font-size: 12px;">If you did not request this code, you can safely ignore this email.</p>',
    '</div>',
  ].join('');

  // Resend is preferred when configured. It uses the same server-side environment
  // as this Node application; a secret added only to Cloudflare Workers is not
  // automatically available to this process.
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    const from = process.env.MAIL_FROM?.trim();
    if (!from) {
      return {
        sent: false,
        delivery: 'resend',
        error: 'Set MAIL_FROM to a sender address verified in Resend.',
      };
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + resendApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [toEmail.trim()],
          subject,
          text,
          html,
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        console.error('[mailer] Resend request failed:', response.status, detail.slice(0, 300));
        return {
          sent: false,
          delivery: 'resend',
          error: 'Resend rejected the email. Check the API key permission and that MAIL_FROM is a verified sender.',
        };
      }

      return { sent: true, delivery: 'resend' };
    } catch (err) {
      console.error('[mailer] Resend request error:', err instanceof Error ? err.message : err);
      return {
        sent: false,
        delivery: 'resend',
        error: 'Could not reach Resend. Please try again shortly.',
      };
    }
  }

  if (!isSmtpConfigured()) {
    return { sent: false, delivery: 'smtp_unconfigured' };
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
      from: '"Blind Confession" <' + from + '>',
      to: toEmail.trim(),
      subject,
      text,
      html,
    });

    return { sent: true, delivery: 'smtp' };
  } catch (err) {
    console.error('[mailer] SMTP OTP send error:', err instanceof Error ? err.message : err);
    return {
      sent: false,
      delivery: 'smtp',
      error: 'Could not send email via SMTP. Verify SMTP_HOST, SMTP_USER, and SMTP_PASS.',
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
