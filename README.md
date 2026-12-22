# FOSTA : services à domicile pour seniors

Landing publique, comptes réels (base FAUCONDEV) et espaces de démonstration. HTML, CSS et JavaScript sans dépendance.

- `npm start` : lance le site sur http://localhost:3000 (`PORT` pour changer). Variables : `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- `index.html` : pages ; `app.js` : interface ; `compte.js` : inscription, connexion, mot de passe oublié, Google.
- `server.mjs` : fichiers publics (liste fermée), HTTPS forcé, en-têtes de sécurité.
- `supabase/migrations/` : base (RLS sur `profils`). L'espace admin se donne en base : `update profils set espace = 'admin' where user_id = '…'`.

Un push sur `main` met le site en ligne. Les espaces affichent des exemples : aucune donnée de santé réelle avant un hébergement HDS.
