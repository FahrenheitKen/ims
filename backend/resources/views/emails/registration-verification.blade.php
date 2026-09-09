<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email — Zig Capital</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">

          {{-- Header --}}
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a2e 0%,#0f172a 100%);padding:36px 40px;text-align:center;">
              <div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">
                Zig Capital
              </div>
              <div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:4px;letter-spacing:1.5px;text-transform:uppercase;">
                Investment
              </div>
            </td>
          </tr>

          {{-- Body --}}
          <tr>
            <td style="padding:40px 40px 8px;">
              <div style="font-size:15px;color:#334155;line-height:1.6;">
                Hi there,
              </div>
              <div style="font-size:15px;color:#334155;line-height:1.6;margin-top:12px;">
                Welcome to <strong style="color:#1e293b;">Zig Capital</strong>! You're one step away from creating your investment account.
              </div>
              <div style="font-size:15px;color:#334155;line-height:1.6;margin-top:8px;">
                Click the button below to set your password and complete your registration.
              </div>
            </td>
          </tr>

          {{-- CTA Button --}}
          <tr>
            <td style="padding:20px 40px 12px;text-align:center;">
              <a href="{{ $url }}" target="_blank" style="display:inline-block;background:linear-gradient(135deg,#6366f1 0%,#4f46e5 100%);color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:16px 36px;border-radius:10px;box-shadow:0 4px 14px rgba(99,102,241,0.35);">
                Complete Registration
              </a>
            </td>
          </tr>

          {{-- Link fallback --}}
          <tr>
            <td style="padding:0 40px 8px;text-align:center;">
              <div style="font-size:12px;color:#94a3b8;line-height:1.5;">
                Button not working? Copy and paste this link into your browser:
              </div>
              <div style="font-size:12px;color:#6366f1;word-break:break-all;margin-top:6px;font-family:'Courier New',monospace;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e0e7ff;">
                {{ $url }}
              </div>
            </td>
          </tr>

          {{-- Expiry notice --}}
          <tr>
            <td style="padding:16px 40px 8px;">
              <div style="background:#fffbeb;border-radius:10px;padding:16px 18px;">
                <table cellpadding="0" cellspacing="0" width="100%">
                  <tr>
                    <td width="28" valign="top" style="padding-right:10px;">
                      <span style="font-size:16px;">&#9888;&#65039;</span>
                    </td>
                    <td style="font-size:13px;color:#92400e;line-height:1.5;">
                      <strong>This link expires in 24 hours.</strong> If you don't verify within this time, you'll need to start registration again.
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>

          {{-- Security notice --}}
          <tr>
            <td style="padding:8px 40px 12px;">
              <div style="background:#f0fdf4;border-radius:10px;padding:16px 18px;">
                <table cellpadding="0" cellspacing="0" width="100%">
                  <tr>
                    <td width="28" valign="top" style="padding-right:10px;">
                      <span style="font-size:16px;">&#128274;</span>
                    </td>
                    <td style="font-size:13px;color:#166534;line-height:1.5;">
                      <strong>Security tip:</strong> If you did not request this registration, please ignore this email. No account will be created without verification.
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>

          {{-- Footer --}}
          <tr>
            <td style="padding:24px 40px 32px;">
              <div style="border-top:1px solid #e2e8f0;padding-top:20px;text-align:center;">
                <div style="font-size:12px;color:#94a3b8;line-height:1.6;">
                  Need help? Contact our support team.<br>
                  Sent from <strong style="color:#64748b;">Zig Capital Ltd</strong>
                </div>
              </div>
            </td>
          </tr>

        </table>

        {{-- Bottom tagline --}}
        <div style="text-align:center;padding:20px 16px 0;">
          <span style="font-size:11px;color:#94a3b8;">
            &copy; {{ date('Y') }} Zig Capital Ltd. All rights reserved.
          </span>
        </div>

      </td>
    </tr>
  </table>
</body>
</html>