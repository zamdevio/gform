# Limitations

What this tool **cannot** reliably do. Don’t expect workarounds here.

## 1. File uploads

Google Forms file questions need OS file choosers / Drive flows. Not supported in the step DSL. Skip those forms or fill uploads manually.

## 2. CAPTCHA / bot challenges

If Google shows CAPTCHA, reCAPTCHA, or similar, automation stops. We will **not** add CAPTCHA bypass.

## 3. Forms that hard-require Google sign-in (without a saved session)

If the owner enables “Sign in required”, “verified email”, or “limit to 1 response per user”, anonymous runs fail.

**Mitigation we do support:** auth layer — opt-in with CLI `--auth` after `gform auth login`. See [AUTH.md](AUTH.md).

That is **not** credential stuffing or password automation. You sign in interactively once; later runs reuse cookies.

## Also out of scope

| Thing | Why |
|---|---|
| Bulk spam / fabricated research responses | Abusive; ruins form data |
| Bypassing org SSO policies / 2FA prompts every time | Human must complete challenges when Google asks |
| Guaranteed survival after the owner redesigns questions | Update your YAML |
| Headless Google login from email+password in YAML | Unsafe and brittle; use `gform auth login` instead |

## What works well

- Public forms (no login)
- Signed-in forms **after** `gform auth login` + `gform run … --auth`
- Multi-page radio / checkbox / text / dropdown + Next/Submit
- Fully unattended runs when YAML is complete and has no `pause`
