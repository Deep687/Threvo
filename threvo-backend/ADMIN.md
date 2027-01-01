# Platform administration

Deploy the backend dependencies and migrations before enabling the frontend. Use HTTPS, preserve the original host at the reverse proxy, keep the application encryption key in a secret manager, and sync the server clock. Use a shared rate-limit store on multiple replicas.

## First admin in the browser

A trusted installer generates a one-time invitation with `php artisan admin:setup-link --email=operator@example.com`. Verify mailbox ownership before issuing it. The supplied address is locked and marked verified when the authenticator is confirmed. Only local loopback development allows the operator to choose the address in the form. Use a private channel to deliver the link. Keep it out of logs, screenshots, support tickets and source control.

The link expires after 30 minutes. Opening it starts a 15-minute setup session. Finish in the same browser. If interrupted, reopen /admin/setup there. Issuing a new invitation invalidates any previous invitation and session. Successful enrollment permanently closes first-time setup, even after account deletion. Sign in at /login using a fresh authenticator code.

Use HTTPS with certificate verification on all production connections. Configure FRONTEND_URL to the trusted site origin. Keep application debug output disabled and redact authorization headers, cookies, credentials and QR data from monitoring.

## Additional operators and recovery

From the backend directory in a private, trusted terminal, replace the example address with an unused address controlled by the operator.

```sh
php artisan admin:provision operator@example.com
```

Verify identity and mailbox control before confirming. The command marks the address verified. Use a unique password of 16–72 bytes. Enter the displayed key into the authenticator as a time-based account with six digits and a 30-second period. Avoid recording terminal output. Confirm enrollment with the current code, then sign in at /login with the next code. The dashboard is at /admin.

For recovery, verify the operator independently and run the command with --rotate. Successful rotation replaces both credentials and revokes existing tokens. The dashboard protects administrator accounts from suspension. Restrict console access and retain separate operator access records.

## Access decisions

- Suspend a user to block login across all workspaces and revoke tokens. Restoring access requires a new login. Memberships and historical records remain intact.
- Suspend a workspace to block access for everyone in that workspace. Other workspaces remain available.
- Record a short reason without secrets. Review changes in Audit log. Access checks apply to new requests. Previously downloaded data cannot be recalled.
- Admin sessions last 15 minutes without refresh. The dashboard provides metadata and aggregates. Operator credentials do not authorize customer chat or document access.

## Usage estimates

Set ADMIN_INPUT_USD_PER_MILLION and ADMIN_OUTPUT_USD_PER_MILLION for a blended USD estimate. Refresh cached configuration after changing rates. The 30-day figures cover saved assistant replies. Deleted chats, embeddings and rewrites are excluded. Reconcile charges with the provider's invoice.

## Company administration

Open **People** in a workspace. Owners can promote an active employee with **Manage → Make company admin**. Company admins can manage employees and shared documents in that workspace. Only the owner can change admin roles, change document audiences or access owner-only documents. Company admins cannot manage other admins or suspend accounts globally.

Suspension preserves the role. Restoration reopens the same membership. Removal requires a fresh invitation and resets the returning user to employee. Use the Removed filter to re-invite. Revoking or resending an invitation invalidates the previous link. Review changes and reasons in **Activity**.

Apply the workspace people migration and restart queue workers when deploying. The API checks active membership on each protected request. Visible workspace tabs check every 30 seconds and when returning to the tab. Previously received material may remain on the device.
