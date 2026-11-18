# Test report — v2 fix (admin sign-in + checkout origin)

Environment: local MariaDB 11.4, Node.js 22, the package's own `server.js`, requests shaped like cPanel/Passenger
(plain http to Node, `Host: captainmarineuae.com`, browser `Origin: https://captainmarineuae.com`).

## Reproduced before the fix
- `POST /api/checkout` with `Origin: https://captainmarineuae.com` -> 403 "Invalid checkout origin." (Node saw `http://`).

## Checkout origin (after fix)
| Request | Result |
|---|---|
| https same-site Origin | accepted (reaches order validation) |
| https www Origin on www host | accepted |
| Origin from another site | 403 blocked |
| No Origin header | 403 blocked |
| Forged X-Forwarded-Host / -Proto | 403 blocked (forwarded headers are not trusted) |
| `Sec-Fetch-Site: cross-site` | 403 blocked |
| Page visit on `www.` | 301 to `https://captainmarineuae.com/...` |
| Coupon check (same rule) | accepted |
| Full browser flow (product -> cart -> checkout -> privacy -> Place Order) | order saved, appears in Admin > Orders |

## Admin sign-in (after fix)
- Broken account simulated (unconfirmed, blocked, access inactive, role row missing): `check` lists each issue,
  `create-admin` repairs it without creating a duplicate (still 1 admin, customer accounts untouched), self-verifies.
- Browser sign-in as `dihan` with the new password -> dashboard; wrong password -> refused, reason in server log.
- `.env` saved with Windows BOM + CRLF, empty JWT_SECRET/SERVICE_ROLE_KEY -> app starts, creates `.runtime-secrets`, sign-in works.
- 22 wrong attempts from one visitor IP block only that IP; the real admin from another IP still signs in.

## Not tested (needs your hosting / accounts)
- Real cPanel server, real Passenger proxy, real SSL certificate.
- Real SMTP mailbox (`test-email`) and real Telegram bot (`test-telegram`) — tools are included; run them after filling `.env`.
- Your production database contents (run `check` on the server).


## 1.2.0 — memory-capped hosting (CloudLinux LVE, 4 GB address space)
Reproduced locally with `ulimit -v 4194304` (same limit as the host's log): Node's built-in fetch and even `new Headers()` crashed the process with "Cannot allocate Wasm memory".
After the fix, under the same limit:
- `test-telegram` reached api.telegram.org and printed the clear "token is wrong" message (fake token) instead of crashing.
- `test-email` ran and printed a clear connection message instead of crashing.
- `check` ran normally.
- Full website: product -> cart -> checkout -> Place Order -> order number shown; the Telegram alert was sent (Telegram answered "Unauthorized" for the fake token) and the server kept running; admin sign-in and the order in Admin > Orders worked.
Not tested: the real host, real SMTP mailbox, real Telegram bot.
