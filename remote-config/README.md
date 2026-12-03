# Elite Centre Remote Configuration

The public configuration file is `config.json`. It contains no private keys or service-account credentials.

## Local validation

```sh
node scripts/validate-remote-config.mjs
```

The validator rejects malformed JSON, unsupported versions, unsafe HTTP production URLs, missing fields, and missing cache values.

## Update process

1. Copy `config.example.json` or edit `config.json`.
2. Run the validation command.
3. Commit and deploy the `remote-config` directory.
4. Verify `GET /config.json` returns HTTP 200 and `application/json`.
5. Keep `configVersion` monotonic and never remove fields used by the app.

Firebase API keys and Google OAuth client IDs are public configuration identifiers, not private credentials. Firebase service-account JSON must remain in backend environment variables.
