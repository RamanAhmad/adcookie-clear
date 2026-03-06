'use strict';

const $ = id => document.getElementById(id);
let currentState = null;
let toastTimer = null;

function toast(msg) {
  clearTimeout(toastTimer);
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function animNum(el, val) {
  const prev = parseInt(el.textContent) || 0;
  el.textContent = val.toLocaleString('de-DE');
  if (val !== prev) {
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }
}

function applyState(s) {
  currentState = s;

  // Main toggle
  $('main-toggle').checked = s.enabled;
  const dot = $('dot'); const stxt = $('status-txt');
  dot.className = 'dot' + (s.enabled ? '' : ' off');
  stxt.textContent = s.enabled ? 'Schutz aktiv' : 'Schutz deaktiviert';
  stxt.className = s.enabled ? '' : 'off';
  $('content-area').className = 'content-area' + (s.enabled ? '' : ' disabled');
  $('domain-pill').textContent = s.tabDomain || '—';

  // Global stats
  animNum($('s-ads'), s.stats.adsBlocked);
  animNum($('s-track'), s.stats.trackersBlocked);
  animNum($('s-cook'), s.stats.cookieBannersBlocked);
  animNum($('s-par'), s.stats.paramsStripped);
  animNum($('s-https'), s.stats.httpsUpgraded);

  // Page stats
  animNum($('p-ads'), s.tabStats?.ads || 0);
  animNum($('p-track'), s.tabStats?.trackers || 0);

  // Modules
  const mods = s.modules || {};
  Object.keys(mods).forEach(key => {
    const badge = $('badge-' + key);
    const row = $('mod-' + key);
    if (!badge || !row) return;
    const on = mods[key];
    badge.textContent = on ? 'AN' : 'AUS';
    badge.className = 'module-badge' + (on ? ' active' : ' off');
    row.className = 'module-row' + (on ? ' active' : '');
  });

  // Whitelist
  const wl = s.isWhitelisted;
  $('wl-btn').className = 'whitelist-btn' + (wl ? ' active' : '');
  $('wl-icon').textContent = wl ? '⛔' : '✅';
  $('wl-label').textContent = wl ? 'Von Whitelist entfernen' : 'Seite zur Whitelist hinzufügen';
}

async function loadState() {
  try {
    const s = await browser.runtime.sendMessage({ type: 'GET_STATE' });
    applyState(s);
  } catch (e) { console.error(e); }
}

// Main toggle
$('main-toggle').addEventListener('change', async () => {
  const r = await browser.runtime.sendMessage({ type: 'TOGGLE_ENABLED' });
  const on = r.enabled;
  $('dot').className = 'dot' + (on ? '' : ' off');
  $('status-txt').textContent = on ? 'Schutz aktiv' : 'Schutz deaktiviert';
  $('status-txt').className = on ? '' : 'off';
  $('content-area').className = 'content-area' + (on ? '' : ' disabled');
  toast(on ? '✅ Schutz aktiviert' : '⚠️ Schutz deaktiviert');
});

// Module toggles
document.querySelectorAll('.module-row').forEach(row => {
  row.addEventListener('click', async () => {
    const mod = row.dataset.module;
    const r = await browser.runtime.sendMessage({ type: 'TOGGLE_MODULE', module: mod });
    const on = r.modules[mod];
    const badge = $('badge-' + mod);
    badge.textContent = on ? 'AN' : 'AUS';
    badge.className = 'module-badge' + (on ? ' active' : ' off');
    row.className = 'module-row' + (on ? ' active' : '');
    if (currentState) currentState.modules[mod] = on;
    const names = {
      ads: 'Werbung blockieren', cookieBanners: 'Cookie-Banner',
      autoReject: 'Auto-Ablehnen', trackingParams: 'URL-Tracking',
      httpsUpgrade: 'HTTPS Upgrade',
    };
    toast((on ? '✅ ' : '⏹ ') + (names[mod] || mod) + (on ? ' aktiviert' : ' deaktiviert'));
  });
});

// Whitelist
$('wl-btn').addEventListener('click', async () => {
  if (!currentState?.tabDomain) return;
  const r = await browser.runtime.sendMessage({ type: 'TOGGLE_WHITELIST', domain: currentState.tabDomain });
  const wl = r.isWhitelisted;
  $('wl-btn').className = 'whitelist-btn' + (wl ? ' active' : '');
  $('wl-icon').textContent = wl ? '⛔' : '✅';
  $('wl-label').textContent = wl ? 'Von Whitelist entfernen' : 'Seite zur Whitelist hinzufügen';
  if (currentState) currentState.isWhitelisted = wl;
  toast(wl ? `✅ ${currentState.tabDomain} whitelisted` : `🛡 ${currentState.tabDomain} blockiert`);
});

// Reset
$('reset-btn').addEventListener('click', async () => {
  if (!confirm('Alle Statistiken zurücksetzen?')) return;
  await browser.runtime.sendMessage({ type: 'RESET_STATS' });
  ['s-ads','s-track','s-cook','s-par','s-https'].forEach(id => $(id).textContent = '0');
  toast('🗑 Statistiken zurückgesetzt');
});

loadState();
