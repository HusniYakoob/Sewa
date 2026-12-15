# Sign-in emails

Supabase sends these three emails itself. They are built from the same layout
as every other Sewa email (`src/lib/email/layout.ts`) by
`node scripts/auth-emails.mts`, which rewrites the files here.

To put them live: Supabase, Authentication, Emails, Templates. For each one,
set the subject and paste the whole file into the message body.

Keep them in step: any change to the email layout, footer, logo, banners or
sign-in wording means running the script again and pasting all three again.
Supabase does not read these files, so the live emails stay as last pasted.

| Template       | File                  | Subject                                          |
| -------------- | --------------------- | ------------------------------------------------ |
| Confirm signup | `confirm-signup.html` | `{{ .Token }} is your Sewa confirmation code`    |
| Magic Link     | `magic-link.html`     | `{{ .Token }} is your Sewa sign-in code`         |
| Reset Password | `reset-password.html` | `{{ .Token }} is your Sewa password reset code`  |

The pictures and logo load from the live site (`/media/email`), so deploy
before pasting. Change Email Address is not used: Sewa sends its own email
change code from the app.
