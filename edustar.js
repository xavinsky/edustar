// Menu commun d'EduStar et lecture des étoiles gagnées dans les jeux.
//
// Les jeux sont des sites voisins sur tekio.org : ils partagent donc le stockage local du navigateur. Chaque jeu tient à
// jour, pour chaque joueur, une entrée `<jeu>:leaderboard:<joueur>` = { name, totalStars, ... } ; EduStar les lit sans
// rien écrire.
(function () {
  var GAMES = [
    { id: 'orthostar', name: 'OrthoStar', url: '../orthostar/', challenge: true },
    { id: 'verbstar', name: 'VerbStar', url: '../verbstar/' },
  ];
  // Mois de la première version : base des records sans mois (identique à FIRST_RELEASE_MONTH des jeux).
  var FIRST_RELEASE_MONTH = '2026-12';

  function currentMonth() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function monthLabel(m) { var p = m.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); }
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
  function renderNav(current) {
    var items = PAGES.map(function (p) { return { id: p.id, name: p.name, url: p.url }; })
      .concat(GAMES.map(function (g) { return { id: g.id, name: g.name, url: g.url }; }));
    var list = el('ul', {}, items.map(function (item, i) {
      var link = el('a', { class: 'item' + (item.id === current ? ' on' : ''), href: item.url, text: item.name });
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

  /** Crée un joueur dans tous les jeux (liste des joueurs, catégorie, entrée de classement), au format des jeux. */
  function createPlayer(name, category) {
    GAMES.forEach(function (g) {
      var listKey = g.id + ':players_list', list = [];
      try { list = JSON.parse(localStorage.getItem(listKey)) || []; } catch (e) { list = []; }
      if (list.indexOf(name) < 0) list.push(name);
      localStorage.setItem(listKey, JSON.stringify(list));
      localStorage.setItem(g.id + ':profile:' + name, JSON.stringify({ category: category }));
      var entryKey = g.id + ':leaderboard:' + name;
      if (!localStorage.getItem(entryKey)) localStorage.setItem(entryKey, JSON.stringify({ name: name, category: category, totalStars: 0 }));
    });
  }

  /** Formulaire « Nouveau joueur » : pseudo et catégorie (aucune présélection). */
  function newPlayerForm(onCreated) {
    var box = el('div', { class: 'newplayer' });
    var open = el('button', { type: 'button', class: 'btn primary', text: 'Nouveau joueur' });
    var form = el('form', { class: 'newform', hidden: true });
    var nick = el('input', { type: 'text', maxlength: '20', autocomplete: 'off', placeholder: 'Mon pseudo' });
    var radios = [[1, 'collégien ou étranger'], [2, 'lycéen ou adulte']].map(function (c) {
      var r = el('input', { type: 'radio', name: 'cat', value: String(c[0]) });
      return el('label', {}, [r, ' ' + c[1] + ' ']);
    });
    var msg = el('p', { class: 'msg' });
    form.append(el('label', {}, ['Pseudo du joueur ', nick]), el('div', {}, [el('span', { text: 'Je suis : ' })].concat(radios)),
      el('button', { type: 'submit', class: 'btn primary', text: 'Créer le joueur' }), msg);
    open.addEventListener('click', function () { form.hidden = !form.hidden; if (!form.hidden) nick.focus(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = nick.value.trim(), chosen = form.querySelector('input[name="cat"]:checked');
      if (!name) { msg.textContent = 'Indique un pseudo.'; return; }
      if (!chosen) { msg.textContent = 'Choisis ta catégorie : collégien ou adulte.'; return; }
      if (readPlayers().some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })) { msg.textContent = 'Ce pseudo existe déjà sur ce navigateur.'; return; }
      try { createPlayer(name, Number(chosen.value)); } catch (err) { msg.textContent = 'Stockage du navigateur indisponible.'; return; }
      onCreated();
    });
    box.append(open, form);
    return box;
  }

  /** Panneau de scores en ligne pour un joueur : un total d'étoiles par jeu, et le challenge d'OrthoStar. */
  function onlineHost(player) {
    var month = currentMonth(), label = monthLabel(month), metrics = [];
    GAMES.forEach(function (g) {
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
      category: function () { return player.category; },
      metrics: metrics,
      onClose: function () { var c = document.getElementById('content'); if (c) { c.textContent = ''; renderProfile(c); } },
      buttonClass: 'btn primary',
    };
  }

  function onlineBlock(player) {
    var box = el('div', { class: 'online' });
    if (!window.ScoringUI) return box;
    box.innerHTML = window.ScoringUI.groupsBlockHtml(player.name, { primaryClass: 'btn primary', ghostClass: 'btn ghost', noBackup: true });
    Array.prototype.forEach.call(box.querySelectorAll('[data-sc-open]'), function (b) {
      b.addEventListener('click', function () { window.ScoringUI.configure(onlineHost(player)); window.ScoringUI.open(); });
    });
    return box;
  }

  /** Profil : un bloc par joueur, avec ses étoiles dans chaque jeu. */
  function renderProfile(target) {
    var players = readPlayers();
    target.append(newPlayerForm(function () { target.textContent = ''; renderProfile(target); }));
    if (players.length === 0) return emptyMessage(target);
    var grid = el('div', { class: 'players' });
    players.forEach(function (p) {
      var rows = GAMES.map(function (g) {
        var played = Object.prototype.hasOwnProperty.call(p.stars, g.id);
        return el('tr', {}, [
          el('td', {}, [el('a', { href: g.url, text: g.name })]),
          played ? starsCell(p.stars[g.id]) : el('td', { class: 'num empty', text: 'pas joué' }),
        ]);
      });
      rows.push(el('tr', {}, [el('td', { class: 'total', text: 'Total' }), starsCell(p.total, 'total')]));
      grid.append(el('section', { class: 'player' }, [
        el('h2', { text: p.name }),
        el('table', {}, [el('tbody', {}, rows)]),
        onlineBlock(p),
      ]));
    });
    target.append(grid);
    target.append(el('p', { class: 'note', text: 'Ce profil reste sur ce navigateur. Tes scores ne rejoignent un classement de groupe que si tu rejoins un groupe et que tu choisis de les partager.' }));
  }

  /** Classement général : somme des étoiles de tous les jeux, par joueur de ce navigateur. */
  function renderRanking(target) {
    var players = readPlayers();
    if (players.length === 0) return emptyMessage(target);
    var head = el('tr', {}, [el('th', { class: 'num', text: '#' }), el('th', { text: 'Joueur' })]
      .concat(GAMES.map(function (g) { return el('th', { class: 'num', text: g.name }); }))
      .concat([el('th', { class: 'num', text: 'Total' })]));
    var rank = 0, last = null;
    var rows = players.map(function (p, i) {
      if (p.total !== last) { rank = i + 1; last = p.total; }
      return el('tr', {}, [el('td', { class: 'rank', text: String(rank) }), el('td', { text: p.name })]
        .concat(GAMES.map(function (g) {
          return Object.prototype.hasOwnProperty.call(p.stars, g.id) ? starsCell(p.stars[g.id]) : el('td', { class: 'num empty', text: '-' });
        }))
        .concat([starsCell(p.total, 'total')]));
    });
    target.append(el('table', {}, [el('thead', {}, [head]), el('tbody', {}, rows)]));
    target.append(el('p', { class: 'note', text: 'Total des étoiles de tous les jeux, pour les joueurs de ce navigateur. Les classements de groupe, en ligne, sont dans chaque jeu.' }));
  }

  window.EduStar = { renderNav: renderNav, renderProfile: renderProfile, renderRanking: renderRanking, readPlayers: readPlayers };
})();
