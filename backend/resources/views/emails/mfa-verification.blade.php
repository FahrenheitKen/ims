<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verification Code</title>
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
            <td style="padding:40px 40px 16px;">
              <div style="font-size:15px;color:#334155;line-height:1.6;">
                Hi <strong style="color:#1e293b;">{{ $userName }}</strong>,
              </div>
              <div style="font-size:15px;color:#334155;line-height:1.6;margin-top:12px;">
                Use the verification code below to complete your admin login. This code is valid for <strong>10 minutes</strong>.
              </div>
            </td>
          </tr>

          {{-- OTP Code --}}
          <tr>
            <td style="padding:12px 40px 20px;">
              <div style="background:#f8fafc;border:2px dashed #6366f1;border-radius:12px;padding:24px;text-align:center;">
                <div style="font-size:11px;color:#6366f1;font-weight:600;letter-spacing:2px;text-transform:uppercase;margin-bottom:8px;">
                  Your Verification Code
                </div>
                <div style="font-size:36px;font-weight:800;color:#1e293b;letter-spacing:8px;font-family:'Courier New',monospace;">
                  {{ $code }}
                </div>
              </div>
            </td>
          </tr>

          {{-- Info --}}
          <tr>
            <td style="padding:8px 40px 12px;">
              <div style="background:#fffbeb;border-radius:10px;padding:16px 18px;">
                <table cellpadding="0" cellspacing="0" width="100%">
                  <tr>
                    <td width="28" valign="top" style="padding-right:10px;">
                      <span style="font-size:16px;">&#9888;&#65039;</span>
                    </td>
                    <td style="font-size:13px;color:#92400e;line-height:1.5;">
                      <strong>Security notice:</strong> Never share this code with anyone. Zig Capital staff will never ask for it.
                      If you did not request this login, please contact support immediately.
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
                  This code expires in 10 minutes.<br>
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
