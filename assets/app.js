// Mes Proches sur le web (étape 4, O17) : rejoindre un groupe, le voir, découvrir son Secret Santa, voir des envies.
// Seule la clé publique est ici : ce que chacun peut lire est décidé par le serveur, ligne par ligne.
// Pas d'inscription : un compte discret est créé dans ce navigateur (gardez la page pour retrouver le groupe).
(function () {
  "use strict";
  var URL_SB = "https://xkmajbnxjqtljuxilamv.supabase.co";
  // Où mène « Télécharger » : la bêta (liste d'attente) tant que l'app n'est pas sur l'App Store
  var LIEN_APP = "/#liste-attente";
  var CLE = "sb_publishable_teDTd-7udGcPVmTcItmJ6g_5Im3VTQj";
  var sb = window.supabase.createClient(URL_SB, CLE, { auth: { persistSession: true, autoRefreshToken: true } });
  var MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  var JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function vide(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function initiales(nom) { return (nom || "?").split(/\s+/).slice(0, 2).map(function (m) { return m.charAt(0); }).join("").toUpperCase(); }
  function jour(iso) { var p = (iso || "").split("-").map(Number); return p.length === 3 ? new Date(p[0], p[1] - 1, p[2]) : null; }
  function dateLongue(d) { return d ? JOURS[d.getDay()] + " " + (d.getDate() === 1 ? "1er" : d.getDate()) + " " + MOIS[d.getMonth()] : ""; }
  function jMoins(d) { if (!d) return ""; var t = new Date(); t.setHours(0,0,0,0); var n = Math.round((d - t) / 864e5); return n <= 0 ? "aujourd'hui" : "J-" + n; }
  function parametre(nom) { return new URLSearchParams(location.hash.slice(1)).get(nom); }

  async function session() {
    var s = (await sb.auth.getSession()).data.session;
    if (s) return s.user;
    var r = await sb.auth.signInAnonymously();
    if (r.error) throw r.error;
    return r.data.user;
  }

  async function monProfil(uid) {
    var r = await sb.from("profiles").select("first_name,last_name").eq("id", uid).single();
    return r.data || { first_name: "", last_name: "" };
  }

  // Groupes connus de ce navigateur (pour « Mes groupes »)
  function memoriser(gid) {
    try { var l = JSON.parse(localStorage.getItem("mp.groupes") || "[]"); if (l.indexOf(gid) < 0) l.push(gid); localStorage.setItem("mp.groupes", JSON.stringify(l)); } catch (e) {}
  }

  // ───────────────────────── Rejoindre par lien ─────────────────────────
  async function rejoindre() {
    var token = parametre("t");
    var zone = $("app");
    if (!token || !/^[0-9a-f]{18}$/.test(token)) { return pasValable(zone); }
    var uid;
    try { uid = await session(); uid = uid.id; } catch (e) { return panne(zone); }
    var apercu = (await sb.rpc("invite_preview", { p_token: token })).data;
    if (!apercu || !apercu.length) return pasValable(zone);
    var g = apercu[0];

    // Déjà membre : droit au groupe ; demande envoyée : l'attente
    if (g.my_status === "active") { memoriser(g.group_id); location.href = "/evenements/#g=" + g.group_id; return; }
    if (g.my_status === "pending") return attente(zone, g.group_name);
    if (g.my_status === "removed") return pasOuvert(zone);
    vide(zone);
    var c = el("div", "centre");
    // Photo et description du groupe (9/11/2026, maquette validée) : lues par la fonction « apercu-invitation »,
    // qui vérifie le lien ; sans photo, l'icône de l'app ; sans description, la phrase d'accueil.
    var icone = Object.assign(el("img", "icone"), { src: "/assets/icone.png", alt: "" });
    c.appendChild(icone);
    c.appendChild(el("h1", null, (g.inviter ? g.inviter + " vous invite" : "On vous invite") + " à préparer « " + g.group_name + " »"));
    var accueil = el("p", "sous", "Un événement sans la personne fêtée, pour organiser la surprise ensemble : idées, cadeau, qui s'occupe de quoi.");
    c.appendChild(accueil);
    sb.functions.invoke("apercu-invitation", { body: { token: token } }).then(function (r) {
      var d = r && r.data; if (!d) return;
      if (d.photo) { var im = el("img", "photo-groupe"); im.alt = ""; im.src = d.photo; c.replaceChild(im, icone); }
      if (d.description) { var p = el("p", "description-groupe", d.description); c.replaceChild(p, accueil); }
    }).catch(function () {});
    c.appendChild(el("p", "note", g.members + (g.members > 1 ? " participants · " : " participant · ") + dateLongue(jour(g.event_date)) + " · " + jMoins(jour(g.event_date))));
    zone.appendChild(c);

    var profil = await monProfil(uid);
    var form = el("div");
    form.appendChild(el("p", "titre-section", "Comment vous appelez-vous ?"));
    var champs = [["Prénom", "first_name", profil.first_name], ["Nom", "last_name", profil.last_name]].map(function (f) {
      var b = el("div", "champ"); b.appendChild(el("label", null, f[0]));
      var i = el("input"); i.value = f[2] || ""; i.autocomplete = f[1] === "first_name" ? "given-name" : "family-name"; b.appendChild(i); form.appendChild(b); return i;
    });
    // Numéro facultatif (10/11/2026, maquette rejoindre-numero validée) : seule son empreinte sert, pour être reconnu
    var bTel = el("div", "champ"); bTel.appendChild(el("label", null, "Numéro de portable (facultatif)"));
    var tel = el("input"); tel.type = "tel"; tel.autocomplete = "tel"; tel.inputMode = "tel"; tel.placeholder = "06 12 34 56 78";
    bTel.appendChild(tel); form.appendChild(bTel);
    form.appendChild(el("p", "note", "Ceux qui vous invitent vous reconnaîtront tout de suite dans leurs contacts."));
    form.appendChild(el("p", "note", "Les participants verront votre prénom et votre nom. Votre numéro n'est jamais montré : il sert seulement à vous reconnaître. Pas de mot de passe."));
    var bouton = el("button", "bouton", "Rejoindre l'événement");
    bouton.style.marginTop = "18px";
    var err = el("p", "erreur cache");
    form.appendChild(bouton); form.appendChild(err);
    form.appendChild(el("p", "note centre", "Gardez cette page : elle vous ramène à l'événement, dans ce navigateur."));
    zone.appendChild(form);

    bouton.onclick = async function () {
      var prenom = champs[0].value.trim(), nom = champs[1].value.trim();
      if (!prenom) { err.textContent = "Indiquez au moins votre prénom."; err.classList.remove("cache"); return; }
      bouton.disabled = true; bouton.textContent = "…";
      await sb.from("profiles").update({ first_name: prenom.slice(0, 60), last_name: nom.slice(0, 60) }).eq("id", uid);
      var numero = e164(tel.value);
      if (tel.value.trim() && !numero) { err.textContent = "Ce numéro ne semble pas valable : vérifiez-le, ou laissez le champ vide."; err.classList.remove("cache"); bouton.disabled = false; bouton.textContent = "Rejoindre l'événement"; return; }
      if (numero) await sb.from("profile_private").update({ phone_e164: numero }).eq("profile_id", uid);
      var r = await sb.rpc("join_by_link", { p_token: token });
      if (r.error) {
        err.textContent = /pas ouvert/.test(r.error.message) ? "Cet événement ne vous est pas ouvert." : "Le lien n'est plus valable : demandez-en un nouveau.";
        err.classList.remove("cache"); bouton.disabled = false; bouton.textContent = "Rejoindre l'événement"; return;
      }
      if (r.data === "active") { memoriser(g.group_id); location.href = "/evenements/#g=" + g.group_id; return; }
      prevenir({ event: "join_request", group_id: g.group_id });
      attente(zone, g.group_name);
    };
  }

  // Redressé comme dans l'app (10/11/2026) : « 06 12… », « 6 12… », « +33 6… », « +33 (0)6… », « 0033 6… » → « +33612345678 »
  function e164(brut) {
    var t = (brut || "").trim(), d = t.replace(/[^0-9]/g, "");
    if (t.charAt(0) === "+") {}
    else if (d.indexOf("00") === 0) d = d.slice(2);
    else if (d.length === 10 && d.charAt(0) === "0") d = "33" + d.slice(1);
    else if (d.length === 9 && d.charAt(0) !== "0") d = "33" + d;
    else return null;
    if (d.length === 12 && d.indexOf("330") === 0) d = "33" + d.slice(3);
    var e = "+" + d;
    return /^\+[1-9][0-9]{6,14}$/.test(e) ? e : null;
  }

  function attente(zone, nom) {
    vide(zone);
    var c = el("div", "centre");
    c.appendChild(el("div", "visages")).appendChild(el("div", "ico", "⏳"));
    c.appendChild(el("h1", null, "Demande envoyée"));
    c.appendChild(el("p", "sous", "L'organisateur de « " + nom + " » doit valider votre arrivée. Revenez sur cette page : elle s'ouvrira sur l'événement dès que c'est fait."));
    var b = el("button", "bouton", "Vérifier maintenant"); b.onclick = function () { location.reload(); };
    c.appendChild(b);
    c.appendChild(el("p", "note", "Sur iPhone, l'app Mes Proches vous préviendra (bêta sur invitation)."));
    zone.appendChild(c);
  }

  function pasOuvert(zone) {
    vide(zone);
    zone.appendChild(el("h1", "centre", "Cet événement ne vous est pas ouvert"));
  }

  function pasValable(zone) {
    vide(zone);
    var c = el("div", "centre");
    c.appendChild(el("h1", null, "Ce lien n'est plus valable"));
    c.appendChild(el("p", "sous", "Demandez un nouveau lien à l'organisateur de l'événement."));
    zone.appendChild(c);
  }

  function panne(zone) {
    vide(zone);
    zone.appendChild(el("p", "erreur centre", "Mes Proches ne répond pas pour l'instant. Vérifiez votre connexion et réessayez."));
  }

  // ───────────────────────── Le groupe ─────────────────────────
  async function groupes() {
    var zone = $("app");
    var uid;
    try { uid = (await session()).id; } catch (e) { return panne(zone); }
    var gid = parametre("g");
    if (gid) return groupe(zone, uid, gid);
    var r = await sb.from("groups").select("id,name,emoji,archived_at,photo_path,event:events(title,event_date)");
    // Point « nouveau » (comme l'app) : messages des autres depuis ma dernière visite dans ce navigateur
    var actifs = (r.data || []).filter(function (g) { return !g.archived_at; });
    var lus = luLe(), maintenant = new Date().toISOString(), nonLus = {};
    actifs.forEach(function (g) { if (!lus[g.id]) lus[g.id] = maintenant; });
    try { localStorage.setItem("mp.lu", JSON.stringify(lus)); } catch (e) {}
    if (actifs.length) {
      var depuis = actifs.map(function (g) { return lus[g.id]; }).sort()[0];
      var nv = (await sb.from("messages").select("group_id,created_at").in("group_id", actifs.map(function (g) { return g.id; }))
        .neq("sender_id", uid).is("deleted_at", null).gt("created_at", depuis).limit(1000)).data || [];
      nv.forEach(function (m) { if (m.created_at > lus[m.group_id]) nonLus[m.group_id] = (nonLus[m.group_id] || 0) + 1; });
    }
    vide(zone);
    zone.appendChild(el("h1", null, "Mes événements"));
    var liste = el("div", "liste");
    actifs.forEach(function (g) {
      var a = el("a", "ligne"); a.href = "#g=" + g.id; a.style.color = "inherit"; a.style.textDecoration = "none";
      if (g.photo_path) { var ic = el("img", "ico ico-photo"); ic.alt = ""; photo(g.photo_path).then(function (url) { if (url) ic.src = url; }); a.appendChild(ic); }
      else a.appendChild(el("div", "ico", g.emoji || "🎉"));
      var t = el("div", "grand"); t.appendChild(el("strong", null, g.name));
      t.appendChild(el("small", null, dateLongue(jour(g.event.event_date)) + " · " + jMoins(jour(g.event.event_date)))); a.appendChild(t);
      var n = nonLus[g.id] || 0;
      if (n) a.appendChild(el("span", "nouveaux", n > 1 ? n + " nouveaux" : "1 nouveau"));
      liste.appendChild(a);
    });
    if (!liste.firstChild) zone.appendChild(el("p", "sous", "Aucun événement dans ce navigateur. Ouvrez le lien d'invitation reçu par message."));
    else zone.appendChild(liste);
  }

  function luLe() { try { return JSON.parse(localStorage.getItem("mp.lu") || "{}"); } catch (e) { return {}; } }
  function marquerLu(gid) { var l = luLe(); l[gid] = new Date().toISOString(); try { localStorage.setItem("mp.lu", JSON.stringify(l)); } catch (e) {} }

  async function groupe(zone, uid, gid) {
    memoriser(gid); marquerLu(gid);
    var g = (await sb.from("groups").select("id,name,emoji,photo_path,description,event:events(kind,title,event_date)").eq("id", gid).maybeSingle()).data;
    vide(zone);
    if (!g) { zone.appendChild(el("p", "sous", "Cet événement ne vous est pas (ou plus) ouvert.")); return; }
    var d = jour(g.event.event_date);
    var b = el("div", "bandeau"); b.appendChild(el("span", null, "Recevez le fil en direct"));
    var lienApp = el("a", "lien-rose", "Installer l'app"); lienApp.href = "/#liste-attente"; b.appendChild(lienApp); zone.appendChild(b);
    // Photo et description du groupe (9/11/2026, comme l'app)
    if (g.photo_path) {
      var tete = el("img", "photo-groupe"); tete.alt = "";
      photo(g.photo_path).then(function (url) { if (url) tete.src = url; });
      zone.appendChild(tete);
      zone.appendChild(el("h1", null, g.name));
    } else zone.appendChild(el("h1", null, (g.emoji || "🎉") + " " + g.name));

    var membres = (await sb.from("group_members").select("profile_id,status,role").eq("group_id", gid).eq("status", "active")).data || [];
    var admin = membres.some(function (m) { return m.profile_id === uid && m.role === "admin"; });
    zone.appendChild(el("p", "sous", membres.length + (membres.length > 1 ? " participants · " : " participant · ") + dateLongue(d) + " · " + jMoins(d)));
    if (g.description) zone.appendChild(el("p", "description-groupe", g.description));
    if (admin) {
      var mod = el("a", "lien-modifier", "✎ Modifier l'événement"); mod.href = "#";
      mod.onclick = function (e) { e.preventDefault(); modifierGroupe(zone, uid, gid, g); };
      zone.appendChild(mod);
    }
    var noms = {}; var ids = membres.map(function (m) { return m.profile_id; });
    if (ids.length) ((await sb.from("profiles").select("id,first_name,last_name,avatar_path").in("id", ids)).data || []).forEach(function (p) { noms[p.id] = [p.first_name, p.last_name].filter(Boolean).join(" ") || "Un proche"; AVATARS[p.id] = p.avatar_path || null; });

    // Groupe allégé (9/11/2026, comme l'app) : cadeau, organisation et Secret Santa passent par le « + »
    var todos = (await sb.from("group_todos").select("id,title,created_by,assignee_id,done,created_at").eq("group_id", gid).order("created_at")).data || [];
    var tirage = g.event.kind === "christmas"
      ? (await sb.from("santa_draws").select("id,budget_cents,exchange_date,status").eq("group_id", gid).maybeSingle()).data : null;

    // La todo (9/11/2026, comme l'app) : « Je le prends »
    zone.appendChild(todoListe(zone, uid, gid, todos, noms, admin, g.event.kind));

    // Envies publiées dans le groupe
    var publiees = ((await sb.from("group_wishes").select("wish_id").eq("group_id", gid)).data || []).map(function (x) { return x.wish_id; });
    if (publiees.length) {
      var envies = (await sb.from("wishes").select("id,title,url,price_cents").in("id", publiees)).data || [];
      var resas = (await sb.rpc("wish_takes", { p_wishes: publiees })).data || [];
      zone.appendChild(el("p", "titre-section", "Envies partagées"));
      zone.appendChild(listeEnvies(envies, resas, uid, function () { groupe(zone, uid, gid); }, gid));
    }

    // La discussion
    var filZone = el("div", "fil"); zone.appendChild(filZone);
    await dessinerFil(filZone, uid, gid, noms);
    var saisie = el("form", "saisie");
    var champ = el("textarea"); champ.rows = 1; champ.placeholder = "Message"; champ.maxLength = 4000;
    var envoyer = el("button", "bouton", "Envoyer"); envoyer.type = "submit";
    // Le « + » : Secret Santa (Noël), cadeau, organisation
    var plus = el("button", "plus", "+"); plus.type = "button"; plus.title = "Ajouter au fil";
    var menu = el("div", "menu-plus cache");
    function entree(texte, actif, action) {
      var b = el("button", null, texte); b.type = "button"; b.disabled = !actif;
      b.onclick = async function () { menu.classList.add("cache"); await action(); };
      menu.appendChild(b);
    }
    if (tirage && tirage.status === "drawn") entree("🎅 Découvrir ma personne", true, function () { santa(zone, uid, gid, tirage, g.name); });
    else if (tirage) entree("🎅 Secret Santa · le tirage n'est pas encore fait", false, function () {});
    entree("✅ Ajouter à la todo", true, function () { var c = document.querySelector(".todo-ajout input"); if (c) { c.focus(); c.scrollIntoView({ block: "center" }); } });
    plus.onclick = function () { menu.classList.toggle("cache"); };
    saisie.appendChild(menu); saisie.appendChild(plus);
    saisie.appendChild(champ); saisie.appendChild(envoyer);
    champ.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saisie.requestSubmit(); } };
    saisie.onsubmit = async function (e) {
      e.preventDefault();
      var texte = champ.value.trim(); if (!texte) return;
      champ.value = "";
      await ecrire({ group_id: gid, sender_id: uid, kind: "text", body: texte });
      dessinerFil(filZone, uid, gid, noms);
    };
    zone.appendChild(saisie);
    // Temps réel (9/11/2026) : le fil se relit dès qu'il se passe quelque chose dans le groupe
    if (window.__filCanal) sb.removeChannel(window.__filCanal);
    var relire = function () { if (document.body.contains(filZone)) dessinerFil(filZone, uid, gid, noms); };
    var mien = "group_id=eq." + gid;
    window.__filCanal = sb.channel("groupe-" + gid)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: mien }, relire)
      .on("postgres_changes", { event: "*", schema: "public", table: "group_tasks", filter: mien }, relire)
      .on("postgres_changes", { event: "*", schema: "public", table: "reactions" }, relire)
      .on("postgres_changes", { event: "*", schema: "public", table: "poll_votes" }, relire)
      .subscribe();
    // Filet de sécurité : une relecture par minute
    clearInterval(window.__filMinuteur);
    window.__filMinuteur = setInterval(function () {
      if (!document.body.contains(filZone)) { clearInterval(window.__filMinuteur); if (window.__filCanal) sb.removeChannel(window.__filCanal); return; }
      if (!document.hidden) dessinerFil(filZone, uid, gid, noms);
    }, 60000);
    var retour = el("a", "lien-rose", "‹ Mes événements"); retour.href = "#"; retour.onclick = function () { setTimeout(groupes, 0); };
    zone.appendChild(el("p")).appendChild(retour);
  }

  // Notifications (9/11/2026) : après chaque message, les membres qui ont l'app sont prévenus sur leur iPhone.
  // Modifier le groupe depuis le site (admins, 9/11/2026, maquette validée) : photo, nom, description.
  function reduire(fichier) {
    return new Promise(function (ok, ko) {
      var img = new Image();
      img.onload = function () {
        var k = Math.min(1, 800 / Math.max(img.width, img.height));
        var cv = document.createElement("canvas"); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(img.src);
        cv.toBlob(function (b) { b ? ok(b) : ko(); }, "image/jpeg", 0.85);
      };
      img.onerror = ko;
      img.src = URL.createObjectURL(fichier);
    });
  }

  function modifierGroupe(zone, uid, gid, g) {
    vide(zone);
    var retour = el("a", "lien-rose", "‹ " + g.name); retour.href = "#g=" + gid;
    retour.onclick = function (e) { e.preventDefault(); groupe(zone, uid, gid); };
    zone.appendChild(retour);
    zone.appendChild(el("h1", null, "Modifier l'événement"));
    var bloc = el("div", "centre");
    var apercu = g.photo_path ? el("img", "photo-groupe") : el("div", "photo-groupe vide", g.emoji || "🎉");
    if (g.photo_path) photo(g.photo_path).then(function (u) { if (u) apercu.src = u; });
    bloc.appendChild(apercu);
    var fichier = Object.assign(el("input"), { type: "file", accept: "image/*" }); fichier.style.display = "none";
    var choisir = el("a", "lien-modifier", g.photo_path ? "Changer la photo" : "Ajouter une photo"); choisir.href = "#";
    choisir.onclick = function (e) { e.preventDefault(); fichier.click(); };
    bloc.appendChild(fichier); bloc.appendChild(choisir);
    var nouvelle = null, retirer = false;
    var lienRetirer = el("a", "lien-discret", "Retirer la photo"); lienRetirer.href = "#";
    lienRetirer.onclick = function (e) { e.preventDefault(); retirer = true; nouvelle = null; var v = el("div", "photo-groupe vide", g.emoji || "🎉"); bloc.replaceChild(v, apercu); apercu = v; lienRetirer.remove(); };
    if (g.photo_path) bloc.appendChild(lienRetirer);
    fichier.onchange = async function () {
      if (!fichier.files[0]) return;
      try { nouvelle = await reduire(fichier.files[0]); retirer = false; } catch (e) { return; }
      var v = el("img", "photo-groupe"); v.src = URL.createObjectURL(nouvelle); bloc.replaceChild(v, apercu); apercu = v;
    };
    zone.appendChild(bloc);
    function champ(etiquette, valeur, long, max) {
      var c = el("div", "champ"); c.appendChild(el("label", null, etiquette));
      var i = long ? el("textarea") : el("input"); i.value = valeur || ""; i.maxLength = max; if (long) i.rows = 3;
      c.appendChild(i); zone.appendChild(c); return i;
    }
    var nom = champ("Nom de l'événement", g.name, false, 80);
    var desc = champ("Description · visible de tous les participants", g.description, true, 500);
    var b = el("button", "bouton bouton-sombre", "Enregistrer");
    var erreur = el("p", "note");
    b.onclick = async function () {
      var titre = nom.value.trim();
      if (!titre) { erreur.textContent = "L'événement a besoin d'un nom."; return; }
      b.disabled = true; erreur.textContent = "";
      var maj = { name: titre.slice(0, 80), description: desc.value.trim().slice(0, 500) || null };
      if (nouvelle) {
        var chemin = gid + "/" + crypto.randomUUID() + ".jpg";
        var up = await sb.storage.from("discussion").upload(chemin, nouvelle, { contentType: "image/jpeg" });
        if (up.error) { b.disabled = false; erreur.textContent = "La photo n'a pas pu être envoyée. Réessayez."; return; }
        maj.photo_path = chemin;
      } else if (retirer) maj.photo_path = null;
      var r = await sb.from("groups").update(maj).eq("id", gid).select("id");
      if (r.error || !r.data || !r.data.length) { b.disabled = false; erreur.textContent = "Seuls les administrateurs peuvent modifier l'événement."; return; }
      groupe(zone, uid, gid);
    };
    zone.appendChild(b); zone.appendChild(erreur);
    zone.appendChild(el("p", "note centre", "Seuls les administrateurs voient ce lien."));
  }

  // La todo du groupe (9/11/2026, comme l'app) : libres d'abord, puis prises, puis faites.
  function todoListe(zone, uid, gid, todos, noms, admin, occasion) {
    var rang = function (t) { return t.done ? 2 : (t.assignee_id ? 1 : 0); };
    todos = todos.map(function (t, i) { t.i = i; return t; }).sort(function (a, b) { return rang(a) - rang(b) || a.i - b.i; });
    var prises = todos.filter(function (t) { return t.assignee_id || t.done; }).length, faites = todos.filter(function (t) { return t.done; }).length;
    var boite = el("div", "carte todo");
    var tete = el("div", "todo-tete"); tete.appendChild(el("strong", null, "Todo"));
    tete.appendChild(el("span", null, todos.length ? prises + " sur " + todos.length + " pris" + (faites ? " · " + faites + " fait" + (faites > 1 ? "s" : "") : "") : "Rien pour l'instant"));
    boite.appendChild(tete);
    var recharger = function () { groupe(zone, uid, gid); };
    var prenom = async function () { return (await monProfil(uid)).first_name || "Quelqu'un"; };
    todos.forEach(function (t) {
      var l = el("div", "todo-ligne" + (t.done ? " faite" : ""));
      var peutCocher = t.assignee_id === uid || admin;
      var ck = el("button", "todo-coche" + (t.done ? " ok" : ""), t.done ? "✓" : ""); ck.type = "button"; ck.disabled = !peutCocher;
      ck.title = t.done ? "Faite" : "Pas encore faite";
      ck.onclick = async function () { await sb.rpc("todo_done", { p_id: t.id, p_done: !t.done }); recharger(); };
      l.appendChild(ck);
      var x = el("div", "todo-texte"); x.appendChild(el("span", null, t.title));
      if (t.assignee_id) x.appendChild(el("small", t.assignee_id === uid && !t.done ? "moi" : null, (t.assignee_id === uid ? "Vous" : (noms[t.assignee_id] || "Un proche")) + (t.done ? " · fait" : "")));
      l.appendChild(x);
      if (!t.assignee_id && !t.done) {
        var p = el("button", "pastille", "Je le prends"); p.type = "button";
        p.onclick = async function () {
          var r = await sb.rpc("todo_take", { p_id: t.id, p_take: true });
          if (r.data) await ecrire({ group_id: gid, sender_id: uid, kind: "action", body: (await prenom()) + " prend « " + t.title + " »" });
          recharger();
        };
        l.appendChild(p);
      } else if (t.assignee_id === uid && !t.done) {
        var q = el("button", "pastille claire", "Je ne le prends plus"); q.type = "button";
        q.onclick = async function () {
          var r = await sb.rpc("todo_take", { p_id: t.id, p_take: false });
          if (r.data) await ecrire({ group_id: gid, sender_id: uid, kind: "action", body: (await prenom()) + " ne prend plus « " + t.title + " »" }, true);
          recharger();
        };
        l.appendChild(q);
      }
      if (t.created_by === uid || admin) {
        var s = el("button", "todo-suppr", "✕"); s.type = "button"; s.title = "Supprimer";
        s.onclick = async function () { await sb.from("group_todos").delete().eq("id", t.id); recharger(); };
        l.appendChild(s);
      }
      boite.appendChild(l);
    });
    // Todo vide : trois idées à toucher, selon l'occasion
    if (!todos.length) {
      var idees = el("div", "todo-idees");
      (occasion === "christmas" ? ["Le repas", "La déco", "Les courses"] : occasion === "birthday" ? ["Le cadeau", "Le gâteau", "Le lieu"] : ["Le cadeau", "Le lieu", "Les courses"]).forEach(function (idee) {
        var b = el("button", "pastille claire", "＋ " + idee); b.type = "button";
        b.onclick = async function () { await sb.from("group_todos").insert({ group_id: gid, title: idee, created_by: uid }); recharger(); };
        idees.appendChild(b);
      });
      boite.appendChild(idees);
    }
    var f = el("form", "todo-ajout");
    var c = el("input"); c.placeholder = "＋ Ajouter une tâche"; c.maxLength = 120;
    var moi = el("label", null); var cb = el("input"); cb.type = "checkbox"; moi.appendChild(cb); moi.appendChild(document.createTextNode(" Je le prends"));
    var ok = el("button", "pastille", "Ajouter"); ok.type = "submit";
    f.appendChild(c); f.appendChild(moi); f.appendChild(ok);
    f.onsubmit = async function (e) {
      e.preventDefault();
      var titre = c.value.trim().slice(0, 120); if (!titre) return;
      var r = await sb.from("group_todos").insert({ group_id: gid, title: titre, created_by: uid, assignee_id: cb.checked ? uid : null });
      if (!r.error && cb.checked) await ecrire({ group_id: gid, sender_id: uid, kind: "action", body: (await prenom()) + " prend « " + titre + " »" });
      recharger();
    };
    boite.appendChild(f);
    return boite;
  }

  function prevenir(corps) { sb.functions.invoke("notifier", { body: corps }).catch(function () {}); }
  async function ecrire(ligne, silencieux) {
    var r = await sb.from("messages").insert(ligne).select("id").single();
    if (r.data && !silencieux) prevenir({ event: "message", group_id: ligne.group_id, message_id: r.data.id });
    return r;
  }

  var RAPIDES = ["❤️", "😂", "😮", "😢", "👍", "🎉"];

  // Les liens du texte deviennent cliquables, sans jamais interpréter le texte comme du HTML.
  function avecLiens(texte) {
    var bloc = el("div");
    var morceaux = (texte || "").split(/(https?:\/\/[^\s<>"]+)/g);
    morceaux.forEach(function (m, i) {
      if (i % 2 === 1) {
        var a = el("a", "lien", m);
        a.href = m; a.target = "_blank"; a.rel = "noopener noreferrer";
        bloc.appendChild(a);
      } else if (m) bloc.appendChild(document.createTextNode(m));
    });
    return bloc;
  }

  // Photos de la discussion : lues une fois (espace privé, réservé aux membres), puis gardées le temps de la page.
  var PHOTOS = {};
  function photo(chemin) {
    if (!PHOTOS[chemin]) PHOTOS[chemin] = sb.storage.from("discussion").download(chemin)
      .then(function (r) { return r.data ? URL.createObjectURL(r.data) : null; });
    return PHOTOS[chemin];
  }

  // Photo de l'auteur à côté de la dernière bulle d'une série (comme l'app), sinon ses initiales
  var AVATARS = {}, CARTES = {};
  function avatar(pid, nom) {
    var a = el("span", "av-auteur", initiales(nom));
    var chemin = AVATARS[pid];
    if (chemin) {
      if (!CARTES[chemin]) CARTES[chemin] = sb.storage.from("cartes").download(chemin)
        .then(function (r) { return r.data ? URL.createObjectURL(r.data) : null; });
      CARTES[chemin].then(function (url) { if (url) { vide(a); var i = el("img"); i.src = url; i.alt = ""; a.appendChild(i); } });
    }
    return a;
  }

  function vignette(chemin) {
    var t = chemin.replace(/\.jpg$/, "_t.jpg");
    if (!PHOTOS[t]) PHOTOS[t] = sb.storage.from("discussion").download(t)
      .then(function (r) { return r.data ? URL.createObjectURL(r.data) : photo(chemin); }, function () { return photo(chemin); });
    return PHOTOS[t];
  }

  async function dessinerFil(filZone, uid, gid, noms) {
    var r = await sb.from("messages").select("id,kind,body,sender_id,ref_id,created_at,deleted_at,photo_path,link_url,link_title,link_description,link_site,link_image_path,album_id,video_path,video_seconds,video_expired")
      .eq("group_id", gid).order("created_at", { ascending: false }).limit(300);
    var brut = (r.data || []).reverse();
    // Photos et vidéos envoyées ensemble (25/11/2026) : un album dans une seule bulle, comme l'app
    var albums = {}, fil = [];
    brut.forEach(function (m) {
      if (m.album_id && !m.deleted_at) {
        if (albums[m.album_id]) { albums[m.album_id].medias.push(m); if (!albums[m.album_id].body && m.body) albums[m.album_id].body = m.body; return; }
        m.medias = [m]; albums[m.album_id] = m;
      }
      fil.push(m);
    });
    var ids = fil.map(function (m) { return m.id; });
    var coeurs = ids.length ? ((await sb.from("reactions").select("message_id,profile_id,emoji").in("message_id", ids)).data || []) : [];
    var pids = fil.filter(function (m) { return m.kind === "poll" && m.ref_id; }).map(function (m) { return m.ref_id; });
    var sondages = {}, options = [], votes = [];
    if (pids.length) {
      ((await sb.from("polls").select("id,question").in("id", pids)).data || []).forEach(function (p) { sondages[p.id] = p; });
      options = (await sb.from("poll_options").select("id,poll_id,label,position").in("poll_id", pids)).data || [];
      votes = (await sb.from("poll_votes").select("poll_id,option_id,profile_id").in("poll_id", pids)).data || [];
    }
    var bas = filZone.scrollHeight - filZone.scrollTop - filZone.clientHeight < 40;
    vide(filZone);
    function heure(m) { return new Date(m.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
    marquerLu(gid);
    fil.forEach(function (m, i) {
      var mien = m.sender_id === uid;
      var suivant = fil[i + 1];
      var finSerie = !suivant || suivant.kind !== "text" || suivant.sender_id !== m.sender_id;
      if (m.kind === "text") {
        var ligne = el("div", "bulle-ligne" + (mien ? " mien" : ""));
        var bulle = el("div", "bulle" + (mien ? " mien" : ""));
        if (noms[m.sender_id]) bulle.appendChild(el("strong", "auteur", noms[m.sender_id]));
        if (m.photo_path && !m.deleted_at) {
          // Photo envoyée depuis l'iPhone (9/11/2026) : un clic l'ouvre en grand.
          // Album (25/11/2026) : 2 à 4 en grille, « +N » au-delà ; une vidéo porte ▶ et sa durée, un clic la lit.
          bulle.classList.add("avec-photo");
          var medias = m.medias || [m];
          var grille = el("div", medias.length > 1 ? "album n" + Math.min(medias.length, 4) : "album-seul");
          medias.slice(0, 4).forEach(function (x, k) {
            var case_ = el("div", "case" + (x.video_path || x.video_expired ? " video" : ""));
            var img = el("img", "photo");
            img.alt = (x.video_path || x.video_expired ? "Vidéo" : "Photo") + (noms[m.sender_id] && !mien ? " de " + noms[m.sender_id] : "");
            vignette(x.photo_path).then(function (url) { if (url) img.src = url; });
            img.onclick = function () {
              if (x.video_path) sb.storage.from("videos").createSignedUrl(x.video_path, 3600).then(function (res) { if (res.data) window.open(res.data.signedUrl, "_blank"); });
              else if (!x.video_expired) photo(x.photo_path).then(function (url) { if (url) window.open(url, "_blank"); });
            };
            case_.appendChild(img);
            if (x.video_path || x.video_expired) {
              case_.appendChild(el("span", "lire", "▶"));
              if (x.video_expired) case_.appendChild(el("span", "duree", "Vidéo expirée"));
              else if (x.video_seconds != null) case_.appendChild(el("span", "duree", Math.floor(x.video_seconds / 60) + ":" + String(x.video_seconds % 60).padStart(2, "0")));
            }
            if (k === 3 && medias.length > 4) case_.appendChild(el("span", "plus", "+" + (medias.length - 4)));
            grille.appendChild(case_);
          });
          bulle.appendChild(grille);
        }
        // Aperçu du lien, lu par l'expéditeur (9/11/2026)
        if (m.link_url && !m.deleted_at && /^https?:\/\//i.test(m.link_url)) {
          var carte = el("a", "apercu");
          carte.href = m.link_url; carte.target = "_blank"; carte.rel = "noopener noreferrer";
          if (m.link_image_path) {
            var vignette = el("img");
            vignette.alt = "";
            photo(m.link_image_path).then(function (url) { if (url) vignette.src = url; });
            carte.appendChild(vignette);
          }
          var infos = el("div");
          if (m.link_title) infos.appendChild(el("strong", null, m.link_title));
          if (m.link_description) infos.appendChild(el("span", null, m.link_description));
          infos.appendChild(el("small", null, m.link_site || ""));
          carte.appendChild(infos);
          bulle.appendChild(carte);
        }
        if (!m.photo_path || m.body || m.deleted_at)
          bulle.appendChild(m.deleted_at ? el("div", "efface", "Message supprimé") : avecLiens(m.body));
        bulle.appendChild(el("small", null, heure(m)));
        if (mien) ligne.appendChild(bulle);
        else {
          var rang = el("div", "rang");
          rang.appendChild(finSerie ? avatar(m.sender_id, noms[m.sender_id]) : el("span", "av-auteur vide"));
          rang.appendChild(bulle); ligne.appendChild(rang);
        }
        var mc = coeurs.filter(function (c) { return c.message_id === m.id; });
        if (!m.deleted_at) {
          var outils = el("div", "outils");
          // Les 6 réactions rapides, puis celles mises depuis l'iPhone avec « + »
          var emojis = RAPIDES.slice();
          mc.forEach(function (c) { if (emojis.indexOf(c.emoji) < 0) emojis.push(c.emoji); });
          emojis.forEach(function (e) {
            var n = mc.filter(function (c) { return c.emoji === e; }).length;
            var aMoi = mc.some(function (c) { return c.emoji === e && c.profile_id === uid; });
            var b = el("button", "coeur" + (aMoi ? " on" : n ? " mis" : ""), e + (n ? " " + n : ""));
            b.title = aMoi ? "Retirer" : "Réagir";
            b.onclick = async function () {
              if (aMoi) await sb.from("reactions").delete().eq("message_id", m.id).eq("profile_id", uid).eq("emoji", e);
              else await sb.from("reactions").insert({ message_id: m.id, profile_id: uid, emoji: e });
              dessinerFil(filZone, uid, gid, noms);
            };
            outils.appendChild(b);
          });
          if (mien) {
            var suppr = el("button", "lien-gris", "Supprimer");
            suppr.onclick = async function () {
              if (!confirm("Supprimer ce message ?")) return;
              var tous = m.medias || [m];
              await sb.from("messages").update({ deleted_at: new Date().toISOString() }).in("id", tous.map(function (x) { return x.id; }));
              for (var x of tous) {
                if (x.photo_path) await sb.storage.from("discussion").remove([x.photo_path]);
                if (x.video_path) await sb.storage.from("videos").remove([x.video_path]);
              }
              dessinerFil(filZone, uid, gid, noms);
            };
            outils.appendChild(suppr);
          }
          ligne.appendChild(outils);
        }
        filZone.appendChild(ligne);
      } else if (m.kind === "poll" && sondages[m.ref_id]) {
        var p = sondages[m.ref_id];
        var carte = el("div", "carte-sondage");
        carte.appendChild(el("strong", null, "📊 " + p.question + (noms[m.sender_id] && !mien ? " · " + noms[m.sender_id] : "")));
        var vs = votes.filter(function (v) { return v.poll_id === p.id; });
        var monVote = (vs.filter(function (v) { return v.profile_id === uid; })[0] || {}).option_id;
        options.filter(function (o) { return o.poll_id === p.id; }).sort(function (a, b) { return a.position - b.position; }).forEach(function (o) {
          var n = vs.filter(function (v) { return v.option_id === o.id; }).length;
          var b = el("button", "option" + (monVote === o.id ? " on" : ""));
          b.appendChild(el("span", null, (monVote === o.id ? "◉ " : "○ ") + o.label));
          var barre = el("span", "barre"); var plein = el("span"); plein.style.width = (vs.length ? Math.round(100 * n / vs.length) : 0) + "%";
          barre.appendChild(plein); b.appendChild(barre); b.appendChild(el("small", null, String(n)));
          b.onclick = async function () {
            await sb.from("poll_votes").upsert({ poll_id: p.id, option_id: o.id, profile_id: uid }, { onConflict: "poll_id,profile_id" });
            dessinerFil(filZone, uid, gid, noms);
          };
          carte.appendChild(b);
        });
        filZone.appendChild(carte);
      } else {
        var l = el("div", "ligne");
        l.appendChild(el("div", "ico", m.kind === "wish" ? "💝" : /cadeau/.test(m.body) ? "🎁" : /organisation/.test(m.body) ? "🗓️" : /Santa/.test(m.body) ? "🎅" : "✨"));
        var t = el("div", "grand"); t.appendChild(el("strong", null, m.body || ""));
        t.appendChild(el("small", null, heure(m)));
        l.appendChild(t); filZone.appendChild(l);
      }
    });
    if (!fil.length) filZone.appendChild(el("p", "note", "Pas encore de message. Lancez la discussion !"));
    if (bas) filZone.scrollTop = filZone.scrollHeight;
  }

  function listeEnvies(envies, resas, uid, recharger, gid, icone) {
    var liste = el("div", "liste");
    var avecPhotos = envies.some(function (w) { return !!w.thumb; });
    envies.forEach(function (w) {
      var r = resas.filter(function (x) { return x.wish_id === w.id; })[0];
      var l = el("div", "ligne");
      // La photo de l'envie (25/11/2026, correctif « mets les photos sur le site ») : celle de l'app, sinon rien
      if (w.thumb) {
        var img = el("img", "vignette-envie"); img.alt = ""; img.loading = "lazy";
        img.src = "data:image/jpeg;base64," + w.thumb;
        l.appendChild(img);
      } else if (icone) {
        l.appendChild(el("div", "vignette-envie sans"));   // sans photo : l'icône de Mes envies (08/12/2026)
      } else if (avecPhotos) {
        l.appendChild(el("div", "vignette-envie"));   // même alignement que les envies avec photo
      }
      var t = el("div", "grand"); var titre = el(w.url ? "a" : "span", null, w.title);
      if (w.url) { titre.href = w.url; titre.target = "_blank"; titre.rel = "noopener"; titre.style.color = "inherit"; }
      t.appendChild(titre);
      // Prix (9/11/2026), s'il est connu
      if (w.price_cents != null) {
        // « cts » et non « r » : « r » est la réservation, plus bas (défaut trouvé le 08/12/2026 : une envie avec un prix
        // rond s'affichait libre alors qu'elle était prise)
        var c = w.price_cents, e = Math.floor(c / 100), cts = c % 100;
        t.appendChild(el("small", "prix", e + (cts ? "," + (cts < 10 ? "0" : "") + cts : "") + " €"));
      }
      l.appendChild(t);
      if (r && r.reserved_by === uid) {
        var b1 = el("button", "lien-rose", "Vous le prenez");
        b1.onclick = async function () { await sb.from("wish_reservations").delete().eq("wish_id", w.id).eq("reserved_by", uid); recharger(); };
        l.appendChild(b1);
      } else if (r) {
        l.appendChild(el("small", null, "Déjà pris"));
      } else {
        var b2 = el("button", "lien-rose", "Je le prends");
        b2.onclick = async function () {
          // Rien dans la discussion : personne ne sait qui a pris quoi (12/11/2026)
          await sb.from("wish_reservations").insert({ wish_id: w.id, reserved_by: uid });
          recharger();
        };
        l.appendChild(b2);
      }
      liste.appendChild(l);
    });
    return liste;
  }

  async function santa(zone, uid, gid, tirage, nomGroupe) {
    var r = (await sb.rpc("my_santa", { p_draw: tirage.id })).data || [];
    vide(zone);
    if (!r.length) { zone.appendChild(el("p", "sous", "Vous ne participez pas à ce tirage.")); return; }
    for (var i = 0; i < r.length; i++) {
      var x = r[i];
      var nom = x.receiver_child_name || [x.receiver_first_name, x.receiver_last_name].filter(Boolean).join(" ") || "Un proche";
      var env = el("div", "enveloppe");
      env.appendChild(el("div", "note", "🎅 Secret Santa · " + nomGroupe)).style.color = "rgba(255,255,255,.8)";
      env.appendChild(el("div", "rond", initiales(nom)));
      env.appendChild(el("div", null, x.giver_child_name ? x.giver_child_name + " offre à" : "Vous offrez à"));
      env.appendChild(el("h2", null, nom));
      var p = el("div", "puces"); p.style.justifyContent = "center";
      if (tirage.budget_cents) p.appendChild(el("span", "puce", "💶 " + (tirage.budget_cents / 100) + " € max"));
      if (tirage.exchange_date) { var d = jour(tirage.exchange_date); p.appendChild(el("span", "puce", "🎁 " + d.getDate() + " " + MOIS[d.getMonth()])); }
      env.appendChild(p);
      zone.appendChild(env);
      if (x.receiver_profile) {
        var envies = (await sb.from("wishes").select("id,title,url,price_cents").eq("owner_id", x.receiver_profile)).data || [];
        if (envies.length) {
          var resas = (await sb.rpc("wish_takes", { p_wishes: envies.map(function (w) { return w.id; }) })).data || [];
          zone.appendChild(el("p", "titre-section", "Ses envies"));
          zone.appendChild(listeEnvies(envies, resas, uid, function () { santa(zone, uid, gid, tirage, nomGroupe); }));
        }
      }
      zone.appendChild(el("p", "note", "🤫 Gardez le secret : dans l'événement, personne ne voit votre tirage."));
    }
    var retour = el("a", "lien-rose", "‹ Retour à l'événement"); retour.href = "#g=" + gid; retour.onclick = function () { setTimeout(groupes, 0); };
    zone.appendChild(el("p")).appendChild(retour);
  }

  // ───────────────────────── Les envies d'un proche ─────────────────────────
  // Les deux portes (08/12/2026, planche validée) : le lien n'ouvre la liste que si son propriétaire l'a allumé,
  // ou s'il m'a choisi. Passer par le lien ne fait entrer personne dans ses personnes.
  async function porte(token) {
    var r = await sb.rpc("wishes_door", { p_token: token });
    if (!r.error) { var d = r.data && r.data[0]; return d ? { proprio: d.owner_id, prenom: d.first_name, etat: d.state } : null; }
    if (r.error.code !== "PGRST202") throw r.error;
    // Serveur d'avant les deux portes : l'ancien appel
    var a = await sb.rpc("open_wishes", { p_token: token });
    if (a.error) return null;
    var p = (await sb.from("profiles").select("first_name").eq("id", a.data).single()).data || {};
    return { proprio: a.data, prenom: p.first_name, etat: "open", ancien: true };   // pas encore de rappel par e-mail
  }

  // Le logo de Mes Proches en tête des pages d'envies (08/12/2026, demandé par Benoît)
  function logo() { return Object.assign(el("img", "logo-page"), { src: "/assets/icone.png", alt: "Mes Proches" }); }

  function rappeler(proprio) { sb.functions.invoke("rappel-envies", { body: { owner: proprio } }).catch(function () {}); }

  // ── Le compte sur le site et « Mes listes » (09/12/2026, planche validée) ──
  // Celui qui passe par un lien peut créer un compte (adresse, code, prénom, nom) pour retrouver toutes les listes
  // que ses proches lui ont ouvertes. Il reste un visiteur du lien tant que le proche n'a pas accepté sa demande.

  // Ouvrir une liste par son propriétaire, depuis « Mes listes » ou l'e-mail (sans le lien)
  async function porteDe(proprio) {
    var r = await sb.rpc("wish_list_door", { p_owner: proprio });
    if (r.error) throw r.error;
    var d = r.data && r.data[0];
    return d ? { proprio: d.owner_id, prenom: d.first_name, etat: d.state, demande: d.asked } : null;
  }

  async function monNom(uid) {
    var p = (await sb.from("profiles").select("first_name,last_name").eq("id", uid).maybeSingle()).data || {};
    return ((p.first_name || "") + " " + (p.last_name || "")).trim();
  }

  // « Demander l'accès » depuis le site : la demande arrive chez le proche, dans « Qui voit mes envies »
  async function demander(proprio) {
    var uid = (await sb.auth.getUser()).data.user.id;
    var r = await sb.from("wish_requests").upsert({ requester_id: uid, target_id: proprio, created_at: new Date().toISOString() }, { onConflict: "requester_id,target_id" });
    if (r.error) return false;
    sb.functions.invoke("notifier", { body: { event: "wish_request", profile: proprio } }).catch(function () {});
    return true;
  }

  function bloc(titre, phrase) {
    var b = el("div", "liste"), l = el("div", "ligne"), t = el("div", "grand");
    t.appendChild(el("b", null, titre));
    if (phrase) t.appendChild(el("small", null, phrase));
    l.appendChild(t); b.appendChild(l);
    return b;
  }
  function ligneRose(b, texte, action) {
    var l = el("div", "ligne"), bt = el("button", "lien-rose", texte); bt.type = "button"; bt.onclick = action;
    l.appendChild(bt); b.appendChild(l);
    return bt;
  }

  async function envies() {
    var token = parametre("t"), proprio = parametre("o"), zone = $("app");
    var parLien = !!token && /^[0-9a-f]{24}$/.test(token);
    var parProprio = !parLien && !!proprio && /^[0-9a-f-]{36}$/i.test(proprio);
    if (!parLien && !parProprio) return pasValable(zone);
    var moi, p;
    try { moi = await session(); p = parLien ? await porte(token) : await porteDe(proprio); } catch (e) { return panne(zone); }
    // Depuis l'e-mail, sur un appareil où l'on n'est pas connecté : on passe par « Mes listes »
    if (!p && parProprio) { location.href = "/listes/"; return; }
    if (!p) return pasValable(zone);
    var prenom = p.prenom || "votre proche", Prenom = p.prenom || "Votre proche";
    var compte = !!moi.email && !p.ancien;
    if (compte && p.demande === undefined && p.etat !== "mine" && p.etat !== "person") {
      p.demande = ((await sb.from("wish_requests").select("target_id").eq("requester_id", moi.id).eq("target_id", p.proprio)).data || []).length > 0;
    }
    function revenir() { envies(); }
    if (p.etat === "closed") {
      vide(zone);
      var c = el("div", "centre");
      c.appendChild(Object.assign(el("img", "icone"), { src: "/assets/icone.png", alt: "Mes Proches" }));
      c.appendChild(el("h1", null, "Cette liste n'est pas ouverte"));
      c.appendChild(el("p", "sous", Prenom + " choisit qui voit ses envies."));
      if (compte && p.demande) {
        c.appendChild(el("p", "note", "Demande envoyée. Vous recevrez un e-mail si " + Prenom + " accepte."));
      } else if (compte) {
        var dd = el("button", "bouton bouton-sombre", "Demander l'accès"); dd.type = "button"; dd.style.width = "100%";
        dd.onclick = async function () { dd.disabled = true; await demander(p.proprio); revenir(); };
        c.appendChild(dd);
      } else {
        var d = Object.assign(el("a", "bouton bouton-sombre", "Demander l'accès"), { href: LIEN_APP });
        d.style.display = "block";
        c.appendChild(d);
        c.appendChild(el("p", "note", "Avec l'app Mes Proches")).style.marginTop = "12px";
      }
      if (compte) c.appendChild(el("p", "centre")).appendChild(Object.assign(el("a", "lien-rose", "Voir mes listes"), { href: "/listes/" }));
      zone.appendChild(c);
      return;
    }
    var liste = (await sb.from("wishes").select("id,title,url,price_cents,thumb").eq("owner_id", p.proprio).is("child_id", null).is("archived_at", null).order("created_at", { ascending: false })).data || [];
    var resas = liste.length ? (await sb.rpc("wish_takes", { p_wishes: liste.map(function (w) { return w.id; }) })).data || [] : [];
    var miennes = resas.filter(function (r) { return r.reserved_by === moi.id; }).length;
    vide(zone);
    zone.appendChild(logo());
    zone.appendChild(el("h1", null, "Les envies de " + prenom));
    zone.appendChild(el("p", "sous", "« Je le prends » réserve une envie pour les autres. " + (p.prenom || "La personne") + " ne voit jamais ce qui est pris."));
    if (liste.length) zone.appendChild(listeEnvies(liste, resas, moi.id, function () { if (compte) rappeler(p.proprio); revenir(); }, null, true));
    else zone.appendChild(el("p", "note", "Pas encore d'envie : revenez plus tard, la liste se met à jour toute seule."));
    if (p.ancien) {
      // le compte arrive avec le serveur des deux portes
    } else if (compte) {
      // Visiteur du lien : il peut demander à garder la liste (entrer dans les personnes du proche)
      if (p.etat === "open" && p.demande) {
        zone.appendChild(bloc("Demande envoyée", "Vous recevrez un e-mail si " + Prenom + " accepte. D'ici là, vous voyez sa liste tant que son lien est ouvert."));
      } else if (p.etat === "open") {
        var g = bloc("Garder cette liste", "Demandez l'accès à " + Prenom + " : vous la verrez même si son lien est fermé.");
        var bd = ligneRose(g, "Demander l'accès", async function () { bd.disabled = true; await demander(p.proprio); revenir(); });
        zone.appendChild(g);
      }
      var nom = await monNom(moi.id);
      var cb = bloc(nom || moi.email, nom ? moi.email : null);
      var lv = el("div", "ligne"); lv.appendChild(Object.assign(el("a", "lien-rose", "Voir mes listes"), { href: "/listes/" })); cb.appendChild(lv);
      zone.appendChild(cb);
    } else if (miennes) {
      var enc = bloc("Créez votre compte", "Pour retrouver les envies de " + prenom + " quand vous voulez, et ce que vous prenez.");
      ligneRose(enc, "Créer mon compte", function () {
        monCompte(zone, { prenom: Prenom, repasser: function () { return parLien ? porte(token) : porteDe(proprio); }, apres: function () { rappeler(p.proprio); revenir(); }, annuler: revenir });
      });
      zone.appendChild(enc);
    }
    zone.appendChild(encartApp());
  }

  // L'adresse puis le code, sur une seule page, comme dans l'app. C'est le même compte que dans l'app.
  // o.connexion : se reconnecter à « Mes listes » (aucun compte n'est créé) ; sinon on crée ou on retrouve le compte.
  function monCompte(zone, o) {
    vide(zone);
    zone.appendChild(logo());
    zone.appendChild(el("h1", null, o.connexion ? "Mes listes" : "Votre compte"));
    if (o.connexion) zone.appendChild(el("p", "sous", "Retrouvez les envies que vos proches vous ont ouvertes."));
    var ch = el("div", "champ"), la = el("label", null, "Adresse e-mail"), ad = el("input");
    ad.type = "email"; ad.autocomplete = "email"; ad.inputMode = "email"; ad.id = "adresse"; la.htmlFor = "adresse";
    ch.appendChild(la); ch.appendChild(ad); zone.appendChild(ch);
    var suite = el("div"); suite.hidden = true;
    suite.appendChild(el("p", "note", "Entrez le code reçu à cette adresse."));
    var cc = el("div", "champ"), lc = el("label", null, "Code"), co = el("input");
    co.inputMode = "numeric"; co.autocomplete = "one-time-code"; co.maxLength = 6; co.id = "code"; lc.htmlFor = "code";
    cc.appendChild(lc); cc.appendChild(co); suite.appendChild(cc);
    var encore = el("button", "lien-rose", "Renvoyer le code"); encore.type = "button";
    suite.appendChild(el("p", "centre")).appendChild(encore);
    zone.appendChild(suite);
    var err = el("p", "erreur"); err.hidden = true; zone.appendChild(err);
    var ok = el("button", "bouton bouton-sombre", o.connexion ? "Recevoir un code" : "Continuer"); ok.type = "button"; zone.appendChild(ok);
    if (o.annuler) {
      var retour = el("button", "lien-rose", "Annuler"); retour.type = "button"; retour.onclick = o.annuler;
      zone.appendChild(el("p", "centre")).appendChild(retour);
    }
    var existant = false;   // l'adresse est déjà celle d'un compte Mes Proches : on s'y connecte
    function dire(t) { err.textContent = t; err.hidden = !t; }
    async function envoyer() {
      var a = ad.value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a)) { dire("Cette adresse n'a pas l'air complète."); return false; }
      dire("");
      var r;
      if (o.connexion) {
        existant = true;
        r = await sb.auth.signInWithOtp({ email: a, options: { shouldCreateUser: false } });
        if (r.error && r.error.status !== 429) { dire("Aucun compte avec cette adresse. Ouvrez d'abord le lien qu'un proche vous a envoyé."); return false; }
      } else {
        r = await sb.auth.updateUser({ email: a });
        existant = false;
        if (r.error && (r.error.code === "email_exists" || /already/i.test(r.error.message || ""))) {
          existant = true;
          r = await sb.auth.signInWithOtp({ email: a, options: { shouldCreateUser: false } });
        }
      }
      if (r.error) { dire(r.error.status === 429 ? "Attendez une minute avant de redemander un code." : "Le code n'a pas pu partir. Réessayez."); return false; }
      return true;
    }
    encore.onclick = async function () { encore.disabled = true; if (await envoyer()) co.focus(); encore.disabled = false; };
    ok.onclick = async function () {
      ok.disabled = true;
      if (suite.hidden) {
        if (await envoyer()) { suite.hidden = false; ad.readOnly = true; ok.textContent = "Continuer"; co.focus(); }
        ok.disabled = false; return;
      }
      var a = ad.value.trim().toLowerCase(), code = co.value.replace(/\D/g, "");
      if (code.length !== 6) { dire("Le code a 6 chiffres."); ok.disabled = false; return; }
      // Compte déjà existant : ce que j'ai pris dans ce navigateur le suit
      var prises = [], avant = null;
      if (existant && !o.connexion) {
        avant = (await sb.auth.getSession()).data.session;
        prises = avant ? ((await sb.from("wish_reservations").select("wish_id").eq("reserved_by", avant.user.id)).data || []).map(function (x) { return x.wish_id; }) : [];
      }
      var v = await sb.auth.verifyOtp({ email: a, token: code, type: existant ? "email" : "email_change" });
      if (v.error) { dire("Ce code n'est pas le bon, ou il a expiré."); ok.disabled = false; return; }
      if (existant && o.repasser) await o.repasser();   // le compte retrouvé passe la porte à son tour
      if (prises.length && avant) {
        var nouveau = (await sb.auth.getSession()).data.session;
        // l'ancien compte discret rend ses envies, le compte retrouvé les reprend
        var ancien = window.supabase.createClient(URL_SB, CLE, { auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: "Bearer " + avant.access_token } } });
        await ancien.from("wish_reservations").delete().eq("reserved_by", avant.user.id).in("wish_id", prises);
        await sb.from("wish_reservations").insert(prises.map(function (w) { return { wish_id: w, reserved_by: nouveau.user.id }; }));
      }
      // Le prénom et le nom, une seule fois : sans eux, une demande d'accès arriverait sans nom
      var uid = (await sb.auth.getUser()).data.user.id;
      if (!o.connexion && !(await monNom(uid))) return monNomPage(zone, uid, o);
      o.apres();
    };
    ad.focus();
  }

  function monNomPage(zone, uid, o) {
    vide(zone);
    zone.appendChild(logo());
    zone.appendChild(el("h1", null, "Votre nom"));
    zone.appendChild(el("p", "sous", "Pour que " + (o.prenom || "votre proche") + " sache qui vous êtes si vous lui demandez l'accès."));
    function champ(id, titre, auto) {
      var ch = el("div", "champ"), la = el("label", null, titre), i = el("input");
      i.type = "text"; i.autocomplete = auto; i.id = id; i.maxLength = 40; la.htmlFor = id;
      ch.appendChild(la); ch.appendChild(i); zone.appendChild(ch);
      return i;
    }
    var pr = champ("prenom", "Prénom", "given-name"), no = champ("nom", "Nom", "family-name");
    var err = el("p", "erreur"); err.hidden = true; zone.appendChild(err);
    var ok = el("button", "bouton bouton-sombre", "Continuer"); ok.type = "button"; zone.appendChild(ok);
    ok.onclick = async function () {
      var p = pr.value.trim(), n = no.value.trim();
      if (!p || !n) { err.textContent = "Indiquez votre prénom et votre nom."; err.hidden = false; return; }
      ok.disabled = true;
      var r = await sb.from("profiles").update({ first_name: p, last_name: n }).eq("id", uid);
      if (r.error) { err.textContent = "L'enregistrement n'a pas marché. Réessayez."; err.hidden = false; ok.disabled = false; return; }
      o.apres();
    };
    pr.oninput = no.oninput = function () { err.hidden = true; };
    pr.focus();
  }

  // « Mes listes » : toutes les listes que la personne peut voir, de A à Z. Une liste refermée reste affichée.
  async function listes() {
    var zone = $("app"), moi;
    try { moi = await session(); } catch (e) { return panne(zone); }
    if (!moi.email) return monCompte(zone, { connexion: true, apres: listes });
    // Le bouton de l'e-mail « vous a ouvert sa liste » arrive ici avec #o=<propriétaire> : un lien direct vers
    // /envies/ ouvrirait l'app sur un téléphone qui l'a, et l'app ne connaît pas le compte du site (09/12/2026).
    var vers = parametre("o");
    if (vers && /^[0-9a-f-]{36}$/i.test(vers)) { location.replace("/envies/#o=" + vers); return; }
    var r = await sb.rpc("my_wish_lists");
    if (r.error) return panne(zone);
    var rows = (r.data || []).slice().sort(function (a, b) { return (a.first_name || "").localeCompare(b.first_name || "", "fr", { sensitivity: "base" }); });
    vide(zone);
    zone.appendChild(logo());
    zone.appendChild(el("h1", null, "Mes listes"));
    zone.appendChild(el("p", "sous", "Les envies que vos proches vous ont ouvertes."));
    if (!rows.length) zone.appendChild(el("p", "note", "Aucune liste pour l'instant. Ouvrez le lien qu'un proche vous a envoyé : sa liste s'ajoutera ici."));
    else {
      var bloc0 = el("div", "liste");
      rows.forEach(function (x) {
        var prenom = x.first_name || "Un proche", ferme = x.state === "closed";
        var l = el(ferme ? "div" : "a", "ligne ligne-liste"), t = el("div", "grand");
        if (!ferme) l.href = "/envies/#o=" + x.owner_id;
        l.appendChild(el("span", "pastille", prenom.charAt(0).toUpperCase()));
        t.appendChild(el("b", null, prenom));
        t.appendChild(el("small", null, ferme ? "Cette liste n'est plus ouverte"
          : (x.wishes === 1 ? "1 envie" : x.wishes + " envies") + (x.mine ? " · vous en prenez " + x.mine : "")));
        l.appendChild(t);
        if (ferme && x.asked) l.appendChild(el("span", "pris", "Demande envoyée"));
        else if (ferme) {
          var b = el("button", "lien-rose", "Demander l'accès"); b.type = "button";
          b.onclick = async function () { b.disabled = true; await demander(x.owner_id); listes(); };
          l.appendChild(b);
        }
        bloc0.appendChild(l);
      });
      zone.appendChild(bloc0);
    }
    zone.appendChild(el("p", "note", "Connecté avec " + moi.email));
    var dec = el("button", "lien-rose", "Me déconnecter"); dec.type = "button";
    dec.onclick = async function () { dec.disabled = true; await sb.auth.signOut(); listes(); };
    zone.appendChild(el("p", "centre")).appendChild(dec);
  }

  // « Télécharger Mes Proches » (25/11/2026) : sous une liste d'envies ouverte sans l'app
  function encartApp() {
    var c = el("div", "encart-app");
    c.appendChild(Object.assign(el("img", "icone-petite"), { src: "/assets/icone.png", alt: "" }));
    var t = el("div", "grand");
    t.appendChild(el("b", null, "Mes Proches"));
    t.appendChild(el("small", null, "Les anniversaires, les fêtes et les envies de ceux qui comptent. Sur iPhone, bientôt sur Android."));
    c.appendChild(t);
    var b = Object.assign(el("a", "bouton petit", "Télécharger"), { href: LIEN_APP });
    c.appendChild(b);
    return c;
  }

  // « Philippine aimerait voir votre liste d'envies » (10/11/2026, maquette demande-envies validée) :
  // le lien « Demander sa liste » ouvert sans l'app. Pour l'instant : la bêta ; bientôt, créer sa liste ici.
  async function demande() {
    var token = parametre("d"), zone = $("app");
    if (!token || !/^[0-9a-f]{24}$/.test(token)) return pasValable(zone);
    try { await session(); } catch (e) { return panne(zone); }
    var r = await sb.rpc("wish_request_preview", { p_token: token });
    var qui = r.data && r.data[0];
    if (!qui) return pasValable(zone);
    var prenom = qui.first_name || "Votre proche";
    vide(zone);
    var c = el("div", "centre");
    c.appendChild(Object.assign(el("img", "icone"), { src: "/assets/icone.png", alt: "" }));
    c.appendChild(el("h1", null, prenom + " aimerait voir votre liste d'envies"));
    c.appendChild(el("p", "sous", "Mes Proches réunit les anniversaires et les envies de ceux qui comptent. Votre liste se partage avec " + prenom + " en un toucher, depuis l'app."));
    c.appendChild(el("p", "note", "L'app est en bêta sur iPhone, sur invitation."));
    var b = Object.assign(el("a", "bouton", "Rejoindre la bêta"), { href: "/#liste-attente" });
    b.style.marginTop = "14px"; b.style.display = "inline-block";
    c.appendChild(b);
    c.appendChild(el("p", "note", "Bientôt : créer sa liste directement ici, sans installer l'app."));
    zone.appendChild(c);
  }

  window.MesProches = { rejoindre: rejoindre, groupes: groupes, envies: envies, demande: demande, listes: listes };
  window.addEventListener("hashchange", function () {
    if (document.body.dataset.page === "groupes") groupes();
    if (document.body.dataset.page === "envies") envies();   // d'une liste à l'autre, depuis « Mes listes »
  });
})();
