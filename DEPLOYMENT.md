# Blind Confession — first production deployment

This project is a Node.js + Express + WebSocket service. Deploy it as a Render Web Service,
not as a static site or a Cloudflare Worker.

## Render Blueprint

1. Open Render and choose **New → Blueprint**.
2. Connect the GitHub repository `anamjayed37-jba/Blind-Confession`.
3. Select branch `fix/otp-resend-email-verification` and the root `render.yaml`.
4. Review the paid Starter web service and 1 GB persistent disk before confirming.
5. Add the required secrets in Render when prompted:
   - `RESEND_API_KEY`: the Resend API key (never commit it).
   - `ADMIN_PASSCODE`: the admin passcode (re-enter it here; Cloudflare secrets do not transfer).
6. Keep `MAIL_FROM=onboarding@resend.dev` only for a limited Resend test to the email address
   registered with that Resend account. For public signups, verify a sending domain in Resend
   and change `MAIL_FROM` to an address on that verified domain.
7. Wait for the Render deploy to report Live, then open the service's assigned `.onrender.com`
   URL and test `/api/health`, registration OTP, login, and the voice-call flow.

## Important launch limitations

- The JSON store is kept on a Render persistent disk at `/var/data`. This is intentionally a
  single-instance launch setup; Render disks cannot be shared by multiple instances.
- Before scaling to high traffic or multiple instances, migrate the store and active-session
  coordination to managed PostgreSQL and Redis/pub-sub.
- The current WebRTC client has STUN but no TURN credentials. Voice connectivity may fail for
  some users behind restrictive NAT/firewalls until a managed TURN service is configured.
- This initial setup is not a 100k–200k daily-visitor capacity claim.


## Cost note

The Blueprint uses a Starter web service because persistent disks are unavailable on Free web services.
Render lists Starter compute from $7/month and persistent disk storage at $0.25 per GB per month.
Confirm the current total shown in Render before applying the Blueprint.
