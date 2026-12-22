# DeLo VPN

Telegram bot + Telegram Mini App foundation with a clean white interface.

## Current status
- Telegram bot with /start and a 3-day trial record.
- Mini App account screen with Telegram initData validation.
- Starter subscription plans and Telegram Stars invoice flow.
- Basic referral tracking.
- SQLite storage for local/persistent-server deployments.

**Important:** This repository is not yet a working VPN network. It does not currently create VPN credentials, route traffic, or activate paid VPN access. A real VPN node, secure provisioning service, monitoring, abuse controls, and platform-specific client configuration are required before selling subscriptions. Never advertise access until that infrastructure is tested.

## Run locally
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`.
3. Set `BOT_TOKEN` from @BotFather and `APP_URL` to a public HTTPS URL for the Mini App.
4. Run `npm install`, then `npm start`.
5. Keep the process running. SQLite requires persistent disk storage.

## Deployment notes
Use a persistent Node.js host for the bot/API and SQLite database. Static hosting alone (such as GitHub Pages) cannot run the bot or database. Configure Telegram's Mini App URL with BotFather. Keep bot tokens and admin credentials in host environment variables, never in Git.

## Payments
Telegram Stars invoices use currency `XTR`. Current plan prices are starter examples in `server.js`. Add refund handling, subscription entitlement checks, and real VPN provisioning before launch.