# Database Migration Verification

The database filename and schema remain unchanged. `PRAGMA user_version = 1`
records completion of legacy timestamp normalization. Version 6 removes the
retired `app_metadata.legacy_access` flag (access is only free or premium).

Before release:

- Run `db/__tests__/migrations.test.ts`.
- Test fresh, integer, legacy text, invalid text, mixed, and populated fixtures.
- Upgrade a device without clearing data.
- Confirm `PRAGMA integrity_check` returns `ok`.
- Confirm logging creates one log and its trigger atomically.
- Confirm restarting does not rerun timestamp normalization.
- Compare Home and Week/Month/Year values before and after upgrade.
- After upgrading to version 6, confirm no `legacy_access` row remains and
  Settings shows "Free plan" for a non-subscriber.

If migration fails, initialization returns failure and the existing recovery UI
is shown. Do not delete, recreate, or silently reset the database.
