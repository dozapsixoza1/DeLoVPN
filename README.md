# DeLo VPN

Telegram bot + Telegram Mini App MVP with a white interface, SQLite storage, Telegram Stars billing records, trial access, promo codes and an owner dashboard.

## Implemented in this repository

- Telegram bot: /start, plan menu, access status, referrals, support and payment support.
- 3-day first-registration trial.
- Mini App account dashboard with Telegram Web App initData validation.
- Subscription plans: 7, 30 and 90 days, paid with Telegram Stars (XTR).
- Server-side invoice/pre-checkout validation and successful-payment processing.
- Subscription time extension after a verified successful Stars payment.
- Stars refund command for the owner: /refund TELEGRAM_PAYMENT_CHARGE_ID.
- Promo codes: owner can create limited-use bonus-day codes, disable them, and users can redeem each code once.
- Owner dashboard: user and active-access counts, payment totals, promo management, user block/unblock and recent payment history.
- Referral links and a 3-day inviter reward after the invited user makes their first paid purchase.
- Health endpoint at /health.

## Important: VPN network is not deployed yet

This is an application/backend MVP, **not yet a functioning VPN service**. No VPN server is included, no VPN traffic is routed, and no VPN client configuration is issued. The Mini App deliberately shows that servers are being prepared. Do not sell or advertise live VPN connectivity until you provision a real server, implement and test the provisioning adapter, configure client profiles for Android/iOS/Windows/macOS, and add monitoring, abuse controls and operational support.

A zero-budget host cannot reliably provide a commercial VPN node. Free web hosting may sleep, have ephemeral storage, or prohibit proxy/VPN traffic. The bot/API needs an always-on host with persistent storage; SQLite requires a persistent disk. For production with multiple instances, migrate SQLite to PostgreSQL.

## Local setup

1. Install Node.js 20 or newer.
2. Copy .env.example to .env.
3. Set BOT_TOKEN from @BotFather, APP_URL to the deployed HTTPS URL, and ADMIN_ID to the owner's numeric Telegram user ID.
4. Optionally set SUPPORT_USERNAME.
5. Run npm install and npm start.
6. Set the Mini App URL for the bot with BotFather and launch it from the bot.
7. Keep the Node.js process running and attach persistent storage for DB_PATH.

Never commit .env or paste the bot token into chat or GitHub source files.

## Owner commands

- /admin — quick statistics.
- /promo_create CODE DAYS MAX_USES — create a custom code and publish it to @DeLovpn1.\n- /promo_create DAYS MAX_USES — generate two codes and publish them to @DeLovpn1.
- /promo_disable CODE — disable a promo code.
- /refund TELEGRAM_PAYMENT_CHARGE_ID — request a Telegram Stars refund.
- /paysupport — payment support instructions.

Users can redeem with /promo CODE or the Mini App promo field. A Telegram account can redeem a given code once. Bonus days extend the account access date.

## Telegram Stars

Digital VPN subscriptions are invoiced in Telegram Stars (XTR). Starter prices are configured in server.js and can be adjusted there. Configure a real support contact and publish clear terms/refund information before accepting customers. Refunds do not automatically revoke account time; review access manually.

## Deployment checklist before public sales

- [ ] Persistent Node.js host and durable database.
- [ ] Telegram bot token and owner ID configured as environment secrets.
- [ ] Mini App hosted on HTTPS and registered with BotFather.
- [ ] Privacy policy, terms, customer support and refund workflow published.
- [ ] Real VPN nodes and automated provisioning/deprovisioning implemented.
- [ ] Device setup guides and connection tests for Android, iOS, Windows and macOS.
- [ ] Security review, backups, monitoring, rate limits and abuse handling.