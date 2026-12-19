/* Ẹ̀kọ́ Yorùbá — Speaking: graded speaking tasks (#speaking, #sp-…) and a guide to practising with real people (#speak-guide).
 * Each task: goal, useful phrases, a model answer to build line by line, then the whole task aloud from memory. */
(function () {
  'use strict';
  var E = window.EKO;
  var $ = E.$, $$ = E.$$, esc = E.esc, views = E.views;
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

  function item(id) { return E.idx.items.get(id); }
  function practised(T) { return T.model.filter(function (l) { var c = E.state().cards[l.id]; return c && c.n >= 1; }).length; }
  function lineHTML(l, hide) {
    var it = item(l.id) || l;
    return '<li class="lsn-line"><div class="spread" style="align-items:center;flex-wrap:nowrap"><span class="en">' + E.inline(l.en) + '</span><span class="row" style="gap:4px;flex:none">' + E.playBtn(it) + '</span></div>' +
      (hide ? '<details><summary class="small">Show Yoruba</summary><div class="yo" lang="yo">' + E.yoHTML(l.yo) + '</div></details>' : '<div class="yo" lang="yo">' + E.yoHTML(l.yo) + '</div>') + E.verifyChip(l.verify) + '</li>';
  }
  E.speakLineHTML = lineHTML;

  views.speaking = function () {
    var C = E.content(), tasks = C.speaking || [];
    var by = {}; tasks.forEach(function (T) { (by[T.level] = by[T.level] || []).push(T); });
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a></div><h1>Speaking</h1><span class="yo-title" lang="yo">Ẹ jẹ́ ká sọ̀rọ̀</span>' +
      '<p class="muted">Fluency comes from speaking, not only from knowing. Each task gives you a real situation, the phrases you need and a model answer. Say every line out loud, then do the whole task from memory. It feels odd on a train; whisper it, it still works.</p></div>' +
      '<a class="card" href="#roadmap" style="text-decoration:none;color:inherit;display:grid;gap:4px"><span class="section-label">The big picture</span><strong>The road to fluency</strong><span class="small muted">How long each level takes and what to do at each stage.</span></a>' +
      '<a class="card" href="#speak-guide" style="text-decoration:none;color:inherit;display:grid;gap:4px"><span class="section-label">Next step</span><strong>Talk to real people</strong><span class="small muted">Tutors, language exchange, family, and Yoruba media to listen to at each level.</span></a>' +
      LEVELS.filter(function (lv) { return by[lv]; }).map(function (lv) {
        return '<h2>' + lv + '</h2><div class="panel">' + by[lv].map(function (T) {
          var n = practised(T);
          return '<a class="panel-row" href="#' + T.id + '"><div class="grow stack-s" style="gap:4px"><div class="spread"><span>' + esc(T.title) + '</span><span class="small muted tnum">' + (n ? n + '/' + T.model.length : '') + '</span></div>' +
            '<span class="small muted">' + esc(T.task) + '</span></div></a>';
        }).join('') + '</div>';
      }).join('') + '</div>';
  };

  views.speakTask = function (id) {
    var T = E.idx.speaking && E.idx.speaking.get(id);
    if (!T) return '<div class="empty">This speaking task was not found. <a href="#speaking">All tasks</a></div>';
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a> › <a href="#speaking">Speaking</a></div>' +
      '<h1>' + esc(T.title) + '</h1>' + (T.titleYo ? '<span class="yo-title" lang="yo">' + esc(T.titleYo) + '</span>' : '') + '</div>' +
      '<div class="callout"><span class="label">Your task · ' + esc(T.level) + '</span>' + E.inline(T.task) + '</div>' +
      (T.tip ? '<p class="small">' + E.inline(T.tip) + '</p>' : '') +
      '<h2>Useful phrases</h2><ol class="lsn-lines">' + T.phrases.map(function (l) { return lineHTML(l, false); }).join('') + '</ol>' +
      '<h2>Model answer</h2><p class="small muted">Read the English, say it in Yoruba out loud, then check. When you can do every line, do the whole task without looking.</p>' +
      '<div class="row"><button class="btn small" id="sp-all">' + E.ICON.play + ' Play the model answer</button><a class="btn small" href="#lesson-' + esc(T.id) + '">Practise as a lesson</a></div>' +
      '<ol class="lsn-lines" id="sp-model">' + T.model.map(function (l) { return lineHTML(l, true); }).join('') + '</ol></div>';
  };

  var LINK = function (url, label) { return '<a href="' + url + '" target="_blank" rel="noopener">' + esc(label) + '</a>'; };
  views.speakGuide = function () {
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a> › <a href="#speaking">Speaking</a></div>' +
      '<h1>Talk to real people</h1><span class="yo-title" lang="yo">Bá àwọn èèyàn sọ̀rọ̀</span>' +
      '<p class="muted">An app can take you to about B1. Past that, what makes the difference is hours of real conversation and real listening. Here is how to get them, from your first week.</p></div>' +
      '<div class="card stack-s"><span class="section-label">A simple weekly plan</span><ul class="small" style="margin:0;padding-left:1.2em;display:grid;gap:6px">' +
        '<li><strong>Every day (15–20 min, on the train):</strong> your lesson and reviews here. Say every Yoruba line out loud, even quietly.</li>' +
        '<li><strong>From A1:</strong> one short conversation a week with a tutor or a patient relative. Use the speaking task for your level as the plan for the call.</li>' +
        '<li><strong>From A2:</strong> a language-exchange partner: half the time in English for them, half in Yoruba for you. Send voice notes.</li>' +
        '<li><strong>From B1:</strong> one piece of real Yoruba media every week: a news story, a film scene, an episode of a podcast. Listen first, then look up only what stops you.</li>' +
        '<li><strong>From B2:</strong> hold whole conversations in Yoruba. Ask people to answer you in Yoruba, not English.</li></ul></div>' +
      '<h2>People to practise with</h2><div class="panel">' +
        '<div class="panel-row"><div class="stack-s" style="gap:4px"><strong>Tutors</strong><span class="small">' + LINK('https://www.italki.com/en/teachers/yoruba', 'italki: Yoruba teachers') + ' lists native Yoruba tutors for one-to-one video lessons, with low-cost trial lessons. Ask for conversation practice at your level, not a grammar course: you have the grammar here.</span></div></div>' +
        '<div class="panel-row"><div class="stack-s" style="gap:4px"><strong>Language exchange</strong><span class="small">' + LINK('https://www.hellotalk.com/partners/exchange/yoruba', 'HelloTalk') + ' and ' + LINK('https://tandem.net', 'Tandem') + ' connect you with Yoruba speakers who want to practise English. Free, and good for voice notes and text chats.</span></div></div>' +
        '<div class="panel-row"><div class="stack-s" style="gap:4px"><strong>Family and community</strong><span class="small">If you have Yoruba-speaking relatives or friends, ask them for ten minutes a week in Yoruba only. Tell them your level and ask them to slow down rather than switch to English. Useful lines: <span class="yo" lang="yo">' + E.yoHTML('Ẹ jọ̀ọ́, ẹ bá mi sọ̀rọ̀ ní Yorùbá.') + '</span> (Please speak to me in Yoruba.) <span class="yo" lang="yo">' + E.yoHTML('Ẹ jọ̀ọ́, ẹ rọra sọ̀rọ̀.') + '</span> (Please speak slowly.)</span></div></div>' +
      '</div>' +
      '<h2>Things to listen to</h2><div class="panel">' +
        '<div class="panel-row"><div class="stack-s" style="gap:4px"><strong>Now (A1–A2)</strong><span class="small">The <a href="#listening">Real speakers</a> recordings in this app, and learner podcasts such as ' + LINK('https://podcasts.apple.com/podcast/id1638542423', 'LinguaNaija Yoruba') + ' and ' + LINK('https://podcasts.apple.com/podcast/id506561042', 'Yorùbá Yé Mi') + ' (from the University of Texas course of the same name).</span></div></div>' +
        '<div class="panel-row"><div class="stack-s" style="gap:4px"><strong>B1 and up</strong><span class="small">' + LINK('https://www.bbc.com/yoruba', 'BBC News Yorùbá') + ' has short news videos and articles in standard Yoruba; read the article after you have watched. Yoruba-language films on YouTube are great for everyday speech; turn on subtitles at first.</span></div></div>' +
        '<div class="panel-row"><div class="stack-s" style="gap:4px"><strong>B2 and up</strong><span class="small">Radio, sermons, comedy skits, interviews, family WhatsApp voice notes: anything where people talk fast and naturally. Proverbs and idioms start to make sense here; collect the ones you hear.</span></div></div>' +
      '</div>' +
      '<p class="small muted">Links open outside the app. Prices and availability change; check the sites themselves.</p></div>';
  };


  /* The road to fluency: hours, stages, the daily routine. */
  views.roadmap = function () {
    var st = E.state(), studied = Object.keys(st.cards || {}).length;
    var row = function (lv, hrs, words, can, app, out) {
      return '<div class="panel-row"><div class="stack-s" style="gap:6px"><div class="spread"><strong>' + lv + '</strong><span class="small muted">' + hrs + '</span></div>' +
        '<span class="small"><strong>You can:</strong> ' + can + '</span><span class="small"><strong>In the app:</strong> ' + app + '</span><span class="small"><strong>Outside the app:</strong> ' + out + '</span>' +
        '<span class="small muted">Vocabulary to aim for: ' + words + '</span></div></div>';
    };
    return '<div class="stack"><div class="page-head"><div class="crumbs"><a href="#library">Library</a></div><h1>The road to fluency</h1><span class="yo-title" lang="yo">Bí a ṣe ń mọ èdè dáadáa</span>' +
      '<p class="muted">Fluency is reachable, and this course is built to take you most of the way. Here is an honest picture of how long it takes, what each stage looks like, and what to add outside the app.</p></div>' +
      '<div class="card stack-s"><span class="section-label">How long it takes</span>' +
        '<p class="small" style="margin:0">Cambridge English estimates the guided study hours an English learner needs, counted from zero: about <strong>180–200 hours</strong> for A2, <strong>350–400</strong> for B1, <strong>500–600</strong> for B2 and <strong>700–800</strong> for C1. A language that differs a lot from English (new sounds, tones, different grammar) usually needs more: the US Foreign Service Institute plans 1,100 to 2,200 classroom hours for its hardest languages to reach professional level.</p>' +
        '<p class="small" style="margin:0">So think in years, not weeks. Thirty minutes a day is about 180 hours a year; two 30-minute train rides on weekdays is about 250. At that pace, expect A2 in about a year and B1 in about two, with B2 and C1 after that, faster if you add conversation and listening on top.</p>' +
        '<p class="small muted" style="margin:0">You have studied ' + studied + ' items so far. Every review counts.</p></div>' +
      '<div class="card stack-s"><span class="section-label">Your daily routine (15–30 minutes)</span><ol class="small" style="margin:0;padding-left:1.2em;display:grid;gap:4px">' +
        '<li><a href="#review">Reviews due</a> first (5–10 min). Spaced review is what makes words stay.</li>' +
        '<li>The <a href="#learn">next lesson</a> in the course (10–15 min). Say every Yoruba line out loud, even under your breath.</li>' +
        '<li>One piece of listening or speaking: a <a href="#listening">Real speakers</a> set or a <a href="#speaking">speaking task</a> (5 min).</li></ol></div>' +
      '<div class="card stack-s"><span class="section-label">Four rules that matter more than anything else</span><ol class="small" style="margin:0;padding-left:1.2em;display:grid;gap:4px">' +
        '<li><strong>Never skip reviews.</strong> A day of reviews is worth more than a new lesson.</li>' +
        '<li><strong>Say it out loud.</strong> Tones live in your voice, not on the page.</li>' +
        '<li><strong>Listen more than feels necessary.</strong> Understanding comes before speaking; real speech is faster than any lesson.</li>' +
        '<li><strong>Talk to a human every week, from A1.</strong> Ten minutes with a tutor or a patient relative beats an hour of reading about grammar.</li></ol></div>' +
      '<h2>The stages</h2><div class="panel">' +
        row('Start → A1', 'first ~100 hours', 'about 500 words', 'greet people properly, introduce yourself and your family, ask simple questions, buy things, and hear the three tones.', 'the Start and A1 units, the A1 speaking tasks, “When you don\'t understand” phrases.', 'greet family and friends in Yoruba every day; learn to kneel or prostrate when greeting elders.') +
        row('A2', '~200 hours in total', '1,000–1,500 words', 'talk about your day, plans, health, shopping and directions; follow slow, clear speech.', 'the A2 units, Real speakers A2, the A2 readings and speaking tasks.', 'a weekly 10–15 minute call in Yoruba with a tutor or relative; voice notes.') +
        row('B1', '~400 hours in total', '2,000–2,500 words', 'hold everyday conversations, tell a story, give and defend a simple opinion, follow most of a conversation among natives if they slow down a little.', 'the B1 units, readings and listening sets; connected speech (ló, tó, kó); conversation phrases.', 'a language-exchange partner; short BBC News Yorùbá videos; Yoruba films with subtitles.') +
        row('B2', '~600 hours in total', 'about 4,000 words', 'discuss the news, argue a point, follow fast speech on familiar topics, read a newspaper article.', 'the B2 units, news vocabulary, debates, the B2 readings and speaking tasks.', 'whole conversations in Yoruba only; radio and interviews; read one Yoruba news story a day.') +
        row('C1', '800 hours and beyond', '6,000+ words', 'use proverbs and idioms naturally, speak formally at events, understand jokes, songs and elders\' speech.', 'the C1 units, proverbs and idioms, the speech and storytelling tasks.', 'time in a Yoruba-speaking place, Yoruba-only weeks, books, plays and poetry.') +
      '</div>' +
      '<div class="card stack-s"><span class="section-label">How to check your progress</span><p class="small" style="margin:0">Each level ends with a <a href="#learn">checkpoint</a>. The “can do” lists on the <a href="#progress">Progress</a> page are the real test: if you can do them with a native speaker, you are at that level. Ask your tutor or a relative to tell you honestly where you are every few months.</p></div>' +
      '<p class="small muted">Hours: Cambridge English guided learning hours (a guideline for English learners); FSI difficulty categories (US Department of State). Everyone is different; treat these as a rough guide.</p></div>';
  };

  E.after.push(function (root) {
    var all = $('#sp-all', root); if (!all) return;
    var r = decodeURIComponent(location.hash.slice(1)), T = E.idx.speaking.get(r); if (!T) return;
    all.onclick = async function () {
      var my = (E.ui.spRun = {}), rows = $$('#sp-model .lsn-line', root);
      for (var i = 0; i < T.model.length && E.ui.spRun === my && $('#sp-all'); i++) {
        rows.forEach(function (x) { x.classList.remove('active'); });
        if (rows[i]) { rows[i].classList.add('active'); rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        var it = item(T.model[i].id) || T.model[i];
        try { await E.audio.play(it.yo, null); } catch (e) { }
        await new Promise(function (res) { setTimeout(res, 600); });
      }
      rows.forEach(function (x) { x.classList.remove('active'); });
    };
  });
})();
