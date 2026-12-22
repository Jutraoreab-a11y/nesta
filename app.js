const $ = (id) => document.getElementById(id);
const fmt0 = (n) => Math.round(n).toLocaleString('fr-FR');
const fmt2 = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sum = (a) => a.reduce((s, v) => s + v, 0);

let toastT;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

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
  charger(key);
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
  document.querySelectorAll('header [data-auth]').forEach(b => b.classList.toggle('hidden-el', on));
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
  location.replace('/'); // page neuve : rien du compte précédent ne reste à l'écran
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
  if (session) { enterSpace(currentSpace || pickSpace); return; }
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
  rgpd: ['Mentions RGPD', ['Données collectées : adresse e-mail, prénom et espace choisi ; pour une famille, prénom, ville, adresse de la personne accompagnée, créneaux et aides attendues ; pour un auxiliaire, ville, diplôme, expérience et disponibilités ; et les passages, pointages et messages échangés avec nous.', 'Elles servent à étudier votre demande ou votre candidature, à organiser les passages et à vous répondre. Seuls vous et l’équipe FOSTA y avez accès. L’auxiliaire prévu voit le prénom et l’adresse du passage ; la famille voit le prénom de l’auxiliaire.', 'Nous ne demandons aucune donnée de santé : n’en indiquez pas.', 'Depuis « Mon compte », vous pouvez télécharger vos données ou supprimer votre compte. Vous disposez aussi d’un droit de rectification, d’opposition et de limitation, et vous pouvez saisir la CNIL (cnil.fr).']],
  confidentialite: ['Politique de confidentialité', ['Votre compte est conservé tant que vous l’utilisez. Sa suppression efface votre profil, vos demandes et vos messages ; des copies de sauvegarde peuvent subsister pendant une durée limitée. Le mot de passe est stocké sous forme chiffrée irréversible : nous ne pouvons pas le lire.', 'Nous ne vendons aucune donnée et n’utilisons aucun outil publicitaire ni de mesure d’audience.', 'Si vous choisissez « Continuer avec Google », Google nous transmet votre e-mail et votre nom. Les polices sont chargées depuis Google Fonts, qui reçoit votre adresse IP.']],
  cgu: ['Conditions générales d’utilisation', ['FOSTA est en préparation. Le compte est gratuit. Envoyer une demande ou une candidature n’engage ni vous ni FOSTA : aucun contrat et aucun prélèvement ne sont conclus sur ce site.', 'Gardez votre mot de passe pour vous. Si vous décrivez le besoin d’un proche, faites-le avec son accord. Les tarifs et estimations sont indicatifs.', 'Les conditions générales de vente seront publiées avant toute vente.', 'FOSTA n’est pas un service d’urgence : appelez le 15 ou le 112.']],
  cookies: ['Gestion des cookies', ['FOSTA n’utilise aucun cookie de suivi. Seule votre session de connexion est gardée dans votre navigateur. Elle est nécessaire au service, donc sans demande de consentement, et disparaît quand vous vous déconnectez.']],
  confiance: ['Agrément et déclaration', ['Les informations d’agrément et de déclaration des services à la personne seront publiées ici une fois obtenues. Aucune intervention n’est proposée avant.']],
  app: ['Application mobile', ['L’application mobile n’est pas encore disponible.']],
  contact: ['Nous contacter', ['Connectez-vous puis ouvrez l’onglet « Messages » de votre espace : l’équipe vous y répond.', 'L’adresse de contact sera publiée à l’ouverture du service.']],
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
  if (e.key === 'Escape') { setDropdown(false); }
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
