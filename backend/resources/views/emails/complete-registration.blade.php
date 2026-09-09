<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Complete Your Registration — Zig Capital</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">

          {{-- Header --}}
          <tr>
            <td style="background:linear-gradient(135deg,#1a1a2e 0%,#0f172a 100%);padding:36px 40px;text-align:center;">
              <div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">
                Zig Capital
              </div>
              <div style="font-size:12px;color:rgba(255,255,255,0.5);margin-top:4px;letter-spacing:1.5px;text-transform:uppercase;">
                Investor Registration
              </div>
            </td>
          </tr>

          {{-- Body --}}
          <tr>
            <td style="padding:36px 40px 8px;">
              <div style="font-size:15px;color:#334155;line-height:1.6;">
                Hi {{ $name }},
              </div>
              <div style="font-size:15px;color:#334155;line-height:1.6;margin-top:12px;">
                <strong style="color:#1e293b;">Congratulations!</strong> Your Zig Capital investor account has been created successfully.
              </div>
              <div style="font-size:15px;color:#334155;line-height:1.6;margin-top:8px;">
                You're just one step away from finishing. Click the button below to complete your registration.
              </div>
            </td>
          </tr>

          {{-- Steps --}}
          <tr>
            <td style="padding:20px 40px 8px;">
              <table cellpadding="0" cellspacing="0" width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:13px;color:#64748b;line-height:1.7;">
                      <div style="margin-bottom:8px;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;background:#6366f1;color:#fff;border-radius:50%;font-size:12px;font-weight:700;margin-right:10px;">1</span>Confirm your personal details</div>
                      <div style="margin-bottom:8px;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;background:#6366f1;color:#fff;border-radius:50%;font-size:12px;font-weight:700;margin-right:10px;">2</span>Verify your phone number</div>
                      <div style="margin-bottom:8px;"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;background:#6366f1;color:#fff;border-radius:50%;font-size:12px;font-weight:700;margin-right:10px;">3</span>Confirm your identity</div>
                      <div><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;background:#6366f1;color:#fff;border-radius:50%;font-size:12px;font-weight:700;margin-right:10px;">4</span>Set your address</div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          {{-- CTA Button --}}
          <tr>
            <td style="padding:24px 40px 12px;text-align:center;">
              <a href="{{ $url }}" target="_blank" style="display:inline-block;background:linear-gradient(135deg,#6366f1 0%,#4f46e5 100%);color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:16px 40px;border-radius:10px;box-shadow:0 4px 14px rgba(99,102,241,0.35);">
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

          {{-- Security notice --}}
          <tr>
            <td style="padding:16px 40px 12px;">
              <div style="background:#f0fdf4;border-radius:10px;padding:16px 18px;">
                <table cellpadding="0" cellspacing="0" width="100%">
                  <tr>
                    <td width="28" valign="top" style="padding-right:10px;">
                      <span style="font-size:16px;">&#128274;</span>
                    </td>
                    <td style="font-size:13px;color:#166534;line-height:1.5;">
                      <strong>Security tip:</strong> If you did not create this account, please ignore this email.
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