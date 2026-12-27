/**
 * Dukaan Pro — Hindi/Hinglish AI Voice Agent (100% Free & Offline-Ready Parser)
 * -----------------------------------------------------------------------------
 * Kaise lagayein:
 *   1. Is file (voice-agent.js) ko apne GitHub folder (jahan index.html hai) mein upload karein.
 *   2. Apni index.html ke sabse neeche </body> se theek pehle yeh 1 line jodd dein:
 *      <script src="voice-agent.js"></script>
 */
(function () {
  'use strict';

  /* =========================================================
     AI KEY (Groq / OpenRouter / Gemini / Inferway / koi bhi OpenAI-jaisi service)
     Key app ke More page mein daalein. Wo sirf isi phone mein rehti hai.
     Code mein key kabhi mat likhein, GitHub par sab padh sakte hain.
     ========================================================= */
  var PROVIDERS = [
    { test: /^gsk_/, name: 'Groq', base: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-20b', extra: { reasoning_effort: 'low' } },
    { test: /^sk-or-/, name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', model: 'openrouter/free' },
    { test: /^(AIza|AQ\.)/, name: 'Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash-lite' },
    { test: /^inferway_/, name: 'Inferway', base: 'https://api.inferway.ai/v1', model: 'z-ai/glm-5.3-flash' }
  ];

  function aiConfig() {
    var c = {};
    try {
      c = JSON.parse(localStorage.getItem('dukaan_ai') || '{}');
      if (!c.key) c.key = localStorage.getItem('dukaan_groq_key') || '';
    } catch (e) {}
    if (!c.key) return null;
    var p = PROVIDERS.filter(function (x) { return x.test.test(c.key); })[0];
    var base = (c.base || (p && p.base) || '').replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
    return {
      key: c.key, base: base, model: c.model || (p && p.model) || '',
      name: c.base ? 'Custom' : (p ? p.name : 'Anjaan'),
      extra: (p && !c.base && !c.model && p.extra) || {}
    };
  }

  async function askAI(system, user) {
    var cfg = aiConfig();
    if (!cfg.base || !cfg.model) throw new Error('setup');
    if (!/^https:\/\//i.test(cfg.base)) throw new Error('setup');
    var stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 20000);
    try {
      var body = Object.assign({ model: cfg.model, temperature: 0, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }, cfg.extra);
      var res = await fetch(cfg.base + '/chat/completions', {
        method: 'POST',
        signal: stop.signal,
        headers: { 'Authorization': 'Bearer ' + cfg.key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(String(res.status));
      return String((await res.json()).choices[0].message.content || '').trim();
    } finally {
      clearTimeout(timer);
    }
  }

  function aiError(e) {
    var m = e && e.message;
    if (m === 'setup') return 'Is key ke liye More page par Base URL aur Model bharein';
    if (m === '401' || m === '403') return 'AI key galat ya band hai (' + m + ')';
    if (m === '404' || m === '400') return 'Model ya URL galat hai (' + m + '), More page par badlein';
    if (m === '402') return 'Is AI account mein balance nahi hai';
    if (m === '429') return 'AI ki free limit khatam, thodi der baad';
    return 'AI tak nahi pahunch paye (net, ya service browser se call nahi hone deti)';
  }

  function openCustomer() {
    if (currentView !== 'customerDetail' && currentView !== 'addUdharEntry') return null;
    return udharCustomers.filter(function (c) { return c.id === selectedCustomerId; })[0] || null;
  }

  // AI bas samajhta hai. Save hamesha aapke Confirm ke baad hota hai.
  async function handleSmart(text) {
    if (!aiConfig() || !navigator.onLine) return handleVoiceCommand(text);
    setStatus('🤖 Samajh raha hoon...', false);
    var out = '';
    try {
      var cur = openCustomer();
      var sys = 'Tum ek khad-beej dukaan app ke voice command samajhte ho. Jawab mein sirf JSON ya sirf ek command do, koi aur shabd nahi.\n\n' +
        'A) Agar grahak ne SAMAN udhar liya / khareeda hai (matra jaise kilo, bori, packet, litre boli gayi ho), to sirf yeh JSON:\n' +
        '{"action":"udhar","customer":"naam","mobile":"","items":[{"name":"saman","qty":4,"unit":"kg","rate":500,"rate_unit":"kg","amount":null}],"paid":0,"total_bola":null}\n' +
        '- Ek se zyada saman ho to sab items list mein.\n' +
        '- "500 ke hisab se", "500 rate", "500 bhav", "500 rupaye kilo" = rate (ek unit ka daam).\n' +
        '- "2000 ka", "total 2000" = amount (poora paisa). Jo na bola ho use null rakho, andaza mat lagao.\n' +
        '- total_bola = agar bolne wale ne alag se kul udhar rakam boli ho ("500 udhar add karo"), warna null.\n' +
        '- paid = jo paisa abhi nakad diya.\n\n' +
        'B) Baaki sab ke liye ek command:\n<customer> se <rupaye> jama\n<customer> ko <rupaye> udhar diya\n<customer> reminder\n<customer> khata\n' +
        '<product> <qty> <unit> sale\n<product> <rupaye> rupaye sale\naaj ki sale\naaj ka profit\ntotal udhar\nstock dikhao\ncash memo kholo\nhome\n\n' +
        'Number digits mein. Customer aur saman ka naam list mein ho to bilkul list jaisa likho (Hindi mein bola ho tab bhi). ' +
        'Do naam mil sakte hon ya matlab pakka na ho to UNKNOWN likho.\n' +
        (cur ? 'Abhi khula hua customer: ' + cur.name + ' ("is customer", "iska" = yahi).\n' : '') +
        'Customers: ' + JSON.stringify(udharCustomers.map(function (c) { return c.name; })) + '\n' +
        'Products: ' + JSON.stringify(products.map(function (p) { return p.name; }));
      out = await askAI(sys, text);
    } catch (e) {
      showToast('⚠️ ' + aiError(e) + '. Saada agent chal raha hai');
    }
    out = out.replace(/```(json)?/g, '').trim();
    if (out === 'UNKNOWN') { setStatus('🤔 Pakka samajh nahi aaya, naam aur rakam saaf bolein', false); return; }
    var from = out.indexOf('{'), to = out.lastIndexOf('}');
    if (from !== -1 && to > from) {
      var cmd = null;
      try { cmd = JSON.parse(out.slice(from, to + 1)); } catch (e) {}
      if (cmd && cmd.action === 'udhar' && Array.isArray(cmd.items) && cmd.items.length) return udharWithItems(cmd);
      out = '';
    }
    if (out) setTranscript('"' + text + '" → ' + out);
    return handleVoiceCommand(out || text);
  }

  /* =========================================================
     SAMAN WALI UDHAR ENTRY
     ========================================================= */
  var UNITS = { kilo: 'kg', kilogram: 'kg', 'किलो': 'kg', gram: 'g', gm: 'g', 'ग्राम': 'g', 'क्विंटल': 'quintal', qtl: 'quintal', liter: 'ltr', litre: 'ltr', l: 'ltr', 'लीटर': 'ltr',
    'बोरी': 'bori', 'बैग': 'bag', 'पेटी': 'peti', packet: 'pkt', 'पैकेट': 'pkt', piece: 'pic', pcs: 'pic', 'पीस': 'pic', 'दर्जन': 'dozen' };
  function unitName(u) { u = String(u || '').trim().toLowerCase(); return UNITS[u] || u; }
  function num(x) { var n = parseFloat(x); return n > 0 ? n : 0; }
  function money(n) { return '₹' + (Math.round(n * 100) / 100); }

  // Har line ka unit, rate aur amount app khud nikalta hai (AI ka hisab nahi maante)
  function buildLine(raw) {
    var name = String(raw.name || '').trim(), p = findProd(name);
    var qty = num(raw.qty), unit = unitName(raw.unit) || (p ? p.unit : getBiz().units[0]);
    var rate = num(raw.rate), rateUnit = unitName(raw.rate_unit) || unit, amount = num(raw.amount), note = '';
    function per(ru) { return ru === unit ? 1 : unitFactor({ unit: ru }, unit); }
    if (rate && qty) {
      var f = per(rateUnit);
      // 500 g, rate kilo ka: line ko 0.5 kg bana dein taaki rate saaf dikhe
      if (f === null) note = 'unit check karein';
      else if (rateUnit !== unit) { qty = r3(qty * f); unit = rateUnit; }
      var calc = Math.round(rate * qty * 100) / 100;
      if (amount && Math.abs(amount - calc) > 1) note = 'aapne ' + money(amount) + ' bola, hisab ' + money(calc);
      amount = calc;
    } else if (!amount && qty && p && num(p.sellingPrice)) {
      var pf = unitFactor(p, unit);
      if (pf !== null) {
        if (unit !== p.unit) { qty = r3(qty * pf); unit = p.unit; }
        amount = Math.round(num(p.sellingPrice) * qty * 100) / 100; note = 'product ke rate se';
      }
    }
    return { name: p ? p.name : name, pack: '', qty: qty ? String(qty) : '', unit: unit,
      rate: qty && amount ? String(Math.round(amount / qty * 10000) / 10000) : '', amount: amount, note: note, known: !!p };
  }

  function openUdharForm(c, lines, paid) {
    changeView('addUdharEntry', c.id);
    udharItems = lines.map(function (l) { return { name: l.name, pack: '', qty: l.qty, unit: l.unit, rate: l.rate, amount: l.amount || '' }; });
    var total = lines.reduce(function (a, l) { return a + (l.amount || 0); }, 0);
    udharFormData.totalPrice = total ? total.toFixed(2) : '';
    udharFormData.paidAmount = String(paid || 0);
    udharFormData.udharAmount = Math.max(0, total - (paid || 0)).toFixed(2);
    render();
  }

  async function udharWithItems(cmd) {
    var said = String(cmd.customer || '').trim().toLowerCase();
    var found = udharCustomers.filter(function (c) { return String(c.name).trim().toLowerCase() === said; });
    var cur = openCustomer();
    if (cur && (!said || String(cur.name).trim().toLowerCase() === said)) found = [cur];
    closeSheet();
    if (found.length > 1) { showToast('⚠️ Is naam ke ' + found.length + ' grahak hain, khata kholkar boliye'); changeView('udharCustomers'); return; }
    if (!said && !found.length) { showToast('⚠️ Grahak ka naam boliye'); changeView('udharCustomers'); return; }
    var lines = cmd.items.map(buildLine).filter(function (l) { return l.name; });
    if (!lines.length) { showToast('⚠️ Saman ka naam samajh nahi aaya'); return; }

    var c = found[0], isNew = false;
    if (!c) {
      var mob = await showPrompt('🆕 Naya Grahak: ' + cmd.customer, 'Mobile number dalein:', 'Mobile', 'tel');
      mob = String(mob || '').replace(/\D/g, '');
      if (mob.length < 10) { showToast('⚠️ Sahi mobile number nahi mila, entry save nahi hui'); return; }
      var same = udharCustomers.filter(function (x) { return x.mobile === mob; })[0];
      if (same) c = same;
      else { c = { id: Date.now(), name: String(cmd.customer).trim(), mobile: mob }; isNew = true; }
    }

    var paid = num(cmd.paid);
    var total = Math.round(lines.reduce(function (a, l) { return a + l.amount; }, 0) * 100) / 100;
    if (lines.some(function (l) { return !l.amount; })) {
      showToast('⚠️ Rate pata nahi, form mein bharkar Save karein');
      if (isNew) { udharCustomers.push(c); await saveAll(); }
      openUdharForm(c, lines, paid);
      return;
    }

    var msg = c.name + (isNew ? ' (naya grahak)' : '') + '\n\n' + lines.map(function (l, i) {
      return (i + 1) + '. ' + l.name + ': ' + (l.qty ? l.qty + ' ' + l.unit + ' × ' + money(Number(l.rate)) + ' = ' : '') + money(l.amount) +
        (l.note ? '\n   ⚠️ ' + l.note : '') + (l.known ? '' : '\n   (products mein nahi, stock nahi ghatega)');
    }).join('\n') + '\n\nTotal: ' + money(total) + (paid ? '\nJama: ' + money(paid) : '') + '\nBaki udhar mein judega: ' + money(Math.max(0, total - paid));
    var bola = num(cmd.total_bola);
    if (bola && Math.abs(bola - total) > 1) msg += '\n\n⚠️ Aapne ' + money(bola) + ' bola tha, saman ka hisab ' + money(total) + ' banta hai.';
    msg += '\n\nCancel = form khulega, wahan theek kar sakte hain.';

    speakHindi(c.name + ', total ' + total + ' rupaye. Check karke confirm karein.');
    if (!(await showConfirm('🔴 Udhar mein Saman', msg))) {
      if (isNew) { udharCustomers.push(c); await saveAll(); }
      openUdharForm(c, lines, paid);
      return;
    }
    openUdharForm(c, lines, paid);
    if (!(await saveUdharBill(c, isNew))) return;
    var entry = udharEntries[udharEntries.length - 1];
    changeView('customerDetail', c.id);
    showToast('🔴 ' + money(total) + ' ka saman udhar mein jud gaya');
    await udharBill(entry.id);
  }

  // Bina AI ke: ek saman wala seedha vaakya
  var QTY_RE = /(\d+(?:\.\d+)?)\s*(kilogram|kilo|kg|किलो|gram|gm|ग्राम|g(?![a-z])|quintal|क्विंटल|ltr|liter|litre|लीटर|ml|bori|बोरी|bag|बैग|peti|पेटी|box|pkt|packet|पैकेट|pic|pcs|piece|पीस|dozen|दर्जन)/g;
  function localItem(t) {
    var clean = t.replace(/,/g, '');
    var qtys = clean.match(QTY_RE);
    if (!qtys || qtys.length !== 1) return null;
    var q = new RegExp(QTY_RE.source).exec(clean);
    var r = clean.match(/(\d+(?:\.\d+)?)\s*(?:rupaye\s*|रुपये\s*|रुपए\s*)?(?:ke|के)\s*(?:hisab|hisaab|हिसाब|bhav|भाव|rate|रेट)/) ||
      clean.match(/(?:rate|रेट|bhav|भाव)\s*(\d+(?:\.\d+)?)/);
    var p = findProductInText(t);
    return { name: p ? p.name : '', qty: q[1], unit: q[2], rate: r ? r[1] : null };
  }

  // More page par AI key ka box
  var appRender = window.render;
  window.render = function () {
    appRender.apply(this, arguments);
    if (isLocked || currentView !== 'more') return;
    var cfg = aiConfig(), saved = {};
    try { saved = JSON.parse(localStorage.getItem('dukaan_ai') || '{}'); } catch (e) {}
    function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
    document.getElementById('app').insertAdjacentHTML('beforeend',
      '<div class="card"><div class="card-title">🤖 Voice AI Key</div>' +
      '<div class="item-sub" style="margin-bottom:8px;">Groq, OpenRouter, Gemini, Inferway: sirf key paste karein. Abhi: <b>' + (cfg ? esc(cfg.name + ' • ' + cfg.model) : 'koi key nahi') + '</b></div>' +
      '<div class="input-group"><input id="ai-key" type="password" autocomplete="off" placeholder="' + (cfg ? 'Key lagi hui hai (badalne ke liye nayi paste karein)' : 'API key yahan paste karein') + '"></div>' +
      '<div class="input-group"><label>Model (khali = apne aap)</label><input id="ai-model" autocomplete="off" value="' + esc(saved.model) + '"></div>' +
      '<div class="input-group"><label>Base URL (sirf doosri service ke liye)</label><input id="ai-base" autocomplete="off" placeholder="https://.../v1" value="' + esc(saved.base) + '"></div>' +
      '<div class="grid-2"><button class="btn btn-brand" id="ai-save">Save aur Test</button><button class="btn btn-soft" id="ai-del">Key Hatayein</button></div>' +
      '<div class="item-sub" id="ai-result"></div></div>');
    document.getElementById('ai-save').onclick = async function () {
      var key = document.getElementById('ai-key').value.trim() || (cfg && cfg.key) || '';
      if (!key) { showToast('⚠️ Key paste karein'); return; }
      localStorage.setItem('dukaan_ai', JSON.stringify({ key: key, model: document.getElementById('ai-model').value.trim(), base: document.getElementById('ai-base').value.trim() }));
      localStorage.removeItem('dukaan_groq_key');
      render();
      var box = document.getElementById('ai-result'), now = aiConfig();
      box.textContent = '⏳ Test ho raha hai...';
      try {
        await askAI('Reply with the single word OK.', 'test');
        box.textContent = '✅ ' + now.name + ' chal raha hai';
      } catch (e) {
        box.textContent = '❌ ' + aiError(e);
      }
    };
    document.getElementById('ai-del').onclick = function () {
      localStorage.removeItem('dukaan_ai');
      localStorage.removeItem('dukaan_groq_key');
      showToast('Key hata di');
      render();
    };
  };

  /* =========================================================
     1. INJECT VOICE AGENT UI STYLES (FLOATING MIC + OVERLAY)
     ========================================================= */
  var style = document.createElement('style');
  style.textContent = [
    '.voice-fab{position:fixed;left:16px;bottom:calc(82px + env(safe-area-inset-bottom,0px));z-index:44;width:52px;height:52px;border-radius:999px;border:none;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);color:#fff;box-shadow:0 8px 22px rgba(15,23,42,0.28);cursor:pointer;display:none;align-items:center;justify-content:center;transition:transform 0.15s ease;}',
    '.voice-fab:active{transform:scale(0.92);}',
    '.voice-fab.listening{background:linear-gradient(135deg,#dc2626 0%,#991b1b 100%);animation:vPulse 1.2s infinite;}',
    '@keyframes vPulse{0%{box-shadow:0 0 0 0 rgba(220,38,38,0.55);}70%{box-shadow:0 0 0 16px rgba(220,38,38,0);}100%{box-shadow:0 0 0 0 rgba(220,38,38,0);}}',
    '.voice-sheet-bg{position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:95;display:none;align-items:flex-end;justify-content:center;padding:12px;}',
    '.voice-sheet-bg.open{display:flex;}',
    '.voice-sheet{background:#fff;width:100%;max-width:440px;border-radius:22px;padding:18px;box-shadow:0 20px 45px rgba(0,0,0,0.28);text-align:center;}',
    '.voice-orb{width:64px;height:64px;border-radius:999px;margin:0 auto 10px;background:var(--brand-light,#dcfce7);color:var(--brand,#15803d);display:flex;align-items:center;justify-content:center;cursor:pointer;}',
    '.voice-orb.active{background:#fee2e2;color:#dc2626;animation:vPulse 1.1s infinite;}',
    '.voice-status{font-size:13px;font-weight:800;color:#0f172a;margin-bottom:4px;}',
    '.voice-transcript{font-size:15px;font-weight:700;color:var(--brand,#15803d);min-height:24px;margin:8px 0 12px;padding:8px 10px;background:#f8fafc;border-radius:12px;border:1px solid #e2e8f0;}',
    '.voice-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:14px;}',
    '.voice-chip{font-size:11px;font-weight:700;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;padding:5px 10px;border-radius:999px;cursor:pointer;}',
    '.voice-chip:active{background:#e2e8f0;}'
  ].join('');
  document.head.appendChild(style);

  /* =========================================================
     2. CREATE FLOATING MIC BUTTON & LISTENING SHEET
     ========================================================= */
  var micSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>';

  var fabBtn = document.createElement('button');
  fabBtn.id = 'voice-fab';
  fabBtn.className = 'voice-fab';
  fabBtn.setAttribute('aria-label', 'Voice Assistant');
  fabBtn.innerHTML = micSvg;
  document.body.appendChild(fabBtn);

  var sheetBg = document.createElement('div');
  sheetBg.id = 'voice-sheet-bg';
  sheetBg.className = 'voice-sheet-bg';
  sheetBg.innerHTML =
    '<div class="voice-sheet">' +
      '<div id="voice-orb" class="voice-orb">' + micSvg + '</div>' +
      '<div id="voice-status" class="voice-status">🎙️ Dukaan Voice Agent Ready</div>' +
      '<div id="voice-transcript" class="voice-transcript">Boliye: "Aaj ki sale" ya "Udhar kholo"</div>' +
      '<div class="voice-chips">' +
        '<span class="voice-chip" data-cmd="aaj ki sale">Aaj ki sale</span>' +
        '<span class="voice-chip" data-cmd="aaj ka profit">Aaj ka profit</span>' +
        '<span class="voice-chip" data-cmd="total udhar">Total udhar</span>' +
        '<span class="voice-chip" data-cmd="stock dikhao">Stock dikhao</span>' +
        '<span class="voice-chip" data-cmd="cash memo kholo">Cash Memo</span>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
        '<button id="voice-retry" class="btn btn-brand" style="margin:0;">🎙️ Dobara Boliye</button>' +
        '<button id="voice-close" class="btn btn-soft" style="margin:0;">Band Karein</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(sheetBg);

  /* =========================================================
     3. SYNC MIC VISIBILITY WITH APP SCREENS
     ========================================================= */
  function syncVoiceButtonVisibility() {
    try {
      var hide = (typeof isLocked !== 'undefined' && isLocked) ||
        (typeof currentView !== 'undefined' && (currentView === 'auth' || currentView === 'onboarding'));
      fabBtn.style.display = hide ? 'none' : 'flex';
    } catch (e) {
      fabBtn.style.display = 'flex';
    }
  }

  // Hook into existing renderTopbar safely
  if (typeof window.renderTopbar === 'function') {
    var origRenderTopbar = window.renderTopbar;
    window.renderTopbar = function () {
      origRenderTopbar.apply(this, arguments);
      syncVoiceButtonVisibility();
    };
  }
  setTimeout(syncVoiceButtonVisibility, 300);

  /* =========================================================
     4. SPEECH SYNTHESIS (BOLKAR JAWAB DENA)
     ========================================================= */
  function speakHindi(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      var utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'hi-IN';
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }

  /* =========================================================
     5. SPEECH RECOGNITION ENGINE (HINDI + HINGLISH)
     ========================================================= */
  var SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
  var recognition = null;
  var isListening = false;

  function setStatus(msg, active) {
    var st = document.getElementById('voice-status');
    var orb = document.getElementById('voice-orb');
    if (st) st.textContent = msg;
    if (orb) orb.classList.toggle('active', !!active);
    fabBtn.classList.toggle('listening', !!active);
  }

  function setTranscript(text) {
    var el = document.getElementById('voice-transcript');
    if (el) el.textContent = text;
  }

  function stopListening() {
    isListening = false;
    setStatus('🎙️ Mic Band Hai', false);
    if (recognition) {
      try { recognition.stop(); } catch (e) {}
    }
  }

  function closeSheet() {
    stopListening();
    sheetBg.classList.remove('open');
  }

  function startListening() {
    sheetBg.classList.add('open');
    if (!SpeechRecognitionAPI) {
      setStatus('⚠️ Is browser mein Mic support nahi hai', false);
      setTranscript('Neeche diye gaye quick buttons tap karein ya Chrome use karein.');
      return;
    }

    try {
      if (recognition) { try { recognition.abort(); } catch (e) {} }
      recognition = new SpeechRecognitionAPI();
      recognition.lang = 'hi-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = function () {
        isListening = true;
        setStatus('🔴 Sun raha hoon... Boliye', true);
        setTranscript('...');
      };

      recognition.onresult = function (event) {
        var finalTxt = '';
        var interimTxt = '';
        for (var i = event.resultIndex; i < event.results.length; i++) {
          var t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTxt += t;
          else interimTxt += t;
        }
        if (interimTxt) setTranscript(interimTxt);
        if (finalTxt) {
          setTranscript('"' + finalTxt.trim() + '"');
          stopListening();
          handleSmart(finalTxt.trim());
        }
      };

      recognition.onerror = function (event) {
        isListening = false;
        setStatus('⚠️ Aawaz samajh nahi aayi (' + (event.error || 'error') + ')', false);
      };

      recognition.onend = function () {
        isListening = false;
        fabBtn.classList.remove('listening');
        var orb = document.getElementById('voice-orb');
        if (orb) orb.classList.remove('active');
      };

      recognition.start();
    } catch (err) {
      setStatus('⚠️ Mic permission allow karein', false);
    }
  }

  /* =========================================================
     6. SMART COMMAND PARSER & APP CONTROLLER
     ========================================================= */
  function extractAmount(text) {
    // Match numeric values like 500, 1250.50, 2,000
    var cleaned = text.replace(/,/g, '').replace(/(\d+(?:\.\d+)?)\s*(hazaar|hazar|hajar|thousand|हज़ार|हजार|lakh|लाख|sau|सौ)(?:\s+(\d+))?/g, function (m, n, w, extra) {
      var mult = /lakh|लाख/.test(w) ? 100000 : (/sau|सौ/.test(w) ? 100 : 1000);
      return String(parseFloat(n) * mult + (extra ? parseFloat(extra) : 0));
    });
    var matches = cleaned.match(/\d+(\.\d+)?/g);
    if (!matches || !matches.length) return 0;
    // Usually the largest number in a spoken transaction is the rupee amount
    var nums = matches.map(function (n) { return parseFloat(n) || 0; });
    return Math.max.apply(null, nums);
  }

  function findCustomerInText(text) {
    if (typeof udharCustomers === 'undefined' || !Array.isArray(udharCustomers)) return null;
    var low = text.toLowerCase();
    for (var i = 0; i < udharCustomers.length; i++) {
      var c = udharCustomers[i];
      if (!c.name) continue;
      var cname = c.name.toLowerCase().trim();
      var firstWord = cname.split(/\s+/)[0];
      if (low.indexOf(cname) !== -1 || (firstWord.length >= 3 && low.indexOf(firstWord) !== -1)) {
        return c;
      }
    }
    return null;
  }

  function findProductInText(text) {
    if (typeof products === 'undefined' || !Array.isArray(products)) return null;
    var low = text.toLowerCase();
    for (var i = 0; i < products.length; i++) {
      var p = products[i];
      if (!p.name) continue;
      var pname = p.name.toLowerCase().trim();
      if (low.indexOf(pname) !== -1) return p;
    }
    return null;
  }

  async function handleVoiceCommand(rawText) {
    var t = rawText.toLowerCase();
    var amt = extractAmount(t);

    /* A. LIVE VOICE REPORTS (BOLKAR HISAB BATANA) */
    if ((t.indexOf('aaj') !== -1 || t.indexOf('आज') !== -1 || t.indexOf('today') !== -1) &&
        (t.indexOf('profit') !== -1 || t.indexOf('प्रॉफिट') !== -1 || t.indexOf('प्रोफिट') !== -1 || t.indexOf('मुनाफा') !== -1 || t.indexOf('फायदा') !== -1 || t.indexOf('kamai') !== -1)) {
      var stP = getTodayStats();
      var msgP = 'Aaj ka profit ' + Math.round(parseFloat(stP.profit) || 0) + ' rupaye hai.';
      setStatus('✅ ' + msgP, false);
      speakHindi(msgP);
      return;
    }

    if ((t.indexOf('aaj') !== -1 || t.indexOf('आज') !== -1 || t.indexOf('today') !== -1) &&
        (t.indexOf('sale') !== -1 || t.indexOf('बिक्री') !== -1 || t.indexOf('सेल') !== -1 || t.indexOf('बिका') !== -1)) {
      var stS = getTodayStats();
      var msgS = 'Aaj ki kul sale ' + Math.round(parseFloat(stS.total) || 0) + ' rupaye hui hai.';
      setStatus('✅ ' + msgS, false);
      speakHindi(msgS);
      return;
    }

    if ((t.indexOf('total') !== -1 || t.indexOf('टोटल') !== -1 || t.indexOf('कुल') !== -1 || t.indexOf('kitna') !== -1 || t.indexOf('कितना') !== -1) &&
        (t.indexOf('udhar') !== -1 || t.indexOf('उधार') !== -1 || t.indexOf('baki') !== -1 || t.indexOf('बाकी') !== -1)) {
      var totU = Math.round(parseFloat(getTotalUdhar()) || 0);
      var msgU = 'Aapka kul baki udhar ' + totU + ' rupaye hai.';
      setStatus('✅ ' + msgU, false);
      speakHindi(msgU);
      return;
    }

    if (t.indexOf('low stock') !== -1 || t.indexOf('कम स्टॉक') !== -1 || t.indexOf('खत्म') !== -1) {
      var lowCnt = getTodayStats().lowStock;
      var msgL = lowCnt > 0 ? (lowCnt + ' products ka stock kam hai.') : 'Abhi sabhi products ka stock sahi hai.';
      setStatus('✅ ' + msgL, false);
      speakHindi(msgL);
      if (lowCnt > 0) { closeSheet(); changeView('stock'); }
      return;
    }

    /* B. CUSTOMER SPECIFIC ACTIONS (UDHAR DIYA / JAMA LIYA / REMINDER) */
    var cust = findCustomerInText(t);
    if (!cust && /(\bis\b|\biss\b|\biska\b|\biske\b|इस|इसके|इसका)/.test(t)) cust = openCustomer();
    if (cust) {
      var one = localItem(t);
      if (one && /udhar|उधार|khata|खाते|खाता|add|jod|जोड़|जोड|ऐड|kharid|खरीद|liya|लिया|diya|दिया/.test(t) && !/jama|जमा|reminder|रिमाइंडर/.test(t)) {
        if (!one.name) {
          closeSheet();
          openUdharForm(cust, [buildLine(one)], 0);
          showToast('⚠️ Saman ka naam chunein, phir Save karein');
          return;
        }
        return udharWithItems({ customer: cust.name, items: [one] });
      }
      if (new RegExp(QTY_RE.source).test(t.replace(/,/g, '')) && /udhar|उधार/.test(t)) {
        closeSheet();
        changeView('addUdharEntry', cust.id);
        showToast('⚠️ Ek se zyada saman: AI key lagayein ya form bharein');
        return;
      }

      // 1. WhatsApp Reminder
      if (t.indexOf('reminder') !== -1 || t.indexOf('whatsapp') !== -1 || t.indexOf('रिमाइंडर') !== -1 || t.indexOf('मैसेज') !== -1) {
        closeSheet();
        speakHindi(cust.name + ' ko WhatsApp reminder bhej rahe hain.');
        sendUdharReminder(cust.id);
        return;
      }

      var custPaid = /(\sne\s|\sने\s).*(diya|diye|दिया|दिए|दिये)/.test(t);

      // 2. Paisa Jama / Liya (With Confirm Popup for 100% Safety)
      if (amt > 0 && (custPaid || t.indexOf('jama') !== -1 || t.indexOf('liya') !== -1 || t.indexOf('mila') !== -1 || t.indexOf('जमा') !== -1 || t.indexOf('लिया') !== -1 || t.indexOf('मिला') !== -1 || t.indexOf('paid') !== -1)) {
        closeSheet();
        var due = parseFloat(getCustomerUdhar(cust.id)) || 0;
        if (due <= 0) {
          showToast('✅ ' + cust.name + ' ka koi udhar baki nahi hai');
          speakHindi(cust.name + ' ka koi udhar baki nahi hai.');
          return;
        }
        var payAmt = Math.min(amt, due);
        var okLiya = await showConfirm('🟢 Voice Jama (Liya)', cust.name + ' se ₹' + payAmt + ' jama karna hai?\n(Baki Udhar: ₹' + due.toFixed(2) + ')');
        if (okLiya) {
          var rem = payAmt;
          getCustomerEntries(cust.id).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (e) {
            if (rem <= 0.001 || !(e.udharAmount > 0)) return;
            var part = Math.round(Math.min(e.udharAmount, rem) * 100) / 100;
            addPayment(e, part);
            rem -= part;
          });
          await saveAll();
          changeView('customerDetail', cust.id);
          showToast('🟢 ₹' + payAmt + ' jama ho gaya!');
          speakHindi(cust.name + ' ke khate mein ' + payAmt + ' rupaye jama ho gaye.');
        }
        return;
      }

      // 3. Naya Udhar / Diya (With Confirm Popup for 100% Safety)
      if (amt > 0 && (t.indexOf('udhar') !== -1 || t.indexOf('diya') !== -1 || t.indexOf('उधार') !== -1 || t.indexOf('दिया') !== -1 || t.indexOf('baki') !== -1)) {
        closeSheet();
        var okDiya = await showConfirm('🔴 Voice Udhar (Diya)', cust.name + ' ke khate mein ₹' + amt + ' udhar jodna hai?');
        if (okDiya) {
          udharEntries.push({
            id: '' + Date.now() + Math.random(),
            customerId: cust.id,
            customerName: cust.name,
            customerMobile: cust.mobile,
            productName: 'Voice Udhar (Diya)',
            quantity: '',
            unit: '',
            totalPrice: amt,
            basePaid: 0,
            paidAmount: 0,
            udharAmount: amt,
            date: getToday(),
            dueDate: '',
            billPhoto: ''
          });
          await saveAll();
          changeView('customerDetail', cust.id);
          showToast('🔴 ₹' + amt + ' udhar save ho gaya!');
          speakHindi(cust.name + ' ke khate mein ' + amt + ' rupaye udhar jod diya gaya.');
        }
        return;
      }

      // 4. Open Customer Khata & Speak Balance
      closeSheet();
      changeView('customerDetail', cust.id);
      var bal = Math.round(parseFloat(getCustomerUdhar(cust.id)) || 0);
      speakHindi(cust.name + ' ka khata khul gaya. Baki udhar ' + bal + ' rupaye hai.');
      return;
    }

    /* C. QUICK SALE PRE-FILL (VOICE SE SALE FORM BHARNA) */
    var prod = findProductInText(t);
    if (prod || (amt > 0 && (t.indexOf('sale') !== -1 || t.indexOf('becha') !== -1 || t.indexOf('बेचा') !== -1 || t.indexOf('सेल') !== -1))) {
      closeSheet();
      changeView('addSale');
      var qm = t.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(kg|kilo|किलो|gram|ग्राम|g\b|quintal|क्विंटल|ltr|liter|litre|लीटर|ml|bori|बोरी|peti|पेटी|box|pkt|packet|पैकेट|pic|piece|पीस|dozen|दर्जन)/);
      var units = { kilo: 'kg', 'किलो': 'kg', gram: 'g', 'ग्राम': 'g', 'क्विंटल': 'quintal', liter: 'ltr', litre: 'ltr', 'लीटर': 'ltr', 'बोरी': 'bori', 'पेटी': 'peti', packet: 'pkt', 'पैकेट': 'pkt', piece: 'pic', 'पीस': 'pic', 'दर्जन': 'dozen' };
      var rest = qm ? t.replace(/,/g, '').replace(qm[0], ' ') : t;
      var money = extractAmount(rest);
      if (prod) onSaleFieldChange('productName', prod.name);
      if (qm) {
        onSaleFieldChange('unit', units[qm[2]] || qm[2]);
        onSaleFieldChange('quantity', qm[1]);
      }
      if (money > 0) formData.amount = String(money);
      render();
      speakHindi('Sale form khul gaya hai. Check karke save daba dein.');
      return;
    }

    /* D. FULL APP NAVIGATION COMMANDS */
    var navMap = [
      { keys: ['cash memo', 'bill', 'कैश मेमो', 'बिल'], view: 'cashMemo', say: 'Cash memo khul gaya.' },
      { keys: ['udhar', 'khata', 'उधार', 'खाता'], view: 'udharCustomers', say: 'Udhar khata khul gaya.' },
      { keys: ['stock', 'maal', 'स्टॉक', 'माल'], view: 'stock', say: 'Stock list khul gayi.' },
      { keys: ['product', 'प्रोडक्ट'], view: 'products', say: 'Products page khul gaya.' },
      { keys: ['supplier', 'सप्लायर'], view: 'suppliers', say: 'Supplier khata khul gaya.' },
      { keys: ['expense', 'kharch', 'खर्च'], view: 'expenses', say: 'Expense page khul gaya.' },
      { keys: ['day close', 'galla', 'milan', 'गल्ला', 'मिलान'], view: 'dayClose', say: 'Aaj ka cash milaan khul gaya.' },
      { keys: ['report', 'रिपोर्ट'], view: 'reports', say: 'Sales report khul gayi.' },
      { keys: ['gst', 'जीएसटी'], view: 'gstCalculator', say: 'GST calculator khul gaya.' },
      { keys: ['nepali', 'currency', 'करेंसी'], view: 'currencyExchange', say: 'Currency exchange khul gaya.' },
      { keys: ['new sale', 'नई सेल'], view: 'addSale', say: 'New sale form khul gaya.' },
      { keys: ['more', 'setting', 'सेटिंग', 'backup', 'बैकअप'], view: 'more', say: 'Tools aur settings khul gayi.' },
      { keys: ['home', 'होम', 'मुख्य'], view: 'main', say: 'Home screen khul gayi.' }
    ];

    for (var i = 0; i < navMap.length; i++) {
      var item = navMap[i];
      for (var j = 0; j < item.keys.length; j++) {
        if (t.indexOf(item.keys[j]) !== -1) {
          closeSheet();
          changeView(item.view);
          speakHindi(item.say);
          return;
        }
      }
    }

    /* E. FALLBACK */
    setStatus('🤔 Samajh nahi aaya — Dobara bolein', false);
    speakHindi('Samajh nahi aaya. Boliye: Aaj ki sale, Stock dikhao, ya customer ka naam aur udhar.');
  }

  /* =========================================================
     7. EVENT LISTENERS
     ========================================================= */
  fabBtn.addEventListener('click', startListening);
  document.getElementById('voice-orb').addEventListener('click', function () {
    if (isListening) stopListening();
    else startListening();
  });
  document.getElementById('voice-retry').addEventListener('click', startListening);
  document.getElementById('voice-close').addEventListener('click', closeSheet);
  sheetBg.addEventListener('click', function (e) {
    if (e.target === sheetBg) closeSheet();
  });

  // Quick example chips inside sheet
  sheetBg.querySelectorAll('.voice-chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var cmd = chip.getAttribute('data-cmd');
      setTranscript('"' + cmd + '"');
      handleVoiceCommand(cmd);
    });
  });
})();
