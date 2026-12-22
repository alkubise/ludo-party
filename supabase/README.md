# Ludo Party account wallets

Use a dedicated Supabase project. Apply migrations/202612220001_ludo_wallets.sql once in SQL Editor before enabling sign-in. Keep RLS enabled with no browser policies. The game server needs the Data API for the public schema.

In Authentication, set Site URL and an exact redirect URL to https://ludo-party.ethiodeploy.app/ with the trailing slash. Enable email magic links. Google sign-in requires separate provider credentials and the callback URL displayed by Supabase.

Set these environment variables together in the game host, never in the repository.

- SUPABASE_URL — project HTTPS URL without a trailing slash
- SUPABASE_PUBLISHABLE_KEY — sb_publishable_ key
- SUPABASE_SECRET_KEY — sb_secret_ server key, never pass it to a browser

Before redeploying, retain the existing LUDO_SHOP_DIR on persistent storage. A missing guest file cannot be reconstructed from the browser token. Confirm /account-config returns cloud true with only the public URL and publishable key. This flag indicates configuration only.

Test with a disposable guest who owns Ice. Sign in from that browser, then from a second browser with the same account. Verify Ice and the balance, claim once, refresh both and check the timer. Sign out and check isolation. Check a second account cannot import the same guest. Existing accounts always win over guest data. A guest remains independent after the first copy. Stats, titles and frame colours stay on the device. Do not clear guest files during rollback. If backing out, disable all three settings together and keep the table.

## PostgreSQL guest recovery (independent of Supabase)

For EthioDeploy, attach a dedicated PostgreSQL database to provide DATABASE_URL. No Supabase keys are needed for code-based recovery. The server creates ludo_guest_wallets on first access. Existing JSON files can seed a missing row only if the files survive the deployment. Export and restore the original data/palaces directory before switching hosts. Never commit guest files or recovery codes. Test with LUDO_TEST_DATABASE_URL pointing to a disposable database and run node test/guest-db.test.js.

On the original device open the profile, select the account tab and copy the recovery code into a password manager. On another device choose recovery from the login screen. The code grants control of the wallet. It cannot be recovered without a copy. Changing accounts on a shared device does not erase the local guest key. Use separate browser profiles for different players.
