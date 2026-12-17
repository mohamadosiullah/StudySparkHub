# Architecture rules
- Keep Firebase sign-in and Firebase-owned features intact; Cloud account management uses a separate authenticated Cloud session because the user chose not to migrate identities.
- Cloud profile lists and status updates must use the generated Cloud client with existing RLS; never merge Firebase users into Cloud profiles or use email matching to create identities.
