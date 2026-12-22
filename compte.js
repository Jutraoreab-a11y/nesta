/* Comptes FOSTA : inscription, connexion et données en base (API compatible Supabase, sans dépendance).
   Session gardée dans localStorage : « fosta-auth » (jetons) et « fosta-session » (jeton d'accès, lu par l'app). */
(function () {
  var CFG = null;
  var AUTH_KEY = "fosta-auth";

  function config() {
    if (CFG) return Promise.resolve(CFG);
    return fetch("/api/config", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : { actif: false }; })
      .catch(function () { return { actif: false }; })
      .then(function (c) { CFG = c; return c; });
  }

  function lire() { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); } catch (e) { return null; } }
  function ecrire(s) {
    try {
      if (s) { localStorage.setItem(AUTH_KEY, JSON.stringify(s)); localStorage.setItem("fosta-session", s.access_token); }
      else { localStorage.removeItem(AUTH_KEY); localStorage.removeItem("fosta-session"); }
    } catch (e) {}
  }
  function garder(j) {
    var s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user || null };
    ecrire(s);
    return s;
  }

  function messageErreur(j, defaut) {
    var m = (j && (j.msg || j.error_description || j.message || j.error)) || "";
    if (/invalid login|invalid_grant|invalid credentials/i.test(m)) return "E-mail ou mot de passe incorrect.";
    if (/rate.?limit|too many|only request this after|trop de/i.test(m + " " + ((j && (j.error_code || j.code)) || ""))) return "Trop de tentatives. Patientez quelques minutes.";
    if (/not confirmed/i.test(m)) return "Confirmez d'abord votre adresse avec le lien reçu par e-mail.";
    if (/password/i.test(m)) return "Mot de passe refusé : choisissez-en un plus long.";
    return defaut;
  }

  function appel(chemin, opts) {
    return config().then(function (c) {
      if (!c.actif) throw new Error("Les comptes FOSTA ne sont pas encore activés sur ce site.");
      var h = Object.assign({ apikey: c.anon, "Content-Type": "application/json" }, (opts && opts.headers) || {});
      return fetch(c.url + chemin, Object.assign({}, opts, { headers: h }));
    });
  }

  function inscrire(email, motDePasse, donnees) {
    return appel("/auth/v1/signup", { method: "POST", body: JSON.stringify({ email: email, password: motDePasse, data: donnees || {} }) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        // Même réponse que l'adresse soit connue ou non : on ne révèle pas qui a un compte.
        if (/already registered|already exists|user_already_exists/i.test(JSON.stringify(x.j))) return { session: null, confirmer: true };
        if (!x.r.ok) throw new Error(messageErreur(x.j, "Inscription impossible pour le moment."));
        if (x.j.access_token) return { session: garder(x.j), confirmer: false };
        return { session: null, confirmer: true, user: x.j.user || x.j };
      });
  }

  function connecter(email, motDePasse) {
    return appel("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email: email, password: motDePasse }) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (!x.r.ok || !x.j.access_token) throw new Error(messageErreur(x.j, "Connexion impossible pour le moment."));
        return garder(x.j);
      });
  }

  // Retour de Google ou d'un lien reçu par e-mail : la session est dans l'adresse (#access_token=…&type=…).
  var RETOUR = null;
  try {
    var frag = new URLSearchParams(location.hash.slice(1)), req = new URLSearchParams(location.search);
    if (frag.get("access_token") || frag.get("error") || req.get("google") || req.get("error")) {
      RETOUR = { q: frag.get("access_token") || frag.get("error") ? frag : req, google: !!req.get("google") };
      history.replaceState(null, "", location.pathname);
    }
  } catch (e) {}
  function google() {
    return config().then(function (c) {
      if (!c.actif) throw new Error("Les comptes FOSTA ne sont pas encore activés sur ce site.");
      location.href = c.url + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(location.origin + "/?google=1");
    });
  }
  // null si la page n'est pas un retour ; sinon { session, type } (google, signup, recovery…).
  function retourLien() {
    var ret = RETOUR; RETOUR = null;
    if (!ret) return Promise.resolve(null);
    var q = ret.q, jeton = q.get("access_token");
    var echec = ret.google ? "La connexion Google n'a pas abouti. Réessayez." : "Ce lien n'est plus valable. Demandez-en un nouveau.";
    if (!jeton) return Promise.reject(new Error(echec));
    return appel("/auth/v1/user", { headers: { Authorization: "Bearer " + jeton } })
      .then(function (r) { if (!r.ok) throw new Error(echec); return r.json(); })
      .then(function (u) {
        var s = garder({ access_token: jeton, refresh_token: q.get("refresh_token"), expires_in: Number(q.get("expires_in")) || 3600, user: u });
        return { session: s, type: ret.google ? "google" : q.get("type") || "lien" };
      });
  }
  function changerMotDePasse(motDePasse) {
    return session().then(function (s) {
      if (!s) throw new Error("Ce lien n'est plus valable. Demandez-en un nouveau.");
      return appel("/auth/v1/user", { method: "PUT", headers: { Authorization: "Bearer " + s.access_token }, body: JSON.stringify({ password: motDePasse }) });
    }).then(function (r) { if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(messageErreur(j, "Enregistrement impossible pour le moment.")); }); });
  }

  function reinitialiser(email) {
    return config().then(function (c) {
      return appel("/auth/v1/recover", { method: "POST", body: JSON.stringify({ email: email, redirect_to: location.origin + "/" }) });
    }).then(function (r) { if (r.status === 429) throw new Error("Trop de tentatives. Patientez quelques minutes."); if (!r.ok) throw new Error("Envoi impossible pour le moment."); });
  }

  // Session valide (rafraîchie si besoin), ou null.
  function session() {
    var s = lire();
    if (!s || !s.access_token) return Promise.resolve(null);
    if (s.expires_at - 60 > Date.now() / 1000) return Promise.resolve(s);
    if (!s.refresh_token) { ecrire(null); return Promise.resolve(null); }
    return appel("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: JSON.stringify({ refresh_token: s.refresh_token }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.access_token) return garder(j); ecrire(null); return null; })
      .catch(function () { return s; });
  }

  function deconnecter() {
    var s = lire();
    var fin = function () { ecrire(null); };
    if (!s) return Promise.resolve(fin());
    return appel("/auth/v1/logout", { method: "POST", headers: { Authorization: "Bearer " + s.access_token } }).catch(function () {}).then(fin, fin);
  }

  // Lecture et écriture des tables de l'utilisateur (protégées par la RLS).
  function base(chemin, opts) {
    return session().then(function (s) {
      if (!s) throw new Error("Votre session a expiré. Reconnectez-vous.");
      var o = opts || {};
      return appel("/rest/v1/" + chemin, Object.assign({}, o, { headers: Object.assign({ Authorization: "Bearer " + s.access_token }, o.headers || {}) }));
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) {}
        // P0001 : message écrit par nos propres règles en base, en français.
        if (!r.ok) throw new Error(j && j.code === "P0001" ? j.message : r.status === 429 ? "Trop de demandes. Patientez un instant." : "Action impossible pour le moment.");
        return j;
      });
    });
  }
  function moi() { var s = lire(); return (s && s.user && s.user.id) || ""; }
  function lister(table, requete) { return base(table + "?" + requete); }
  function lireLigne(table) {
    if (!lire()) return Promise.resolve(null);
    return lister(table, "select=*&user_id=eq." + encodeURIComponent(moi())).then(function (l) { return l[0] || null; });
  }
  function envoyer(chemin, methode, corps, prefer) {
    return base(chemin, { method: methode, headers: { Prefer: prefer || "return=minimal" }, body: JSON.stringify(corps) });
  }
  function ecrireLigne(table, ligne) {
    return envoyer(table + "?on_conflict=user_id", "POST", Object.assign({ user_id: moi() }, ligne), "resolution=merge-duplicates,return=minimal");
  }
  function inserer(table, ligne) { return envoyer(table, "POST", ligne); }
  function modifier(table, filtre, ligne) { return envoyer(table + "?" + filtre, "PATCH", ligne); }
  function rpc(nom, args) { return envoyer("rpc/" + nom, "POST", args); }

  window.FostaCompte = {
    config: config, inscrire: inscrire, connecter: connecter, reinitialiser: reinitialiser, google: google, retourLien: retourLien, changerMotDePasse: changerMotDePasse,
    session: session, deconnecter: deconnecter, lireLigne: lireLigne, ecrireLigne: ecrireLigne, lister: lister, inserer: inserer, modifier: modifier, rpc: rpc,
    utilisateur: function () { var s = lire(); return s && s.user; },
  };
})();
