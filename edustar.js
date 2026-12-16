// Menu commun d'EduStar et lecture des étoiles gagnées dans les jeux.
//
// Les jeux sont des sites voisins sur tekio.org : ils partagent donc le stockage local du navigateur. Chaque jeu tient à
// jour, pour chaque joueur, une entrée `<jeu>:leaderboard:<joueur>` = { name, totalStars, ... } ; EduStar les lit sans
// rien écrire.
(function () {
  var GAMES = [
    { id: 'orthostar', name: 'OrthoStar', url: '../orthostar/' },
    { id: 'verbstar', name: 'VerbStar', url: '../verbstar/' },
  ];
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
      homeLink('https://tekio.org/', 'Retour à tekio.org', 'tux.png', 'tekio.org'),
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
        players[entry.name.toLowerCase()] = { name: entry.name, stars: Number(entry.totalStars) || 0 };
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
        var player = byName[key] || (byName[key] = { name: found[key].name, stars: {}, total: 0 });
        player.stars[game.id] = found[key].stars;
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

  /** Profil : un bloc par joueur, avec ses étoiles dans chaque jeu. */
  function renderProfile(target) {
    var players = readPlayers();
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
      ]));
    });
    target.append(grid);
    target.append(el('p', { class: 'note', text: 'Les étoiles viennent des jeux joués sur ce navigateur. Le détail, les groupes et le partage des scores sont dans le profil de chaque jeu.' }));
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
