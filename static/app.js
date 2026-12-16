'use strict';
// ============================================================ utilidades
const $ = (s, el = document) => el.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('pcr.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem('pcr.' + k, JSON.stringify(v)); },
};
const settings = Object.assign({ sens: 1.6, accel: 0.8, scroll: 1.0, natural: false, vibrate: true, tapClick: true, autoFull: true, autoKb: true, fillNotch: true, micEcho: true, micNoise: true, micGain: 1,
  mirrorQ: 'med', mirrorFps: 12 }, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
const applyNotch = () => document.body.classList.toggle('nofill', !settings.fillNotch);
applyNotch();
const buzz = (ms = 12) => { if (settings.vibrate && navigator.vibrate) navigator.vibrate(ms); };
const fmtBytes = (b) => b == null ? '' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB';

// token: vem do QR code (?t=) e fica salvo
const qs = new URLSearchParams(location.search);
// HOSTED = app instalável servido pelo GitHub Pages; senão, servido pelo próprio PC
const HOSTED = !!window.PCR_HOSTED;
const EXE_URL = window.PCR_EXE_URL || 'https://github.com/heitorcab21/pc-remote/releases/latest/download/PCRemote.exe';
{ // o QR do PC abre o app com #s=<endereço do PC>&t=<código>
  const hp = new URLSearchParams(location.hash.slice(1));
  if (HOSTED && hp.get('s') && hp.get('t')) {
    store.set('server', hp.get('s')); store.set('token', hp.get('t'));
    history.replaceState(null, '', location.pathname);
  }
}
if (qs.get('t')) store.set('token', qs.get('t'));
const TOKEN = store.get('token', '');
const SERVER = HOSTED ? store.get('server', '') : location.origin;
const serverHost = () => { try { return new URL(SERVER).hostname; } catch { return location.hostname; } };
const appBase = () => location.origin + location.pathname;

let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('err', err); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

async function api(path, opts = {}) {
  const o = { ...opts, headers: { 'X-Token': TOKEN, ...(opts.headers || {}) } };
  if (opts.json !== undefined) { o.body = JSON.stringify(opts.json); o.headers['Content-Type'] = 'application/json'; o.method = o.method || 'POST'; }
  let to; // sem isto, com o PC desligado o pedido fica pendurado por minutos
  if (o.timeout) { const c = new AbortController(); o.signal = c.signal; to = setTimeout(() => c.abort(), o.timeout); }
  const r = await fetch(SERVER + path, o).finally(() => clearTimeout(to));
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
  return d;
}

// ============================================================ conexão
let ws, info = { monitors: [], http_port: 8000, https_port: 8443 };
const queue = [];
let fails = 0, retryT = null, offline = false;
let everConnected = store.get('linked', '') === SERVER;   // este celular já conectou neste PC alguma vez
function connect() {
  if (!SERVER) return;
  clearTimeout(retryT);
  const w = ws = new WebSocket(SERVER.replace(/^http/, 'ws') + `/ws?t=${encodeURIComponent(TOKEN)}`);
  const lost = () => {
    clearTimeout(limit);
    if (ws !== w || w.lost) return; w.lost = true;
    $('#status').classList.remove('on'); fails++;
    if (fails >= 2 || everConnected) { offline = true; health.pc = false; updBadge(); connBanner(true); }
    retryT = setTimeout(connect, Math.min(1200 * fails, 4000));
  };
  // PC desligado não responde nada: desiste em 5 s e tenta de novo, em vez de esperar minutos
  const limit = setTimeout(() => { if (w.readyState === 0) { lost(); w.close(); } }, 5000);
  w.onopen = () => {
    clearTimeout(limit);
    if (ws !== w || w.lost) return w.close();
    $('#status').classList.add('on'); fails = 0; offline = false; health.pc = true; updBadge(); setTimeout(() => checkHealth(true), 800);
    if (!dataLoaded) refreshData(); // conexão liberou agora
    everConnected = true; store.set('linked', SERVER); connBanner(false);
    if (!$('#sheet').classList.contains('hidden') && $('#sheet .pc-status')) pcSheet();   // janela aberta: mostra que conectou
    while (queue.length) { const q = queue.shift(); if (Date.now() - q.at < 10000) w.send(q.s); } // toque antigo não dispara depois
  };
  w.onclose = lost;
  w.onmessage = (e) => { if (ws === w) onMsg(JSON.parse(e.data)); };
}
function reconnectNow() {
  const old = ws; ws = null; $('#status').classList.remove('on');
  if (old) { try { old.close(); } catch { } }
  connect();
}
// voltou para o app ou para o Wi-Fi: confere se a conexão ainda está viva e reconecta na hora
let waking = false;
async function wakeCheck() {
  if (!SERVER || !ws || waking || document.hidden) return;
  if (ws.readyState === 0) return;
  if (ws.readyState !== 1) return reconnectNow();
  waking = true; const w = ws;
  try { await api('/api/info', { timeout: 4000 }); } catch { if (ws === w) reconnectNow(); }
  waking = false;
}
document.addEventListener('visibilitychange', wakeCheck);
window.addEventListener('online', wakeCheck);
function send(o) {
  const s = JSON.stringify(o);
  if (ws && ws.readyState === 1) ws.send(s);
  else if (o.t === 'action' || o.t === 'voice' || o.t === 'text') queue.push({ s, at: Date.now() });
}
const voiceListeners = new Set();
function onMsg(d) {
  if (d.t === 'hello') { if (current === 'home') setTitle(d.host); mic.cable = undefined; micCheckCable(); }
  else if (d.t === 'done' && d.msg) toast(d.msg);
  else if (d.t === 'error') toast(d.msg, true);
  else if (d.t === 'voice') voiceListeners.forEach((f) => f(d));
  else if (d.t === 'caret') onPcCaret(d.on);
}
// o PC avisa quando aparece/some o cursor de texto (clicou numa caixa de texto)
let lastPadTouch = 0, kbAutoOpened = false, kbQuietUntil = 0;
document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#kbBar')) lastPadTouch = Date.now(); }, true);
function onPcCaret(on) {
  if (!settings.autoKb || !kbDock) return;
  const ta = $('#globalKb');
  if (on && document.activeElement !== ta && Date.now() - lastPadTouch < 4000 && Date.now() > kbQuietUntil) {
    ta.focus(); try { navigator.virtualKeyboard?.show(); } catch { }
    kbAutoOpened = true;
  } else if (!on && kbAutoOpened && document.activeElement === ta) { ta.blur(); kbAutoOpened = false; }
}
function act(a, confirmMsg) {
  if (!a) return;
  if (confirmMsg && !confirm(confirmMsg)) return;
  buzz();
  send({ t: 'action', a });
}
const keyPress = (k) => { buzz(8); send({ t: 'key', k }); };

// ============================================================ modificadores (Ctrl/Alt/Shift/Win fixos)
const mods = { ctrl: 0, alt: 0, shift: 0, win: 0 }; // 0=off 1=uma vez 2=travado
const modButtons = new Set();
const modLabel = { ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift', win: 'Win' };
const heldMods = new Set();   // teclas seguradas com o dedo (estão pressionadas de verdade no PC)
let refocusKb = () => { };
function modBtn(m) {
  let last = 0, holdT = null, held = false, wasTyping = false;
  const b = h('button', { class: 'btn sm', onclick: () => {
    if (held) { held = false; return; }          // foi segurada: não vira toque
    const now = Date.now();
    mods[m] = mods[m] === 0 ? 1 : (mods[m] === 1 && now - last < 400) ? 2 : 0;
    last = now; buzz(); refreshMods();
  } }, modLabel[m]);
  b.addEventListener('pointerdown', () => {
    held = false; wasTyping = document.activeElement === $('#globalKb');
    holdT = setTimeout(() => { held = true; heldMods.add(m); send({ t: 'kd', k: m }); buzz(20); refreshMods(); }, 260);
  });
  const up = () => {
    clearTimeout(holdT);
    if (heldMods.has(m)) { send({ t: 'ku', k: m }); heldMods.delete(m); refreshMods(); if (wasTyping) refocusKb(); }
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.dataset.mod = m; modButtons.add(b); return b;
}
function refreshMods() {
  for (const b of modButtons) {
    if (!b.isConnected) { modButtons.delete(b); continue; }
    const v = mods[b.dataset.mod];
    b.classList.toggle('on', v === 1); b.classList.toggle('lock', v === 2); b.classList.toggle('hold', heldMods.has(b.dataset.mod));
  }
}
// teclas seguradas já estão pressionadas no PC: não entram de novo na combinação
const activeMods = () => Object.keys(mods).filter((m) => mods[m] && !heldMods.has(m));
function consumeMods() { for (const m in mods) if (mods[m] === 1) mods[m] = 0; refreshMods(); }
function pressWithMods(key) {
  const m = activeMods();
  keyPress([...m, key].join('+'));
  consumeMods();
}
const CHAR_KEY = { ' ': 'space', '.': 'period', ',': 'comma', '-': 'minus', '=': 'equal', '/': 'slash', ';': 'semicolon', "'": 'quote', '[': '[', ']': ']', '\\': 'backslash', '`': 'backquote' };

// digitação ao vivo: diferença entre o texto anterior e o atual vira backspace + texto
const SENT = '\u200b\u200b';
function attachLive(ta) {
  let prev = SENT, composing = false;
  const reset = () => { ta.value = SENT; prev = SENT; try { ta.setSelectionRange(SENT.length, SENT.length); } catch { } };
  reset();
  ta.addEventListener('compositionstart', () => composing = true);
  ta.addEventListener('compositionend', () => { composing = false; setTimeout(handle, 0); });
  ta.setAttribute('autocorrect', 'off');
  ta.addEventListener('focus', () => setTimeout(() => { if (!ta.value.startsWith(SENT)) reset(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0));
  ta.addEventListener('keydown', (e) => {
    const special = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Escape: 'esc', Tab: 'tab', Delete: 'delete',
      Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', Insert: 'insert' };
    let key = special[e.key] || (/^F([1-9]|1[0-2])$/.test(e.key) ? e.key.toLowerCase() : null);
    const hw = [e.ctrlKey && 'ctrl', e.altKey && 'alt', e.metaKey && 'win'].filter(Boolean);
    if (!key && hw.length && e.key.length === 1) {   // Ctrl+C, Alt+Tab etc. do teclado do celular
      const c = e.key.toLowerCase(); key = /[a-z0-9]/.test(c) ? c : (CHAR_KEY[c] || null);
    }
    if (!key && hw.length && (e.key === 'Enter' || e.key === 'Backspace')) key = e.key.toLowerCase();
    if (!key) return;
    e.preventDefault();
    const all = [...new Set([...hw, ...(e.shiftKey && hw.length ? ['shift'] : []), ...activeMods()])];
    keyPress([...all, key].join('+')); consumeMods();
  });
  function handle() {
    const v = ta.value;
    let i = 0;
    while (i < prev.length && i < v.length && prev[i] === v[i]) i++;
    const del = prev.length - i;
    const ins = v.slice(i).replace(/\u200b/g, '');
    for (let k = 0; k < del; k++) send({ t: 'key', k: 'backspace' });
    if (ins) {
      const m = activeMods();
      if (heldMods.size && ins.length === 1 && [...heldMods].some((x) => x !== 'shift')) {
        const c = ins.toLowerCase(); const key = /[a-z0-9]/.test(c) ? c : (CHAR_KEY[c] || null);
        if (key) send({ t: 'key', k: [...m, key].join('+') }); else send({ t: 'text', s: ins });
        if (m.length) consumeMods();
      } else if (m.length && ins.length === 1 && m.some((x) => x !== 'shift')) {
        const c = ins.toLowerCase();
        const key = /[a-z0-9]/.test(c) ? c : (CHAR_KEY[c] || null);
        if (key) { send({ t: 'key', k: [...m, key].join('+') }); consumeMods(); }
        else send({ t: 'text', s: ins });
      } else { send({ t: 'text', s: ins }); if (m.length) consumeMods(); }
    }
    prev = v;
    if (!composing && (v.length > 40 || !v.startsWith(SENT) || v.endsWith('\n'))) reset();
  }
  ta.addEventListener('input', handle);
  return reset;
}

// ============================================================ navegação / views
let current = 'home', cleanup = null, remotes = [], custom = [], quick = null;
const view = $('#view');
const setTitle = (t) => $('#title').textContent = t;
const favs = new Set(store.get('favs', ['trackpad', 'keyboard', 'media', 'mirror']));

// fora da tela Mouse e teclado, em tela cheia: botão azul no alto para sair dela
function updFsExit() {
  const b = $('#fsExitBtn'); if (!b) return;
  // ao lado da engrenagem: "Tela cheia" ou "Sair" (nas telas de mouse a tela cheia fica no botão da lateral)
  const full = !!document.fullscreenElement;
  b.classList.toggle('hidden', document.body.classList.contains('fullview') || !document.documentElement.requestFullscreen);
  b.classList.toggle('fs-is-on', full);
  b.innerHTML = full ? '⛶ <span class="fs-long">Sair da tela cheia</span><span class="fs-short">Sair</span>' : '⛶ <span>Tela cheia</span>';
  b.title = b.ariaLabel = full ? 'Sair da tela cheia' : 'Tela cheia';
}
document.addEventListener('fullscreenchange', updFsExit);

$('#fsExitBtn').onclick = () => { buzz(); toggleFullscreen(); };
function go(id, push = true) {
  if (cleanup) { try { cleanup(); } catch { } cleanup = null; }
  current = id;
  view.className = ''; view.innerHTML = ''; view.scrollTop = 0;
  document.body.classList.remove('fullview');
  if (kbDock) dockKb(false);
  $('#back').style.display = id === 'home' ? 'none' : '';   // na tela inicial não ocupa espaço (sobra para o título)
  setTimeout(updFsExit, 0);

  document.body.classList.toggle('at-home', id === 'home');
  connBanner(offline);
  if (push) history.pushState({ id }, '', '#' + id);
  if (id === 'home') return renderHome();
  if (id === 'settings') return renderSettings();
  if (id === 'setup' || (HOSTED && !SERVER)) { current = 'setup'; return renderSetup(); }
  const r = findRemote(id);
  if (!r) return go('home', false);
  setTitle(r.name);
  if (r.special) return SPECIAL_VIEWS[r.special](r);
  renderRemote(r);
}
window.addEventListener('popstate', (e) => {
  if (HOSTED && /^#s=/.test(location.hash)) return location.reload(); // abriu outro QR com o app já aberto
  go((e.state && e.state.id) || 'home', false);
});
$('#back').onclick = () => history.length > 1 ? history.back() : go('home');
$('#settingsBtn').onclick = () => go('settings');
const findRemote = (id) => remotes.find((r) => r.id === id);

function customToRemote(c) {
  const cols = Math.max(1, Math.min(5, +c.cols || 3));
  const rows = [];
  for (let i = 0; i < c.buttons.length; i += cols) rows.push(c.buttons.slice(i, i + cols).map((b) => [b.l, b.a, { c: b.c }]));
  return { id: c.id, name: c.name, icon: c.icon || '⭐', cat: 'Personalizados', cols, rows, custom: true };
}
function rebuildRemotes() { remotes = [...ALL_BUILTIN, ...custom.map(customToRemote)]; }

// ============================================================ home
function renderHome() {
  setTitle('PC Remote');
  const search = h('input', { class: 'search', placeholder: `🔍 Buscar entre ${remotes.length} controles...`, type: 'search' });
  const body = h('div');
  const main = h('button', { class: 'main-card', onclick: () => go('trackpad') },
    h('div', { class: 'main-ic' }, '🖱️⌨️'),
    h('div', { class: 'main-txt' }, h('b', {}, 'Mouse e teclado'),
      h('span', {}, 'O controle principal: trackpad, teclado, Ctrl/Alt/Win, microfone e tela cheia')),
    h('div', { class: 'main-go' }, '›'));
  // caixa "Conectar PC" logo acima do Mouse e teclado
  const conn = h('button', { class: 'conn-card', onclick: () => pcSheet() },
    h('span', { class: 'conn-ic', html: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h2v2h-2zm2 2h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2zm2-4h2v2h-2zm0 4h2v4h-4v-2h2zm-4 2h2v2h-2z"/></svg>' }),
    h('span', { class: 'conn-txt' }, 'Conectar PC'),
    h('span', { class: 'conn-off' + (health.pc === false ? '' : ' hidden') }, 'Sem Conexão'),
    h('span', { class: 'conn-badge' + (healthProblem() ? '' : ' hidden'), title: 'Algo precisa de atenção: toque para ver' }, '!'),
    h('span', { class: 'conn-go' }, '›'));
  setTimeout(() => checkHealth(), 1500);
  const mirrorCard = h('button', { class: 'mirror-card', onclick: () => go('mirror') },
    h('div', { class: 'mirror-card-ic' }, '🖥️'),
    h('div', { class: 'main-txt' }, h('b', {}, 'Espelhar tela + mouse e teclado'),
      h('span', {}, 'Veja a tela do PC e controle tudo dali')),
    h('div', { class: 'main-go' }, '›'));
  // quem abriu pelo link e ainda não instalou: botão de instalar (some depois de instalado)
  const inst = HOSTED && !isStandalone() && !installedOk ? h('button', { class: 'install-card', onclick: installApp },
    h('img', { src: 'static/icon-192.png', alt: '' }),
    h('span', { class: 'main-txt' }, h('b', {}, 'Instalar o app no celular'), h('span', {}, 'Fica na tela inicial, abre em tela cheia e funciona como um app'),
      h('span', { class: 'install-warn' }, '⚠️ PARA INSTALAR, O CELULAR NÃO PODE ESTAR CONECTADO A UM PC. INSTALE ANTES DE CONECTAR.')),
    h('span', { class: 'conn-go' }, '›')) : '';
  if (inst) appAlreadyInstalled().then((y) => { if (y) installDone(); });
  view.append(inst, conn, main, mirrorCard,
    h('h2', {}, 'Ações rápidas', h('span', { class: 'grow' }), h('button', { onclick: editQuick }, 'editar')),
    renderQuick(), h('h2', { class: 'more-title' }, 'Outras funções'), search, body);
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    body.innerHTML = '';
    const list = remotes.filter((r) => (q || (r.id !== 'trackpad' && r.id !== 'mirror')) && (!q || (r.name + ' ' + r.cat + ' ' + tr(r.name) + ' ' + tr(r.cat)).toLowerCase().includes(q)));
    const groups = {};
    if (!q) {
      const order = [...favs];
      const f = list.filter((r) => favs.has(r.id)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      if (f.length) groups['★ Favoritos'] = f;
    }
    for (const r of list) (groups[r.cat] = groups[r.cat] || []).push(r);
    for (const [cat, rs] of Object.entries(groups)) {
      body.append(h('h2', {}, cat), h('div', { class: 'tiles' }, rs.map(tile)));
    }
    if (!list.length) body.append(h('p', { class: 'note' }, 'Nada encontrado.'));
  };
  search.oninput = draw; draw();
}
function tile(r) {
  const el = h('div', { class: 'tile' }, favs.has(r.id) ? h('span', { class: 'pin' }, '★') : null,
    h('div', { class: 'ic' }, r.icon), h('div', { class: 'nm' }, r.name));
  onTapOrHold(el, () => go(r.id), () => openSheet(r.name, [
    [favs.has(r.id) ? '☆ Remover dos favoritos' : '★ Fixar nos favoritos', () => {
      favs.has(r.id) ? favs.delete(r.id) : favs.add(r.id); store.set('favs', [...favs]); go('home', false);
    }],
    ['🔗 Copiar link direto para este controle', () => copyText(`${appBase()}?remote=${r.id}`)],
    r.custom ? ['✏ Editar', () => { editing = custom.find((c) => c.id === r.id); go('editor'); }] : null,
  ]));
  return el;
}
function renderQuick() {
  const box = h('div', { class: 'quick' });
  for (const q of (quick || [])) {
    const c = h('button', { class: 'chip' }, q.l.length > 3 ? h('small', {}, q.l) : q.l);
    onTapOrHold(c, () => act(q.a), () => editQuick());
    box.append(c);
  }
  box.append(h('button', { class: 'chip add', onclick: () => addQuickDialog() }, '+'));
  return box;
}
async function saveQuick() { try { await api('/api/quick', { method: 'PUT', json: quick }); } catch (e) { toast(e.message, true); } }
function addQuick(l, a) { quick.push({ l, a }); saveQuick(); toast('Adicionado às ações rápidas'); }
function editQuick() {
  openSheet('Ações rápidas', [], (body) => {
    const list = h('div', { class: 'list' });
    const draw = () => {
      list.innerHTML = '';
      quick.forEach((q, i) => list.append(h('div', { class: 'item' },
        h('div', { class: 'ic' }, q.l.slice(0, 2)), h('div', { class: 'txt' }, h('div', { class: 't1' }, q.l), h('div', { class: 't2' }, typeof q.a === 'string' ? q.a : JSON.stringify(q.a))),
        h('button', { class: 'mini', onclick: () => { if (i > 0) { [quick[i - 1], quick[i]] = [quick[i], quick[i - 1]]; draw(); saveQuick(); } } }, '↑'),
        h('button', { class: 'mini', onclick: () => { quick.splice(i, 1); draw(); saveQuick(); } }, '✕'))));
    };
    draw();
    body.append(h('p', { class: 'note' }, 'Dica: segure qualquer botão de qualquer controle para adicioná-lo aqui.'), list,
      h('button', { class: 'primary', onclick: () => { closeSheet(); addQuickDialog(); } }, '+ Nova ação rápida'),
      h('button', { class: 'secondary', onclick: () => { quick = DEFAULT_QUICK.slice(); saveQuick(); closeSheet(); go('home', false); } }, 'Restaurar padrão'));
  });
}
function addQuickDialog() {
  openSheet('Nova ação rápida', [], (body) => {
    const label = h('input', { placeholder: 'Rótulo (ex.: 🎬 Netflix)' });
    const ab = actionBuilder('open:https://www.netflix.com');
    body.append(h('label', { class: 'field' }, 'Rótulo', label), ab.el,
      h('button', { class: 'primary', onclick: () => { if (!label.value) return toast('Dê um rótulo', true); addQuick(label.value, ab.value()); closeSheet(); go('home', false); } }, 'Adicionar'));
  });
}

// ============================================================ toque / segurar
function onTapOrHold(el, tap, hold, ms = 550) {
  let timer, held = false, sx, sy;
  el.addEventListener('pointerdown', (e) => {
    held = false; sx = e.clientX; sy = e.clientY;
    timer = setTimeout(() => { held = true; buzz(30); hold && hold(); }, ms);
  });
  el.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 12) clearTimeout(timer); });
  const end = () => clearTimeout(timer);
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
  el.addEventListener('click', (e) => { if (held) { e.preventDefault(); return; } tap && tap(e); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ============================================================ remoto genérico
function makeButton(label, action, o = {}) {
  if (!label || action === undefined || action === null) return h('div', { class: 'btn spacer' });
  const b = h('button', { class: `btn ${o.c || ''} ${[...label].length <= 2 ? 'big' : ''}`, style: o.w ? `grid-column: span ${o.w}` : null }, label);
  const confirmMsg = o.confirm ? `Confirmar: ${label}?` : null;
  if (o.hold) {
    let t1, t2;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); act(action);
      t1 = setTimeout(() => { t2 = setInterval(() => send({ t: 'action', a: action }), 90); }, 380);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => b.addEventListener(ev, stop));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    cleanupFns.push(stop);
  } else {
    onTapOrHold(b, () => act(action, confirmMsg), () => buttonMenu(label, action));
  }
  return b;
}
let cleanupFns = [];
function buttonMenu(label, action) {
  openSheet(label, [
    ['⚡ Adicionar às ações rápidas', () => addQuick(label, action)],
    ['📶 Gravar em tag NFC', () => { nfcPreset = { l: label, a: action }; go('nfc'); }],
    ['🔗 Copiar link (atalho / automação)', () => copyText(actionUrl(action))],
    ['ℹ Ação: ' + (typeof action === 'string' ? action : JSON.stringify(action)), () => { }],
  ]);
}
function renderRemote(r) {
  const cols = r.cols || 3;
  const grid = h('div', { class: 'grid', style: `grid-template-columns: repeat(${cols}, 1fr)` });
  for (const row of r.rows) for (const [l, a, o] of row) grid.append(makeButton(l, a, o || {}));
  if (r.slider === 'vol') {
    const s = h('input', { type: 'range', min: 0, max: 100, step: 2, value: store.get('lastVol', 50), class: 'slider' });
    const lab = h('div', { class: 'note', style: 'text-align:center' }, `Definir volume: ${s.value}%`);
    s.oninput = () => lab.textContent = `Definir volume: ${s.value}%`;
    s.onchange = () => { store.set('lastVol', +s.value); act('vol:set:' + s.value); };
    view.append(lab, s);
  }
  view.append(grid);
  if (r.note) view.append(h('p', { class: 'note' }, r.note));
  if (!r.special && !['media', 'volume', 'power', 'apps', 'websites', 'brightness'].includes(r.id))
    view.append(h('p', { class: 'note' }, 'Os atalhos vão para a janela em foco no PC. Use "Janelas abertas" para trocar de programa. Segure um botão para mais opções.'));
  if (r.custom) view.append(h('button', { class: 'secondary', style: 'margin-top:12px;width:100%', onclick: () => { editing = custom.find((c) => c.id === r.id); go('editor'); } }, '✏ Editar este controle'));
  cleanup = () => { cleanupFns.forEach((f) => f()); cleanupFns = []; };
}

// ============================================================ sheet
// copiar e colar entre o celular e o PC, direto da tela Mouse e teclado
async function phoneClipText() {
  try { if (navigator.clipboard?.readText) return await navigator.clipboard.readText(); } catch { }
  return null;   // sem permissão ou sem conexão segura: usa a tela completa
}
function clipSheet() {
  const toPc = async (paste) => {
    const t = await phoneClipText();
    if (t === null) { toast('Cole o texto na caixa e toque em enviar'); return go('clipboard'); }
    if (!t) return toast('Nada copiado no celular', true);
    try {
      await api('/api/clipboard', { json: { text: t } });
      if (paste) { keyPress('ctrl+v'); toast('Colado no PC'); } else toast('Copiado no PC: é só dar Ctrl+V');
    } catch (e) { toast(e.message, true); }
  };
  openSheet('📋 Área de transferência', [
    ['⬇ Trazer o que copiei no PC para o celular', async () => {
      try { const t = (await api('/api/clipboard')).text; if (!t) return toast('Nada copiado no PC', true); await copyText(t); }
      catch (e) { toast(e.message, true); }
    }],
    ['⬆ Mandar o que copiei no celular para o PC', () => toPc(false)],
    ['📋 Mandar e já colar no PC (Ctrl+V)', () => toPc(true)],
    ['✏️ Abrir a tela completa (ver e editar o texto)', () => go('clipboard')],
  ]);
}
function openSheet(title, options, extra) {
  const sh = $('#sheet'), body = $('.sheet-body', sh);
  body.innerHTML = ''; body.append(h('h3', {}, title));
  for (const o of options.filter(Boolean)) body.append(h('button', { class: 'opt', onclick: () => { closeSheet(); o[1](); } }, o[0]));
  if (extra) extra(body);
  sh.classList.remove('hidden');
}
function closeSheet() { $('#sheet').classList.add('hidden'); }
$('.sheet-bg').onclick = closeSheet;

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copiado!'); }
  catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = t; document.body.append(ta); ta.select();
    try { document.execCommand('copy'); toast('Copiado!'); } catch { prompt('Copie:', t); }
    ta.remove();
  }
}
const actionUrl = (a) => `http://${serverHost()}:${info.http_port}/a/${encodeURIComponent(typeof a === 'string' ? a : JSON.stringify(a))}?t=${encodeURIComponent(TOKEN)}`;

// ============================================================ construtor de ação (editor, NFC, rápidas)
const ACTION_TYPES = [
  ['key', 'Tecla / atalho', 'ex.: ctrl+c, alt+f4, win+d, f5, enter'],
  ['text', 'Digitar texto', 'texto que será digitado'],
  ['media', 'Mídia', 'playpause, next, prev, stop'],
  ['vol', 'Volume', 'up, down, mute ou set:50'],
  ['open', 'Abrir site / arquivo / app', 'https://..., C:\\pasta\\arquivo, spotify:'],
  ['run', 'Executar comando', 'ex.: notepad, start chrome, shutdown /a'],
  ['power', 'Energia', 'lock, sleep, shutdown, restart, monitoroff, cancel'],
  ['mouse', 'Clique do mouse', 'left, right, middle, double'],
  ['bright', 'Brilho', 'up, down ou 0-100'],
  ['voice', 'Comando de voz (frase)', 'ex.: abrir youtube'],
  ['seq', 'Sequência (avançado)', 'ações separadas por ; ex.: key:win+r; wait:300; text:notepad; key:enter'],
];
function actionBuilder(initial = 'key:') {
  let [typ, ...rest] = (typeof initial === 'string' ? initial : 'seq').split(':');
  let arg = rest.join(':');
  if (Array.isArray(initial)) { typ = 'seq'; arg = initial.join('; '); }
  const sel = h('select', {}, ACTION_TYPES.map(([v, l]) => h('option', { value: v }, l)));
  sel.value = ACTION_TYPES.some((t) => t[0] === typ) ? typ : 'key';
  const inp = h('input', { value: arg });
  const hint = () => inp.placeholder = ACTION_TYPES.find((t) => t[0] === sel.value)[2];
  sel.onchange = hint; hint();
  const test = h('button', { class: 'secondary', style: 'flex:0 0 auto', onclick: () => act(value()) }, '▶');
  function value() {
    if (sel.value === 'seq') return inp.value.split(';').map((s) => s.trim()).filter(Boolean);
    return sel.value + ':' + inp.value.trim();
  }
  return { el: h('div', { class: 'stack' }, sel, h('div', { class: 'row' }, inp, test)), value };
}

// ============================================================ TELA CHEIA / CELULAR DEITADO
let autoFull = false;
const isLandscape = () => matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) { autoFull = false; await document.exitFullscreen(); }
    else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); }
  } catch { toast('Tela cheia não disponível aqui', true); }
}
// com o celular deitado, o primeiro toque entra em tela cheia: some a barra do Chrome
// (a que mostra "heitorcab21.github.io") e a barra de status. Dá para desligar em Configurações.
function autoFullscreen() {
  if (!settings.autoFull || !isLandscape() || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { autoFull = true; }).catch(() => { });
}
document.addEventListener('touchend', autoFullscreen, { passive: true, capture: true });
document.addEventListener('pointerup', autoFullscreen, { passive: true, capture: true });
document.addEventListener('click', autoFullscreen, { passive: true, capture: true });


// ============================================================ TRACKPAD
function viewTrackpad(r, opts = {}) {
  view.className = 'full';
  let mp = null;   // imagem da tela do PC (liga/desliga no botão da lateral)
  // só um aviso: não é tocável, o toque passa direto para o trackpad
  const padMsg = h('div', { class: 'pad-msg' });
  const pad = h('div', { id: 'pad' }, h('div', { class: 'pad-center' }, padMsg,
    h('div', { class: 'hint', html: '1 dedo: mover · toque: clique · 2 toques: clique duplo<br>2 dedos: rolar · toque com 2: botão direito<br>toque duplo e segure: arrastar · 3 dedos: meio<br>pinça (abrir/fechar 2 dedos): zoom' })));
  const updMsg = () => {
    const portrait = matchMedia('(orientation: portrait)').matches, full = !!document.fullscreenElement;
    // no centro só o lembrete de que dá para deitar o celular; a tela cheia fica no botão da lateral
    padMsg.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5"/></svg><span>Virar na horizontal</span>';
    padMsg.title = 'Dá para girar o celular e usar deitado'; padMsg.setAttribute('aria-label', padMsg.title);
    padMsg.classList.add('icon-only');
    padMsg.classList.toggle('hidden', !portrait);
    fsBtn.classList.toggle('fs-on', full);
    fsBtn.innerHTML = full ? '<small>Sair da tela cheia</small>' : '⛶<small>Tela cheia</small>';
    fsBtn.title = full ? 'Sair da tela cheia' : 'Tela cheia';
  };
  const fsBtn = h('button', { class: 'tool fs-tool', onclick: () => toggleFullscreen() });
  updMsg();
  const msgEvents = ['fullscreenchange', 'resize', 'orientationchange'];
  msgEvents.forEach((ev) => (ev === 'fullscreenchange' ? document : window).addEventListener(ev, updMsg));
  const strip = h('div', { id: 'scrollStrip' }, '⇕');
  const mb = (label, b) => {
    const el = h('button', { class: 'btn' }, label);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); buzz(); send({ t: 'down', b }); el.classList.add('on'); });
    const up = () => { if (el.classList.contains('on')) { send({ t: 'up', b }); el.classList.remove('on'); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  };
  const dragLock = false;
  const svgI = (inner, size = 22) => h('span', { class: 'ic', html: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>` });
  const SPK = '<path fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" d="M2.5 9h3.8L11 5.2v13.6L6.3 15H2.5z"/>';
  // projetor de cinema antigo: dois rolos de filme em cima, corpo, lente e pezinhos
  const PROJ = '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'
    + '<circle cx="6.5" cy="6" r="3.6"/><circle cx="14.5" cy="6" r="3.6"/><rect x="2.5" y="11" width="13" height="7.5" rx="1.6"/>'
    + '<path d="M15.5 13.2l5.5-2.2v7.5l-5.5-2.2M5.5 18.5l-1.5 3M12.5 18.5l1.5 3"/></g>'
    + '<g fill="currentColor"><circle cx="6.5" cy="6" r="1.1"/><circle cx="14.5" cy="6" r="1.1"/><circle cx="6.5" cy="14.7" r="1.4"/></g>';
  const GEAR = '<path fill="currentColor" fill-rule="evenodd" d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.47.47 0 0 0-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87a.47.47 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.48.48 0 0 0-.12-.61zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"/>';
  // tecla que repete enquanto o dedo estiver em cima (volume)
  const rep = (txt, title, k, repeat = true) => {
    const el = h('button', { class: 'tool', title }, txt);
    let t1 = null, t2 = null;
    const stop = () => { clearTimeout(t1); clearInterval(t2); el.classList.remove('on'); };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); stop(); buzz(); el.classList.add('on'); send({ t: 'key', k });
      if (repeat) t1 = setTimeout(() => { t2 = setInterval(() => send({ t: 'key', k }), 90); }, 380);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, stop));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return el;
  };
  const cls = (el, c) => { el.classList.add(c); return el; };
  const tool = (txt, title, fn, cls = '') => h('button', { class: 'tool ' + cls, title, onclick: fn }, txt);
  // no Mouse e teclado abre o espelho; dentro do espelho abre as opções da tela
  const scrBtn = h('button', { class: 'tool scr-tool' + (opts.mirror ? ' on' : ''), title: opts.mirror ? 'Opções da tela do PC' : 'Ver a tela do PC (espelhar)',
    onclick: () => { buzz(); if (mp) mp.options(); else go('mirror'); } },
    h('span', { class: 'ic', html: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 4.5h18v11.5H3z"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8 20h8M12 16v4"/></svg>' }), h('small', {}, opts.mirror ? 'Opções' : 'Espelhar'));
  // área de deslizar ocupa a tela toda; botões do mouse juntos no canto inferior direito
  const padWrap = h('div', { class: 'pad-wrap' }, pad, strip,
    h('div', { class: 'pad-tools' },
      h('button', { class: 'tool menu-tool only-land', title: 'Voltar ao menu', onclick: () => go('home') },
        h('span', { html: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M20 12H5m6-7-7 7 7 7"/></svg>' }), h('small', {}, 'Menu')),
      fsBtn,
      cls(rep(svgI(SPK + '<path d="M15.5 12h6M18.5 9v6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'), 'Aumentar volume (segure para repetir)', 'volup'), 'vu-tool'),
      cls(rep(svgI(SPK + '<path d="M15.5 12h6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'), 'Abaixar volume (segure para repetir)', 'voldown'), 'vd-tool'),
      cls(rep(svgI(SPK + '<path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'), 'Silenciar / tirar do mudo', 'mute', false), 'mute-tool'),
      opts.mirror ? null : tool(svgI('<path fill="currentColor" d="M1.5 6.5v11l6.5-5.5z"/><path d="M13.2 4.5 9.6 19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path fill="currentColor" d="M15.2 6.5h2.6v11h-2.6zM19.9 6.5h2.6v11h-2.6z"/>', 24), 'Play / Pause', () => { buzz(); act('media:playpause'); }, 'play-tool'),
      tool(h('span', { class: 'ic', html: `<svg viewBox="0 0 29 24" width="29" height="24" aria-hidden="true">${PROJ}<circle cx="26.6" cy="14.75" r="1.7" fill="#ff4d4f"/></svg>` }), 'Print: recortar a tela (Win+Shift+S)', () => { buzz(); send({ t: 'key', k: 'win+shift+s' }); }, 'print-tool'),
      opts.mirror ? scrBtn : null),
    h('div', { class: 'pad-quick' },
      h('button', { class: 'tool q-clip', title: 'Área de transferência (copiar e colar entre celular e PC)', onclick: () => clipSheet() },
        svgI('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M9 4h6v3H9zM9 5.5H6v15h12v-15h-3"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M9 11h6M9 15h4"/>', 20)),
      h('button', { class: 'tool q-desk', title: 'Mostrar a área de trabalho (Win+D)', onclick: () => { buzz(); send({ t: 'key', k: 'win+d' }); } },
        h('span', { html: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 4h18v12H3zM5 6v8h14V6zM8 18h8v2H8z"/></svg>' }), h('small', {}, 'Área de trab.'))),
    h('div', { class: 'mouse-cluster' }, mb('Esq.', 'left'), mb('Meio', 'middle'), mb('Dir.', 'right')));
  view.append(padWrap);
  if (opts.mirror) { mp = mirrorPanel(); padWrap.prepend(mp.el); document.body.classList.add('mirror-mode'); setTitle('Espelhar tela'); }
  document.body.classList.add('fullview');
  dockKb(true);

  // acumula movimento e envia 1x por frame
  let ax = 0, ay = 0, sAcc = 0, raf = 0;
  const flush = () => {
    raf = 0;
    const dx = Math.trunc(ax), dy = Math.trunc(ay);
    if (dx || dy) { send({ t: 'move', dx, dy }); ax -= dx; ay -= dy; }
    const s = Math.trunc(sAcc);
    if (s) { send({ t: 'scroll', dy: s }); sAcc -= s; }
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(flush); };
  const addMove = (dx, dy) => {
    const v = Math.hypot(dx, dy);
    const m = settings.sens * (1 + settings.accel * Math.min(v, 40) / 12);
    ax += dx * m; ay += dy * m; schedule();
  };
  const addScroll = (dy) => { sAcc += (settings.natural ? -dy : dy) * 4 * settings.scroll; schedule(); };

  let touches = {}, maxF = 0, t0 = 0, moved = 0, last = null, lastTapEnd = 0, tapTimer = null, dragCand = false, dragging = false;
  const avgY = (ts) => [...ts].reduce((s, t) => s + t.clientY, 0) / ts.length;
  const avgX = (ts) => [...ts].reduce((s, t) => s + t.clientX, 0) / ts.length;
  const pinch = { mode: null, dd: 0, pan: 0, acc: 0 };
  const endPinch = () => { if (pinch.mode === 'zoom') send({ t: 'ku', k: 'ctrl' }); Object.assign(pinch, { mode: null, dd: 0, pan: 0, acc: 0 }); };
  pad.addEventListener('touchstart', (e) => {
        e.preventDefault();
    if (e.touches.length === 1) {
      t0 = Date.now(); moved = 0; maxF = 1;
      if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; dragCand = true; } else dragCand = false;
    }
    maxF = Math.max(maxF, e.touches.length);
    if (e.touches.length !== 2) endPinch();
    last = { x: avgX(e.touches), y: avgY(e.touches), n: e.touches.length };
  }, { passive: false });
  pad.addEventListener('touchmove', (e) => {
        e.preventDefault();
    const x = avgX(e.touches), y = avgY(e.touches), n = e.touches.length;
    if (!last || last.n !== n) { last = { x, y, n }; return; }
    const dx = x - last.x, dy = y - last.y;
    moved += Math.abs(dx) + Math.abs(dy);
    if (n === 1) {
      if (dragCand && !dragging && moved > 6) { dragging = true; send({ t: 'down', b: 'left' }); buzz(20); }
      addMove(dx, dy);
    } else if (n === 2) {
      const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      const dd = last.dist ? dist - last.dist : 0;
      if (!pinch.mode) {                       // decide: pinça (zoom) ou dois dedos juntos (rolar)
        pinch.dd += dd; pinch.pan += Math.abs(dy);
        if (Math.abs(pinch.dd) > 22 && Math.abs(pinch.dd) > pinch.pan) { pinch.mode = 'zoom'; send({ t: 'kd', k: 'ctrl' }); buzz(10); }
        else if (pinch.pan > 14) pinch.mode = 'scroll';
      }
      if (pinch.mode === 'zoom') {
        pinch.acc += dd;
        while (Math.abs(pinch.acc) >= 28) { const s = Math.sign(pinch.acc); send({ t: 'scroll', dy: 120 * s }); pinch.acc -= 28 * s; }
      } else if (pinch.mode === 'scroll') addScroll(dy);
      last = { x, y, n, dist }; return;
    }
    last = { x, y, n };
  }, { passive: false });
  pad.addEventListener('touchend', (e) => {
        e.preventDefault();
    if (e.touches.length < 2) endPinch();
    if (e.touches.length) { last = { x: avgX(e.touches), y: avgY(e.touches), n: e.touches.length }; return; }
    const quickTap = Date.now() - t0 < 250 && moved < 12;
    if (dragging) { send({ t: 'up', b: 'left' }); dragging = false; dragCand = false; return; }
    if (!quickTap || !settings.tapClick) { dragCand = false; return; }
    if (maxF === 2) { buzz(); send({ t: 'click', b: 'right' }); return; }
    if (maxF >= 3) { buzz(); send({ t: 'click', b: 'middle' }); return; }
    if (dragCand) { dragCand = false; buzz(); send({ t: 'click', b: 'left', n: 2 }); return; }
    tapTimer = setTimeout(() => { tapTimer = null; buzz(); send({ t: 'click', b: 'left' }); }, 200);
  }, { passive: false });
  // mouse de verdade (para testar no PC)
  let mdown = null;
  pad.addEventListener('mousedown', (e) => mdown = { x: e.clientX, y: e.clientY, m: 0 });
  window.addEventListener('mousemove', mm);
  function mm(e) { if (!mdown) return; const dx = e.clientX - mdown.x, dy = e.clientY - mdown.y; mdown.m += Math.abs(dx) + Math.abs(dy); mdown.x = e.clientX; mdown.y = e.clientY; addMove(dx, dy); }
  pad.addEventListener('mouseup', () => { if (mdown && mdown.m < 4) send({ t: 'click', b: 'left' }); mdown = null; });

  let sy = null, edge = 0, edgeT = 0, edgeRaf = 0;
  const edgeZone = (y) => {
    const r = strip.getBoundingClientRect(), p = (y - r.top) / r.height;
    return p < 0.15 ? -1 : p > 0.85 ? 1 : 0;      // -1 = ponta de cima, 1 = ponta de baixo
  };
  const edgeLoop = () => {
    edgeRaf = 0;
    if (!edge) return;
    const held = (performance.now() - edgeT) / 1000;
    addScroll(edge * Math.min(9, 3 + held * 4));    // acelera enquanto segura
    edgeRaf = requestAnimationFrame(edgeLoop);
  };
  const setEdge = (z) => {
    if (z === edge) return;
    edge = z; strip.classList.toggle('edge-up', z < 0); strip.classList.toggle('edge-down', z > 0);
    if (z) { edgeT = performance.now(); buzz(8); if (!edgeRaf) edgeRaf = requestAnimationFrame(edgeLoop); }
  };
  strip.addEventListener('touchstart', (e) => { e.preventDefault(); sy = e.touches[0].clientY; }, { passive: false });
  strip.addEventListener('touchmove', (e) => {
    e.preventDefault(); const y = e.touches[0].clientY;
    setEdge(edgeZone(y));
    if (!edge) addScroll((y - sy) * 1.5);
    sy = y;
  }, { passive: false });
  const stripEnd = () => setEdge(0);
  strip.addEventListener('touchend', stripEnd); strip.addEventListener('touchcancel', stripEnd);
  cleanup = () => { if (mp) { mp.stop(); mp = null; document.body.classList.remove('mirror-mode'); } setEdge(0); endPinch(); msgEvents.forEach((ev) => (ev === 'fullscreenchange' ? document : window).removeEventListener(ev, updMsg)); window.removeEventListener('mousemove', mm); if (dragLock) send({ t: 'up', b: 'left' }); if (dragging) send({ t: 'up', b: 'left' }); };
}

// ============================================================ TECLADO ESTENDIDO
function viewKeyboard() {
  const live = h('textarea', { class: 'live', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: 'Toque aqui e digite — cada letra vai direto para o PC' });
  attachLive(live);
  const k = (label, key, cls = '') => h('button', { class: 'btn ' + cls, onclick: () => pressWithMods(key) }, label);
  const fkeys = Array.from({ length: 12 }, (_, i) => k('F' + (i + 1), 'f' + (i + 1)));
  const combo = (label, c) => h('button', { class: 'btn', onclick: () => keyPress(c) }, label);
  const sendBox = h('textarea', { rows: 2, placeholder: 'Ou escreva/dite (microfone do teclado) e envie de uma vez' });
  view.append(
    h('h2', {}, 'Digitação ao vivo'), live,
    h('h2', {}, 'Modificadores', h('span', { class: 'grow' }), h('small', { style: 'text-transform:none;letter-spacing:0' }, 'toque 2x = travar')),
    h('div', { class: 'mods' }, ['ctrl', 'alt', 'shift', 'win'].map(modBtn)),
    h('h2', {}, 'Teclas'),
    h('div', { class: 'keys' },
      k('Esc', 'esc'), k('Tab', 'tab'), k('⌫', 'backspace'), k('Del', 'delete'), k('Ins', 'insert'), k('↵', 'enter', 'blue'),
      k('Home', 'home'), k('End', 'end'), k('PgUp', 'pgup'), k('PgDn', 'pgdn'), k('PrtSc', 'printscreen'), k('Menu', 'apps'),
      h('div'), h('div'), k('▲', 'up'), h('div'), h('div'), k('Espaço', 'space'),
      h('div'), k('◀', 'left'), k('▼', 'down'), k('▶', 'right'), h('div'), k('Pause', 'pause'),
      k('Caps', 'capslock'), k('NumLk', 'numlock'), k('ScrLk', 'scrolllock'), k('Win', 'win'), k('Ctrl', 'ctrl'), k('Alt', 'alt'),
    ),
    h('h2', {}, 'Teclas de função'), h('div', { class: 'keys' }, fkeys),
    h('h2', {}, 'Combinações'),
    h('div', { class: 'keys', style: 'grid-template-columns:repeat(3,1fr)' },
      combo('Copiar', 'ctrl+c'), combo('Colar', 'ctrl+v'), combo('Recortar', 'ctrl+x'),
      combo('Desfazer', 'ctrl+z'), combo('Refazer', 'ctrl+y'), combo('Sel. tudo', 'ctrl+a'),
      combo('Alt+Tab', 'alt+tab'), combo('Alt+F4', 'alt+f4'), combo('Win+D', 'win+d'),
      combo('Ctrl+Alt+Del', 'ctrl+alt+delete'), combo('Ctrl+Shift+Esc', 'ctrl+shift+esc'), combo('Win+L', 'win+l')),
    h('h2', {}, 'Enviar texto'), sendBox,
    h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { class: 'secondary', onclick: () => { if (sendBox.value) { send({ t: 'text', s: sendBox.value }); toast('Texto enviado'); sendBox.value = ''; } } }, 'Digitar no PC'),
      h('button', { class: 'primary', onclick: () => { if (sendBox.value) { send({ t: 'text', s: sendBox.value + '\n' }); sendBox.value = ''; toast('Enviado + Enter'); } } }, 'Digitar + Enter')),
    h('p', { class: 'note' }, 'Ctrl+Alt+Del não pode ser simulado pelo Windows por segurança (vai abrir o Gerenciador de tarefas pela outra combinação).'));
  refreshMods();
}

// barra de teclado rápido (botão ⌨ do topo)
function setupKbBar() {
  const bar = $('#kbBar'), row = $('.mods-row', bar), ta = $('#globalKb');
  const k = (l, key) => h('button', { class: 'btn', onclick: () => pressWithMods(key) }, l);
  // só o que o teclado do celular não tem; o resto fica no ⋯
  const more = h('button', { class: 'btn', title: 'Mais teclas', onclick: () => { bar.classList.toggle('more'); more.classList.toggle('on'); } }, '⋯');
  const x = (el) => { el.classList.add('extra'); return el; };
  // copiar e colar a um toque, antes das teclas especiais
  const cc = (label, combo, title) => {
    const b = h('button', { class: 'btn cc', title, onclick: () => { buzz(); send({ t: 'key', k: combo }); } }, label);
    b.addEventListener('mousedown', (e) => e.preventDefault()); return b;
  };
  row.append(cc('Ctrl+C', 'ctrl+c', 'Copiar (Ctrl+C)'), cc('Ctrl+V', 'ctrl+v', 'Colar (Ctrl+V)'), ...['ctrl', 'alt', 'shift', 'win'].map(modBtn), k('Esc', 'esc'), k('Tab', 'tab'), k('◀', 'left'), k('▲', 'up'), k('▼', 'down'), k('▶', 'right'), more,
    ...[k('Del', 'delete'), k('Home', 'home'), k('End', 'end'), k('PgUp', 'pageup'), k('PgDn', 'pagedown'),
      ...Array.from({ length: 12 }, (_, i) => k('F' + (i + 1), 'f' + (i + 1))),
      h('button', { class: 'btn', title: 'Fechar teclado', onclick: () => toggleKb() }, '✕')].map(x));
  attachLive(ta);
  $('#kbBtn').onclick = () => toggleKb();
  $('#micBtn').onclick = () => go('mic');
  // teclas especiais (Ctrl, setas...) só aparecem enquanto o teclado do celular está aberto
  ta.addEventListener('focus', () => { bar.classList.add('typing'); refreshMods(); });
  ta.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== ta) bar.classList.remove('typing'); }, 120));
  // tocar nas teclas da barra não tira o foco da caixa de texto (o teclado do celular continua aberto)
  bar.addEventListener('mousedown', (e) => { if (e.target !== ta) e.preventDefault(); });
  // abaixou o teclado do celular: a caixa perde o foco e a faixa volta ao normal
  let kbBase = 0, kbSeenOpen = false, kbOrient = screen.orientation?.type;
  const viewH = () => Math.min(window.innerHeight, window.visualViewport?.height || 1e9);
  const kbWatch = () => {
    const o = screen.orientation?.type;
    if (o !== kbOrient) { kbOrient = o; kbBase = 0; kbSeenOpen = false; }
    const vh = viewH();
    if (document.activeElement !== ta) { kbBase = Math.max(kbBase, vh); kbSeenOpen = false; return; }
    if (!kbBase) kbBase = vh;
    if (vh < kbBase * 0.8) kbSeenOpen = true;
    else if (kbSeenOpen && vh > kbBase * 0.9) { kbSeenOpen = false; ta.blur(); kbAutoOpened = false; bar.classList.remove('typing', 'more'); }
    kbBase = Math.max(kbBase, vh);
  };
  window.addEventListener('resize', kbWatch); window.visualViewport?.addEventListener('resize', kbWatch);
  navigator.virtualKeyboard?.addEventListener?.('geometrychange', (e) => {
    if (document.activeElement === ta && e.target.boundingRect?.height === 0 && kbSeenOpen) { kbSeenOpen = false; ta.blur(); bar.classList.remove('typing', 'more'); }
  });
  // tocar fora da barra (trackpad, botões do mouse...) fecha o teclado do celular
  document.addEventListener('pointerdown', (e) => {
    if (document.activeElement === ta && !bar.contains(e.target)) { ta.blur(); kbAutoOpened = false; }
  }, true);
  // 🎤: toque liga/desliga; segurar = fala só enquanto segura
  const micB = $('#kbMic'); let micDownT = 0, micWasOn = false;
  const noKb = () => { ta.blur(); kbAutoOpened = false; lastPadTouch = 0; kbQuietUntil = Date.now() + 2500; };
  micB.addEventListener('pointerdown', async (e) => {
    e.preventDefault(); noKb(); micDownT = Date.now(); micWasOn = mic.on || mic.starting;
    if (micWasOn) return;
    // confere sempre no PC atual (outro PC pode não ter o microfone virtual)
    if ((await micCheckCable()) !== true) { micDownT = -1; offerMicSetup(); return; }
    micStart();
  });
  micB.addEventListener('pointerup', () => {
    if (micDownT === -1) return;
    const held = Date.now() - micDownT > 800 && mic.on;   // segurou de verdade com o microfone já ligado
    if (micWasOn) micStop(); else if (held) micStop();   // segurou = só enquanto segurava
  });
  micB.addEventListener('contextmenu', (e) => e.preventDefault());
  mic.listeners.add((lvl) => { if (lvl !== true) micB.classList.toggle('on', mic.on || mic.starting); });
  refocusKb = () => ta.focus();
  $('#kbWin').addEventListener('pointerdown', (e) => { e.preventDefault(); noKb(); });
  $('#kbAltTab').addEventListener('pointerdown', (e) => { e.preventDefault(); noKb(); });
  $('#kbAltTab').onclick = () => { noKb(); buzz(); send({ t: 'key', k: 'ctrl+alt+tab' }); };
  // o Windows não deixa outro programa mandar Ctrl+Alt+Del: abre direto o Gerenciador de Tarefas
  $('#kbCad').addEventListener('pointerdown', (e) => { e.preventDefault(); noKb(); });
  $('#kbCad').onclick = () => { noKb(); buzz(); send({ t: 'key', k: 'ctrl+shift+esc' }); };
  $('#kbWin').onclick = () => { noKb(); buzz(); pressWithMods('win'); };
}
let kbDock = false;   // faixa de digitar fixa (trackpad)
function toggleKb(show, focus = true) {
  const bar = $('#kbBar');
  const on = show ?? bar.classList.contains('hidden');
  if (!on && kbDock && show === undefined) { $('#globalKb').blur(); return; }  // na faixa fixa, ⌨/✕ só fecham o teclado
  bar.classList.toggle('hidden', !on);
  fitKbBar();
  if (on && focus) { $('#globalKb').focus(); refreshMods(); }
  if (!on) $('#globalKb').blur();
}
function dockKb(on) {
  kbDock = on;
  if (on && mic.cable !== true) micCheckCable();
  $('#kbBar').classList.toggle('dock', on);
  if (on) toggleKb(true, false); else toggleKb(false);
}
function fitKbBar() {
  const bar = $('#kbBar');
  view.style.paddingBottom = bar.classList.contains('hidden') ? '' : bar.offsetHeight + 'px';
}
new ResizeObserver(fitKbBar).observe($('#kbBar'));

// ============================================================ ATUALIZAR O PROGRAMA DO PC
// painel do "Conectar PC": abrir o programa no computador, atualizar e escanear outro PC
// ---- "!" na caixa Conectar PC: sem conexão, programa do PC desatualizado ou app do celular com versão nova
const health = { pc: null, pcUpd: null, appUpd: null, at: 0 };
async function appLatest() {      // versão publicada do app (só no app instalado pelo GitHub)
  if (!HOSTED || !window.PCR_VERSION || window.PCR_VERSION === 'local') return null;
  try {
    const t = await (await fetch(appBase() + 'static/config.js?x=' + Date.now(), { cache: 'no-store' })).text();
    const m = t.match(/PCR_VERSION = '([^']+)'/); return m ? m[1] : null;
  } catch { return null; }
}
async function checkHealth(force = false) {
  if (!force && Date.now() - health.at < 60000) return health;
  health.at = Date.now();
  health.pc = !!(ws && ws.readyState === 1);
  health.pcUpd = null;
  if (health.pc) { try { const r = await api('/api/update', { timeout: 20000 }); health.pcUpd = r.available ? r.latest : false; } catch (e) { health.pcUpd = e.message === 'HTTP 404' ? 'old' : null; } }
  const lat = await appLatest();
  health.appUpd = lat && lat !== window.PCR_VERSION ? lat : false;
  updBadge();
  return health;
}
setInterval(() => checkHealth(true), 600000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkHealth(); });
function healthProblem() { return health.pc === false || !!health.pcUpd || !!health.appUpd; }
function updBadge() { const b = $('.conn-badge'); if (b) b.classList.toggle('hidden', !healthProblem()); $('.conn-off')?.classList.toggle('hidden', health.pc !== false); }

// situação atual do vínculo, para a pessoa saber se precisa reconectar
function pcStatusBox() {
  const box = h('div', { class: 'pc-status' }, h('p', { class: 'note' }, 'Verificando a conexão...'));
  const line = (ok, txt) => h('div', { class: 'pc-st ' + (ok === true ? 'ok' : ok === false ? 'bad' : 'warn') },
    h('span', {}, ok === true ? '✓' : ok === false ? '✕' : '!'), h('span', {}, txt));
  (async () => {
    let info = null;
    if (!offline) try { info = await api('/api/info', { timeout: 5000 }); } catch { }
    const lines = [];
    if (!info) {
      lines.push(line(false, 'Sem conexão com o PC'));
      if (navigator.connection?.type === 'cellular') lines.push(line(null, 'O celular está nos dados móveis (4G/5G): ligue o Wi-Fi, na mesma rede do PC.'));
      lines.push(h('p', { class: 'note' }, 'Ligue o PC e abra o PC Remote nele, no mesmo Wi-Fi. O celular conecta sozinho assim que ele aparecer.'));
      const again = h('button', { class: 'primary', style: 'width:100%;margin-top:4px', onclick: () => {
        again.disabled = true; again.textContent = 'Tentando conectar...'; reconnectNow();
        setTimeout(() => { if (again.isConnected && offline) { again.disabled = false; again.textContent = '🔄 Tentar agora'; toast('Ainda sem conexão com o PC', true); } }, 5500);
      } }, '🔄 Tentar agora');
      lines.push(again);
      if (HOSTED) lines.push(h('p', { class: 'note' }, 'PC ligado, no mesmo Wi-Fi, e mesmo assim não conecta? Autorize de novo ou abra direto:'), connHelpRow('secondary'));
    } else {
      lines.push(line(true, `Conectado ao PC "${info.host}"`));
      await checkHealth(true);
      lines.push(health.pcUpd === 'old' ? line(null, `Programa do PC: versão ${info.version} (desatualizada: atualize aqui embaixo)`)
        : health.pcUpd ? line(null, `Programa do PC: versão ${info.version}. Tem a ${health.pcUpd}: atualize aqui embaixo`)
        : line(true, `Programa do PC: versão ${info.version} (a mais nova)`));
      const cable = await micCheckCable();
      lines.push(cable === true ? line(true, 'Microfone do celular pronto neste PC')
        : cable === null ? line(null, 'Microfone: atualize o programa do PC')
        : line(null, 'Microfone ainda não configurado neste PC (toque em 🎤 para configurar)'));
      lines.push(h('p', { class: 'note' }, 'Está tudo certo: não precisa reconectar.'));
      if (cable !== true || health.pcUpd) lines[lines.length - 1].textContent = 'Conectado. Veja os itens em amarelo.';
    }
    if (!info) await checkHealth(true);
    if (health.appUpd) lines.splice(lines.length - (info ? 1 : 0), 0, line(null, 'Tem versão nova do app do celular'),
      h('button', { class: 'primary', style: 'width:100%;margin-top:4px', onclick: () => updateApp() }, '🔄 Atualizar o app do celular'));
    box.replaceChildren(...lines);
  })();
  return box;
}
function pcSheet() {
  openSheet('🖥 Conectar PC', [
    ['🪟 Abrir a janela do PC Remote no computador', async () => {
      try { const r = await api('/api/show-window', { json: {} }); toast(r.ok ? 'Janela aberta no PC' : (r.msg || 'Não deu para abrir'), !r.ok); }
      catch { toast('Atualize o programa do PC para usar isto (ou ele não está conectado)', true); }
    }],
    HOSTED ? ['📷 Escanear o QR code de um PC (vincular outro PC)', () => scanQR()] : null,
    HOSTED ? ['🔁 Trocar de PC / baixar o programa do PC', () => go('setup')] : null,
    HOSTED ? ['⛓️‍💥 Desvincular PC (desconectar e esquecer este PC)', () => unlinkPC()] : null,
  ], (body) => { body.querySelector('h3').after(pcStatusBox()); body.append(h('h3', { style: 'margin-top:8px' }, 'Programa do PC'), pcUpdateBox()); });
}
function pcUpdateBox() {
  const msg = h('p', { class: 'note' }, 'Verificando...');
  const btn = h('button', { class: 'secondary', disabled: true }, '🔄 Buscar atualização do PC');
  const box = h('div', { class: 'stack' }, msg, btn);
  const check = async () => {
    btn.disabled = true; msg.textContent = 'Buscando atualização...';
    let r;
    try { await api('/api/info', { timeout: 5000 }); }
    catch { msg.textContent = 'Sem conexão com o PC: ligue o PC e abra o PC Remote nele para buscar atualização.'; btn.disabled = false; btn.onclick = check; return; }
    try { r = await api('/api/update', { timeout: 20000 }); health.pcUpd = r.available ? r.latest : false; updBadge(); }
    catch (e) {
      if (e.message !== 'HTTP 404') { msg.textContent = 'Não deu para buscar agora. Tente de novo.'; btn.disabled = false; btn.onclick = check; return; }
      health.pcUpd = 'old'; updBadge();
      msg.innerHTML = 'O programa do PC é de uma versão antiga, sem atualização automática. Só desta vez: no PC, clique no ícone do PC Remote perto do relógio → <b>Sair</b>, baixe o <b>PCRemote.exe</b> novo e abra. Depois disso as atualizações são por aqui.';
      btn.textContent = '🖥 Abrir a página de download no PC'; btn.disabled = false;
      btn.onclick = () => act('url:' + (window.PCR_PAGES_URL || 'https://heitorcab21.github.io/pc-remote/'));
      return;
    }
    msg.textContent = `Versão no PC: ${r.version}. ${r.msg || ''}`;
    btn.disabled = false;
    if (r.available) {
      btn.className = 'primary'; btn.textContent = `⬇ Atualizar o PC para ${r.latest}`;
      btn.onclick = async () => {
        btn.disabled = true; msg.textContent = 'Baixando e instalando no PC... (o PC Remote reinicia sozinho)';
        try { await api('/api/update', { json: {} }); } catch { }
        const t0 = Date.now();
        const wait = async () => {   // espera o PC Remote voltar com a versão nova
          if (Date.now() - t0 > 120000) { msg.textContent = 'Demorou demais. Confira a janela do PC Remote no PC.'; btn.disabled = false; return; }
          try { const i = await api('/api/info'); if (i.version === r.latest) { toast('PC atualizado para ' + r.latest); health.pcUpd = false; updBadge(); check(); return; } } catch { }
          setTimeout(wait, 2000);
        };
        setTimeout(wait, 4000);
      };
    } else { btn.className = 'secondary'; btn.textContent = '🔄 Buscar atualização do PC'; btn.onclick = check; }
  };
  check();
  return box;
}

// ============================================================ CELULAR COMO MICROFONE DO PC
// Áudio do microfone → PCM 16 bits → WebSocket /mic → o PC toca num cabo de áudio virtual
// (VB-CABLE, Steam Streaming Microphone...) que os programas usam como microfone.
const mic = { sid: 0, on: false, starting: false, ws: null, stream: null, ctx: null, level: 0, pick: '', device: '', wake: null, user: false, listeners: new Set() };
const micNotify = () => { $('#micBtn').classList.toggle('hidden', !mic.on); mic.listeners.forEach((f) => f()); };
async function micStart(device) {
  if (mic.on || mic.starting) return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    toast('O microfone só funciona no app instalável (link https do GitHub)', true); return;
  }
  mic.starting = true; mic.user = true; mic.device = device || mic.device; micNotify();
  const sid = ++mic.sid;
  const stale = () => sid !== mic.sid || !mic.user;   // desligou (ou religou) no meio do caminho
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: {
      channelCount: 1, echoCancellation: settings.micEcho, noiseSuppression: settings.micNoise, autoGainControl: true } });
  } catch (e) {
    if (!stale()) { micStop(false); toast('Sem permissão para o microfone do celular', true); } return;
  }
  if (stale()) { stream.getTracks().forEach((t) => t.stop()); return; }
  mic.stream = stream;
  try { await micAudio(sid, stale); }
  catch (e) { if (!stale()) { micStop(false); toast('Não deu para ligar o microfone, toque de novo', true); } return; }
  // se o PC não responder em 6 s, desliga e avisa (em vez de ficar "ligando" para sempre)
  setTimeout(() => { if (sid === mic.sid && mic.starting) { micStop(false); toast('O PC não respondeu ao microfone. Toque de novo.', true); } }, 6000);
  try { mic.wake = await navigator.wakeLock?.request('screen'); } catch { }
}
async function micAudio(sid, stale) {
  let ctx;
  try { ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); } catch { ctx = new AudioContext(); }
  mic.ctx = ctx;
  const code = "class P extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('pcr-mic',P)";
  if (stale()) return;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
  const src = ctx.createMediaStreamSource(mic.stream);
  const node = new AudioWorkletNode(ctx, 'pcr-mic');
  const silent = ctx.createGain(); silent.gain.value = 0;
  src.connect(node); node.connect(silent).connect(ctx.destination);
  const CH = Math.round(ctx.sampleRate * 0.01);   // envia de 10 em 10 ms (menor atraso)
  let pend = new Int16Array(CH), n = 0, peak = 0;
  node.port.onmessage = (e) => {
    const f = e.data, g = settings.micGain;
    for (let i = 0; i < f.length; i++) {
      const v = Math.max(-1, Math.min(1, f[i] * g));
      peak = Math.max(peak, Math.abs(v));
      pend[n++] = v * 32767;
      if (n === CH) {
        const w = mic.ws;
        if (w && w.readyState === 1 && w.bufferedAmount < 16000) w.send(pend.buffer);   // rede lenta: descarta em vez de atrasar
        pend = new Int16Array(CH); n = 0;
        mic.level = mic.level * 0.6 + peak * 0.4; peak = 0;
        mic.listeners.forEach((l) => l(true));
      }
    }
  };
  if (ctx.state === 'suspended') await ctx.resume().catch(() => { });
  if (stale()) return;
  micConnect(ctx.sampleRate);
}
function micConnect(rate) {
  const w = mic.ws = new WebSocket(SERVER.replace(/^http/, 'ws') + `/mic?t=${encodeURIComponent(TOKEN)}`);
  w.binaryType = 'arraybuffer';
  w.onopen = () => w.send(JSON.stringify({ rate, device: mic.device }));
  w.onmessage = (e) => {
    const d = JSON.parse(e.data);
    if (mic.ws !== w || !mic.user) return;
    if (d.t === 'ok') { mic.on = true; mic.starting = false; mic.pick = d.pick; mic.device = d.device; buzz(20); micNotify(); }
    else if (d.t === 'error') {
      micStop(false);
      if (d.msg === 'nocable') { mic.cable = false; $('#kbMic').classList.add('warn'); offerMicSetup(); }
      else toast('Microfone: ' + d.msg, true);
    }
  };
  w.onclose = () => {
    if (mic.ws !== w) return;
    if (mic.user && mic.stream) {           // caiu a conexão: tenta de novo
      mic.on = false; micNotify();
      setTimeout(() => { if (mic.user && mic.stream && mic.ws === w) micConnect(rate); }, 1500);
    }
  };
}
async function micCheckCable() {
  try { const r = await api('/api/mic'); mic.cable = r.devices.length > 0; }
  catch { mic.cable = null; }      // programa do PC antigo
  $('#kbMic').classList.toggle('warn', mic.cable !== true);
  return mic.cable;
}
function offerMicSetup() {
  const old = mic.cable === null;
  openSheet(old ? 'Atualize o programa do PC para usar o celular como microfone'
    : 'O celular ainda não está configurado como microfone deste PC', [
    ['⚙ ' + (old ? 'Ver todos os passos' : 'Configurar agora'), () => go('mic')],
    ['🪟 Abrir a janela do PC Remote no computador', async () => {
      try { const r = await api('/api/show-window', { json: {} }); toast(r.ok ? 'Janela aberta no PC' : (r.msg || 'Não deu para abrir'), !r.ok); }
      catch { toast('Atualize o programa do PC primeiro', true); }
    }],
    ['Agora não', () => { }],
  ], old ? (body) => body.append(h('h3', { style: 'margin-top:8px' }, 'Programa do PC'), pcUpdateBox()) : null);
}
function micStop(byUser = true) {
  mic.sid++; mic.user = false; mic.on = false; mic.starting = false;
  const w = mic.ws; mic.ws = null; try { w && w.close(); } catch { }
  mic.stream?.getTracks().forEach((t) => t.stop()); mic.stream = null;
  mic.ctx?.close().catch(() => { }); mic.ctx = null;
  mic.wake?.release().catch(() => { }); mic.wake = null;
  mic.level = 0; micNotify();
  if (byUser) buzz(15);
}
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden && mic.user && mic.stream && !mic.wake) { try { mic.wake = await navigator.wakeLock?.request('screen'); } catch { } }
  if (!document.hidden && mic.ctx?.state === 'suspended') mic.ctx.resume().catch(() => { });
});

function viewMic() {
  const btn = h('button', { class: 'mic' }, '🎤');
  const state = h('div', { class: 'heard' }, '');
  const meter = h('div', { class: 'meter' }, h('div', { class: 'meter-fill' }));
  const sel = h('select', { onchange: () => { mic.device = sel.value; if (mic.on) { micStop(false); micStart(sel.value); } draw(); } });
  const pickNote = h('p', { class: 'note' });
  const st = { pc: null, cable: null, perm: null, install: null, pick: 'CABLE Output (VB-Audio Virtual Cable)' };
  const pageUrl = window.PCR_PAGES_URL || 'https://heitorcab21.github.io/pc-remote/';

  // ---------- passo a passo (sempre visível; cada passo mostra ✅ quando estiver ok)
  const steps = h('div', { class: 'card mic-setup' });
  const step = (ok, title, ...body) => h('div', { class: 'mstep' + (ok === true ? ' ok' : '') },
    h('div', { class: 'mstep-ic' }, ok === true ? '✅' : ok === 'wait' ? '⏳' : '❌'),
    h('div', { class: 'mstep-body' }, h('b', {}, title), ...body));
  const note = (html) => h('p', { class: 'note', html });
  const b = (txt, fn, cls = 'primary') => h('button', { class: cls, onclick: fn }, txt);
  function renderSteps() {
    const busy = ['download', 'confirm', 'installing'].includes(st.install?.state);
    steps.innerHTML = '';
    steps.append(h('h3', {}, 'Configurar (uma vez só)'),
      step(st.pc, '1. Programa do PC atualizado',
        st.pc === true ? note('Versão nova do PC Remote rodando no PC.') : h('div', {},
          note('O programa do PC precisa ser atualizado para usar o microfone. Normalmente é só tocar em atualizar aqui embaixo:'),
          pcUpdateBox(),
          b('🪟 Abrir a janela do PC Remote no computador', async () => {
            try { const r = await api('/api/show-window', { json: {} }); toast(r.ok ? 'Janela aberta no PC' : (r.msg || 'Não deu para abrir'), !r.ok); }
            catch { toast('Este PC está com uma versão bem antiga: use o botão de cima', true); }
          }))),
      step(st.cable === true ? true : busy ? 'wait' : false, '2. Microfone virtual no PC (VB-CABLE)',
        st.cable === true ? note('Instalado: ' + (sel.value || 'VB-CABLE') + '.') : h('div', {},
          note('É um “cabo de áudio virtual” grátis. O celular manda o som para ele, e os programas do PC enxergam como um microfone.'),
          st.pc === true ? b(busy ? '⏳ Instalando...' : '⬇ Instalar no PC agora', () => install()) : null,
          note(st.install?.msg ? '<b>' + st.install.msg + '</b>' : 'O PC baixa do site oficial (vb-audio.com) e o Windows pede para clicar em <b>Sim</b> na tela do PC. Pode pedir para reiniciar.'),
          st.pc === true ? null : note('Ou instale à mão no PC: baixe em <b>vb-audio.com/Cable</b>, extraia, botão direito em <b>VBCABLE_Setup_x64.exe</b> → Executar como administrador → <b>Install Driver</b>.'))),
      step(st.perm, '3. Permitir o microfone do celular',
        st.perm === true ? note('Permitido.') : h('div', {},
          window.isSecureContext ? b('🎙 Permitir agora', () => askPerm())
            : note('Abra pelo <b>app instalável</b> (QR “App instalável”): no modo direto pelo navegador o celular não libera o microfone.'))),
      step(null, '4. Escolher o microfone no PC',
        note(`No programa (Claude, Discord, Meet, jogo...) escolha <b>${st.pick}</b>. Para valer em todos os programas: Configurações do Windows → Sistema → Som → Entrada → <b>${st.pick}</b>.`),
        b('🔊 Abrir as configurações de som no PC', () => act('url:ms-settings:sound'), 'secondary')),
      b('🔄 Verificar de novo', () => refresh(), 'secondary'));
    steps.querySelector('.mstep:last-of-type .mstep-ic').textContent = '👉';
  }
  async function askPerm() {
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((t) => t.stop()); st.perm = true; }
    catch { st.perm = false; toast('Permissão negada. Libere o microfone nas permissões do app/Chrome.', true); }
    renderSteps(); draw();
  }
  async function install() {
    try { await api('/api/mic/install', { json: {} }); } catch { st.pc = false; renderSteps(); return; }
    const poll = async () => {
      if (current !== 'mic') return;
      const r = await api('/api/mic').catch(() => null);
      if (!r) return setTimeout(poll, 1500);
      st.install = r.install;
      if (r.devices.length) { toast('Microfone virtual pronto!'); refresh(); return; }
      renderSteps();
      if (['download', 'confirm', 'installing'].includes(r.install?.state)) setTimeout(poll, 1200);
    };
    st.install = { state: 'download', msg: 'Começando...' }; renderSteps(); poll();
  }

  const fill = $('.meter-fill', meter);
  const ready = () => st.pc === true && st.cable === true;
  const draw = (levelOnly) => {
    fill.style.width = Math.min(100, Math.round(mic.level * 140)) + '%';
    if (levelOnly === true) return;
    btn.classList.toggle('listening', mic.on);
    btn.classList.toggle('off', !ready());
    btn.textContent = mic.starting ? '⏳' : '🎤';
    state.textContent = mic.on ? 'Microfone ligado: fale normalmente' : mic.starting ? 'Ligando...'
      : ready() ? 'Toque para ligar o microfone' : 'Termine a configuração abaixo para usar';
    const pick = mic.on ? mic.pick : sel.selectedOptions[0]?.dataset.pick;
    if (pick) st.pick = pick;
    pickNote.innerHTML = ready() ? `No programa do PC escolha o microfone <b>${st.pick}</b>.` : '';
    steps.classList.toggle('done', ready() && st.perm === true);
  };
  btn.onclick = () => {
    if (mic.on || mic.starting) return micStop();
    if (!ready()) { steps.scrollIntoView({ behavior: 'smooth' }); toast('Falta configurar: veja os passos abaixo', true); return; }
    micStart(sel.value);
  };
  async function refresh() {
    try {
      const r = await api('/api/mic');
      st.pc = 'install' in r;                       // versão do PC que instala o cabo pelo app
      st.install = r.install || null;
      sel.innerHTML = '';
      r.devices.forEach((d) => { const o = h('option', { value: d.name }, d.name); o.dataset.pick = d.pick; sel.append(o); });
      if (mic.device && r.devices.some((d) => d.name === mic.device)) sel.value = mic.device;
      st.cable = r.devices.length > 0;
      if (!st.pc && st.cable) st.pc = true;         // versão antiga mas com cabo: já funciona
    } catch { st.pc = false; st.cable = null; }
    mic.cable = st.pc === false ? null : st.cable; $('#kbMic').classList.toggle('warn', mic.cable !== true);
    sel.parentElement.classList.toggle('hidden', !st.cable);
    try { const p = await navigator.permissions?.query({ name: 'microphone' }); st.perm = p ? p.state === 'granted' : null; } catch { st.perm = null; }
    renderSteps(); draw();
  }
  const check = (label, key) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings[key] || null,
    onchange: (e) => { settings[key] = e.target.checked; saveSettings(); if (mic.on) { micStop(false); micStart(sel.value); } } }), label);
  const gainVal = h('b', {}, settings.micGain + 'x');
  const gain = h('input', { type: 'range', class: 'slider', min: 0.5, max: 4, step: 0.1, value: settings.micGain,
    oninput: () => { settings.micGain = +gain.value; gainVal.textContent = gain.value + 'x'; saveSettings(); } });
  view.append(btn, state, meter, pickNote, steps,
    h('div', { class: 'stack' },
      h('label', { class: 'field' }, h('span', {}, 'Microfone virtual do PC'), sel),
      h('label', { class: 'field' }, h('span', {}, 'Volume: ', gainVal), gain),
      check('Cancelamento de eco', 'micEcho'), check('Redução de ruído', 'micNoise'),
      h('p', { class: 'note' }, 'Atalho: o 🎤 ao lado da caixa de digitar no Mouse (toque liga/desliga, segure para falar). Continua ligado se você trocar de controle. Deixe o app aberto: a tela fica acesa enquanto o microfone está ligado.')));
  renderSteps();
  mic.listeners.add(draw);
  refresh();
  cleanup = () => mic.listeners.delete(draw);
}

// ============================================================ DUPLICAÇÃO DE TELA
// Duplicação de tela + todo o controle do Mouse e teclado (embaixo em pé, ao lado deitado)
function viewMirror(r) { viewTrackpad(r, { mirror: true }); }
function mirrorPanel() {
  const mons = info.monitors.length ? info.monitors : [{ width: 0, height: 0 }];
  const monSel = h('select', { title: 'Qual tela do PC' }, mons.map((m, i) => h('option', { value: i + 1 }, `Tela ${i + 1}${m.width ? ` (${m.width}×${m.height})` : ''}`)));
  const qSel = h('select', { title: 'Qualidade da imagem' }, [['low', 'Qualidade baixa'], ['med', 'Qualidade média'], ['high', 'Qualidade alta'], ['max', 'Qualidade máxima']].map(([v, l]) => h('option', { value: v }, l)));
  qSel.value = settings.mirrorQ;
  const modeSel = h('select', { title: 'Como o toque funciona em cima da tela' },
    h('option', { value: 'pad' }, 'Deslizar = mover o mouse (trackpad)'), h('option', { value: 'click' }, 'Tocar na tela = clicar ali'),
    h('option', { value: 'move' }, 'Tocar na tela = só levar o mouse'), h('option', { value: 'view' }, 'Só assistir'));
  modeSel.value = ['pad', 'click', 'move', 'view'].includes(settings.mirrorMode2) ? settings.mirrorMode2 : 'pad';
  const applyMode = () => { document.body.classList.toggle('mirror-direct', modeSel.value !== 'pad'); if (modeSel.value === 'pad' && zoom > 1.01) setZoom(1); };
  modeSel.onchange = () => { settings.mirrorMode2 = modeSel.value; saveSettings(); applyMode(); };
  // zoom: pinça com dois dedos na imagem (ou o botão, que volta para 1x); com zoom, um dedo arrasta a imagem
  let zoom = 1, baseW = 0;
  const setZoom = (z, cx, cy) => {
    z = Math.max(1, Math.min(5, z));
    const b = box.getBoundingClientRect(), r = img.getBoundingClientRect();
    if (zoom <= 1.01) baseW = r.width;                       // tamanho "cabe na tela"
    cx = cx ?? b.left + b.width / 2; cy = cy ?? b.top + b.height / 2;
    const fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;   // ponto da imagem debaixo dos dedos fica no lugar
    zoom = z;
    const on = zoom > 1.01;
    box.classList.toggle('zoomed', on);
    img.style.width = on ? baseW * zoom + 'px' : '';
    if (on) {
      const r2 = img.getBoundingClientRect(), b2 = box.getBoundingClientRect();
      const ox = r2.left - b2.left + box.scrollLeft, oy = r2.top - b2.top + box.scrollTop;
      box.scrollLeft = ox + fx * r2.width - (cx - b2.left); box.scrollTop = oy + fy * r2.height - (cy - b2.top);
    }
    zoomBtn.classList.toggle('hidden', !on);
    zoomBtn.textContent = `🔍 ${zoom.toFixed(1).replace('.0', '')}x  ✕`;
  };
  const zoomBtn = h('button', { class: 'mirror-zoom hidden', title: 'Voltar ao tamanho normal', onclick: () => setZoom(1) }, '');
  const img = h('img', { id: 'mirrorImg', alt: 'Tela do PC', draggable: 'false' });
  const box = h('div', { id: 'mirrorBox' }, img);
  const el = h('div', { class: 'mirror-pane' }, box, zoomBtn);
  // opções da tela (qual monitor, qualidade, como o toque funciona)
  const lbl = (t, c) => h('label', { class: 'mirror-opt' }, h('span', {}, t), c);
  const options = () => openSheet('🖥 Tela do PC', [['🖱 Fechar a tela do PC (só Mouse e teclado)', () => go('trackpad')]], (body) => {
    body.querySelector('h3').after(lbl('Toque em cima da tela', modeSel), lbl('Qual tela', monSel), lbl('Qualidade', qSel),
      h('p', { class: 'note' }, 'No modo "Tocar na tela", faça pinça com dois dedos para dar zoom na imagem.'));
  });

  const Q = { low: [640, 50, 15], med: [1280, 62, 24], high: [1280, 80, 24], max: [1920, 82, 24] };
  let alive = true, sock = null, useWs = true, shown = 0;
  const opt = () => { const [w, q, fps] = Q[qSel.value]; return { mon: +monSel.value, w, q, fps }; };
  // modo novo (PC Remote 1.5.3+): o celular pede uma imagem de cada vez, sempre a mais recente, sem acumular atraso
  const startWs = () => {
    if (sock) { const o = sock; sock = null; o.close(); }
    let got = false;
    const w = sock = new WebSocket(SERVER.replace(/^http/, 'ws') + `/screen?t=${encodeURIComponent(TOKEN)}`);
    w.binaryType = 'blob';
    w.onopen = () => w.send(JSON.stringify({ opt: opt() }));
    w.onmessage = (e) => {
      if (sock !== w) return;
      got = true;
      w.send('{}');                                    // já pede a próxima enquanto esta aparece
      const u = URL.createObjectURL(e.data), prev = img.dataset.u;
      img.src = u; img.dataset.u = u; shown++;
      if (prev) setTimeout(() => URL.revokeObjectURL(prev), 1000);
    };
    w.onclose = () => {
      if (sock !== w || !alive) return;
      sock = null;
      if (!got) { useWs = false; start(); }            // programa do PC antigo: usa o modo antigo
      else setTimeout(() => { if (alive && !sock && !document.hidden) start(); }, 1000);
    };
  };
  const start = () => {
    if (!alive) return;
    if (useWs) return startWs();
    const { mon, w, q, fps } = opt();
    img.src = SERVER + `/mjpeg?mon=${mon}&w=${w}&q=${q}&fps=${Math.min(fps, 15)}&t=${encodeURIComponent(TOKEN)}&_=${Date.now()}`;
  };
  const restart = () => { if (sock && sock.readyState === 1) sock.send(JSON.stringify({ opt: opt() })); else start(); };
  monSel.onchange = restart; qSel.onchange = () => { settings.mirrorQ = qSel.value; saveSettings(); restart(); };
  start();

  const pos = (cx, cy) => { const r = img.getBoundingClientRect(); return { x: (cx - r.left) / r.width, y: (cy - r.top) / r.height, px: cx - box.getBoundingClientRect().left + box.scrollLeft, py: cy - box.getBoundingClientRect().top + box.scrollTop }; };
  const mark = (p) => { const m = h('div', { class: 'tapmark', style: `left:${p.px}px;top:${p.py}px` }); box.append(m); setTimeout(() => m.remove(), 450); };
  let st = null, holdT, lastTap = 0, pz = null;
  const dist2 = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  box.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) { pz = { d: dist2(e.touches), z: zoom }; st = null; clearTimeout(holdT); }
  }, { passive: true });
  box.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || !pz) return;
    e.preventDefault();
    const t = e.touches;
    setZoom(pz.z * dist2(t) / pz.d, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
  }, { passive: false });
  box.addEventListener('touchend', (e) => { if (e.touches.length < 2) pz = null; if (zoom < 1.08 && zoom !== 1) setZoom(1); });
  img.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1 || modeSel.value === 'view') { st = null; clearTimeout(holdT); return; }
    const t = e.touches[0]; st = { x: t.clientX, y: t.clientY, time: Date.now(), held: false };
    holdT = setTimeout(() => { if (!st) return; st.held = true; buzz(30); const p = pos(st.x, st.y); mark(p); send({ t: 'abs', x: p.x, y: p.y, mon: +monSel.value, b: 'right' }); }, 550);
  }, { passive: true });
  img.addEventListener('touchmove', (e) => { if (st && Math.hypot(e.touches[0].clientX - st.x, e.touches[0].clientY - st.y) > 10) { clearTimeout(holdT); st = null; } }, { passive: true });
  img.addEventListener('touchend', (e) => {
    clearTimeout(holdT);
    if (!st || st.held) { st = null; return; }
    e.preventDefault();
    const p = pos(st.x, st.y); mark(p); buzz();
    const now = Date.now();
    const b = modeSel.value === 'click' ? 'left' : null;
    send({ t: 'abs', x: p.x, y: p.y, mon: +monSel.value, b });
    if (b && now - lastTap < 350) send({ t: 'click', b: 'left' }); // segundo clique = duplo clique
    lastTap = now; st = null;
  });
  img.addEventListener('click', (e) => { // uso com mouse no PC
    if (e.pointerType === 'touch' || modeSel.value === 'view') return;
    const p = pos(e.clientX, e.clientY); send({ t: 'abs', x: p.x, y: p.y, mon: +monSel.value, b: modeSel.value === 'click' ? 'left' : null });
  });
  img.addEventListener('contextmenu', (e) => e.preventDefault());
  img.onerror = () => { if (!useWs) setTimeout(() => { if (alive) start(); }, 1500); };
  const halt = () => { if (sock) { const o = sock; sock = null; o.close(); } if (!useWs) img.src = ''; };
  const vis = () => { if (document.hidden) halt(); else start(); };
  document.addEventListener('visibilitychange', vis);
  const stop = () => { alive = false; halt(); img.removeAttribute('src'); document.removeEventListener('visibilitychange', vis); document.body.classList.remove('mirror-direct'); };
  applyMode();
  return { el, stop, options };
}

// ============================================================ VOZ
const VOICE_EXAMPLES = ['abrir youtube', 'tocar lofi no youtube', 'pausar', 'próxima', 'aumentar volume', 'volume 30', 'mudo',
  'pesquisar previsão do tempo', 'digitar olá mundo', 'abrir bloco de notas', 'abrir spotify', 'nova aba', 'fechar aba',
  'fechar janela', 'minimizar tudo', 'tela cheia', 'tirar print', 'bloquear', 'desligar tela', 'desligar', 'cancelar desligamento', 'brilho 50'];
function viewVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const heard = h('div', { class: 'heard' }, '');
  const result = h('p', { class: 'note', style: 'text-align:center' }, '');
  const hist = h('div', { class: 'list' });
  const run = (text) => { heard.textContent = `“${text}”`; result.textContent = '...'; send({ t: 'voice', s: text }); };
  const listener = (d) => {
    result.textContent = (d.ok ? '✅ ' : '⚠️ ') + d.msg; buzz(d.ok ? 15 : [30, 50, 30]);
    hist.prepend(h('div', { class: 'item' }, h('div', { class: 'ic' }, d.ok ? '✅' : '⚠️'), h('div', { class: 'txt' }, h('div', { class: 't1' }, heard.textContent), h('div', { class: 't2' }, d.msg))));
  };
  voiceListeners.add(listener);
  const mic = h('button', { class: 'mic' }, '🎙️');
  let rec = null;
  if (SR && window.isSecureContext) {
    rec = new SR(); rec.lang = 'pt-BR'; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      heard.textContent = r[0].transcript;
      if (r.isFinal) run(r[0].transcript.trim());
    };
    rec.onend = () => mic.classList.remove('listening');
    rec.onerror = (e) => { mic.classList.remove('listening'); toast('Microfone: ' + e.error, true); };
    mic.onclick = () => { if (mic.classList.contains('listening')) { rec.stop(); return; } try { rec.start(); mic.classList.add('listening'); heard.textContent = 'Ouvindo...'; buzz(); } catch { } };
  } else {
    mic.onclick = () => { input.focus(); toast('Use o 🎤 do teclado do celular e toque em Enviar'); };
  }
  const input = h('input', { placeholder: 'Digite ou dite um comando...', enterkeyhint: 'send' });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { run(input.value.trim()); input.value = ''; } });
  view.append(mic, heard, result,
    !(SR && window.isSecureContext) ? h('p', { class: 'note', html: 'O reconhecimento de voz do navegador precisa da <b>conexão segura (HTTPS)</b> — veja o QR code “seguro” no PC. Enquanto isso, use o <b>🎤 do teclado do celular</b> na caixa abaixo.' }) : null,
    h('div', { class: 'row' }, input, h('button', { class: 'primary', style: 'flex:0 0 auto', onclick: () => { if (input.value.trim()) { run(input.value.trim()); input.value = ''; } } }, 'Enviar')),
    h('h2', {}, 'Exemplos (toque para testar)'),
    h('div', { class: 'examples' }, VOICE_EXAMPLES.map((x) => h('span', { onclick: () => run(x) }, x))),
    h('h2', {}, 'Histórico'), hist);
  cleanup = () => { voiceListeners.delete(listener); if (rec) try { rec.abort(); } catch { } };
}

// ============================================================ JANELAS
function viewWindows() {
  const list = h('div', { class: 'list' });
  const load = async () => {
    try {
      const ws = await api('/api/windows');
      list.innerHTML = '';
      for (const w of ws) {
        const op = (o) => async (e) => { e.stopPropagation(); buzz(); await api('/api/window', { json: { hwnd: w.hwnd, op: o } }); setTimeout(load, 300); };
        list.append(h('div', { class: 'item', onclick: op('focus') },
          h('div', { class: 'ic' }, w.min ? '🗕' : '🗔'),
          h('div', { class: 'txt' }, h('div', { class: 't1' }, w.title), h('div', { class: 't2' }, w.exe)),
          h('button', { class: 'mini', onclick: op('min') }, '_'), h('button', { class: 'mini', onclick: op('max') }, '□'),
          h('button', { class: 'mini', onclick: op('close') }, '✕')));
      }
      if (!ws.length) list.append(h('p', { class: 'note' }, 'Nenhuma janela aberta.'));
    } catch (e) { toast(e.message, true); }
  };
  view.append(h('div', { class: 'row' },
    h('button', { class: 'secondary', onclick: load }, '⟳ Atualizar'),
    h('button', { class: 'secondary', onclick: () => keyPress('alt+tab') }, 'Alt+Tab'),
    h('button', { class: 'secondary', onclick: () => keyPress('win+d') }, 'Área de trabalho')),
    h('p', { class: 'note' }, 'Toque numa janela para trazê-la para frente.'), list);
  load();
}

// ============================================================ PROCESSOS
function viewProcs() {
  const list = h('div', { class: 'list' }), filter = h('input', { type: 'search', placeholder: 'Filtrar processos...' });
  let data = [];
  const draw = () => {
    const q = filter.value.toLowerCase(); list.innerHTML = '';
    for (const p of data.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 150)) {
      list.append(h('div', { class: 'item' }, h('div', { class: 'ic' }, '⚙'),
        h('div', { class: 'txt' }, h('div', { class: 't1' }, p.name), h('div', { class: 't2' }, `${fmtBytes(p.mem)} · ${p.pids.length} processo(s)`)),
        h('button', { class: 'mini', style: 'color:#ff8a80', onclick: async () => {
          if (!confirm(`Finalizar ${p.name}?`)) return;
          try { const r = await api('/api/kill', { json: { pids: p.pids } }); toast(`${r.killed} finalizado(s)`); setTimeout(load, 600); } catch (e) { toast(e.message, true); }
        } }, 'Finalizar')));
    }
  };
  const load = async () => { try { data = await api('/api/procs'); draw(); } catch (e) { toast(e.message, true); } };
  filter.oninput = draw;
  view.append(h('div', { class: 'row' }, filter, h('button', { class: 'secondary', style: 'flex:0 0 auto', onclick: load }, '⟳')),
    h('p', { class: 'note' }, 'Ordenado por uso de memória.'), list);
  load();
}

// ============================================================ ARQUIVOS
function viewFiles() {
  let path = store.get('lastPath', '');
  const crumbs = h('div', { class: 'crumbs' }), list = h('div', { class: 'list' });
  const upInput = h('input', { type: 'file', multiple: true, class: 'hidden' });
  const icon = (it) => it.dir ? (it.fav ? '⭐' : '📁') : /\.(mp4|mkv|avi|mov|webm)$/i.test(it.name) ? '🎬' : /\.(mp3|flac|wav|m4a|ogg)$/i.test(it.name) ? '🎵' : /\.(jpe?g|png|gif|webp|bmp)$/i.test(it.name) ? '🖼️' : /\.(pdf)$/i.test(it.name) ? '📕' : /\.(exe|msi|bat|lnk)$/i.test(it.name) ? '⚙' : /\.(zip|rar|7z)$/i.test(it.name) ? '🗜' : '📄';
  const load = async (p) => {
    try {
      const d = await api('/api/files?path=' + encodeURIComponent(p));
      path = d.path; store.set('lastPath', path);
      crumbs.textContent = path || 'Este computador';
      list.innerHTML = '';
      if (d.parent !== null) list.append(h('div', { class: 'item', onclick: () => load(d.parent) }, h('div', { class: 'ic' }, '⬆'), h('div', { class: 'txt' }, '..')));
      for (const it of d.items) {
        list.append(h('div', { class: 'item', onclick: () => it.dir ? load(it.path) : fileMenu(it) },
          h('div', { class: 'ic' }, icon(it)),
          h('div', { class: 'txt' }, h('div', { class: 't1' }, it.name), it.size != null ? h('div', { class: 't2' }, fmtBytes(it.size)) : null)));
      }
      view.scrollTop = 0;
    } catch (e) { toast(e.message, true); if (p) load(''); }
  };
  const fileMenu = (it) => openSheet(it.name, [
    ['▶ Abrir no PC', async () => { try { await api('/api/open', { json: { path: it.path } }); toast('Abrindo no PC'); } catch (e) { toast(e.message, true); } }],
    ['⬇ Baixar para o celular', () => { location.href = SERVER + `/api/download?path=${encodeURIComponent(it.path)}&t=${encodeURIComponent(TOKEN)}`; }],
    ['📶 Gravar "abrir este arquivo" em tag NFC', () => { nfcPreset = { l: it.name, a: 'open:' + it.path }; go('nfc'); }],
    ['⚡ Adicionar às ações rápidas', () => addQuick('📄 ' + it.name.slice(0, 14), 'open:' + it.path)],
  ]);
  upInput.onchange = async () => {
    if (!upInput.files.length) return;
    const fd = new FormData(); for (const f of upInput.files) fd.append('file', f, f.name);
    toast('Enviando...');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', SERVER + '/api/upload'); xhr.setRequestHeader('X-Token', TOKEN);
    xhr.upload.onprogress = (e) => e.lengthComputable && toast(`Enviando ${Math.round(e.loaded / e.total * 100)}%`);
    xhr.onload = () => { toast(xhr.status === 200 ? '✅ Salvo em Downloads do PC' : 'Falha no envio', xhr.status !== 200); };
    xhr.send(fd); upInput.value = '';
  };
  view.append(h('div', { class: 'row' },
    h('button', { class: 'secondary', onclick: () => load('') }, '🏠 Início'),
    h('button', { class: 'primary', onclick: () => upInput.click() }, '⬆ Enviar do celular p/ PC')), upInput, crumbs, list);
  load(path);
}

// ============================================================ CLIPBOARD
function viewClipboard() {
  const ta = h('textarea', { rows: 7, placeholder: 'Texto...' });
  view.append(h('p', { class: 'note' }, 'Troque texto entre o celular e a área de transferência do PC.'), ta,
    h('div', { class: 'stack', style: 'margin-top:10px' },
      h('button', { class: 'secondary', onclick: async () => { try { ta.value = (await api('/api/clipboard')).text; toast('Recebido do PC'); } catch (e) { toast(e.message, true); } } }, '⬇ Pegar o que está copiado no PC'),
      h('button', { class: 'secondary', onclick: async () => { try { await api('/api/clipboard', { json: { text: ta.value } }); toast('Copiado no PC'); } catch (e) { toast(e.message, true); } } }, '⬆ Copiar este texto no PC'),
      h('button', { class: 'primary', onclick: async () => { try { await api('/api/clipboard', { json: { text: ta.value } }); keyPress('ctrl+v'); toast('Colado no PC'); } catch (e) { toast(e.message, true); } } }, '📋 Colar este texto no PC (Ctrl+V)'),
      h('button', { class: 'secondary', onclick: () => copyText(ta.value) }, '📱 Copiar para o celular')));
}

// ============================================================ EXECUTAR
function viewRun() {
  const recent = store.get('runHist', ['notepad', 'calc', 'start chrome', 'explorer', 'taskmgr', 'ms-settings:']);
  const inp = h('input', { placeholder: 'Comando, programa, site ou caminho', enterkeyhint: 'go' });
  const list = h('div', { class: 'list' });
  const go2 = (cmd, open) => {
    if (!cmd) return;
    act((open || /^[a-z]+:|^https?:|^[a-z]:\\/i.test(cmd) ? 'open:' : 'run:') + cmd);
    const i = recent.indexOf(cmd); if (i >= 0) recent.splice(i, 1); recent.unshift(cmd); recent.length = Math.min(recent.length, 20);
    store.set('runHist', recent); draw(); toast('Executando: ' + cmd);
  };
  const draw = () => { list.innerHTML = ''; recent.forEach((c) => list.append(h('div', { class: 'item', onclick: () => go2(c) }, h('div', { class: 'ic' }, '▶'), h('div', { class: 'txt' }, h('div', { class: 't1' }, c))))); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go2(inp.value.trim()); });
  view.append(inp, h('div', { class: 'row', style: 'margin-top:8px' },
    h('button', { class: 'primary', onclick: () => go2(inp.value.trim()) }, '▶ Executar'),
    h('button', { class: 'secondary', onclick: () => go2(inp.value.trim(), true) }, '📂 Abrir (arquivo/site)')),
    h('p', { class: 'note', html: 'Ex.: <b>notepad</b>, <b>start chrome</b>, <b>https://youtube.com</b>, <b>C:\\Users</b>, <b>shutdown /a</b>' }),
    h('h2', {}, 'Recentes'), list);
  draw();
}

// ============================================================ NFC
let nfcPreset = null;
const NFC_PRESETS = [
  ['⏯ Play/Pause', 'media:playpause'], ['🔒 Bloquear PC', 'power:lock'], ['🔇 Mudo', 'vol:mute'],
  ['🌙 Suspender', 'power:sleep'], ['🖥 Desligar tela', 'power:monitoroff'], ['🎬 Abrir Netflix', 'open:https://www.netflix.com'],
  ['🎵 Abrir Spotify', 'open:spotify:'], ['🖥 Área de trabalho', 'key:win+d'],
];
function viewNfc() {
  const label = h('input', { placeholder: 'Nome (ex.: Tag da mesa)' });
  const preset = nfcPreset; nfcPreset = null;
  const ab = actionBuilder(preset ? preset.a : 'media:playpause');
  if (preset) label.value = preset.l;
  const holder = h('div', {}, ab.el);
  const status = h('p', { class: 'note' });
  const supported = 'NDEFReader' in window;
  const write = async () => {
    if (!supported) return toast(window.isSecureContext ? 'Este navegador não tem Web NFC (use Chrome no Android)' : 'Abra pela conexão segura (HTTPS) para gravar tags', true);
    const url = actionUrl(ab.value());
    try {
      const nd = new NDEFReader();
      status.textContent = '📶 Aproxime a tag NFC do celular...'; buzz(30);
      await nd.write({ records: [{ recordType: 'url', data: url }] });
      status.textContent = '✅ Tag gravada! Encoste o celular nela para executar no PC.'; buzz([30, 60, 30]);
      const saved = store.get('nfcTags', []); saved.unshift({ l: label.value || 'Tag', a: ab.value(), when: Date.now() }); store.set('nfcTags', saved.slice(0, 30));
    } catch (e) { status.textContent = '⚠️ ' + e.message; }
  };
  view.append(
    h('p', { class: 'note', html: 'Grave uma ação numa <b>tag NFC</b> (adesivo/chaveiro). Depois, é só encostar o celular desbloqueado na tag: ele abre o link e o PC executa a ação — sem nem abrir o app.' }),
    h('label', { class: 'field' }, 'Nome', label),
    h('h2', {}, 'Ação'), h('div', { class: 'examples' }, NFC_PRESETS.map(([l, a]) => h('span', { onclick: () => { label.value = l; const nb = actionBuilder(a); holder.innerHTML = ''; holder.append(nb.el); ab.value = nb.value; } }, l))),
    h('div', { style: 'margin-top:10px' }, holder),
    h('div', { class: 'stack', style: 'margin-top:12px' },
      h('button', { class: 'primary', onclick: write }, '📶 Gravar na tag NFC'),
      h('button', { class: 'secondary', onclick: () => copyText(actionUrl(ab.value())) }, '🔗 Copiar link da ação (para Tasker, atalhos, etc.)')),
    status,
    !supported ? h('p', { class: 'note', html: window.isSecureContext ? 'Seu navegador não suporta Web NFC. Use o <b>Chrome no Android</b>. Você ainda pode copiar o link e gravá-lo na tag com um app como o <b>NFC Tools</b>.' : 'Para gravar direto daqui, abra o app pela <b>conexão segura (HTTPS)</b>. Ou copie o link e grave com o app <b>NFC Tools</b> (registro do tipo URL).' }) : null,
    h('h2', {}, 'Tags gravadas'),
    h('div', { class: 'list' }, store.get('nfcTags', []).map((t) => h('div', { class: 'item', onclick: () => act(t.a) }, h('div', { class: 'ic' }, '📶'),
      h('div', { class: 'txt' }, h('div', { class: 't1' }, t.l), h('div', { class: 't2' }, typeof t.a === 'string' ? t.a : t.a.join('; ')))))));
}

// ============================================================ EDITOR DE REMOTOS
let editing = null;
const COLORS = [['', 'Padrão'], ['green', 'Verde'], ['red', 'Vermelho'], ['blue', 'Azul']];
async function saveCustom() { await api('/api/custom', { method: 'PUT', json: custom }); rebuildRemotes(); }
function viewEditor() {
  if (!editing) {
    const list = h('div', { class: 'list' });
    custom.forEach((c) => list.append(h('div', { class: 'item', onclick: () => go(c.id) }, h('div', { class: 'ic' }, c.icon || '⭐'),
      h('div', { class: 'txt' }, h('div', { class: 't1' }, c.name), h('div', { class: 't2' }, `${c.buttons.length} botões`)),
      h('button', { class: 'mini', onclick: (e) => { e.stopPropagation(); editing = c; go('editor', false); } }, '✏'),
      h('button', { class: 'mini', onclick: async (e) => { e.stopPropagation(); if (!confirm(`Apagar "${c.name}"?`)) return; custom = custom.filter((x) => x !== c); await saveCustom(); go('editor', false); } }, '🗑'))));
    view.append(
      h('button', { class: 'primary', style: 'width:100%', onclick: () => { editing = { id: 'c' + Date.now().toString(36), name: '', icon: '⭐', cols: 3, buttons: [{ l: '⏯', a: 'media:playpause', c: 'green' }] }; go('editor', false); } }, '+ Novo controle remoto'),
      h('h2', {}, 'Meus controles'), custom.length ? list : h('p', { class: 'note' }, 'Você ainda não criou nenhum. Eles aparecem na tela inicial em "Personalizados".'),
      h('h2', {}, 'Importar / exportar'),
      h('div', { class: 'row' },
        h('button', { class: 'secondary', onclick: () => copyText(JSON.stringify(custom, null, 1)) }, '📤 Copiar JSON'),
        h('button', { class: 'secondary', onclick: async () => {
          const t = prompt('Cole o JSON dos controles:'); if (!t) return;
          try { const arr = JSON.parse(t); if (!Array.isArray(arr)) throw new Error('JSON inválido'); custom = custom.concat(arr.filter((x) => x.name && Array.isArray(x.buttons))); await saveCustom(); go('editor', false); toast('Importado!'); } catch (e) { toast(e.message, true); }
        } }, '📥 Importar')));
    return;
  }
  setTitle(editing.name ? 'Editar: ' + editing.name : 'Novo controle');
  const e = JSON.parse(JSON.stringify(editing));
  const name = h('input', { value: e.name, placeholder: 'Nome (ex.: Sala de cinema)' });
  const icon = h('input', { value: e.icon, placeholder: 'Emoji', style: 'max-width:80px;text-align:center;font-size:22px' });
  const cols = h('select', {}, [2, 3, 4, 5].map((n) => h('option', { value: n }, n + ' colunas'))); cols.value = e.cols;
  const btnList = h('div', { class: 'stack' });
  const builders = [];
  const draw = () => {
    btnList.innerHTML = ''; builders.length = 0;
    e.buttons.forEach((b, i) => {
      const l = h('input', { value: b.l, placeholder: 'Rótulo' });
      const c = h('select', { style: 'max-width:110px' }, COLORS.map(([v, t]) => h('option', { value: v }, t))); c.value = b.c || '';
      const ab = actionBuilder(b.a);
      builders.push(() => ({ l: l.value, a: ab.value(), c: c.value || undefined }));
      const sync = () => { e.buttons = builders.map((f) => f()); };
      btnList.append(h('div', { class: 'ed-btn' }, h('div', { class: 'row' }, l, c), ab.el,
        h('div', { class: 'tools' },
          h('button', { onclick: () => { sync(); if (i > 0) { [e.buttons[i - 1], e.buttons[i]] = [e.buttons[i], e.buttons[i - 1]]; draw(); } } }, '↑'),
          h('button', { onclick: () => { sync(); if (i < e.buttons.length - 1) { [e.buttons[i + 1], e.buttons[i]] = [e.buttons[i], e.buttons[i + 1]]; draw(); } } }, '↓'),
          h('button', { onclick: () => { sync(); e.buttons.splice(i + 1, 0, { ...e.buttons[i] }); draw(); } }, '⧉ Duplicar'),
          h('button', { onclick: () => { sync(); e.buttons.splice(i, 1); draw(); } }, '🗑'))));
    });
  };
  draw();
  const collect = () => { e.buttons = builders.map((f) => f()); e.name = name.value.trim(); e.icon = icon.value.trim() || '⭐'; e.cols = +cols.value; return e; };
  view.append(
    h('div', { class: 'row' }, icon, name), h('div', { style: 'margin-top:8px' }, cols),
    h('h2', {}, 'Botões'), btnList,
    h('button', { class: 'secondary', style: 'width:100%;margin-top:10px', onclick: () => { collect(); e.buttons.push({ l: '', a: 'key:' }); draw(); } }, '+ Adicionar botão'),
    h('div', { class: 'row', style: 'margin-top:14px' },
      h('button', { class: 'secondary', onclick: () => { editing = null; go('editor', false); } }, 'Cancelar'),
      h('button', { class: 'primary', onclick: async () => {
        collect(); if (!e.name) return toast('Dê um nome ao controle', true);
        e.buttons = e.buttons.filter((b) => b.l);
        const idx = custom.findIndex((c) => c.id === e.id);
        if (idx >= 0) custom[idx] = e; else custom.push(e);
        try { await saveCustom(); editing = null; toast('Salvo!'); go(e.id); } catch (err) { toast(err.message, true); }
      } }, '💾 Salvar')),
    h('p', { class: 'note', html: 'Teclas: letras, números, <b>enter esc tab space backspace delete up down left right home end pgup pgdn f1…f24 ctrl alt shift win</b>, e mídia <b>volup voldown mute playpause next prev</b>. Combine com +, ex.: <b>ctrl+shift+t</b>. Use o ▶ para testar.' }));
}

// ============================================================ CONFIGURAÇÕES
function renderSettings() {
  setTitle('Configurações');
  const slider = (label, key, min, max, step) => {
    const val = h('b', {}, settings[key]);
    const s = h('input', { type: 'range', min, max, step, value: settings[key], class: 'slider', oninput: () => { settings[key] = +s.value; val.textContent = s.value; saveSettings(); } });
    return h('label', { class: 'field' }, h('span', {}, label, ': ', val), s);
  };
  const check = (label, key, after) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings[key] || null, onchange: (e) => { settings[key] = e.target.checked; saveSettings(); after && after(); } }), label);
  const langSel = h('select', { onchange: () => setLang(langSel.value) },
    [['auto', 'Automático (idioma do celular)'], ['pt', 'Português'], ['en', 'English'], ['es', 'Español']].map(([v, l]) => h('option', { value: v }, l)));
  langSel.value = localStorage.getItem('pcr-lang') || 'auto';
  view.append(
    h('h2', {}, 'Idioma'), h('div', { class: 'stack' }, langSel),
    h('h2', {}, 'Mouse'), h('div', { class: 'stack' },
      slider('Sensibilidade', 'sens', 0.5, 4, 0.1), slider('Aceleração', 'accel', 0, 2, 0.1), slider('Velocidade da rolagem', 'scroll', 0.2, 3, 0.1),
      check('Inverter direção da rolagem', 'natural'), check('Toque no trackpad = clique', 'tapClick'),
      check('Celular deitado: tela cheia automática (esconde a barra do navegador)', 'autoFull'),
      check('Abrir o teclado do celular quando clicar numa caixa de texto no PC', 'autoKb')),
    h('h2', {}, 'Tela'), h('div', { class: 'stack' },
      check('Preencher a área da câmera (sem bordas pretas com o celular deitado)', 'fillNotch', applyNotch),
      h('p', { class: 'note', html: 'Funciona em tela cheia (toque no ⛶ ou na tela com o celular deitado). Se ainda ficar borda preta no Samsung: Configurações do Android → <b>Tela</b> → <b>Aplicativos em tela cheia</b> (ou <b>Recorte da câmera</b>) → <b>PC Remote</b> → <b>Tela cheia</b>.' })),
    h('h2', {}, 'Geral'), h('div', { class: 'stack' }, check('Vibrar ao tocar', 'vibrate')),
    h('h2', {}, 'Instalar / atalhos'),
    h('div', { class: 'stack' },
      installBtn,
      h('p', { class: 'note', html: 'No Chrome: menu ⋮ → <b>Adicionar à tela inicial</b>. Instalado, segure o ícone do app para ver as <b>ações rápidas</b> (Play/Pause, Mudo, Bloquear, Mouse...). Segure qualquer botão de um controle para criar um link/atalho dele.' }),
      HOSTED ? null : h('button', { class: 'secondary', onclick: () => location.href = `${info.pages_url || 'https://heitorcab21.github.io/pc-remote/'}#s=${encodeURIComponent(`https://${serverHost()}:${info.https_port}`)}&t=${TOKEN}` }, '📲 Abrir a versão instalável (GitHub)'),
      HOSTED ? h('button', { class: 'secondary', onclick: scanQR }, '📷 Escanear QR code de outro PC') : null,
      h('button', { class: 'secondary', onclick: () => go('setup') }, HOSTED ? '🔁 Trocar de PC / baixar o programa do PC' : '⬇ Baixar o programa do PC (.exe)'),
      HOSTED && SERVER ? h('button', { class: 'secondary', onclick: () => unlinkPC() }, '⛓️‍💥 Desvincular PC') : null),
    h('h2', {}, 'Programa do PC'), pcUpdateBox(),
    h('h2', {}, 'Sobre'), h('p', { class: 'note' }, `PC Remote versão ${window.PCR_VERSION || 'local'} · ${remotes.length} controles · conectado a ${serverHost()}. Sem anúncios, sem assinatura.`),
    h('button', { class: 'secondary', style: 'width:100%', onclick: updateApp }, '🔄 Atualizar o app (buscar versão nova)'));
}
let deferredInstall = null, installedOk = false;
window.addEventListener('appinstalled', () => { installedOk = true; document.querySelectorAll('.install-card').forEach((e) => e.remove()); });
const installBtn = h('button', { class: 'primary hidden', onclick: async () => { if (!deferredInstall) return; deferredInstall.prompt(); deferredInstall = null; installBtn.classList.add('hidden'); } }, '📲 Instalar como app');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); deferredInstall = e; installBtn.classList.remove('hidden');
  const c = $('.install-card'); if (c && !installApp.busy) { c.classList.add('ready'); const l = c.querySelector('b'); if (l) l.textContent = '✅ Pronto! Toque aqui para instalar'; }
});

const SPECIAL_VIEWS = { trackpad: viewTrackpad, keyboard: viewKeyboard, mirror: viewMirror, voice: viewVoice, mic: viewMic, windows: viewWindows,
  procs: viewProcs, files: viewFiles, clipboard: viewClipboard, run: viewRun, nfc: viewNfc, editor: viewEditor };

// ============================================================ início
let dataLoaded = false;
let loading = null;
function loadData() {
  return loading = loading || (async () => {
    try {
      info = { ...info, ...(await api('/api/info', { timeout: 6000 })) };
      try { const c = await api('/api/custom', { timeout: 6000 }); if (Array.isArray(c)) custom = c; } catch { }
      try { const q = await api('/api/quick', { timeout: 6000 }); if (Array.isArray(q)) quick = q; } catch { }
      dataLoaded = true;
      store.set('cache', { server: SERVER, info, custom, quick });
    } catch { }
    if (!Array.isArray(quick)) quick = DEFAULT_QUICK.slice();
    rebuildRemotes();
  })().finally(() => { loading = null; });
}
// o que o PC mandou da última vez: o app abre na hora, mesmo com o PC desligado
function loadCache() {
  const c = store.get('cache', null);
  if (c && c.server === SERVER) { info = { ...info, ...c.info }; if (Array.isArray(c.custom)) custom = c.custom; if (Array.isArray(c.quick)) quick = c.quick; }
  if (!Array.isArray(quick)) quick = DEFAULT_QUICK.slice();
  rebuildRemotes();
}
async function refreshData() {
  const snap = () => JSON.stringify([info.monitors, custom, quick]), before = snap();
  await loadData();
  if (dataLoaded && snap() !== before && !['trackpad', 'keyboard', 'setup', 'editor'].includes(current)) go(current, false);
}

// ---------- app hospedado: aviso quando não consegue falar com o PC
let bannerEl = null;
function connHelpRow(cls) {
  return h('div', { class: 'conn-help' },
    h('button', { class: cls, onclick: () => { location.href = SERVER + '/trust?back=' + encodeURIComponent(appBase()); } }, '🔐 Autorizar este PC'),
    h('button', { class: 'secondary', onclick: () => { location.href = `http://${serverHost()}:${info.http_port || 8000}/?t=${encodeURIComponent(TOKEN)}`; } }, '🌐 Abrir direto'));
}
// Tela inicial: só a caixa Conectar PC avisa ("Sem Conexão" + !). Outras telas: faixa fina que abre a mesma janela.
// Aviso grande só na primeira conexão, quando a pessoa precisa autorizar o PC.
function connBanner(show) {
  if (bannerEl) { bannerEl.remove(); bannerEl = null; }
  if (!show || !SERVER || current === 'setup') return;
  if (everConnected || !HOSTED) {
    if (current === 'home') return;
    bannerEl = h('button', { class: 'conn-strip', onclick: () => pcSheet() }, '⚠️ Sem conexão com o PC: toque para ver');
  } else {
    bannerEl = h('div', { class: 'banner' },
      h('b', {}, '🔐 Falta autorizar este PC'),
      h('p', {}, 'Confira se o PC Remote está aberto no PC. Depois toque em "Autorizar este PC". No aviso do navegador, escolha Avançado → Continuar (o certificado é do seu PC). Se pedir acesso à rede local, toque em Permitir.'),
      connHelpRow('primary'),
      h('button', { class: 'secondary', style: 'width:100%', onclick: () => go('setup') }, 'Trocar de PC / downloads'));
  }
  document.body.insertBefore(bannerEl, view);
}

// ---------- página inicial do GitHub: instalar app + baixar .exe + conectar
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Chrome/Android sabe dizer se o app já está instalado (precisa do "related_applications" no manifest)
async function appAlreadyInstalled() {
  try { return !!(navigator.getInstalledRelatedApps && (await navigator.getInstalledRelatedApps()).length); } catch { return false; }
}
function installDone() { installedOk = true; document.querySelectorAll('.install-card').forEach((e) => e.remove()); }
async function askInstall() {   // abre a janela de confirmação do próprio navegador
  const ev = deferredInstall; deferredInstall = null;
  ev.prompt(); const r = await ev.userChoice.catch(() => ({}));
  if (r.outcome === 'accepted') { toast('App instalado! Abra pelo ícone na tela inicial'); installDone(); }
  else { const l = $('.install-card b'); if (l) l.textContent = 'Instalar o app no celular'; $('.install-card')?.classList.remove('ready'); }
}
async function installApp() {
  if (isIOS()) {      // iPhone: a Apple não deixa abrir a instalação por botão, só pelo Compartilhar
    openSheet('Instalar no iPhone', [], (b) => b.append(h('div', { class: 'note', html:
      '1. Toque em <b>Compartilhar</b> (o quadrado com a seta, embaixo no Safari).<br>2. Toque em <b>Adicionar à Tela de Início</b>.<br>3. Toque em <b>Adicionar</b>.<br><br>Precisa ser pelo <b>Safari</b>.' })));
    return;
  }
  if (deferredInstall) return askInstall();
  if (await appAlreadyInstalled()) { toast('O app já está instalado: abra pelo ícone PC Remote na tela inicial'); installDone(); return; }
  // Android: o Chrome só libera a janela de instalação depois que a pessoa tocou na página e ficou nela
  // uns 30 s. Enquanto isso o botão fica "preparando"; quando liberar, abre a janela do próprio Chrome.
  // A conexão com o PC usa um certificado próprio (https://IP:8443). Depois que a página fala com o PC,
  // o Chrome marca a aba como "não segura" e recusa instalar ("Não é possível instalar o app").
  // Então recarrega numa tela limpa, que não conecta ao PC, só para instalar.
  if (SERVER) { needUnlinkSheet(); return; }
  if (installApp.busy) return; installApp.busy = true;
  setTimeout(() => { installApp.busy = false; }, 13000);
  if (!$('.install-card b')) toast('Preparando a instalação...');
  const lbl = $('.install-card b'), t0 = Date.now();
  if (lbl) lbl.textContent = 'Preparando a instalação...';
  while (!deferredInstall && Date.now() - t0 < 12000) await new Promise((r) => setTimeout(r, 200));
  if (deferredInstall) {
    installApp.busy = false;
    if (Date.now() - t0 < 4000) return askInstall();            // ainda vale o toque: abre direto
    if (lbl) lbl.textContent = '✅ Pronto! Toque aqui para instalar';  // o navegador exige um toque novo
    $('.install-card')?.classList.add('ready');
    return;
  }
  installApp.busy = false;
  if (lbl) lbl.textContent = 'Instalar o app no celular';
  openSheet('Instalar no celular', [], (b) => b.append(h('div', { class: 'note', html:
    'O Chrome não liberou a instalação por botão neste celular (acontece quando o app já foi instalado ou a instalação foi recusada antes).<br><br>' +
    '<b>Instale pelo menu:</b> toque nos <b>⋮</b> (canto de cima do Chrome) → <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b> → <b>Instalar</b>).<br><br>' +
    'Se a opção não aparecer, o app já está instalado: procure o ícone <b>PC Remote</b> na tela inicial ou em Configurações → Apps. Pelo WhatsApp/Instagram não funciona: abra o link no <b>Chrome</b>.' })));
}
// Desvincular: esquece o PC salvo e volta para a página inicial, sem conexão
function unlinkPC(skipAsk) {
  if (!skipAsk && !confirm(tr('Desvincular este PC? O celular desconecta e esquece o PC. Para conectar de novo, escaneie o QR code do PC.'))) return;
  try { localStorage.removeItem('pcr.server'); localStorage.removeItem('pcr.token'); } catch { }
  try { ws && (ws.onclose = null, ws.close()); } catch { }
  location.href = appBase() + '?desvinculado=1';
}
// O Chrome não deixa instalar numa aba que conectou ao PC (o PC usa um certificado próprio)
function needUnlinkSheet() {
  openSheet('Instalar o app no celular', [], (b) => b.append(
    h('p', { class: 'install-warn' }, '⚠️ PARA INSTALAR, O CELULAR NÃO PODE ESTAR CONECTADO A UM PC.'),
    h('div', { class: 'note', html: 'O Chrome bloqueia a instalação depois que a página conecta ao PC, porque o PC usa um certificado próprio.<br><br>' +
      '1. Toque em <b>Desvincular PC</b> aqui embaixo.<br>2. <b>Feche o Chrome por completo</b> (tire dos apps recentes) e abra o link de novo.<br>3. Toque em <b>Instalar</b>.<br>4. Abra o app instalado e escaneie o QR code do PC para conectar.' }),
    h('button', { class: 'primary', style: 'width:100%;margin-top:10px', onclick: () => unlinkPC(true) }, '⛓️‍💥 Desvincular PC')));
}
// Tela só de instalação: não conecta ao PC, para o Chrome considerar a página segura e liberar a instalação
function renderInstallOnly() {
  ['#back', '#status', '#kbBtn', '#settingsBtn'].forEach((s) => { const e = $(s); if (e) e.style.visibility = 'hidden'; });
  setTitle('PC Remote');
  const back = () => { location.href = appBase(); };
  const card = h('button', { class: 'install-card', onclick: async () => {
    if (deferredInstall) return askInstall();
    if (await appAlreadyInstalled()) { toast('O app já está instalado: abra pelo ícone PC Remote na tela inicial'); return; }
    toast('Aguarde uns segundos e toque de novo, ou use ⋮ → Instalar app');
  } }, h('img', { src: 'static/icon-192.png', alt: '' }),
    h('span', { class: 'main-txt' }, h('b', {}, 'Instalar o app no celular'), h('span', {}, 'Toque aqui para abrir a confirmação do Chrome')), h('span', { class: 'conn-go' }, '›'));
  view.append(card,
    h('p', { class: 'note' }, 'Nesta tela o app não conecta ao PC, para o Chrome liberar a instalação. Se o botão não abrir a confirmação, toque nos ⋮ do Chrome → Instalar app.'),
    h('button', { onclick: back }, '← Voltar sem instalar'));
  window.addEventListener('appinstalled', () => { view.append(h('p', { class: 'note' }, '✅ Instalado! Abra pelo ícone PC Remote na tela inicial.')); });
}
// ---------- leitor de QR code com a câmera (dentro do app)
function parsePairing(text) {
  try {
    const u = new URL(String(text).trim());
    const hp = new URLSearchParams(u.hash.slice(1));
    if (hp.get('s') && hp.get('t')) return { server: hp.get('s'), token: hp.get('t') }; // QR "App instalável"
    const t = u.searchParams.get('t');                                                   // QR "Direto" (http://IP:8000/?t=)
    if (t && /^https?:$/.test(u.protocol)) return { server: `https://${u.hostname}:${u.protocol === 'https:' && u.port ? u.port : 8443}`, token: t };
  } catch { }
  return null;
}
function onPaired(p, raw) {
  if (!HOSTED) { location.href = raw; return; }
  store.set('server', p.server.replace(/\/+$/, '')); store.set('token', p.token);
  toast('PC encontrado! Conectando...');
  setTimeout(() => { location.href = appBase(); }, 300);
}
async function scanQR() {
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return toast('A câmera só abre no app instalado (página segura). Use a câmera do celular.', true);
  let detector = null;
  if ('BarcodeDetector' in window) {
    try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch { }
  }
  if (!detector) return toast('Este navegador não lê QR code. Use a câmera do celular ou digite o IP e o código.', true);
  let stream = null, track = null, stopped = false, torch = false;
  // zoom: usa o zoom óptico/nativo da câmera quando existe; senão, zoom digital (recorta o centro da imagem)
  let zoom = 1, zMin = 1, zMax = 5, zStep = 0.1, nativeZoom = false, applyT = 0;
  const video = h('video', { autoplay: true, playsinline: true, muted: true });
  const msg = h('p', {}, 'Aponte a câmera para o QR code que aparece no PC');
  const close = () => { stopped = true; if (stream) stream.getTracks().forEach((t) => t.stop()); overlay.remove(); };
  const torchBtn = h('button', { class: 'secondary hidden', onclick: async () => {
    torch = !torch; try { await track.applyConstraints({ advanced: [{ torch }] }); } catch { }
    torchBtn.classList.toggle('on', torch);
  } }, '🔦 Lanterna');
  const zLabel = h('b', { class: 'zoom-val' }, '1.0x');
  const zSlider = h('input', { type: 'range', class: 'slider', min: 1, max: 5, step: 0.1, value: 1 });
  const setZoom = (z) => {
    zoom = Math.max(zMin, Math.min(zMax, Math.round(z / zStep) * zStep));
    zSlider.value = zoom; zLabel.textContent = zoom.toFixed(1) + 'x';
    if (nativeZoom) {
      clearTimeout(applyT);
      applyT = setTimeout(() => track.applyConstraints({ advanced: [{ zoom }] }).catch(() => { }), 40);
    } else video.style.transform = `scale(${zoom})`;
  };
  zSlider.oninput = () => setZoom(+zSlider.value);
  const zBtn = (z) => h('button', { class: 'secondary zbtn', onclick: () => setZoom(z) }, z + 'x');
  const overlay = h('div', { class: 'scanner' }, video, h('div', { class: 'scan-frame' }),
    h('div', { class: 'scan-ui' }, msg,
      h('div', { class: 'zoom-row' }, h('span', {}, '🔍'), zSlider, zLabel),
      h('div', { class: 'row' }, zBtn(1), zBtn(2), zBtn(3), torchBtn),
      h('button', { class: 'danger', onclick: close }, '✕ Cancelar')));
  // pinça com dois dedos para dar zoom
  let pinch = null;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  overlay.addEventListener('touchstart', (e) => { if (e.touches.length === 2) pinch = { d: dist(e.touches), z: zoom }; }, { passive: true });
  overlay.addEventListener('touchmove', (e) => { if (pinch && e.touches.length === 2) { e.preventDefault(); setZoom(pinch.z * dist(e.touches) / pinch.d); } }, { passive: false });
  overlay.addEventListener('touchend', (e) => { if (e.touches.length < 2) pinch = null; });
  document.body.append(overlay);
  const constraints = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };
  try {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { ...constraints, zoom: true }, audio: false }); }
    catch (e) { if (e && e.name === 'NotAllowedError') throw e; stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false }); }
  } catch (e) {
    close();
    return toast(e && e.name === 'NotAllowedError' ? 'Permita o acesso à câmera para escanear o QR code' : 'Não foi possível abrir a câmera', true);
  }
  if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
  video.srcObject = stream; track = stream.getVideoTracks()[0];
  try {
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.torch) torchBtn.classList.remove('hidden');
    if (caps.zoom && caps.zoom.max > caps.zoom.min) {
      nativeZoom = true; zMin = caps.zoom.min; zMax = Math.min(caps.zoom.max, 10); zStep = caps.zoom.step || 0.1;
      const cur = (track.getSettings && track.getSettings().zoom) || zMin;
      zSlider.min = zMin; zSlider.max = zMax; zSlider.step = zStep; setZoom(cur);
    }
  } catch { }
  await video.play().catch(() => { });
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true });
  const frame = () => { // com zoom digital, entrega ao leitor só o centro ampliado da imagem
    if (nativeZoom || zoom <= 1.01) return video;
    const vw = video.videoWidth, vh = video.videoHeight, sw = vw / zoom, sh = vh / zoom;
    canvas.width = Math.round(sw); canvas.height = Math.round(sh);
    g.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  const loop = async () => {
    if (stopped) return;
    try {
      if (video.readyState >= 2) {
        for (const c of await detector.detect(frame())) {
          const p = parsePairing(c.rawValue);
          if (p) { buzz([30, 40, 30]); close(); return onPaired(p, c.rawValue); }
          msg.textContent = '⚠️ Esse QR code não é do PC Remote';
        }
      }
    } catch { }
    setTimeout(loop, 150);
  };
  loop();
}
function renderSetup() {
  setTitle('PC Remote');
  connBanner(false);
  const addr = h('input', { placeholder: 'IP do PC (ex.: 192.168.0.13)', inputmode: 'url', value: SERVER ? serverHost() : '' });
  const code = h('input', { placeholder: 'Código (aparece no PC, depois de ?t=)', value: TOKEN });
  const connectManual = () => {
    let a = addr.value.trim(); const c = code.value.trim();
    if (!a || !c) return toast('Preencha o IP e o código', true);
    if (!/^https?:\/\//.test(a)) a = `https://${a.includes(':') ? a : a + ':8443'}`;
    store.set('server', a.replace(/\/+$/, '')); store.set('token', c);
    location.href = appBase();
  };
  view.append(
    h('div', { class: 'hero' }, h('img', { src: 'static/icon-192.png', alt: '' }), h('h1', {}, 'PC Remote'),
      h('p', {}, 'Controle seu PC pelo celular: mouse, teclado, duplicação de tela, voz, NFC e mais de 50 controles. Grátis e sem anúncios.')),
    h('div', { class: 'card' }, h('h3', {}, '📱 App para o celular'),
      isStandalone() ? h('p', { class: 'note' }, '✅ Você já está usando o app instalado.')
        : h('button', { class: 'primary big-btn', onclick: installApp }, '📲 Instalar app no celular'),
      isStandalone() ? null : h('p', { class: 'install-warn' }, '⚠️ PARA INSTALAR, O CELULAR NÃO PODE ESTAR CONECTADO A UM PC. INSTALE ANTES DE CONECTAR.'),
      qs.get('desvinculado') && !isStandalone() ? h('p', { class: 'note', html: '✅ PC desvinculado. Se a instalação ainda não aparecer, <b>feche o Chrome por completo</b> (tire dos apps recentes), abra este link de novo e toque em Instalar.' }) : null,
      h('p', { class: 'note' }, 'É um app web (PWA): instala direto pelo navegador, sem loja e sem APK.')),
    h('div', { class: 'card' }, h('h3', {}, '💻 Programa para o PC (Windows)'),
      h('a', { class: 'primary big-btn', href: EXE_URL }, '⬇ Baixar PCRemote.exe'),
      h('p', { class: 'note', html: 'Não precisa instalar nada: abra o arquivo baixado. Se o Windows mostrar "O Windows protegeu o computador", clique em <b>Mais informações → Executar assim mesmo</b>. Quando o Firewall perguntar, clique em <b>Permitir</b>.' })),
    h('div', { class: 'card' }, h('h3', {}, '🔗 Conectar ao PC'),
      h('button', { class: 'primary big-btn', onclick: scanQR }, '📷 Escanear QR code do PC'),
      h('ol', { class: 'note steps' },
        h('li', {}, 'Abra o PCRemote.exe no PC (só na primeira vez: depois ele inicia sozinho com o Windows). Ele mostra uma página com QR codes; para abri-la de novo, clique no ícone do PC Remote perto do relógio.'),
        h('li', {}, 'Com o celular no mesmo Wi-Fi, toque em "Escanear QR code do PC" e aponte para o QR.'),
        h('li', {}, 'Toque em "Autorizar este PC" e aceite o aviso do navegador.')),
      h('p', { class: 'note' }, 'Ou conecte digitando:'),
      h('div', { class: 'stack' }, addr, code, h('button', { class: 'secondary', onclick: connectManual }, 'Conectar')),
      SERVER ? h('button', { class: 'secondary', style: 'width:100%;margin-top:8px', onclick: () => go('home') }, '← Voltar aos controles') : null),
    h('p', { class: 'note', style: 'text-align:center', html: '<a href="https://github.com/heitorcab21/pc-remote" style="color:var(--accent2)">Código no GitHub</a>' }));
  if (isStandalone()) { const c = [...view.querySelectorAll('.card')]; const connect = c[c.length - 1]; c[0].before(connect); }
}

async function init() {
  setupKbBar();
  setupPullToRefresh();
  if (HOSTED && qs.get('instalar') && !isStandalone()) { renderInstallOnly(); registerSW(); return; }
  if (HOSTED && !SERVER) {
    $('#back').style.visibility = 'hidden';
    ['#status', '#kbBtn', '#settingsBtn'].forEach((s) => $(s).style.visibility = 'hidden');
    current = 'setup'; renderSetup(); registerSW(); return;
  }
  loadCache();
  const start = qs.get('remote') || location.hash.slice(1) || 'home', a = qs.get('action');
  history.replaceState({ id: 'home' }, '', location.pathname);
  registerSW();
  if (start !== 'home' && findRemote(start)) go(start); else go('home', false);   // desenha antes de falar com o PC
  connect();
  if (a) { send({ t: 'action', a }); toast('Executado: ' + a); }   // atalhos do ícone (manifest shortcuts) e links
  await refreshData();
  if (start !== 'home' && current === 'home' && findRemote(start)) go(start);      // controle criado em outro aparelho
}
async function updateApp() {
  toast('Buscando versão nova...');
  try { const r = await navigator.serviceWorker?.getRegistration(); if (r) await r.update(); } catch { }
  const keep = current && !['home', 'setup', 'settings'].includes(current) ? '#' + current : '';
  location.replace(appBase() + '?atualizar=' + Date.now() + keep);
}
// puxar a tela para baixo (no topo) = atualizar o app. O navegador não faz isso no app instalado,
// e fica desligado nas telas de mouse/espelhamento para não atrapalhar.
function setupPullToRefresh() {
  const ind = h('div', { id: 'ptr' }, '↓');
  document.body.append(ind);
  const LIMIT = 90;
  let y0 = null, dy = 0;
  const reset = () => { ind.className = ''; ind.style.transform = ''; y0 = null; dy = 0; };
  view.addEventListener('touchstart', (e) => {
    const blocked = view.classList.contains('full') || view.scrollTop > 0 || e.touches.length !== 1 ||
      !$('#sheet').classList.contains('hidden') || document.querySelector('.scanner') || e.target.closest('textarea, input[type=range]');
    y0 = blocked ? null : e.touches[0].clientY; dy = 0;
  }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy <= 0 || view.scrollTop > 0) { ind.className = ''; ind.style.transform = ''; return; }
    const d = Math.min(dy, 150);
    ind.className = 'show' + (d >= LIMIT ? ' ready' : '');
    ind.textContent = d >= LIMIT ? '⟳' : '↓';
    ind.style.transform = `translate(-50%, ${d * 0.55}px) rotate(${d * 2}deg)`;
  }, { passive: true });
  view.addEventListener('touchend', () => {
    if (y0 == null) return;
    if (dy >= LIMIT) { ind.className = 'show ready spin'; ind.style.transform = 'translate(-50%, 50px)'; buzz(20); updateApp(); y0 = null; }
    else reset();
  });
  view.addEventListener('touchcancel', reset);
}
function registerSW() { if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => { }); }
init();
