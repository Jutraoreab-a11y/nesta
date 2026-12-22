# FOSTA : services à domicile pour seniors

Landing publique, comptes et espaces réels (base FAUCONDEV). HTML, CSS et JavaScript sans dépendance.

- `npm start` : lance le site sur http://localhost:3000 (`PORT` pour changer). Variables : `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- `index.html` : pages ; `app.js` : navigation et pages légales ; `espaces.js` : espaces Famille, Auxiliaire et Admin ; `compte.js` : inscription, connexion, mot de passe oublié, Google.
- `server.mjs` : fichiers publics (liste fermée), HTTPS forcé, en-têtes de sécurité.
- `supabase/migrations/` : base, RLS sur toutes les tables ; les règles métier (statuts, planification, pointage) sont en SQL. L'espace admin se donne en base : `update profils set espace = 'admin' where user_id = '…'`.
- `essais/api-locale.mjs` : API factice en mémoire (port 3231) pour essayer l'interface ; comptes `famille@`, `auxiliaire@`, `admin@essai.test`.

Un push sur `main` met le site en ligne. Aucune donnée de santé avant un hébergement HDS.
