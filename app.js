const $ = (id) => document.getElementById(id);
const fmt0 = (n) => Math.round(n).toLocaleString('fr-FR');
const fmt2 = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sum = (a) => a.reduce((s, v) => s + v, 0);
const hhmm = (d = new Date()) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const dateCourte = (d) => d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
let uid = 100;

let toastT;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ===================== DONNÉES PARTAGÉES ===================== */
const DB = {
  clients: [
    { id: 'c1', nom: 'Jean Dupont', ville: 'lille', intervenant: 'Élodie Martin', heuresMois: 64, statut: 'Actif',
      dossier: { patho: 'Hypertension, arthrose de la hanche', allergies: 'Pénicilline', regime: 'Sans sel, texture normale', urgence: 'Claire Dupont (fille) · 06 •• •• •• ••', habitudes: 'Promenade quotidienne, lecture, café vers 9h. Se lève seul, mais a besoin d’aide pour la douche.' } },
    { id: 'c2', nom: 'Yvette Morel', ville: 'lille', intervenant: 'Élodie Martin', heuresMois: 30, statut: 'Actif',
      dossier: { patho: 'Diabète de type 2', allergies: 'Aucune connue', regime: 'Diabétique, repas fractionnés', urgence: 'Thomas Morel (fils) · 06 •• •• •• ••', habitudes: 'Mots croisés l’après-midi, aime la radio le matin.' } },
    { id: 'c3', nom: 'Marcel Girard', ville: 'lille', intervenant: 'Karim Benali', heuresMois: 40, statut: 'Actif',
      dossier: { patho: 'Parkinson (stade léger)', allergies: 'Iode', regime: 'Standard', urgence: 'Anne Girard (épouse) · 06 •• •• •• ••', habitudes: 'Marche avec canne, sieste après le déjeuner.' } },
    { id: 'c4', nom: 'Simone Leroy', ville: 'paris', intervenant: 'Sophie Laurent', heuresMois: 52, statut: 'Actif',
      dossier: { patho: 'Troubles de la mémoire légers', allergies: 'Aucune connue', regime: 'Mixé, pauvre en sel', urgence: 'Paul Leroy (fils) · 06 •• •• •• ••', habitudes: 'Routine stable, besoin de repères horaires.' } },
    { id: 'c5', nom: 'Robert Vidal', ville: 'lyon', intervenant: 'Julien Petit', heuresMois: 45, statut: 'Actif',
      dossier: { patho: 'Insuffisance cardiaque', allergies: 'Aspirine', regime: 'Pauvre en sel, restriction hydrique', urgence: 'Julie Vidal (fille) · 06 •• •• •• ••', habitudes: 'Lève-toi tôt, lecture des journaux, peu de mobilité.' } }
  ],
  messages: [
    { id: 1, clientId: 'c1', type: 'texte', texte: 'Jean a pris son petit-déjeuner et sa promenade. Bonne humeur ce matin.', ts: new Date(2026, 9, 21, 9, 10) },
    { id: 2, clientId: 'c1', type: 'vocal', duree: 14, ts: new Date(2026, 9, 22, 18, 20) },
    { id: 3, clientId: 'c1', type: 'texte', texte: 'Mme Dupont a bien pris ses médicaments à 12h30.', ts: new Date(2026, 9, 23, 12, 35) }
  ],
  factures: {
    c1: [
      { p: 'Octobre 2026', h: 64, st: 'À régler' },
      { p: 'Septembre 2026', h: 61, st: 'Payée' },
      { p: 'Août 2026', h: 52, st: 'Payée' }
    ]
  }
};
const clientNom = (id) => (DB.clients.find(c => c.id === id) || {}).nom || '';

/* ===================== NAVIGATION ===================== */
let currentSpace = null;
let session = false;
let modeAuth = 'connexion';
let pickSpace = 'famille';
const SPACES = {
  auxiliaire: { nom: 'App Auxiliaire' },
  famille: { nom: 'Espace Famille' },
  admin: { nom: 'Cockpit Admin' }
};

function showView(name) {
  document.querySelectorAll('[data-view]').forEach(v => { v.hidden = v.dataset.view !== name; });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function goAccueil() {
  currentSpace = null;
  $('space-chip').classList.add('hidden-el');
  $('btn-changer').classList.add('hidden-el');
  showView('accueil');
}
function enterSpace(key) {
  currentSpace = key;
  session = true;
  $('space-chip').textContent = SPACES[key].nom;
  $('space-chip').classList.remove('hidden-el');
  $('btn-changer').classList.remove('hidden-el');
  showView(key);
  if (key === 'auxiliaire') renderAux();
  if (key === 'famille') renderFamille();
  if (key === 'admin') { renderAdmin(); chargerCharts(); }
}
let estAdmin = false;
function droitsAdmin(on) {
  estAdmin = on;
  document.querySelectorAll('[data-admin-only]').forEach(b => b.classList.toggle('hidden-el', !on));
}
function chooseSpace(key) {
  setDropdown(false);
  if (key === 'admin' && !estAdmin) return;
  if (session) { enterSpace(key); return; }
  openGate(key, 'connexion');
}
function openGate(key, mode) {
  pickSpace = key || currentSpace || 'famille';
  setMode(mode || 'connexion');
  updatePick();
  showView('gate');
}
function setMode(m) {
  modeAuth = m;
  document.querySelectorAll('[data-mode]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.mode === m)));
  $('gate-enter').textContent = m === 'inscription' ? 'Créer mon accès et entrer' : 'Accéder à mon espace';
  $('gf-prenom').hidden = m !== 'inscription';
  $('g-pw').setAttribute('autocomplete', m === 'inscription' ? 'new-password' : 'current-password');
  $('g-err').textContent = '';
}
function updatePick() {
  document.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === pickSpace)));
}
document.querySelectorAll('[data-mode]').forEach(t => t.addEventListener('click', () => setMode(t.dataset.mode)));
document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { pickSpace = b.dataset.pick; updatePick(); }));
/* ===================== COMPTES (base FAUCONDEV) ===================== */
function gateErr(m) { $('g-err').textContent = m || ''; }
function marquerConnecte(on) {
  session = on;
  $('btn-logout').classList.toggle('hidden-el', !on);
  document.querySelectorAll('[data-auth="connexion"]').forEach(b => b.classList.toggle('hidden-el', on));
}
/* Lit le profil en base (créé à la première connexion). Seule la base peut donner l'espace admin. */
async function chargerProfil(choix) {
  let profil = null;
  try { profil = await FostaCompte.lireLigne('profils'); } catch (e) { droitsAdmin(false); return null; }
  if (!profil) {
    const meta = (FostaCompte.utilisateur() || {}).user_metadata || {};
    const espace = choix || (meta.espace === 'auxiliaire' ? 'auxiliaire' : 'famille');
    await enregistrerProfil(String(meta.prenom || meta.name || '').split(' ')[0].slice(0, 60), espace);
    profil = { espace };
  }
  droitsAdmin(profil.espace === 'admin');
  return profil;
}
async function enregistrerProfil(prenom, espace) {
  try { await FostaCompte.ecrireLigne('profils', { prenom: prenom || null, espace }); } catch (e) {}
}
$('gate-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('g-email').value.trim(), pw = $('g-pw').value, prenom = $('g-prenom').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { gateErr('Saisissez une adresse e-mail valide.'); $('g-email').focus(); return; }
  if (pw.length < 8) { gateErr('Le mot de passe doit faire au moins 8 caractères.'); $('g-pw').focus(); return; }
  gateErr('');
  const btn = $('gate-enter'); btn.disabled = true;
  try {
    if (modeAuth === 'inscription') {
      const res = await FostaCompte.inscrire(email, pw, { prenom, espace: pickSpace });
      if (res.confirmer) { setMode('connexion'); toast('Si cette adresse peut être inscrite, un lien de confirmation vient de lui être envoyé.'); return; }
      await chargerProfil(pickSpace);
      toast('Accès créé. Bienvenue sur FOSTA.');
    } else {
      await FostaCompte.connecter(email, pw);
      const profil = await chargerProfil();
      if (profil && profil.espace === 'admin') pickSpace = 'admin';
      toast('Connexion réussie.');
    }
    $('g-pw').value = '';
    marquerConnecte(true);
    enterSpace(pickSpace);
  } catch (x) {
    gateErr(x.message);
  } finally {
    btn.disabled = false;
  }
});
$('g-forgot').addEventListener('click', async () => {
  const email = $('g-email').value.trim();
  if (!email) { gateErr("Saisissez d'abord votre e-mail."); return; }
  try { await FostaCompte.reinitialiser(email); toast('Si un compte existe pour cette adresse, un lien vient de lui être envoyé.'); } catch (x) { gateErr(x.message); }
});
$('g-google').addEventListener('click', async () => {
  try { localStorage.setItem('fosta-espace', pickSpace); } catch (e) {}
  $('g-google').disabled = true;
  try { await FostaCompte.google(); } catch (x) { gateErr(x.message); $('g-google').disabled = false; }
});
$('btn-logout').addEventListener('click', async () => {
  await FostaCompte.deconnecter();
  droitsAdmin(false);
  marquerConnecte(false);
  goAccueil();
  toast('Vous êtes déconnecté.');
});
FostaCompte.retourLien().then(async (g) => {
  const s = g ? g.session : await FostaCompte.session();
  if (!s) return;
  marquerConnecte(true);
  if (g && g.type === 'recovery') { showView('nouveau-mdp'); $('mdp-1').focus(); return; }
  let choisi = null;
  if (g && g.type === 'google') { try { choisi = localStorage.getItem('fosta-espace'); localStorage.removeItem('fosta-espace'); } catch (e) {} }
  if (choisi !== 'auxiliaire' && choisi !== 'famille') choisi = null;
  const profil = await chargerProfil(choisi);
  if (profil && SPACES[profil.espace]) pickSpace = profil.espace;
  if (!g) return;
  if (choisi && !estAdmin) pickSpace = choisi;
  toast(g.type === 'signup' ? 'Adresse confirmée. Bienvenue sur FOSTA.' : 'Connexion réussie.');
  enterSpace(pickSpace);
}).catch((x) => { openGate(pickSpace, 'connexion'); gateErr(x.message); });
$('mdp-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const a = $('mdp-1').value, err = (m) => { $('mdp-err').textContent = m; };
  if (a.length < 8) { err('Le mot de passe doit faire au moins 8 caractères.'); return; }
  if (a !== $('mdp-2').value) { err('Les deux mots de passe sont différents.'); return; }
  err('');
  $('mdp-ok').disabled = true;
  try {
    await FostaCompte.changerMotDePasse(a);
    $('mdp-form').reset();
    const profil = await chargerProfil();
    toast('Mot de passe enregistré.');
    enterSpace(profil && SPACES[profil.espace] ? profil.espace : 'famille');
  } catch (x) { err(x.message); } finally { $('mdp-ok').disabled = false; }
});
document.querySelectorAll('[data-auth]').forEach(b => b.addEventListener('click', () => {
  setDropdown(false);
  if (session && currentSpace) { enterSpace(currentSpace); return; }
  openGate(currentSpace, b.dataset.auth);
}));
document.querySelectorAll('[data-space]').forEach(b => b.addEventListener('click', () => chooseSpace(b.dataset.space)));
document.querySelectorAll('[data-go="accueil"]').forEach(b => b.addEventListener('click', goAccueil));

function goAnchor(id) {
  const accueil = document.querySelector('[data-view="accueil"]');
  if (accueil.hidden) goAccueil();
  setTimeout(() => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40);
}
document.querySelectorAll('[data-anchor]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); goAnchor(a.dataset.anchor); }));
document.querySelectorAll('[data-go-anchor]').forEach(a => a.addEventListener('click', () => goAnchor(a.dataset.goAnchor)));

const LEGAL = {
  mentions: ['Mentions légales', ['Éditeur : FOSTA. Raison sociale, forme juridique, adresse, numéro d’immatriculation, directeur de la publication et contact : à compléter avant l’ouverture du service.', 'Hébergeur : Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Allemagne. Serveur situé à Helsinki (Finlande), dans l’Union européenne.']],
  rgpd: ['Mentions RGPD', ['Données collectées : adresse e-mail, prénom et type d’espace choisi. Elles servent uniquement à créer et à protéger votre compte.', 'Aucune donnée de santé n’est collectée : les dossiers affichés sont des exemples et ne sont pas enregistrés.', 'Vous disposez d’un droit d’accès, de rectification, d’effacement, d’opposition et de portabilité. Vous pouvez aussi saisir la CNIL (cnil.fr).']],
  confidentialite: ['Politique de confidentialité', ['Votre compte est conservé tant que vous l’utilisez. Le mot de passe est stocké sous forme chiffrée irréversible : nous ne pouvons pas le lire.', 'Nous ne vendons aucune donnée et n’utilisons aucun outil publicitaire ni de mesure d’audience.', 'Si vous choisissez « Continuer avec Google », Google nous transmet votre e-mail et votre nom. Les polices et les graphiques sont chargés depuis Google Fonts et jsDelivr, qui reçoivent votre adresse IP.']],
  cgu: ['Conditions générales d’utilisation', ['FOSTA est en préparation. Le compte est gratuit et donne accès à une démonstration : aucun contrat, aucune réservation et aucun prélèvement ne sont possibles pour le moment.', 'Gardez votre mot de passe pour vous et n’entrez pas les données d’une autre personne. Les tarifs affichés sont indicatifs.', 'Les conditions générales de vente seront publiées avant toute vente.', 'FOSTA n’est pas un service d’urgence : appelez le 15 ou le 112.']],
  cookies: ['Gestion des cookies', ['FOSTA n’utilise aucun cookie de suivi. Seule votre session de connexion est gardée dans votre navigateur. Elle est nécessaire au service, donc sans demande de consentement, et disparaît quand vous vous déconnectez.']],
  confiance: ['Agrément et déclaration', ['Les informations d’agrément et de déclaration des services à la personne seront publiées ici une fois obtenues. Aucune intervention n’est proposée avant.']],
  app: ['Application mobile', ['L’application mobile n’est pas encore disponible.']],
  contact: ['Nous contacter', ['L’adresse de contact sera publiée à l’ouverture du service.']]
};
function showLegal(key) {
  const [titre, texte] = LEGAL[key];
  $('legal-title').textContent = titre;
  $('legal-body').replaceChildren(...texte.map((x) => { const p = document.createElement('p'); p.textContent = x; p.style.marginTop = '12px'; return p; }));
  setDropdown(false);
  showView('legal');
}
document.querySelectorAll('[data-legal]').forEach(b => b.addEventListener('click', () => showLegal(b.dataset.legal)));

/* Menu Espaces */
const ddBtn = $('dd-btn');
const ddMenu = $('dd-menu');
function setDropdown(open) {
  ddMenu.classList.toggle('open', open);
  ddBtn.setAttribute('aria-expanded', String(open));
}
ddBtn.addEventListener('click', e => { e.stopPropagation(); setDropdown(!ddMenu.classList.contains('open')); });
document.addEventListener('click', e => { if (!ddMenu.parentElement.contains(e.target)) setDropdown(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { setDropdown(false); closeModals(); }
});

/* Simulateur de la landing */
function bindSimAccueil() {
  const s = $('heures');
  const upd = () => {
    const h = Number(s.value);
    const brut = h * 26.38;
    $('heures-out').textContent = h + ' h';
    $('s-brut').textContent = fmt0(brut) + ' €';
    $('s-ci').textContent = '− ' + fmt0(brut / 2) + ' €';
    $('s-reel').textContent = fmt0(brut / 2) + ' €';
  };
  s.addEventListener('input', upd);
  upd();
}
bindSimAccueil();

/* ===================== DATES & CONSTANTES ===================== */
const TODAY = '2026-10-30';
const TODAY_D = new Date(2026, 9, 30);
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const shiftKey = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const fmtJour = (k) => parseKey(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtN = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const fmtHeures = (h) => fmtN(h) + ' h';
const RATE_C = 1250;          // taux horaire brut, en centimes
const COT = 0.22;             // cotisations salariales moyennes
const INTERV_MOIS = 24;       // interventions du mois (base)
const JOURS_MOIS = 17;        // jours travaillés du mois (base)
const TTC_H = 2638, CI_H = 1319, NET_H = 1319;   // centimes, par heure (voir tableau tarifaire)

/* ===================== AUXILIAIRE ===================== */
const ME = 'Élodie Martin';
const aux = { statut: 'avant', heures: 64, mode: 'texte', rec: null, recSec: 0, recTimer: null, enregistrement: null, playTimer: null, playPos: 0, tab: 'dashboard', day: TODAY, notifOpen: false };
const PLAN = [
  { id: 'p1', clientId: 'c2', nom: 'Yvette Morel', adresse: '8 rue Solférino, Lille', debut: 8, fin: 9.5, taches: ['Glycémie avant le petit-déjeuner', 'Repas fractionné préparé (2 collations)'] },
  { id: 'p2', clientId: 'c1', nom: 'Jean Dupont', adresse: '12 rue de Béthune, Lille', debut: 13, fin: 16, taches: ['Aide à la douche', 'Promenade accompagnée', 'Surveillance de la tension'] },
  { id: 'p3', clientId: 'c3', nom: 'Marcel Girard', adresse: '3 place du Théâtre, Lille', debut: 17.5, fin: 19, taches: ['Aide au dîner', 'Vérifier la canne et le déambulateur'] }
];
const SCHED = {
  '2026-10-21': [
    { id: 'j1', clientId: 'c2', nom: 'Yvette Morel', adresse: '8 rue Solférino, Lille', debut: 8, fin: 10, taches: ['Glycémie', 'Petit-déjeuner'] },
    { id: 'j2', clientId: 'c1', nom: 'Jean Dupont', adresse: '12 rue de Béthune, Lille', debut: 12, fin: 14, taches: ['Déjeuner sans sel', 'Lecture du courrier'] }
  ],
  '2026-10-22': [
    { id: 'j3', clientId: 'c3', nom: 'Marcel Girard', adresse: '3 place du Théâtre, Lille', debut: 9, fin: 11, taches: ['Marche accompagnée', 'Hygiène'] },
    { id: 'j4', clientId: 'c1', nom: 'Jean Dupont', adresse: '12 rue de Béthune, Lille', debut: 14, fin: 16.5, taches: ['Courses', 'Surveillance de la tension'] }
  ],
  '2026-10-26': [
    { id: 'j5', clientId: 'c2', nom: 'Yvette Morel', adresse: '8 rue Solférino, Lille', debut: 8, fin: 9.5, taches: ['Glycémie', 'Petit-déjeuner'] }
  ]
};
const scheduleFor = (k) => (k === TODAY ? PLAN : (SCHED[k] || []));
let planTest = null;
const planDone = new Set();
let notifs = [
  { id: 1, origine: 'Famille', auteur: 'Claire Dupont (fille de M. Dupont)', texte: 'Pouvez-vous vérifier que papa a bien pris sa tension du matin ?', statut: 'nouvelle', urgent: true },
  { id: 3, origine: 'Famille', auteur: 'Thomas Morel (fils de Mme Morel)', texte: 'Pouvez-vous préparer le repas sans sel demain midi ?', statut: 'nouvelle', urgent: false },
  { id: 4, origine: 'Auxiliaire', auteur: 'Élodie Martin', texte: 'Vacation Lille Centre à accepter avant lundi.', statut: 'publiee', urgent: false },
  { id: 5, origine: 'Famille', auteur: 'Claire Dupont', texte: 'Merci pour le compte rendu de mardi.', statut: 'archivee', urgent: false }
];
let pool = [
  { id: 1, titre: 'Lille Centre · 3 h', date: 'Mercredi 28 octobre · 09:00–12:00', brut: 37.5 },
  { id: 2, titre: 'Lille Fives · 2 h', date: 'Jeudi 29 octobre · 14:00–16:00', brut: 25 },
  { id: 3, titre: 'Lille Moulins · 4 h', date: 'Samedi 31 octobre · 08:00–12:00', brut: 50 }
];
const mesClients = () => DB.clients.filter(c => c.intervenant === ME);

function renderAux() {
  renderDay();
  renderPay();
  renderNotifs();
  renderPool();
  renderGantt();
  renderAuxClients();
  renderAuxHistory();
  renderDossierAux();
}

function setAuxTab(name) {
  aux.tab = name;
  document.querySelectorAll('[data-aux-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.auxTab === name)));
  document.querySelectorAll('[data-aux-panel]').forEach(p => { p.hidden = p.dataset.auxPanel !== name; });
}
document.querySelectorAll('[data-aux-tab]').forEach(b => b.addEventListener('click', () => setAuxTab(b.dataset.auxTab)));

/* Journée sélectionnée */
const DINERS = {
  c1: 'Soupe de légumes sans sel, omelette aux herbes, compote de pommes',
  c2: 'Poulet vapeur, légumes verts, yaourt nature (repas fractionné)',
  c3: 'Potage, filet de colin, purée maison, fromage blanc'
};
const CLIENT_JOURS_MOIS = 21;   // total (jour × client suivi) sur le mois
function setDay(k) {
  aux.day = k;
  $('aux-date').value = k;
  renderDay();
  renderGantt();
}
function renderDay() {
  const items = scheduleFor(aux.day).slice().sort((a, b) => a.debut - b.debut);
  const h = sum(items.map(i => i.fin - i.debut));
  const clients = [...new Set(items.map(i => i.clientId))];
  $('day-label').textContent = fmtJour(aux.day);
  $('day-h').textContent = fmtHeures(h);
  $('day-nb').textContent = items.length;
  $('day-cli').textContent = clients.length;

  const box = $('day-visits');
  box.innerHTML = '';
  if (!items.length) {
    box.innerHTML = '<p class="muted" style="font-size:14px; padding:12px 0;">Aucune intervention prévue ce jour.</p>';
  }
  items.forEach(i => {
    const row = document.createElement('div');
    row.className = 'visit';
    const left = document.createElement('div');
    left.style.minWidth = '0';
    left.innerHTML = `<b></b><small class="muted" style="display:block; font-size:13px;"></small><ul></ul>`;
    left.querySelector('b').textContent = i.nom;
    left.querySelector('small').textContent = `${fmtHeures(i.fin - i.debut)} · ${fmtN(i.debut)}h – ${fmtN(i.fin)}h · ${i.adresse}`;
    const ul = left.querySelector('ul');
    i.taches.forEach(t => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    const pill = document.createElement('span');
    const done = planDone.has(i.id);
    pill.className = 'pill ' + (done ? 'pill-ok' : 'pill-wait');
    pill.textContent = done ? 'Terminée' : 'Prévue';
    row.appendChild(left);
    row.appendChild(pill);
    box.appendChild(row);
  });

  const dBox = $('day-diners');
  dBox.innerHTML = '';
  if (!clients.length) {
    dBox.innerHTML = '<p class="muted" style="font-size:14px; padding:6px 0;">Aucun dîner à prévoir ce jour.</p>';
    return;
  }
  clients.forEach(cid => {
    const c = DB.clients.find(x => x.id === cid);
    const row = document.createElement('div');
    row.className = 'visit';
    row.innerHTML = `<div style="min-width:0;"><b></b><small class="muted" style="display:block; font-size:13px;"></small></div>`;
    row.querySelector('b').textContent = c ? c.nom : cid;
    row.querySelector('small').textContent = DINERS[cid] || 'Menu non renseigné';
    dBox.appendChild(row);
  });
}
$('aux-date').addEventListener('change', e => { if (e.target.value) setDay(e.target.value); });
$('day-prev').addEventListener('click', () => setDay(shiftKey(aux.day, -1)));
$('day-next').addEventListener('click', () => setDay(shiftKey(aux.day, 1)));
$('day-today').addEventListener('click', () => setDay(TODAY));

/* Rémunération */
function renderPay() {
  const finis = aux.statut === 'fin' ? 1 : 0;
  const heures = aux.heures;
  const brut = Math.round(heures * RATE_C);
  const cot = Math.round(brut * COT);
  const net = brut - cot;
  $('pay-h').textContent = fmtHeures(heures);
  $('pay-brut').textContent = fmt2(brut / 100) + ' €';
  $('pay-cot').textContent = '− ' + fmt2(cot / 100) + ' €';
  $('pay-net').textContent = fmt2(net / 100) + ' €';
  $('pay-moy').textContent = fmtN((INTERV_MOIS + finis) / JOURS_MOIS);
  $('pay-cpd').textContent = fmtN(CLIENT_JOURS_MOIS / JOURS_MOIS);
  $('pay-uniq').textContent = mesClients().length;
}

/* Notifications : publier, archiver, historique */
function renderNotifs() {
  const box = $('aux-notifs');
  const active = notifs.filter(n => n.statut !== 'archivee');
  const list = aux.notifOpen ? notifs : active.slice(0, 2);
  $('notif-count').textContent = `${active.length} active(s)`;
  const more = $('notif-more');
  more.textContent = aux.notifOpen ? 'Réduire' : `Plus de messages (${notifs.length})`;
  more.setAttribute('aria-expanded', String(aux.notifOpen));
  box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<p class="muted" style="font-size:14px; padding:6px 0;">Aucune notification en attente.</p>'; return; }
  list.forEach(n => {
    const r = document.createElement('div');
    r.className = 'notif' + (n.urgent ? ' urgent' : '') + (n.statut === 'archivee' ? ' archived' : '');
    const label = { nouvelle: 'Nouvelle', publiee: 'Publiée', archivee: 'Archivée' }[n.statut];
    r.innerHTML = `
      <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
        <span class="src"></span>
        ${n.urgent ? '<span class="pill-urgent">Urgent</span>' : ''}
        <span class="pill">${label}</span>
      </div>
      <p style="margin-top:8px;"></p>
      <div class="notif-meta"></div>
      <div class="notif-actions">
        <button class="btn btn-forest btn-sm" data-act="publier">Publier</button>
        <button class="btn btn-ghost btn-sm" data-act="archiver">Archiver</button>
      </div>`;
    r.querySelector('.src').textContent = n.origine;
    r.querySelector('p').textContent = n.texte;
    r.querySelector('.notif-meta').textContent = n.auteur;
    const bp = r.querySelector('[data-act="publier"]');
    const ba = r.querySelector('[data-act="archiver"]');
    if (n.statut !== 'nouvelle') { bp.disabled = true; bp.textContent = n.statut === 'publiee' ? 'Publiée' : 'Publier'; }
    if (n.statut === 'archivee') { ba.disabled = true; ba.textContent = 'Archivée'; }
    bp.addEventListener('click', () => {
      n.statut = 'publiee';
      renderNotifs();
      toast('Notification publiée auprès de la famille et de l’administration');
    });
    ba.addEventListener('click', () => {
      n.statut = 'archivee';
      renderNotifs();
      toast('Notification archivée');
    });
    box.appendChild(r);
  });
}
$('notif-more').addEventListener('click', () => { aux.notifOpen = !aux.notifOpen; renderNotifs(); });

/* Pool de vacations */
function renderPool() {
  const box = $('pool');
  box.innerHTML = '';
  if (!pool.length) { box.innerHTML = '<p class="muted" style="font-size:14px; padding:6px 0;">Plus de vacation disponible.</p>'; return; }
  pool.forEach(v => {
    const r = document.createElement('div');
    r.className = 'vacation';
    r.innerHTML = `<div style="min-width:0;"><b></b><small></small><div class="price-tag" style="margin-top:2px;"></div></div><button class="btn btn-forest btn-sm">Accepter</button>`;
    r.querySelector('b').textContent = v.titre;
    r.querySelector('small').textContent = v.date;
    r.querySelector('.price-tag').textContent = fmt2(v.brut) + ' € brut';
    r.querySelector('button').addEventListener('click', () => {
      pool = pool.filter(x => x.id !== v.id);
      renderPool();
      toast(`Vacation « ${v.titre} » acceptée`);
    });
    box.appendChild(r);
  });
}

/* Gantt (journée sélectionnée) */
const T0 = 7, T1 = 20, SPAN = T1 - T0;
const pct = (h) => ((h - T0) / SPAN) * 100;
function dayItems() { const base = scheduleFor(aux.day); return planTest ? [...base, planTest] : base; }
function conflits() {
  const list = dayItems();
  const set = new Set();
  const pairs = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (a.debut < b.fin && b.debut < a.fin) { set.add(a.id); set.add(b.id); pairs.push([a, b]); }
  }
  return { set, pairs };
}
function fmtH(h) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${hh}h${String(mm).padStart(2, '0')}`; }

function renderGantt() {
  const g = $('gantt');
  const { set, pairs } = conflits();
  $('gantt-day').textContent = fmtJour(aux.day);
  let html = '<div class="g-row"><div></div><div class="g-axis">';
  for (let h = T0; h <= T1; h += 1) html += `<span style="left:${pct(h)}%">${h}h</span>`;
  html += '</div></div>';
  const items = dayItems();
  if (!items.length) {
    g.innerHTML = '<p class="muted" style="font-size:14px; padding:12px 0;">Aucune intervention ce jour.</p>';
    $('conflict-msg').hidden = true;
    return;
  }
  items.forEach(p => {
    const cls = [p.id === 'test' ? 'test' : '', planDone.has(p.id) ? 'done' : '', set.has(p.id) ? 'conflict' : ''].join(' ');
    html += `<div class="g-row">
      <div class="g-label"><b>${p.nom}</b><small>${fmtH(p.debut)} – ${fmtH(p.fin)}</small></div>
      <div class="g-track">
        <div class="g-bar ${cls}" style="left:${pct(p.debut)}%; width:${pct(p.fin) - pct(p.debut)}%;" title="${p.adresse}">
          ${p.nom}<small>${p.adresse}</small>
        </div>
      </div></div>`;
  });
  g.innerHTML = html;
  const msg = $('conflict-msg');
  if (pairs.length) {
    const [a, b] = pairs[0];
    msg.textContent = `Chevauchement : ${a.nom} (${fmtH(a.debut)}–${fmtH(a.fin)}) et ${b.nom} (${fmtH(b.debut)}–${fmtH(b.fin)}). Revoyez le planning avant de valider.`;
    msg.hidden = false;
  } else {
    msg.hidden = true;
  }
}
$('btn-conflict').addEventListener('click', () => {
  planTest = { id: 'test', nom: 'Remplacement (test)', adresse: 'Lille Centre', debut: 14.5, fin: 15.5, clientId: null, taches: [] };
  renderGantt();
  toast('Chevauchement simulé');
});
$('btn-reset-plan').addEventListener('click', () => { planTest = null; renderGantt(); });

/* Pointage (prochaine intervention : Jean Dupont) */
$('btn-debut').addEventListener('click', () => {
  if (aux.statut !== 'avant') return;
  geo();
  aux.statut = 'cours';
  $('aux-statut').textContent = 'En cours';
  $('aux-statut').className = 'pill pill-ok';
  $('btn-debut').disabled = true;
  $('btn-fin').disabled = false;
  toast('Pointage de début enregistré');
});
$('btn-fin').addEventListener('click', () => {
  if (aux.statut !== 'cours') return;
  geo();
  aux.statut = 'fin';
  aux.heures += 3;
  planDone.add('p2');
  $('aux-statut').textContent = 'Terminée';
  $('aux-statut').className = 'pill pill-ok';
  $('btn-fin').disabled = true;
  renderPay();
  renderDay();
  renderGantt();
  toast('Pointage de fin · 3 h ajoutées');
});
function geo() {
  const lat = (50.6292 + (Math.random() - 0.5) * 0.002).toFixed(5);
  const lng = (3.0573 + (Math.random() - 0.5) * 0.002).toFixed(5);
  const g = $('geo');
  g.textContent = `Position simulée : ${lat}, ${lng}`;
  g.hidden = false;
}

/* Cahier de liaison */
function renderAuxClients() {
  const opts = mesClients().map(c => `<option value="${c.id}">Famille ${c.nom.split(' ').slice(-1)[0]} (${c.nom})</option>`).join('');
  $('aux-client').innerHTML = opts;
  $('dos-aux-client').innerHTML = opts;
}
document.querySelectorAll('[data-msg-mode]').forEach(b => b.addEventListener('click', () => {
  aux.mode = b.dataset.msgMode;
  document.querySelectorAll('[data-msg-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  $('mode-texte').hidden = aux.mode !== 'texte';
  $('mode-vocal').hidden = aux.mode !== 'vocal';
}));
const auxTexte = $('aux-texte');
auxTexte.addEventListener('input', () => { $('aux-count').textContent = `${auxTexte.value.length} / 300`; });
$('btn-exemple').addEventListener('click', () => {
  auxTexte.value = 'M. Dupont a bien mangé ce matin et il est de très bonne humeur.';
  $('aux-count').textContent = `${auxTexte.value.length} / 300`;
});

/* Message vocal simulé */
$('rec-btn').addEventListener('click', () => {
  if (aux.rec) {
    clearInterval(aux.recTimer);
    aux.rec = false;
    aux.enregistrement = { duree: Math.max(1, aux.recSec) };
    $('rec-btn').textContent = 'Réenregistrer';
    $('rec-dot').classList.remove('on');
    $('rec-time').textContent = mmss(aux.enregistrement.duree);
    $('voice-preview').hidden = false;
    $('prev-dur').textContent = mmss(aux.enregistrement.duree);
    $('prev-bar').style.width = '0%';
    aux.playPos = 0;
    return;
  }
  aux.rec = true;
  aux.recSec = 0;
  aux.enregistrement = null;
  $('voice-preview').hidden = true;
  $('rec-btn').textContent = 'Arrêter';
  $('rec-dot').classList.add('on');
  $('rec-time').textContent = '0:00';
  aux.recTimer = setInterval(() => { aux.recSec++; $('rec-time').textContent = mmss(aux.recSec); }, 1000);
});
$('prev-play').addEventListener('click', () => {
  if (!aux.enregistrement) return;
  if (aux.playTimer) {
    clearInterval(aux.playTimer); aux.playTimer = null;
    $('prev-play').textContent = '▶';
    return;
  }
  $('prev-play').textContent = '❚❚';
  const d = aux.enregistrement.duree;
  aux.playTimer = setInterval(() => {
    aux.playPos += 0.2;
    $('prev-bar').style.width = Math.min(100, (aux.playPos / d) * 100) + '%';
    if (aux.playPos >= d) {
      clearInterval(aux.playTimer); aux.playTimer = null; aux.playPos = 0;
      $('prev-play').textContent = '▶';
      $('prev-bar').style.width = '0%';
    }
  }, 200);
});

/* Envoi vers la famille */
$('aux-send').addEventListener('click', () => {
  const cid = $('aux-client').value;
  const msg = $('aux-send-msg');
  if (aux.mode === 'texte') {
    const txt = auxTexte.value.trim();
    if (!txt) { msg.textContent = 'Rédigez une note avant l’envoi.'; return; }
    DB.messages.push({ id: ++uid, clientId: cid, type: 'texte', texte: txt, ts: new Date() });
    auxTexte.value = '';
    $('aux-count').textContent = '0 / 300';
  } else {
    if (!aux.enregistrement) { msg.textContent = 'Enregistrez un message vocal avant l’envoi.'; return; }
    DB.messages.push({ id: ++uid, clientId: cid, type: 'vocal', duree: aux.enregistrement.duree, ts: new Date() });
    aux.enregistrement = null;
    $('voice-preview').hidden = true;
    $('rec-time').textContent = '0:00';
    $('rec-btn').textContent = 'Enregistrer';
  }
  msg.textContent = `Envoyé à la famille ${clientNom(cid)} · visible dans l’espace famille.`;
  renderAuxHistory();
  renderThread();
  renderAdminClients();
  toast('Message envoyé à la famille');
});
function renderAuxHistory() {
  const cid = $('aux-client').value || (mesClients()[0] || {}).id;
  const box = $('aux-history');
  const list = DB.messages.filter(m => m.clientId === cid).slice().sort((a, b) => b.ts - a.ts);
  box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<p class="muted" style="font-size:14px;">Aucun message pour cette famille.</p>'; return; }
  list.forEach(m => {
    const r = document.createElement('div');
    r.className = 'row';
    r.innerHTML = `<div><b></b><small></small></div><span class="pill" style="background:var(--sage);color:var(--forest-2);"></span>`;
    r.querySelector('b').textContent = m.type === 'vocal' ? `Message vocal · ${mmss(m.duree)}` : (m.texte.length > 60 ? m.texte.slice(0, 60) + '…' : m.texte);
    r.querySelector('small').textContent = dateCourte(m.ts);
    r.querySelector('.pill').textContent = m.type === 'vocal' ? 'Vocal' : 'Texte';
    box.appendChild(r);
  });
}
$('aux-client').addEventListener('change', renderAuxHistory);

/* Dossier client (lecture seule côté auxiliaire) */
function dossierBlocks(c) {
  const d = c.dossier;
  return `
    <div><small>Pathologies</small><p>${d.patho}</p></div>
    <div><small>Allergies</small><p>${d.allergies}</p></div>
    <div><small>Régime alimentaire</small><p>${d.regime}</p></div>
    <div><small>Personnes à prévenir</small><p>${d.urgence}</p></div>
    <div><small>Habitudes de vie</small><p>${d.habitudes}</p></div>`;
}
function renderDossierAux() {
  const cid = $('dos-aux-client').value || (mesClients()[0] || {}).id;
  const c = DB.clients.find(x => x.id === cid);
  if (c) $('dos-aux').innerHTML = dossierBlocks(c);
}
$('dos-aux-client').addEventListener('change', renderDossierAux);

/* ===================== FAMILLE ===================== */
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const CRENEAUX = ['Matin', 'Midi', 'Soir'];
const SEMAINES_PAR_MOIS = 52 / 12;
const fam = { plan: null, majSam: 10, majDim: 25, majFer: 25, apa: 300, autre: 0, fin: 'cesu' };
const eurC = (c) => fmt2(c / 100) + ' €';

function planDefaut() {
  const p = JOURS.map(() => ({ Matin: { on: false, h: 2 }, Midi: { on: false, h: 1 }, Soir: { on: false, h: 1 } }));
  for (let i = 0; i < 5; i++) { p[i].Matin.on = true; p[i].Soir.on = true; }
  p[5].Matin.on = true;
  return p;
}
function jourTotal(jour) { return CRENEAUX.reduce((s, c) => s + (jour[c].on ? jour[c].h : 0), 0); }
function majPour(i) { return i === 5 ? fam.majSam : i === 6 ? fam.majDim : 0; }

function renderPlanTable() {
  const body = $('plan-body');
  body.innerHTML = '';
  JOURS.forEach((nom, i) => {
    const tr = document.createElement('tr');
    if (i >= 5) tr.classList.add('we');
    const cells = CRENEAUX.map(s => {
      const st = fam.plan[i][s];
      return `<td><label class="slot"><input type="checkbox" data-d="${i}" data-s="${s}" ${st.on ? 'checked' : ''} aria-label="${s}, ${nom}"><input type="number" class="hrs" min="0" max="8" step="0.5" value="${st.h}" data-d="${i}" data-s="${s}" aria-label="Heures, ${s}, ${nom}" ${st.on ? '' : 'disabled'}><span>h</span></label></td>`;
    }).join('');
    tr.innerHTML = `<td style="font-weight:600; white-space:nowrap;">${nom}${i >= 5 ? '<span class="we-badge">Week-end</span>' : ''}</td>${cells}<td class="num" style="text-align:right;" data-tot="${i}"></td>`;
    body.appendChild(tr);
  });
}
$('plan-body').addEventListener('change', e => {
  const t = e.target;
  if (t.type !== 'checkbox') return;
  const i = Number(t.dataset.d), s = t.dataset.s;
  fam.plan[i][s].on = t.checked;
  const num = t.parentElement.querySelector('input.hrs');
  num.disabled = !t.checked;
  updateContrat();
});
$('plan-body').addEventListener('input', e => {
  const t = e.target;
  if (t.type !== 'number') return;
  const i = Number(t.dataset.d), s = t.dataset.s;
  let v = Math.min(8, Math.max(0, Math.round((Number(t.value) || 0) * 2) / 2));
  fam.plan[i][s].h = v;
  updateContrat();
});
$('btn-tout-pareil').addEventListener('click', () => {
  const modele = JSON.parse(JSON.stringify(fam.plan[0]));
  fam.plan = JOURS.map(() => JSON.parse(JSON.stringify(modele)));
  renderPlanTable();
  updateContrat();
  toast('Le modèle du lundi est appliqué à toute la semaine');
});
$('btn-reset-plan-fam').addEventListener('click', () => {
  fam.plan = planDefaut();
  renderPlanTable();
  updateContrat();
});

/* Jours fériés en France métropolitaine (Pâques : algorithme de Meeus) */
function joursFeries(an) {
  const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114, mp = Math.floor(n / 31) - 1, jp = (n % 31) + 1;
  const paques = (plus) => new Date(an, mp, jp + plus);
  return [new Date(an, 0, 1), paques(1), new Date(an, 4, 1), new Date(an, 4, 8), paques(39), paques(50),
    new Date(an, 6, 14), new Date(an, 7, 15), new Date(an, 10, 1), new Date(an, 10, 11), new Date(an, 11, 25)];
}
/* Heures supplémentaires pondérées dues aux jours fériés, lissées sur 12 mois */
function supplementFeries() {
  return joursFeries(TODAY_D.getFullYear() + 1).reduce((s, d) => {
    const i = (d.getDay() + 6) % 7;
    const taux = d.getMonth() === 4 && d.getDate() === 1 ? 100 : fam.majFer;
    return s + jourTotal(fam.plan[i]) * Math.max(0, taux - majPour(i)) / 100;
  }, 0) / 12;
}

/* Calcul du contrat : heures, majorations, soldes */
function contratCalc() {
  let hSem = 0, hSemPond = 0, hWe = 0;
  fam.plan.forEach((jour, i) => {
    const tot = jourTotal(jour);
    hSem += tot;
    hSemPond += tot * (1 + majPour(i) / 100);
    if (i >= 5) hWe += tot;
  });
  const hMois = hSem * SEMAINES_PAR_MOIS;
  const hMoisPond = hSemPond * SEMAINES_PAR_MOIS + supplementFeries();
  const ttc = Math.round(hMoisPond * TTC_H);
  const majCents = Math.round((hMoisPond - hMois) * TTC_H);
  const ci = Math.round(ttc / 2);
  const net = ttc - ci;
  const aides = Math.min(Math.round((fam.apa + fam.autre) * 100), net);
  const reste = net - aides;
  return { hSem, hMois, hWe, ttc, majCents, ci, net, aides, reste };
}

function renderPriceTable() {
  const h = contratCalc().hMois;
  const htH = 2500;
  const tvaH = Math.round(htH * 0.055);
  const ttcH = htH + tvaH;
  const ciH = Math.round(ttcH / 2);
  const netH = ttcH - ciH;
  $('p-ht-h').textContent = eurC(htH);
  $('p-tva-h').textContent = eurC(tvaH);
  $('p-ttc-h').textContent = eurC(ttcH);
  $('p-ci-h').textContent = '− ' + eurC(ciH);
  $('p-net-h').textContent = eurC(netH);
  $('p-ht-m').textContent = eurC(htH * h);
  $('p-tva-m').textContent = eurC(tvaH * h);
  $('p-ttc-m').textContent = eurC(ttcH * h);
  $('p-ci-m').textContent = '− ' + eurC(ciH * h);
  $('p-net-m').textContent = eurC(netH * h);
  $('f-col-mois').textContent = `Pour ${fmtN(h)} h`;
}

function prochainPrelevement() {
  const d = new Date(TODAY_D.getFullYear(), TODAY_D.getMonth(), 25);
  if (TODAY_D.getDate() > 25) d.setMonth(d.getMonth() + 1);
  const couvre = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return {
    date: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
    mois: couvre.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  };
}

function updateContrat() {
  const c = contratCalc();
  fam.plan.forEach((jour, i) => {
    const cell = document.querySelector(`[data-tot="${i}"]`);
    if (cell) cell.textContent = fmtHeures(jourTotal(jour));
  });
  $('plan-recap').textContent = `${fmtN(c.hSem)} h par semaine, soit environ ${fmtN(c.hMois)} h par mois, dont ${fmtN(c.hWe)} h le week-end.`;
  $('v-h').textContent = fmtHeures(c.hMois);
  $('v-maj').textContent = '+ ' + eurC(c.majCents);
  $('v-ttc').textContent = eurC(c.ttc);
  $('v-ci').textContent = '− ' + eurC(c.ci);
  $('v-net').textContent = eurC(c.net);
  $('v-aide-label').textContent = fam.apa + fam.autre > 0 ? 'Aide APA et autres aides' : 'Aides (aucune saisie)';
  $('v-aide').textContent = (c.aides ? '− ' : '') + eurC(c.aides);
  $('v-reste').textContent = eurC(c.reste);
  const p = prochainPrelevement();
  $('prelev-date').textContent = p.date;
  $('prelev-txt').textContent = `Prochain prélèvement le ${p.date}, avant le début des prestations de ${p.mois}.`;
  $('prelev-montant').textContent = eurC(c.reste);
  renderPriceTable();
}

function setFamTab(name) {
  document.querySelectorAll('[data-fam-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.famTab === name)));
  document.querySelectorAll('[data-fam-panel]').forEach(p => { p.hidden = p.dataset.famPanel !== name; });
}
document.querySelectorAll('[data-fam-tab]').forEach(b => b.addEventListener('click', () => setFamTab(b.dataset.famTab)));

function bindMajAides() {
  const bind = (id, fn) => $(id).addEventListener('input', e => { fn(Math.max(0, Number(e.target.value) || 0)); updateContrat(); });
  bind('maj-sam', v => { fam.majSam = Math.min(100, v); });
  bind('maj-dim', v => { fam.majDim = Math.min(100, v); });
  bind('maj-fer', v => { fam.majFer = Math.min(100, v); });
  bind('f-apa', v => { fam.apa = v; });
  bind('f-autre', v => { fam.autre = v; });
}
bindMajAides();
$('f-fin').addEventListener('change', e => { fam.fin = e.target.value; updateContrat(); });
$('contrat-save').addEventListener('click', () => {
  const c = contratCalc();
  const p = prochainPrelevement();
  $('contrat-msg').textContent = `Exemple : prélèvement de ${eurC(c.reste)} le ${p.date}. Aucun contrat ni prélèvement réel.`;
  toast('Démonstration : contrat non enregistré');
});

/* Messagerie */
function renderThread() {
  const box = $('thread');
  const list = DB.messages.filter(m => m.clientId === 'c1').slice().sort((a, b) => a.ts - b.ts);
  box.innerHTML = '';
  list.forEach(m => {
    const w = document.createElement('div');
    w.className = 'bubble-wrap';
    w.dataset.id = m.id;
    const b = document.createElement('div');
    b.className = 'bubble';
    if (m.type === 'vocal') {
      b.innerHTML = `<div class="voice" style="min-width:200px;"><button class="play" aria-label="Écouter le message vocal">▶</button><div class="wave"><span></span></div><span class="dur">${mmss(m.duree)}</span></div><div class="meta"></div>`;
      b.querySelector('.play').addEventListener('click', e => playVoice(e.currentTarget, m));
    } else {
      b.innerHTML = `<div></div><div class="meta"></div>`;
      b.children[0].textContent = m.texte;
    }
    b.querySelector('.meta').textContent = `Élodie M. · ${dateCourte(m.ts)}`;
    bindLongPress(b, m.id);
    const more = document.createElement('button');
    more.className = 'more';
    more.setAttribute('aria-label', 'Options du message');
    more.textContent = '⋯';
    more.addEventListener('click', () => openSheet(m.id));
    w.appendChild(b);
    w.appendChild(more);
    box.appendChild(w);
  });
  if (!list.length) box.innerHTML = '<p class="muted" style="font-size:14px;">Aucun message pour le moment.</p>';
}
function playVoice(btn, m) {
  const bar = btn.parentElement.querySelector('.wave span');
  if (btn._t) { clearInterval(btn._t); btn._t = null; btn.textContent = '▶'; return; }
  btn.textContent = '❚❚';
  let pos = 0;
  btn._t = setInterval(() => {
    pos += 0.2;
    bar.style.width = Math.min(100, pos / m.duree * 100) + '%';
    if (pos >= m.duree) { clearInterval(btn._t); btn._t = null; btn.textContent = '▶'; bar.style.width = '0%'; }
  }, 200);
}
let pressT = null;
function bindLongPress(el, id) {
  const start = () => {
    el.classList.add('pressing');
    pressT = setTimeout(() => { el.classList.remove('pressing'); openSheet(id); }, 600);
  };
  const stop = () => { clearTimeout(pressT); el.classList.remove('pressing'); };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointerleave', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
let sheetId = null;
function openSheet(id) {
  sheetId = id;
  $('msg-sheet').hidden = false;
  $('sheet-del').focus();
}
function closeSheet() {
  sheetId = null;
  $('msg-sheet').hidden = true;
}
$('sheet-cancel').addEventListener('click', closeSheet);
$('sheet-del').addEventListener('click', () => {
  if (sheetId == null) return;
  DB.messages = DB.messages.filter(m => m.id !== sheetId);
  closeSheet();
  renderThread();
  renderAdminClients();
  toast('Message supprimé');
});

/* Dossier senior */
function fillDossierForm() {
  const d = DB.clients.find(c => c.id === 'c1').dossier;
  $('d-patho').value = d.patho;
  $('d-allergies').value = d.allergies;
  $('d-regime').value = d.regime;
  $('d-urgence').value = d.urgence;
  $('d-habitudes').value = d.habitudes;
}
$('dos-save').addEventListener('click', () => {
  const d = DB.clients.find(c => c.id === 'c1').dossier;
  d.patho = $('d-patho').value.trim();
  d.allergies = $('d-allergies').value.trim();
  d.regime = $('d-regime').value.trim();
  d.urgence = $('d-urgence').value.trim();
  d.habitudes = $('d-habitudes').value.trim();
  $('dos-msg').textContent = 'Exemple mis à jour sur cet écran seulement';
  renderDossierAux();
  toast('Démonstration : dossier non enregistré');
});

/* Factures */
function renderFactures() {
  const box = $('factures');
  box.innerHTML = '';
  DB.factures.c1.forEach(f => {
    const r = document.createElement('div');
    r.className = 'row';
    r.innerHTML = `<div><b></b><small></small></div><div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;"><span class="pill"></span><button class="btn btn-line btn-sm" data-doc="Facture">Facture</button><button class="btn btn-forest btn-sm" data-doc="Bulletin CESU">CESU</button></div>`;
    r.querySelector('b').textContent = f.p;
    r.querySelector('small').textContent = `${f.h} h · ${fmt2(f.h * 26.38 / 2)} € TTC à charge`;
    const pill = r.querySelector('.pill');
    pill.textContent = f.st;
    pill.className = 'pill ' + (f.st === 'Payée' ? 'pill-ok' : 'pill-wait');
    r.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => toast(`${b.dataset.doc} · ${f.p} : téléchargement simulé`)));
    box.appendChild(r);
  });
}

function renderFamille() {
  renderPlanTable();
  updateContrat();
  renderThread();
  renderFactures();
  fillDossierForm();
  const actif = document.querySelector('[data-fam-tab][aria-pressed="true"]');
  setFamTab(actif ? actif.dataset.famTab : 'contrat');
}

/* Support */
function openSupport() {
  $('support-modal').hidden = false;
  $('sup-err').hidden = true;
  $('sup-sujet').focus();
}
function closeSupport() { $('support-modal').hidden = true; }
document.querySelectorAll('[data-support]').forEach(b => b.addEventListener('click', openSupport));
document.querySelectorAll('[data-close-support]').forEach(el => el.addEventListener('click', closeSupport));
$('sup-send').addEventListener('click', () => {
  const txt = $('sup-msg').value.trim();
  if (txt.length < 10) {
    $('sup-err').textContent = 'Décrivez votre demande en quelques mots (10 caractères minimum).';
    $('sup-err').hidden = false;
    return;
  }
  $('sup-msg').value = '';
  closeSupport();
  toast('Démonstration : aucun message n’a été envoyé');
});

/* ===================== ADMIN ===================== */
const salaries = [
  { nom: 'Élodie Martin', ville: 'lille', heures: 1180, cesu: 'À jour' },
  { nom: 'Karim Benali', ville: 'lille', heures: 960, cesu: 'À jour' },
  { nom: 'Sophie Laurent', ville: 'paris', heures: 1320, cesu: 'À jour' },
  { nom: 'Mathieu Roux', ville: 'lyon', heures: 740, cesu: 'En attente' },
  { nom: 'Aïcha Diallo', ville: 'paris', heures: 1040, cesu: 'À jour' },
  { nom: 'Julien Petit', ville: 'lyon', heures: 1100, cesu: 'À jour' },
  { nom: 'Nadia Benkacem', ville: 'lille', heures: 1660, cesu: 'À jour' }
];
const TOTAL_H = sum(salaries.map(s => s.heures));
const CLIENTS_TOTAL = 186;
const mois = ['Nov 25', 'Déc 25', 'Jan 26', 'Fév 26', 'Mars 26', 'Avr 26', 'Mai 26', 'Juin 26', 'Juil 26', 'Août 26', 'Sept 26', 'Oct 26'];
const moisLong = ['Novembre 2025', 'Décembre 2025', 'Janvier 2026', 'Février 2026', 'Mars 2026', 'Avril 2026', 'Mai 2026', 'Juin 2026', 'Juillet 2026', 'Août 2026', 'Septembre 2026', 'Octobre 2026'];
const villeNom = { national: 'National', lille: 'Métropole lilloise', paris: 'Paris', lyon: 'Lyon' };
const caBase = [14000, 14800, 15500, 16000, 16600, 17000, 17400, 18000, 17200, 17000, 17600, 18900];
const adm = { n: 6, month: null, ville: 'national' };
let chCA = null, chPart = null;

function admCalc() {
  const liste = salaries.filter(s => adm.ville === 'national' || s.ville === adm.ville);
  const ratio = sum(liste.map(s => s.heures)) / TOTAL_H;
  const idx = adm.month != null ? [adm.month] : caBase.map((_, i) => i).slice(-adm.n);
  const vals = idx.map(i => caBase[i]);
  const share = sum(vals) / sum(caBase);
  const ca = sum(vals) * ratio;
  const heures = ca / 25;
  let label;
  if (adm.month != null) label = moisLong[adm.month];
  else if (adm.n === 1) label = moisLong[11];
  else label = `${moisLong[12 - adm.n]} → ${moisLong[11]}`;
  return { liste, ratio, share, ca, heures, marge: heures * 7.25, clients: Math.round(CLIENTS_TOTAL * ratio), nm: vals.length, label, idx };
}
function renderAdmin() {
  const k = admCalc();
  $('k-clients').textContent = fmt0(k.clients);
  $('k-heures').textContent = fmt0(k.heures) + ' h';
  $('k-ca').textContent = fmt0(k.ca) + ' €';
  $('k-marge').textContent = fmt0(k.marge) + ' €';
  $('adm-caption').textContent = `${k.label} · ${villeNom[adm.ville]}`;
  renderAdminSal(k);
  renderCesu(k);
  renderAdminClients(k);
  updateCharts(k);
}
function renderAdminSal(k) {
  const tbody = $('tbl-sal');
  tbody.innerHTML = '';
  k.liste.forEach(s => {
    const h = s.heures * k.share;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td style="font-weight:600;"></td><td></td><td class="num" style="text-align:right;">${fmt0(h)} h</td><td class="num" style="text-align:right;">${fmt0(h * 25)} €</td><td class="num" style="text-align:right;">${fmt0(h * 12.5)} €</td><td class="num" style="text-align:right; color:var(--gold); font-weight:700;">${fmt0(h * 7.25)} €</td><td><span class="pill ${s.cesu === 'À jour' ? 'pill-ok' : 'pill-wait'}">${s.cesu}</span></td>`;
    tr.children[0].textContent = s.nom;
    tr.children[1].textContent = { lille: 'Lille', paris: 'Paris', lyon: 'Lyon' }[s.ville];
    tbody.appendChild(tr);
  });
  $('nb-sal').textContent = `${k.liste.length} salarié(s) · ${k.nm} mois`;
}
function renderCesu(k) {
  const tbody = $('tbl-cesu');
  tbody.innerHTML = '';
  const monthView = adm.month != null;
  $('cesu-caption').textContent = monthView ? `Mois de ${moisLong[adm.month]}` : `Période : ${k.nm} mois`;
  let totalI = 0;
  k.liste.forEach(s => {
    const h = s.heures * k.share;
    const interv = Math.round(h / 2.6);
    totalI += interv;
    const declaree = monthView ? (adm.month < 11 && s.cesu === 'À jour') : s.cesu === 'À jour';
    const tr = document.createElement('tr');
    tr.innerHTML = `<td style="font-weight:600;"></td><td class="num" style="text-align:right;">${fmt0(interv)}</td><td class="num" style="text-align:right;">${fmt0(h)} h</td><td><span class="pill ${declaree ? 'pill-ok' : 'pill-wait'}"></span></td>`;
    tr.children[0].textContent = s.nom;
    tr.querySelector('.pill').textContent = declaree ? 'Exemple : déclarée' : (monthView && adm.month === 11 ? 'À déclarer avant le 5 nov.' : 'À déclarer');
    tbody.appendChild(tr);
  });
  const tot = document.createElement('tr');
  tot.innerHTML = `<td style="font-weight:700;">Total</td><td class="num" style="text-align:right; font-weight:700;">${fmt0(totalI)}</td><td class="num" style="text-align:right; font-weight:700;">${fmt0(k.heures)} h</td><td></td>`;
  tbody.appendChild(tot);
}
function renderAdminClients(kArg) {
  const tbody = $('tbl-clients');
  if (!tbody) return;
  const k = kArg || admCalc();
  tbody.innerHTML = '';
  const liste = DB.clients.filter(c => adm.ville === 'national' || c.ville === adm.ville);
  liste.forEach(c => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td style="font-weight:600;"></td><td></td><td></td><td class="num" style="text-align:right;">${fmt0(c.heuresMois * k.nm)} h</td><td><span class="pill pill-ok"></span></td><td style="text-align:right;"><button class="btn btn-line btn-sm">Ouvrir le dossier</button></td>`;
    tr.children[0].textContent = c.nom;
    tr.children[1].textContent = { lille: 'Lille', paris: 'Paris', lyon: 'Lyon' }[c.ville];
    tr.children[2].textContent = c.intervenant;
    tr.querySelector('.pill').textContent = c.statut;
    tr.querySelector('button').addEventListener('click', () => openDossier(c.id));
    tbody.appendChild(tr);
  });
  if (!liste.length) tbody.innerHTML = '<tr><td colspan="6" class="muted" style="padding:12px 0;">Aucun client dans cette ville.</td></tr>';
}

/* Dossier client côté admin */
function openDossier(cid) {
  const c = DB.clients.find(x => x.id === cid);
  $('dm-title').textContent = c.nom;
  const nbMsg = DB.messages.filter(m => m.clientId === cid).length;
  $('dm-body').innerHTML = dossierBlocks(c) + `<div><small>Messages reçus de l'intervenante</small><p>${nbMsg} message(s)</p></div>`;
  const fac = DB.factures[cid] || [{ p: 'Octobre 2026', h: c.heuresMois, st: 'À régler' }];
  $('dm-factures').innerHTML = fac.map(f => `<div class="row"><div><b>${f.p}</b><small>${f.h} h · ${fmt2(f.h * 26.38 / 2)} € TTC à charge</small></div><span class="pill ${f.st === 'Payée' ? 'pill-ok' : 'pill-wait'}">${f.st}</span></div>`).join('');
  $('dossier-modal').hidden = false;
  $('dossier-modal').querySelector('.modal-close').focus();
}
function closeDossier() { $('dossier-modal').hidden = true; }
document.querySelectorAll('[data-close-dossier]').forEach(el => el.addEventListener('click', closeDossier));
function closeModals() { closeDossier(); closeSupport(); }

/* Graphiques */
function chargerCharts() {
  if (window.Chart) { ensureCharts(); return; }
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
  s.integrity = 'sha384-9nhczxUqK87bcKHh20fSQcTGD4qq5GhayNYSYWqwBkINBhOfQLg/P5HG5lF1urn4';
  s.crossOrigin = 'anonymous';
  s.onload = ensureCharts;
  document.head.appendChild(s);
}
function ensureCharts() {
  if (chCA) return;
  chCA = new Chart($('chart-ca'), {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, color: '#44524B' } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#5C6E66' } },
        y: { beginAtZero: true, grid: { color: '#E6EDE4' }, ticks: { color: '#5C6E66', callback: v => fmt0(v / 1000) + ' k€' } }
      },
      elements: { line: { tension: .35, borderWidth: 3 } }
    }
  });
  chPart = new Chart($('chart-part'), {
    type: 'doughnut',
    data: { labels: [], datasets: [{ data: [], backgroundColor: ['#052E25', '#0E4A3C', '#1C6453', '#3E8A74', '#7FB4A1', '#B9791B', '#E0B565'], borderWidth: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '62%',
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, color: '#44524B' } } }
    }
  });
  updateCharts(admCalc());
}
function updateCharts(k) {
  if (!chCA) return;
  const idx = adm.month != null ? caBase.map((_, i) => i) : caBase.map((_, i) => i).slice(-adm.n);
  const data = idx.map(i => caBase[i] * k.ratio);
  const radius = idx.map(i => (adm.month != null ? (i === adm.month ? 7 : 2) : 3));
  chCA.data.labels = idx.map(i => mois[i]);
  chCA.data.datasets = [
    { label: 'CA transité (€)', data, borderColor: '#B9791B', backgroundColor: 'rgba(185,121,27,.12)', fill: true, pointRadius: radius },
    { label: 'Marge FOSTA (€)', data: data.map(v => v * 7.25 / 25), borderColor: '#0E4A3C', backgroundColor: 'rgba(14,74,60,.10)', fill: true, pointRadius: radius }
  ];
  chCA.update();
  const palette = ['#052E25', '#0E4A3C', '#1C6453', '#3E8A74', '#7FB4A1', '#B9791B', '#E0B565'];
  chPart.data.labels = k.liste.map(s => s.nom);
  chPart.data.datasets[0].data = k.liste.map(s => s.heures * k.share);
  chPart.data.datasets[0].backgroundColor = palette.slice(0, k.liste.length);
  chPart.update();
}

/* Sélecteurs de période */
document.querySelectorAll('[data-period]').forEach(b => b.addEventListener('click', () => {
  adm.n = Number(b.dataset.period);
  adm.month = null;
  $('f-mois').value = '';
  document.querySelectorAll('[data-period]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  renderAdmin();
}));
function buildMonthSelect() {
  $('f-mois').innerHTML = '<option value="">Choisir un mois…</option>' + moisLong.map((m, i) => `<option value="${i}">${m}</option>`).join('');
}
$('f-mois').addEventListener('change', e => {
  adm.month = e.target.value === '' ? null : Number(e.target.value);
  if (adm.month != null) document.querySelectorAll('[data-period]').forEach(x => x.setAttribute('aria-pressed', 'false'));
  else document.querySelectorAll('[data-period]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.period) === adm.n)));
  renderAdmin();
});
$('f-ville').addEventListener('change', e => { adm.ville = e.target.value; renderAdmin(); });

/* ===================== INITIALISATION ===================== */
buildMonthSelect();
setAuxTab('dashboard');
setFamTab('contrat');
fam.plan = planDefaut();
$('aux-date').value = TODAY;
renderAuxClients();
renderAuxHistory();
renderDossierAux();
renderNotifs();
renderPool();
renderDay();
renderPay();
renderGantt();
renderPlanTable();
updateContrat();
renderFactures();
