/* Espaces Famille, Auxiliaire et Admin : données réelles, protégées en base par la RLS.
   Tout texte venu de la base est posé avec textContent (jamais en HTML). */
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const CRENEAUX = ['Matin', 'Midi', 'Soir'];
const SEMAINES_PAR_MOIS = 52 / 12;
const TTC_H = 2638; // centimes TTC par heure
const MAJ = { samedi: 10, dimanche: 25, ferie: 25, mai: 100 }; // en %, le taux le plus haut s'applique
const STATUTS = {
  brouillon: ['Brouillon', 'wait'], envoyee: ['Envoyée, en cours d’étude', 'wait'], acceptee: ['Acceptée', 'ok'], refusee: ['Non retenue', 'non'],
  en_attente: ['En cours d’étude', 'wait'], validee: ['Validée', 'ok'],
  prevue: ['Prévue', 'wait'], en_cours: ['En cours', 'ok'], terminee: ['Terminée', 'ok'], annulee: ['Annulée', 'non'],
};
const eur = (cents) => fmt2(cents / 100) + ' €';
const nbH = (h) => h.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' h';
const jourHeure = (d) => new Date(d).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const heure = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const duree = (a, b) => Math.max(0, (new Date(b) - new Date(a)) / 3600000);

function el(tag, props, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...enfants.filter((x) => x != null));
  return n;
}
const pastille = (s) => el('span', { class: 'pill pill-' + (STATUTS[s] || ['', 'wait'])[1] }, (STATUTS[s] || [s])[0]);
const vide = (t) => el('p', { class: 'muted vide' }, t);
function posePastille(id, s) { const p = pastille(s); p.id = id; $(id).replaceWith(p); }
/* Bouton désactivé pendant l'action ; l'erreur est toujours montrée. */
async function agir(btn, fn) {
  btn.disabled = true;
  try { await fn(); } catch (x) { toast(x.message); } finally { btn.disabled = false; }
}
function erreurListe(boite, x) { boite.replaceChildren(vide('Chargement impossible. ' + x.message)); }

/* ---------- Onglets ---------- */
function ouvrirOnglet(espace, nom) {
  document.querySelectorAll(`[data-onglet^="${espace}:"]`).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.onglet === `${espace}:${nom}`)));
  document.querySelectorAll(`[data-panneau^="${espace}:"]`).forEach((p) => { p.hidden = p.dataset.panneau !== `${espace}:${nom}`; });
}
document.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
  const [espace, nom] = b.dataset.onglet.split(':');
  ouvrirOnglet(espace, nom);
  charger(espace);
}));

/* ---------- Tarif et jours fériés ---------- */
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
function tauxJour(date) {
  const d = new Date(date), j = d.getDay();
  const semaine = j === 6 ? MAJ.samedi : j === 0 ? MAJ.dimanche : 0;
  if (d.getMonth() === 4 && d.getDate() === 1) return MAJ.mai;
  return joursFeries(d.getFullYear()).some((f) => f.toDateString() === d.toDateString()) ? Math.max(semaine, MAJ.ferie) : semaine;
}
function estimer(plan, apa, autre) {
  const totaux = plan.map((j) => CRENEAUX.reduce((s, c) => s + Number(j[c] || 0), 0));
  const hMois = sum(totaux) * SEMAINES_PAR_MOIS;
  const taux = (i) => (i === 5 ? MAJ.samedi : i === 6 ? MAJ.dimanche : 0);
  const an = new Date().getFullYear() + 1;
  const feries = sum(joursFeries(an).map((d) => { const i = (d.getDay() + 6) % 7; return totaux[i] * (tauxJour(d) - taux(i)) / 100; })) / 12;
  const pondere = sum(totaux.map((h, i) => h * (1 + taux(i) / 100))) * SEMAINES_PAR_MOIS + feries;
  const ttc = Math.round(pondere * TTC_H), net = ttc - Math.round(ttc / 2);
  const aides = Math.min(Math.round((apa + autre) * 100), net);
  return { totaux, hMois, ttc, maj: Math.round((pondere - hMois) * TTC_H), ci: ttc - net, aides, reste: net - aides };
}

/* ---------- Famille ---------- */
let plan = JOURS.map(() => ({ Matin: 0, Midi: 0, Soir: 0 }));
function dessinerPlan() {
  $('plan-corps').replaceChildren(...JOURS.map((nom, i) => el('tr', { class: i > 4 ? 'we' : '' },
    el('th', { scope: 'row' }, nom),
    ...CRENEAUX.map((c) => el('td', {}, el('input', {
      class: 'input hrs', type: 'number', min: 0, max: 8, step: 0.5, value: plan[i][c] || '', placeholder: '0', 'aria-label': `${nom} ${c.toLowerCase()}, en heures`,
      onchange: (e) => { plan[i][c] = Math.min(8, Math.max(0, Math.round((Number(e.target.value) || 0) * 2) / 2)); e.target.value = plan[i][c] || ''; majEstimation(); },
    }))),
    el('td', { class: 'num', id: 'plan-t' + i }, '0 h'))));
  majEstimation();
}
function majEstimation() {
  const r = estimer(plan, Number($('b-apa').value) || 0, Number($('b-autre').value) || 0);
  r.totaux.forEach((h, i) => { $('plan-t' + i).textContent = nbH(h); });
  $('e-h').textContent = nbH(r.hMois); $('e-maj').textContent = '+ ' + eur(r.maj); $('e-ttc').textContent = eur(r.ttc);
  $('e-ci').textContent = '− ' + eur(r.ci); $('e-aides').textContent = '− ' + eur(r.aides); $('e-reste').textContent = eur(r.reste);
}
['b-apa', 'b-autre'].forEach((id) => $(id).addEventListener('input', majEstimation));
$('plan-copier').addEventListener('click', () => { plan = plan.map(() => ({ ...plan[0] })); dessinerPlan(); });
async function enregistrerDemande(statut) {
  const d = { prenom: $('b-prenom').value.trim(), ville: $('b-ville').value.trim(), adresse: $('b-adresse').value.trim(), plan, statut,
    apa: Math.max(0, Number($('b-apa').value) || 0), autre: Math.max(0, Number($('b-autre').value) || 0) };
  if (!d.prenom || !d.ville || !d.adresse) throw new Error('Indiquez le prénom, la ville et l’adresse.');
  if (statut === 'envoyee' && !estimer(plan, 0, 0).hMois) throw new Error('Indiquez au moins un créneau dans la semaine.');
  await FostaCompte.ecrireLigne('demandes', d);
  posePastille('b-statut', statut);
  toast(statut === 'envoyee' ? 'Demande envoyée. Nous vous répondons dans vos messages.' : 'Brouillon enregistré.');
}
$('b-brouillon').addEventListener('click', (e) => agir(e.currentTarget, () => enregistrerDemande('brouillon')));
$('b-form').addEventListener('submit', (e) => { e.preventDefault(); agir($('b-envoyer'), () => enregistrerDemande('envoyee')); });

async function chargerFamille() {
  const d = await FostaCompte.lireLigne('demandes');
  if (d) {
    $('b-prenom').value = d.prenom; $('b-ville').value = d.ville; $('b-adresse').value = d.adresse;
    $('b-apa').value = Number(d.apa) || ''; $('b-autre').value = Number(d.autre) || '';
    plan = JOURS.map((_, i) => Object.fromEntries(CRENEAUX.map((c) => [c, Math.min(8, Math.max(0, Number((d.plan[i] || {})[c]) || 0))])));
    posePastille('b-statut', d.statut);
  }
  dessinerPlan();
}
const debutMois = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString(); };
const lireInterventions = (cle) => FostaCompte.lister('interventions', `select=*&${cle}=eq.${FostaCompte.utilisateur().id}&debut=gte.${encodeURIComponent(debutMois())}&order=debut.asc&limit=200`);
const pointage = (i) => (i.debut_reel ? `Pointé : ${heure(i.debut_reel)}${i.fin_reel ? ' à ' + heure(i.fin_reel) : ', en cours'}` : null);
async function chargerPassages() {
  const boite = $('f-passages');
  try {
    const liste = await lireInterventions('famille_id');
    boite.replaceChildren(...(liste.length ? liste.map((i) => el('div', { class: 'row' },
      el('div', {}, el('b', {}, `${jourHeure(i.debut)} à ${heure(i.fin)}`), el('small', {}, [i.aux_prenom && 'Avec ' + i.aux_prenom, pointage(i)].filter(Boolean).join(' · '))),
      pastille(i.statut))) : [vide('Aucun passage ce mois-ci. Ils apparaîtront ici une fois votre demande acceptée et planifiée.')]));
    const faits = liste.filter((i) => i.statut === 'terminee');
    const h = sum(faits.map((i) => duree(i.debut_reel, i.fin_reel)));
    const ttc = Math.round(sum(faits.map((i) => duree(i.debut_reel, i.fin_reel) * TTC_H * (1 + tauxJour(i.debut_reel) / 100))));
    $('f-h').textContent = nbH(h); $('f-ttc').textContent = eur(ttc); $('f-net').textContent = eur(ttc - Math.round(ttc / 2));
  } catch (x) { erreurListe(boite, x); }
}

/* ---------- Auxiliaire ---------- */
const CHAMPS_C = { 'c-prenom': 'prenom', 'c-ville': 'ville', 'c-diplome': 'diplome', 'c-exp': 'experience', 'c-dispo': 'disponibilites' };
async function chargerCandidature() {
  const c = await FostaCompte.lireLigne('candidatures');
  if (!c) return;
  for (const [id, k] of Object.entries(CHAMPS_C)) $(id).value = c[k];
  posePastille('c-statut', c.statut);
}
$('c-form').addEventListener('submit', (e) => {
  e.preventDefault();
  agir($('c-envoyer'), async () => {
    const c = Object.fromEntries(Object.entries(CHAMPS_C).map(([id, k]) => [k, $(id).value.trim()]));
    if (!c.prenom || !c.ville) throw new Error('Indiquez votre prénom et votre ville.');
    await FostaCompte.ecrireLigne('candidatures', c);
    posePastille('c-statut', 'en_attente');
    toast('Candidature envoyée. Nous vous répondons dans vos messages.');
  });
});
async function chargerMissions() {
  const boite = $('a-missions');
  try {
    const liste = await lireInterventions('aux_id');
    boite.replaceChildren(...(liste.length ? liste.map((i) => {
      const actif = i.statut === 'prevue' || i.statut === 'en_cours';
      return el('div', { class: 'row' },
        el('div', {}, el('b', {}, `${jourHeure(i.debut)} à ${heure(i.fin)}`), el('small', {}, [`Chez ${i.famille_prenom}, ${i.adresse}`, pointage(i)].filter(Boolean).join(' · '))),
        el('div', { class: 'actions' }, pastille(i.statut), actif ? el('button', {
          class: 'btn btn-forest btn-sm', type: 'button',
          onclick: (e) => agir(e.currentTarget, async () => {
            const s = await FostaCompte.rpc('pointer', { p_id: i.id });
            toast(s === 'en_cours' ? 'Début pointé.' : 'Fin pointée.');
            await chargerMissions();
          }),
        }, i.statut === 'prevue' ? 'Pointer le début' : 'Pointer la fin') : null));
    }) : [vide('Aucune intervention ce mois-ci. Elles apparaîtront ici une fois votre candidature validée.')]));
    const faits = liste.filter((i) => i.statut === 'terminee');
    $('a-h').textContent = nbH(sum(faits.map((i) => duree(i.debut_reel, i.fin_reel))));
    $('a-nb').textContent = faits.length;
    $('a-avenir').textContent = liste.filter((i) => i.statut === 'prevue' && new Date(i.fin) > new Date()).length;
  } catch (x) { erreurListe(boite, x); }
}

/* ---------- Messages : un fil par compte, avec l'équipe FOSTA ---------- */
async function afficherFil(boite, compte, moiFosta) {
  try {
    const liste = await FostaCompte.lister('messages', `select=*&compte_id=eq.${compte}&order=cree_le.desc&limit=200`);
    boite.replaceChildren(...(liste.length ? liste.reverse().map((m) => el('div', { class: 'bulle' + (m.de_fosta === moiFosta ? ' moi' : '') },
      el('p', {}, m.texte), el('small', {}, `${m.de_fosta ? 'FOSTA' : moiFosta ? 'Utilisateur' : 'Vous'} · ${jourHeure(m.cree_le)}`))) : [vide('Aucun message pour le moment.')]));
    boite.scrollTop = boite.scrollHeight;
  } catch (x) { erreurListe(boite, x); }
}
document.querySelectorAll('[data-fil]').forEach((f) => f.addEventListener('submit', (e) => {
  e.preventDefault();
  const champ = f.querySelector('textarea'), admin = f.dataset.fil === 'admin';
  agir(f.querySelector('button'), async () => {
    const texte = champ.value.trim(), compte = admin ? $('m-compte').value : FostaCompte.utilisateur().id;
    if (!texte || !compte) throw new Error('Écrivez un message.');
    await FostaCompte.inserer('messages', { compte_id: compte, de_fosta: admin, texte });
    champ.value = '';
    await afficherFil($(admin ? 'm-fil' : f.dataset.fil + '-fil'), compte, admin);
  });
}));

/* ---------- Mon compte ---------- */
document.querySelectorAll('[data-export]').forEach((b) => b.addEventListener('click', () => agir(b, async () => {
  const u = FostaCompte.utilisateur(), t = {};
  for (const [nom, cle] of [['profils', 'user_id'], ['demandes', 'user_id'], ['candidatures', 'user_id'], ['messages', 'compte_id']]) t[nom] = await FostaCompte.lister(nom, `select=*&${cle}=eq.${u.id}`);
  t.interventions = await FostaCompte.lister('interventions', `select=*&or=(famille_id.eq.${u.id},aux_id.eq.${u.id})`);
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ email: u.email, ...t }, null, 2)], { type: 'application/json' })), download: 'mes-donnees-fosta.json' });
  a.click(); URL.revokeObjectURL(a.href);
})));
document.querySelectorAll('[data-supprimer]').forEach((b) => b.addEventListener('click', () => { $('sup-mot').value = ''; $('sup-boite').showModal(); }));
$('sup-annuler').addEventListener('click', () => $('sup-boite').close());
$('sup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  agir($('sup-ok'), async () => {
    if ($('sup-mot').value.trim().toUpperCase() !== 'SUPPRIMER') throw new Error('Tapez SUPPRIMER pour confirmer.');
    await FostaCompte.rpc('supprimer_mon_compte', {});
    $('sup-boite').close();
    await FostaCompte.deconnecter();
    location.replace('/');
  });
});

/* ---------- Admin ---------- */
const boutonStatut = (table, id, statut, texte, cls) => el('button', {
  class: 'btn btn-sm ' + cls, type: 'button',
  onclick: (e) => agir(e.currentTarget, async () => { await FostaCompte.modifier(table, `user_id=eq.${id}`, { statut }); await chargerAdmin(); }),
}, texte);
/* Refus : le motif est obligatoire et arrive dans la messagerie de la personne. */
const boutonRefus = (table, id) => {
  const bouton = el('button', { class: 'btn btn-sm btn-line', type: 'button', onclick: () => { bouton.hidden = true; form.hidden = false; champ.focus(); } }, 'Refuser');
  const champ = el('textarea', { rows: 3, maxlength: 800, 'aria-label': 'Motif du refus, envoyé à la personne', placeholder: 'Motif du refus, envoyé à la personne' });
  const form = el('div', { hidden: true }, champ, el('div', { class: 'actions' },
    el('button', { class: 'btn btn-sm btn-line', type: 'button', onclick: () => { form.hidden = true; bouton.hidden = false; } }, 'Revenir'),
    el('button', { class: 'btn btn-sm btn-forest', type: 'button', onclick: (e) => {
      const motif = champ.value.trim();
      if (motif.length < 10) { champ.focus(); return champ.setCustomValidity('Écrivez au moins 10 caractères.'), champ.reportValidity(), champ.setCustomValidity(''); }
      agir(e.currentTarget, async () => {
        await FostaCompte.inserer('messages', { compte_id: id, de_fosta: true, texte: `Votre dossier n'est pas accepté. Motif : ${motif} Vous pouvez répondre ici.` });
        await FostaCompte.modifier(table, `user_id=eq.${id}`, { statut: 'refusee' });
        await chargerAdmin();
      });
    } }, 'Confirmer le refus')));
  return el('div', {}, bouton, form);
};
const resumePlan = (p) => p.map((j, i) => [JOURS[i], CRENEAUX.filter((c) => Number(j[c])).map((c) => `${c.toLowerCase()} ${nbH(Number(j[c]))}`).join(', ')]).filter((x) => x[1]).map((x) => x.join(' : ')).join(' · ');
const dossier = (titre, statut, lignes, boutons) => el('div', { class: 'dossier' },
  el('div', { class: 'head-row' }, el('b', {}, titre), pastille(statut)), ...lignes.filter(Boolean).map((t) => el('p', { class: 'muted' }, t)), el('div', { class: 'actions' }, ...boutons));
const remplir = (sel, options, rien) => { const avant = sel.value; sel.replaceChildren(...(options.length ? options.map(([v, t]) => el('option', { value: v }, t)) : [el('option', { value: '' }, rien)])); if (options.some(([v]) => v === avant)) sel.value = avant; };

async function chargerAdmin() {
  try {
    const [dem, can, int, pro] = await Promise.all([
      FostaCompte.lister('demandes', 'select=*&statut=neq.brouillon&order=maj_le.desc&limit=200'),
      FostaCompte.lister('candidatures', 'select=*&order=maj_le.desc&limit=200'),
      FostaCompte.lister('interventions', `select=*&debut=gte.${encodeURIComponent(debutMois())}&order=debut.asc&limit=500`),
      FostaCompte.lister('profils', 'select=user_id,prenom,espace&limit=1000'),
    ]);
    $('k-dem').textContent = dem.filter((d) => d.statut === 'envoyee').length;
    $('k-can').textContent = can.filter((c) => c.statut === 'en_attente').length;
    $('k-int').textContent = int.filter((i) => i.statut === 'prevue' || i.statut === 'en_cours').length;
    $('k-h').textContent = nbH(sum(int.filter((i) => i.statut === 'terminee').map((i) => duree(i.debut_reel, i.fin_reel))));
    $('ad-dem').replaceChildren(...(dem.length ? dem.map((d) => dossier(`${d.prenom} · ${d.ville}`, d.statut,
      [d.adresse, resumePlan(d.plan), `Reste à charge estimé : ${eur(estimer(d.plan, Number(d.apa), Number(d.autre)).reste)} par mois`],
      [d.statut !== 'acceptee' && boutonStatut('demandes', d.user_id, 'acceptee', 'Accepter', 'btn-forest'), d.statut !== 'refusee' && boutonRefus('demandes', d.user_id)].filter(Boolean))) : [vide('Aucune demande reçue.')]));
    $('ad-can').replaceChildren(...(can.length ? can.map((c) => dossier(`${c.prenom} · ${c.ville}`, c.statut,
      [c.diplome && 'Diplôme : ' + c.diplome, c.experience && 'Expérience : ' + c.experience, c.disponibilites && 'Disponibilités : ' + c.disponibilites],
      [c.statut !== 'validee' && boutonStatut('candidatures', c.user_id, 'validee', 'Valider', 'btn-forest'), c.statut !== 'refusee' && boutonRefus('candidatures', c.user_id)].filter(Boolean))) : [vide('Aucune candidature reçue.')]));
    remplir($('i-fam'), dem.filter((d) => d.statut === 'acceptee').map((d) => [d.user_id, `${d.prenom} · ${d.ville}`]), 'Aucune demande acceptée');
    remplir($('i-aux'), can.filter((c) => c.statut === 'validee').map((c) => [c.user_id, `${c.prenom} · ${c.ville}`]), 'Aucune candidature validée');
    $('ad-int').replaceChildren(...(int.length ? int.map((i) => el('div', { class: 'row' },
      el('div', {}, el('b', {}, `${jourHeure(i.debut)} à ${heure(i.fin)}`), el('small', {}, [`${i.aux_prenom || 'Compte supprimé'} chez ${i.famille_prenom}`, pointage(i)].filter(Boolean).join(' · '))),
      el('div', { class: 'actions' }, pastille(i.statut), i.statut === 'prevue' ? el('button', {
        class: 'btn btn-line btn-sm', type: 'button', onclick: (e) => agir(e.currentTarget, async () => { await FostaCompte.rpc('annuler_intervention', { p_id: i.id }); await chargerAdmin(); }),
      }, 'Annuler') : null))) : [vide('Aucune intervention ce mois-ci.')]));
    const noms = new Map([...can, ...dem].map((x) => [x.user_id, x.prenom]));
    remplir($('m-compte'), pro.filter((p) => p.espace !== 'admin').map((p) => [p.user_id, `${noms.get(p.user_id) || p.prenom || 'Sans prénom'} · ${p.espace} · ${p.user_id.slice(0, 4)}`]), 'Aucun compte');
  } catch (x) { ['ad-dem', 'ad-can', 'ad-int'].forEach((id) => erreurListe($(id), x)); }
}
const filAdmin = () => ($('m-compte').value ? afficherFil($('m-fil'), $('m-compte').value, true) : $('m-fil').replaceChildren(vide('Aucun compte.')));
$('m-compte').addEventListener('change', filAdmin);
$('i-form').addEventListener('submit', (e) => {
  e.preventDefault();
  agir($('i-ok'), async () => {
    const debut = new Date($('i-debut').value), h = Number($('i-duree').value);
    if (!$('i-fam').value || !$('i-aux').value) throw new Error('Il faut une demande acceptée et une candidature validée.');
    if (Number.isNaN(debut.getTime()) || !(h > 0 && h <= 12)) throw new Error('Indiquez une date et une durée de 12 h au plus.');
    if (debut < new Date()) throw new Error('Choisissez une date à venir.');
    await FostaCompte.inserer('interventions', { famille_id: $('i-fam').value, aux_id: $('i-aux').value, debut: debut.toISOString(), fin: new Date(debut.getTime() + h * 3600000).toISOString() });
    toast('Intervention planifiée.');
    await chargerAdmin();
  });
});

/* ---------- Chargement d'un espace ---------- */
const ouvert = (p) => !document.querySelector(`[data-panneau="${p}"]`).hidden;
const formulaires = new Set(); // un formulaire n'est lu qu'une fois : changer d'onglet n'efface pas la saisie
async function uneFois(cle, fn) {
  if (formulaires.has(cle)) return;
  try { await fn(); formulaires.add(cle); } catch (x) { toast('Chargement impossible. ' + x.message); }
}
async function charger(espace) {
  const u = FostaCompte.utilisateur();
  if (!u) return;
  document.querySelectorAll('[data-email]').forEach((n) => { n.textContent = u.email || ''; });
  if (espace === 'famille') {
    await uneFois('famille', chargerFamille);
    if (ouvert('famille:passages')) await chargerPassages();
    if (ouvert('famille:messages')) await afficherFil($('famille-fil'), u.id, false);
  } else if (espace === 'auxiliaire') {
    await uneFois('auxiliaire', chargerCandidature);
    if (ouvert('auxiliaire:missions')) await chargerMissions();
    if (ouvert('auxiliaire:messages')) await afficherFil($('auxiliaire-fil'), u.id, false);
  } else if (espace === 'admin') {
    await chargerAdmin();
    if (ouvert('admin:messages')) await filAdmin();
  }
}
dessinerPlan();
