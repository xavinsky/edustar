// Menu commun d'EduStar et lecture des étoiles gagnées dans les jeux.
//
// Les jeux sont des sites voisins sur tekio.org : ils partagent donc le stockage local du navigateur. Chaque jeu tient à
// jour, pour chaque joueur, une entrée `<jeu>:leaderboard:<joueur>` = { name, totalStars, ... } ; EduStar les lit sans
// rien écrire.
(function () {
  var GAMES = [
    { id: 'orthostar', name: 'OrthoStar', url: '../orthostar/', challenge: true },
    { id: 'verbstar', name: 'VerbStar', url: '../verbstar/' },
    { id: 'atlasstar', name: 'AtlasStar', url: '../atlasstar/', challenge: true, online: false },
    { id: 'hablastar', name: 'HablaStar', url: '../hablastar/', challenge: true, online: false },
  ];
  // Jeux connus du serveur de scores : eux seuls sont dans le partage en ligne et la sauvegarde (`online: false` sinon).
  var ONLINE_GAMES = GAMES.filter(function (g) { return g.online !== false; });
  // Mois de la première version : base des records sans mois (identique à FIRST_RELEASE_MONTH des jeux).
  var FIRST_RELEASE_MONTH = '2026-12';

  function currentMonth() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function monthLabel(m) { var p = m.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); }
  var HELP = { id: 'aide', name: 'ⓘ', url: 'aide.html', title: 'Aide : joueurs locaux, groupes, scores' };
  var PAGES = [
    { id: 'accueil', name: 'Accueil', url: 'index.html' },
    { id: 'profil', name: 'Profil', url: 'profil.html' },
    { id: 'classement', name: 'Classement', url: 'classement.html' },
  ];

  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'class') node.className = props[k];
      else if (k === 'text') node.textContent = props[k];
      else node.setAttribute(k, props[k]);
    });
    (children || []).forEach(function (c) { node.append(c); });
    return node;
  }

  function homeLink(href, title, src, alt) {
    return el('a', { class: 'home-link', href: href, title: title },
      [el('img', { src: src, width: 36, height: 36, alt: alt })]);
  }

  /** Barre du haut ; `current` : id de la page (`accueil`, `profil`, `classement`) ou du jeu. */
  /** Joueur sélectionné (commun aux jeux), ou ''. */
  function selectedPlayer() {
    if (!window.PlayerUI) return '';
    window.PlayerUI.configure({ games: GAMES.map(function (g) { return g.id; }) });
    return window.PlayerUI.selected();
  }
  function profileLabel() { var name = selectedPlayer(); return name ? 'Profil ' + name : 'Profil'; }
  /** Le menu affiche le joueur sélectionné : « Profil Léo ». */
  function refreshNav() {
    var link = document.querySelector('.nav a[href="profil.html"]');
    if (link) link.textContent = profileLabel();
  }

  function renderNav(current) {
    var items = PAGES.map(function (p) { return { id: p.id, name: p.name, url: p.url }; })
      .concat(GAMES.map(function (g) { return { id: g.id, name: g.name, url: g.url }; }))
      .concat([HELP]);
    var list = el('ul', {}, items.map(function (item, i) {
      var link = el('a', { class: 'item' + (item.id === current ? ' on' : ''), title: item.title || item.name, href: item.url, text: item.id === 'profil' ? profileLabel() : item.name });
      if (item.id === current) link.setAttribute('aria-current', 'page');
      var li = el('li', {}, [link]);
      return i === PAGES.length ? [el('li', { class: 'sep', 'aria-hidden': 'true' }), li] : [li];
    }).reduce(function (all, part) { return all.concat(part); }, []));
    var nav = el('nav', { class: 'nav' }, [
      homeLink('index.html', 'EduStar', 'manchot-menu.png', 'EduStar'),
      el('a', { class: 'brand', href: 'index.html', text: 'EduStar' }),
      list,
    ]);
    var slot = document.getElementById('menu');
    slot.replaceWith(nav);
  }

  /** Joueurs d'un jeu : { nom en minuscules : { name, stars } }, lus dans le stockage local. */
  function readGame(game) {
    var players = {};
    try {
      var prefix = game.id + ':leaderboard:';
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf(prefix) !== 0) continue;
        var entry = JSON.parse(localStorage.getItem(key));
        if (!entry || typeof entry.name !== 'string') continue;
        var challengeMonth = entry.challengeMonth || FIRST_RELEASE_MONTH;
        players[entry.name.toLowerCase()] = {
          name: entry.name, category: entry.category, stars: Number(entry.totalStars) || 0,
          challenge: challengeMonth === currentMonth() ? Number(entry.challenge) || 0 : 0,
        };
      }
    } catch (e) { /* stockage indisponible : aucun joueur */ }
    return players;
  }

  /** Joueurs de tous les jeux, regroupés par nom (sans tenir compte de la casse), du plus au moins d'étoiles. */
  function readPlayers() {
    var byName = {};
    GAMES.forEach(function (game) {
      var found = readGame(game);
      Object.keys(found).forEach(function (key) {
        var player = byName[key] || (byName[key] = { name: found[key].name, category: found[key].category, stars: {}, challenge: {}, total: 0 });
        player.category = player.category || found[key].category;
        player.stars[game.id] = found[key].stars;
        player.challenge[game.id] = found[key].challenge;
        player.total += found[key].stars;
      });
    });
    return Object.keys(byName).map(function (k) { return byName[k]; }).sort(function (a, b) {
      return b.total - a.total || a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
    });
  }

  /** Cellule joueur : icône de catégorie, pseudo, puis la description entre parenthèses si elle existe. */
  function playerCell(p) {
    var wrap = document.createElement('span');
    var icon = window.ScoringUI && window.ScoringUI.categoryIcon ? window.ScoringUI.categoryIcon(p.category, 22) : '';
    wrap.innerHTML = icon;
    wrap.append(p.name);
    var description = window.PlayerUI ? window.PlayerUI.descriptionOf(p.name) : '';
    if (description) wrap.append(' ', el('span', { style: 'color:var(--muted)', text: '(' + description + ')' }));
    return wrap;
  }

  function starsCell(value, cls) {
    return el('td', { class: 'num ' + (cls || '') }, [el('span', { class: 'stars', text: String(value) })]);
  }

  function emptyMessage(target) {
    var links = GAMES.map(function (g) { return el('a', { href: g.url, text: g.name }); });
    var p = el('p', { class: 'empty', text: 'Aucun joueur sur ce navigateur pour le moment. Commence par jouer à ' });
    links.forEach(function (a, i) { p.append(i ? ' ou ' : '', a); });
    p.append('.');
    target.append(p);
  }

  function readJson(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
  function baseStars(r) {
    if (!r || !r.victory) return 0;
    return r.factor <= 0.1 ? 5 : r.factor <= 0.3 ? 4 : r.factor <= 0.5 ? 3 : r.factor <= 1 ? 2 : 1;
  }

  /** Sauvegarde globale : les scores de tous les jeux du joueur, au format commun { <jeu>: { <clé>: étoiles } }. */
  function compileAll(name) {
    var data = {};
    ONLINE_GAMES.forEach(function (g) {
      var entries = {}, records = readJson(g.id + ':records:' + name) || {};
      Object.keys(records).forEach(function (k) {
        var r = records[k], n = Math.max(0, baseStars(r) - ((r && r.handicap) || 0));
        if (n > 0) entries[k + '@' + ((r && r.rev) || FIRST_RELEASE_MONTH)] = n;
      });
      var category = (readJson(g.id + ':profile:' + name) || {}).category || PlayerUI.categoryOf(name);
      if (category) entries.category = category;
      if (g.challenge) {
        var c = readJson(g.id + ':challenge:' + name + ':' + currentMonth());
        if (c && c.points > 0) entries['challenge:' + currentMonth()] = c.points;
      }
      data[g.id] = entries;
    });
    return data;
  }

  /** Ouvre chaque jeu dans un cadre caché : il range lui-même les scores en attente (sa révision d'exercice fait foi). */
  function applyInGames() {
    return Promise.all(ONLINE_GAMES.map(function (g) {
      return new Promise(function (done) {
        var frame = el('iframe', { src: g.url, hidden: '', title: g.name });
        frame.onload = function () { setTimeout(function () { frame.remove(); done(); }, 1500); };
        setTimeout(done, 8000);
        document.body.append(frame);
      });
    }));
  }

  /** Restauration globale : crée le joueur s'il manque, dépose les scores de chaque jeu et fait ranger par les jeux. */
  function restoreAll(localUser, data, result) {
    var categories = ONLINE_GAMES.map(function (g) { return data && data[g.id] && data[g.id].category; }).filter(Boolean);
    PlayerUI.configure({ games: GAMES.map(function (g) { return g.id; }) });
    var exists = PlayerUI.players().some(function (n) { return n.toLowerCase() === localUser.toLowerCase(); });
    ONLINE_GAMES.forEach(function (g) {
      if (data && data[g.id]) localStorage.setItem(g.id + ':pending_restore:' + localUser, JSON.stringify(data[g.id]));
    });
    if (exists) PlayerUI.select(localUser); else PlayerUI.create(localUser, categories[0] || 1, result && result.description);
    return applyInGames();
  }

  /** Panneau de scores en ligne pour un joueur : un total d'étoiles par jeu, et le challenge d'OrthoStar. */
  function onlineHost(player, onRestored) {
    var month = currentMonth(), label = monthLabel(month), metrics = [];
    ONLINE_GAMES.forEach(function (g) {
      metrics.push({
        id: g.id + '/stars:' + month, name: 'stars:' + month, game: g.id,
        label: g.name + ' : total d\'étoiles de ' + label,
        format: function (v) { return '★ ' + v; },
        value: function () { return player.stars[g.id] || 0; },
      });
      if (g.challenge) {
        metrics.push({
          id: g.id + '/challenge:' + month, name: 'challenge:' + month, game: g.id,
          label: g.name + ' : challenge total de ' + label,
          format: function (v) { return v + ' pts'; },
          value: function () { return player.challenge[g.id] || 0; },
        });
      }
    });
    return {
      getLocalUser: function () { return player.name; },
      compile: function () { return compileAll(player.name); },
      restore: restoreAll,
      onRestored: onRestored,
      category: function () { return player.category; },
      onShared: function () { location.href = 'classement.html'; },
      metrics: metrics,
      buttonClass: 'btn primary',
    };
  }

  /** Profil : joueur sélectionné (ou choix du joueur), puis, pour le joueur sélectionné, ses groupes et ses scores par jeu. */
  function renderProfile(target) {
    var redraw = function () { target.textContent = ''; renderProfile(target); refreshNav(); };
    PlayerUI.configure({
      games: GAMES.map(function (g) { return g.id; }), primaryClass: 'btn primary', ghostClass: 'btn ghost',
      onChange: redraw,
      helpUrl: 'aide.html',
      restoreHost: function () { return { metrics: [], restore: restoreAll, onRestored: redraw, buttonClass: 'btn primary' }; },
    });
    var current = PlayerUI.selected();
    var player = current && readPlayers().filter(function (p) { return p.name.toLowerCase() === current.toLowerCase(); })[0];
    if (current && !player) player = { name: current, category: PlayerUI.categoryOf(current), stars: {}, challenge: {}, total: 0 };
    var block = el('div');
    target.append(block);
    PlayerUI.render(block);
    if (!player) return;
    player.category = player.category || PlayerUI.categoryOf(current);
    var online = el('div');
    target.append(online);
    var backupBox = el('div');
    PlayerUI.renderOnline(online, onlineHost(player, redraw), backupBox);
    var rows = GAMES.map(function (g) {
      var played = Object.prototype.hasOwnProperty.call(player.stars, g.id);
      var cells = [el('td', {}, [el('a', { href: g.url, text: g.name })]),
        played ? starsCell(player.stars[g.id]) : el('td', { class: 'num empty', text: 'pas joué' })];
      cells.push(g.challenge
        ? el('td', { class: 'num', text: player.challenge[g.id] ? player.challenge[g.id] + ' pts' : '-' })
        : el('td', { class: 'num empty', text: '' }));
      return el('tr', {}, cells);
    });
    rows.push(el('tr', {}, [el('td', { class: 'total', text: 'Total' }), starsCell(player.total, 'total'), el('td')]));
    target.append(el('h2', { text: 'Mes étoiles et challenges' }),
      el('table', {}, [el('thead', {}, [el('tr', {}, [el('th', { text: 'Jeu' }), el('th', { class: 'num', text: 'Étoiles' }), el('th', { class: 'num', text: 'Challenge de ' + monthLabel(currentMonth()) })])]), el('tbody', {}, rows)]));
    target.append(el('p', { class: 'note', text: 'Ce profil reste sur ce navigateur. Le détail des scores est dans chaque jeu. Tes scores ne rejoignent un classement de groupe que si tu rejoins un groupe et que tu choisis de les partager.' }));
    target.append(backupBox);
  }

  /** Classement général : somme des étoiles de tous les jeux, par joueur de ce navigateur. */
  function renderRanking(target) {
    var players = readPlayers();
    if (players.length === 0) return emptyMessage(target);
    var listed = players.filter(function (p) { return p.total > 0; });
    if (listed.length === 0) { target.append(el('p', { class: 'empty', text: 'Aucune étoile gagnée pour le moment.' })); return renderGroupRankings(target, players); }
    var head = el('tr', {}, [el('th', { class: 'num', text: '#' }), el('th', { text: 'Joueur' })]
      .concat(GAMES.map(function (g) { return el('th', { class: 'num', text: g.name }); }))
      .concat([el('th', { class: 'num', text: 'Total' })]));
    var rank = 0, last = null;
    var rows = listed.map(function (p, i) {
      if (p.total !== last) { rank = i + 1; last = p.total; }
      return el('tr', {}, [el('td', { class: 'rank', text: String(rank) }), el('td', {}, [playerCell(p)])]
        .concat(GAMES.map(function (g) {
          return Object.prototype.hasOwnProperty.call(p.stars, g.id) ? starsCell(p.stars[g.id]) : el('td', { class: 'num empty', text: '-' });
        }))
        .concat([starsCell(p.total, 'total')]));
    });
    target.append(el('table', {}, [el('thead', {}, [head]), el('tbody', {}, rows)]));
    target.append(el('p', { class: 'note', text: 'Total des étoiles de tous les jeux, pour les joueurs de ce navigateur.' }));
    renderGroupRankings(target, players);
  }

  /** Classements des groupes du joueur sélectionné, jeu par jeu : étoiles et challenge du mois. */
  function renderGroupRankings(target, players) {
    var current = selectedPlayer();
    var player = current && players.filter(function (p) { return p.name.toLowerCase() === current.toLowerCase(); })[0];
    if (!player || !window.ScoringUI) return;
    var host = onlineHost(player);
    var box = el('div');
    target.append(el('h2', { text: 'Mes groupes' }), box);
    window.ScoringUI.renderRanking(box, host);
  }

  window.EduStar = { renderNav: renderNav, renderProfile: renderProfile, renderRanking: renderRanking, readPlayers: readPlayers };
})();
