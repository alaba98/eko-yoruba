/* Ẹ̀kọ́ Yorùbá — Real speakers: graded listening sets recorded by native Nigerian speakers
 * (Google OpenSLR 86, CC BY-SA 4.0). Library list (#listening) and one page per set (#ls-…).
 * Listen first: the text is hidden until you ask for it. */
(function () {
  'use strict';
  var E = window.EKO, Y = window.Yoruba;
  var $ = E.$, $$ = E.$$, esc = E.esc, views = E.views;
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

  function item(id) { return E.idx.items.get(id); }
  function heard(L) { return L.lines.filter(function (l) { var c = E.state().cards[l.id]; return c && c.n >= 1; }).length; }

  views.listening = function () {
    var C = E.content(), sets = C.listening || [];
    var by = {}; sets.forEach(function (L) { (by[L.level] = by[L.level] || []).push(L); });
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a></div><h1>Real speakers</h1><span class="yo-title" lang="yo">Ohùn gidi</span>' +
      '<p class="muted">Every other recording in the app is a computer voice. These are real Nigerians reading Yoruba sentences: faster, with different voices and the natural glides and contractions you will hear in conversation. Listen first; open the text only when you need it.</p></div>' +
      LEVELS.filter(function (lv) { return by[lv]; }).map(function (lv) {
        return '<h2>' + lv + '</h2><div class="panel">' + by[lv].map(function (L) {
          var n = heard(L);
          return '<a class="panel-row" href="#' + L.id + '"><div class="grow stack-s" style="gap:4px"><div class="spread"><span>' + esc(L.title) + '</span><span class="small muted tnum">' + (n ? n + '/' : '') + L.lines.length + '</span></div>' +
            (L.titleYo ? '<span class="yo small" lang="yo">' + esc(L.titleYo) + '</span>' : '') + '</div></a>';
        }).join('') + '</div>';
      }).join('') +
      '<p class="small muted">Recordings: Google, “Crowdsourced high-quality Yoruba speech” (OpenSLR 86, Gutkin et al. 2020), CC BY-SA 4.0. Transcripts lightly corrected; translations by Claude.</p></div>';
  };

  views.listenSet = function (id) {
    var L = E.idx.listening && E.idx.listening.get(id);
    if (!L) return '<div class="empty">This listening set was not found. <a href="#listening">All sets</a></div>';
    var showAll = !!E.ui.lsShow;
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a> › <a href="#listening">Real speakers</a></div>' +
      '<h1>' + esc(L.title) + '</h1>' + (L.titleYo ? '<span class="yo-title" lang="yo">' + esc(L.titleYo) + '</span>' : '') +
      '<p class="muted">' + E.inline(L.intro || '') + '</p></div>' +
      '<div class="row"><button class="btn small" id="ls-all">' + E.ICON.play + ' Play all</button>' +
      '<label class="switch small"><input type="checkbox" id="ls-show"' + (showAll ? ' checked' : '') + '><span>Show all the text</span></label>' +
      (E.startPracticeFor ? '' : '') + '</div>' +
      '<ol class="lsn-lines">' + L.lines.map(function (l, i) {
        var it = item(l.id) || l;
        return '<li class="lsn-line" id="lsl-' + i + '"><div class="spread" style="align-items:center;flex-wrap:nowrap"><span class="small muted">' + (i + 1) + ' · ' + (l.speaker === 'man' ? 'man' : 'woman') + '</span><span class="row" style="gap:4px;flex:none">' + E.playBtn(it) + '</span></div>' +
          '<details' + (showAll ? ' open' : '') + '><summary class="small">Show text</summary><div class="yo" lang="yo">' + E.yoHTML(l.yo) + '</div><div class="en">' + E.inline(l.en) + (l.verify ? ' ' + E.verifyChip(true) : '') + '</div>' +
          (l.note ? '<div class="note small">' + E.inline(l.note) + '</div>' : '') + '</details></li>';
      }).join('') + '</ol>' +
      '<p class="small muted">Recordings: Google, OpenSLR 86 (Gutkin et al. 2020), CC BY-SA 4.0. Translations by Claude.</p></div>';
  };

  E.after.push(function (root) {
    var all = $('#ls-all', root); if (!all) return;
    var r = decodeURIComponent(location.hash.slice(1)), L = E.idx.listening.get(r); if (!L) return;
    var show = $('#ls-show', root);
    if (show) show.onchange = function () { E.ui.lsShow = show.checked; $$('.lsn-line details', root).forEach(function (d) { d.open = show.checked; }); };
    all.onclick = async function () {
      var my = (E.ui.lsRun = {});
      for (var i = 0; i < L.lines.length && E.ui.lsRun === my && $('#ls-all'); i++) {
        $$('.lsn-line', root).forEach(function (x) { x.classList.remove('active'); });
        var el = $('#lsl-' + i, root); if (el) { el.classList.add('active'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        var it = item(L.lines[i].id) || L.lines[i];
        try { await E.audio.play(it.yo, null); } catch (e) { }
        await new Promise(function (res) { setTimeout(res, 900); });
      }
      $$('.lsn-line', root).forEach(function (x) { x.classList.remove('active'); });
    };
  });
})();
