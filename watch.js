/* ტესტის დაკვირვება (ტექსტის გააზრება):
   – სამუშაო დრო ითვლება მხოლოდ მაშინ, როცა გვერდი ჩანს, ფანჯარა აქტიურია და მოსწავლე ბოლო 3 წუთში რამეს აკეთებდა
     (ჩაკეცილი, სხვა ფანჯრით დაფარული ან უმოქმედოდ დატოვებული გვერდის დრო აღარ ემატება);
   – აღირიცხება კოპირება (ტექსტით), სქრინშოტის ღილაკები, მარჯვენა ღილაკი და გვერდიდან გასვლა.
   გამოყენება: LIT_WATCH.init(fn) – fn აბრუნებს მიმდინარე ტესტის გასაღებს (ან null-ს, თუ ტესტი არ მიმდინარეობს). */
(function () {
  if (window.LIT_WATCH) return;
  var IDLE = 3 * 60 * 1000, CAP = 20000, P = 'lit-watch:';
  var keyFn = function () { return null; };
  var last = Date.now(), lastAct = Date.now(), awayAt = null;
  // კოპირებისას / სქრინშოტისას მასწავლებელს მაშინვე ეგზავნება შეტყობინება (რამდენიმე წამში, ერთად)
  var alertFn = null, alertT = null;
  function alarm() {
    var k = key(); if (!alertFn || !k) return;
    clearTimeout(alertT);
    alertT = setTimeout(function () { try { alertFn(k, rec(k)); } catch (e) {} }, 4000);
  }

  function load(k) { try { return JSON.parse(localStorage.getItem(P + k) || 'null'); } catch (e) { return null; } }
  function rec(k) {
    var r = load(k);
    if (!r) r = { ms: 0, copies: [], nCopy: 0, shots: 0, ctx: 0, nAway: 0, away: 0 };
    return r;
  }
  function put(k, r) { try { localStorage.setItem(P + k, JSON.stringify(r)); } catch (e) {} }
  function key() { try { var k = keyFn(); return k ? String(k) : null; } catch (e) { return null; } }
  function here() { return document.visibilityState !== 'hidden' && (!document.hasFocus || document.hasFocus()); }

  function tick() {
    var now = Date.now(), d = now - last; last = now;
    var k = key(); if (!k) return;
    var r = rec(k);
    if (here() && now - lastAct < IDLE) r.ms += Math.min(Math.max(d, 0), CAP);
    put(k, r);
  }
  function note(fn) { var k = key(); if (!k) return; tick(); var r = rec(k); fn(r); put(k, r); }

  // მოსწავლის აქტივობა
  var bump = function () { lastAct = Date.now(); };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input'].forEach(function (t) {
    window.addEventListener(t, bump, { passive: true, capture: true });
  });
  document.addEventListener('scroll', bump, { passive: true, capture: true });

  // გვერდიდან გასვლა / დაბრუნება
  function leave() { if (awayAt === null && key()) { tick(); awayAt = Date.now(); } }
  function back() {
    if (awayAt === null) return;
    var d = Date.now() - awayAt; awayAt = null; last = Date.now(); lastAct = Date.now();
    if (d < 1500) return;
    note(function (r) { r.nAway++; r.away += Math.min(d, 6 * 3600 * 1000); });
  }
  document.addEventListener('visibilitychange', function () { document.visibilityState === 'hidden' ? leave() : (here() && back()); });
  window.addEventListener('blur', leave);
  window.addEventListener('focus', function () { if (document.visibilityState !== 'hidden') back(); });
  window.addEventListener('pagehide', function () { leave(); tick(); });

  // კოპირება / ამოჭრა
  function copied(e) {
    var t = '';
    try { t = String(window.getSelection ? window.getSelection() : '').trim(); } catch (x) {}
    if (!t) { var a = document.activeElement; try { if (a && a.value != null) t = String(a.value).slice(a.selectionStart, a.selectionEnd).trim(); } catch (x) {} }
    if (!t) return;
    note(function (r) {
      r.nCopy++;
      if (r.copies.length < 15) r.copies.push({ at: Date.now(), n: t.length, t: t.replace(/\s+/g, ' ').slice(0, 300) });
    });
    alarm();
  }
  document.addEventListener('copy', copied, true);
  document.addEventListener('cut', copied, true);
  document.addEventListener('contextmenu', function () { note(function (r) { r.ctx++; }); }, true);

  // სქრინშოტი (კომპიუტერზე: PrtSc, Win+Shift+S, Mac-ზე Cmd+Shift+3/4/5; ტელეფონზე ბრაუზერი ამას ვერ ხედავს)
  var lastShot = 0;
  function shot() { var now = Date.now(); if (now - lastShot < 1500) return; lastShot = now; note(function (r) { r.shots++; }); alarm(); }
  function keys(e) {
    var k = e.key || '', c = e.code || '';
    if (k === 'PrintScreen' || c === 'PrintScreen' || e.keyCode === 44) return shot();
    if (e.shiftKey && e.metaKey && /^(s|S|3|4|5)$/.test(k)) return shot();
    if (e.shiftKey && e.metaKey && /^(KeyS|Digit3|Digit4|Digit5)$/.test(c)) return shot();
  }
  window.addEventListener('keydown', keys, true);
  window.addEventListener('keyup', function (e) { if ((e.key || '') === 'PrintScreen' || e.keyCode === 44) shot(); }, true);

  setInterval(tick, 5000);

  function mins(ms) {
    var s = Math.round(ms / 1000), m = Math.floor(s / 60);
    return m ? m + ' წთ ' + (s % 60) + ' წმ' : s + ' წმ';
  }

  window.LIT_WATCH = {
    init: function (fn) { keyFn = fn || keyFn; last = Date.now(); },
    onAlert: function (fn) { alertFn = fn; },
    tick: tick,
    ms: function (k) { tick(); var r = load(String(k)); return r ? r.ms : 0; },
    report: function (k) { tick(); return load(String(k)) || rec(String(k)); },
    flagged: function (r) { return !!(r && (r.nCopy || r.shots || r.away >= 60000 || r.nAway >= 3)); },
    // მოკლე ტექსტი იმეილისთვის
    summary: function (k) {
      var r = this.report(k), out = ['სამუშაო (აქტიური) დრო: ' + mins(r.ms)];
      out.push('კოპირება: ' + (r.nCopy ? r.nCopy + '-ჯერ' : 'არა'));
      r.copies.forEach(function (c, i) { out.push('  ' + (i + 1) + ') ' + new Date(c.at).toLocaleTimeString('ka-GE') + ' – ' + c.n + ' სიმბოლო: „' + c.t + (c.n > c.t.length ? '…' : '') + '“'); });
      out.push('სქრინშოტის ღილაკი: ' + (r.shots ? r.shots + '-ჯერ' : 'არა'));
      out.push('გვერდიდან გასვლა: ' + (r.nAway ? r.nAway + '-ჯერ, სულ ' + mins(r.away) : 'არა'));
      if (r.ctx) out.push('მარჯვენა ღილაკი (კონტექსტური მენიუ): ' + r.ctx + '-ჯერ');
      return out.join('\n');
    },
    clear: function (k) { try { localStorage.removeItem(P + k); } catch (e) {} },
    mins: mins
  };
})();
