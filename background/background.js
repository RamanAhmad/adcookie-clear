/**
 * AdCookie Clear – Background Service v2.0
 * Features: Ad blocking, tracker blocking, tracking param stripping,
 *           HTTPS upgrade, cookie header stripping, per-module toggles
 */
'use strict';

const AD_DOMAINS = [
  "*://*.doubleclick.net/*","*://*.googlesyndication.com/*",
  "*://*.googleadservices.com/*","*://*.google-analytics.com/*",
  "*://*.googletagmanager.com/*","*://*.googletagservices.com/*",
  "*://*.pagead2.googlesyndication.com/*","*://*.ad.doubleclick.net/*",
  "*://*.adservice.google.com/*","*://*.adservice.google.de/*",
  "*://*.adsystem.com/*","*://*.facebook.com/tr*",
  "*://*.connect.facebook.net/*/fbevents.js*","*://*.pixel.facebook.com/*",
  "*://*.bat.bing.com/*","*://*.clarity.ms/*",
  "*://*.amazon-adsystem.com/*","*://*.criteo.com/*","*://*.criteo.net/*",
  "*://*.adnxs.com/*","*://*.adsrvr.org/*",
  "*://*.outbrain.com/*","*://*.outbrainimg.com/*",
  "*://*.taboola.com/*","*://*.taboolasyndication.com/*","*://*.revcontent.com/*",
  "*://*.advertising.com/*","*://*.scorecardresearch.com/*","*://*.quantserve.com/*",
  "*://*.chartbeat.com/*","*://*.chartbeat.net/*","*://*.hotjar.com/*",
  "*://*.mouseflow.com/*","*://*.logrocket.com/*","*://*.fullstory.com/*",
  "*://*.heap.io/*","*://*.luckyorange.com/*","*://*.crazyegg.com/*",
  "*://*.inspectlet.com/*","*://*.sessioncam.com/*",
  "*://*.mixpanel.com/*","*://*.amplitude.com/*",
  "*://*.segment.com/*","*://*.segment.io/*",
  "*://*.intercom.io/*","*://*.intercomcdn.com/*",
  "*://*.rubiconproject.com/*","*://*.openx.net/*","*://*.pubmatic.com/*",
  "*://*.casalemedia.com/*","*://*.contextweb.com/*","*://*.liveintent.com/*",
  "*://*.spotxchange.com/*","*://*.sharethrough.com/*","*://*.triplelift.com/*",
  "*://*.indexww.com/*","*://*.smartadserver.com/*","*://*.sovrn.com/*",
  "*://*.33across.com/*","*://*.rhythmone.com/*","*://*.yieldmo.com/*",
  "*://*.teads.tv/*","*://*.teads.com/*","*://*.media.net/*",
  "*://*.bidswitch.net/*","*://*.rlcdn.com/*","*://*.moatads.com/*",
  "*://*.adroll.com/*","*://*.sizmek.com/*",
  "*://*.trk.pinterest.com/*","*://*.analytics.twitter.com/*",
  "*://*.ads-twitter.com/*","*://*.ads.linkedin.com/*",
  "*://*.analytics.tiktok.com/*",
  "*://*.ivw.eu/*","*://*.ioam.de/*","*://*.agf.de/*",
  "*://*.adscale.de/*","*://*.stroeer.com/*","*://*.stroeerdigitalmedia.de/*",
  "*://*.yieldlab.net/*","*://*.yieldlab.com/*","*://*.intelliad.de/*",
  "*://*.utiq.com/*","*://*.utiq-tech.com/*",
];

const TRACKING_PARAMS = new Set([
  'utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id',
  'utm_source_platform','utm_creative_format','utm_marketing_tactic',
  'fbclid','fb_action_ids','fb_action_types','fb_source','fb_ref',
  'gclid','gclsrc','dclid','gbraid','wbraid','msclkid','twclid',
  'li_fat_id','ttclid','mc_eid','mc_cid','_openstat','yclid','zanpid',
  'igshid','ref_src','ref_url','s_cid','mkt_tok','vero_id',
  'oly_enc_id','oly_anon_id','__s','wickedid','irclickid',
  '_hsenc','_hsmi',
  'hsa_acc','hsa_cam','hsa_grp','hsa_ad','hsa_src','hsa_tgt',
  'hsa_kw','hsa_mt','hsa_net','hsa_ver',
]);

const state = {
  enabled: true,
  modules: {
    ads: true, trackers: true, cookieBanners: true,
    autoReject: true, httpsUpgrade: true, trackingParams: true,
  },
  stats: {
    adsBlocked: 0, trackersBlocked: 0, cookieBannersBlocked: 0,
    paramsStripped: 0, httpsUpgraded: 0,
  },
  sessionStats: {},
  whitelist: new Set(),
};

async function loadState() {
  const s = await browser.storage.local.get(['enabled','modules','stats','whitelist']);
  if (s.enabled !== undefined) state.enabled = s.enabled;
  if (s.modules) Object.assign(state.modules, s.modules);
  if (s.stats) Object.assign(state.stats, s.stats);
  state.whitelist = new Set(s.whitelist || []);
}

async function saveStats() {
  await browser.storage.local.set({ stats: state.stats });
}

async function saveSettings() {
  await browser.storage.local.set({
    enabled: state.enabled, modules: state.modules,
    whitelist: [...state.whitelist],
  });
}

let _saveTimer = null;
function debouncedSave() {
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(saveStats, 2000);
}

function getDomain(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return ''; }
}

function isTabWhitelisted(tabId) {
  return state.sessionStats[tabId]?.whitelisted === true;
}

function classifyRequest(url) {
  const lc = url.toLowerCase();
  const kw = ['analytics','tracker','tracking','telemetry','metrics',
    'stat','beacon','pixel','collect','event','monitor','insight'];
  return kw.some(k => lc.includes(k)) ? 'tracker' : 'ad';
}

function countForTab(tabId, type) {
  if (tabId < 0) return;
  if (!state.sessionStats[tabId]) state.sessionStats[tabId] = { ads:0, trackers:0 };
  if (type === 'tracker') state.sessionStats[tabId].trackers++;
  else state.sessionStats[tabId].ads++;
}

function updateBadge(tabId) {
  if (!state.enabled) {
    browser.browserAction.setBadgeText({ text: 'OFF', tabId });
    browser.browserAction.setBadgeBackgroundColor({ color: '#6b7280', tabId });
    return;
  }
  const s = state.sessionStats[tabId];
  const total = s ? s.ads + s.trackers : 0;
  if (total > 0) {
    browser.browserAction.setBadgeText({ text: String(total), tabId });
    browser.browserAction.setBadgeBackgroundColor({ color: '#f5c518', tabId });
  } else {
    browser.browserAction.setBadgeText({ text: '', tabId });
  }
}

// Ad/Tracker blocking
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!state.enabled || !state.modules.ads) return {};
    if (isTabWhitelisted(details.tabId)) return {};
    const type = classifyRequest(details.url);
    if (type === 'tracker') state.stats.trackersBlocked++;
    else state.stats.adsBlocked++;
    countForTab(details.tabId, type);
    debouncedSave();
    if (details.tabId >= 0) updateBadge(details.tabId);
    return { cancel: true };
  },
  { urls: AD_DOMAINS },
  ['blocking']
);

// Tracking param stripping
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!state.enabled || !state.modules.trackingParams) return {};
    if (isTabWhitelisted(details.tabId)) return {};
    try {
      const url = new URL(details.url);
      let stripped = false;
      for (const key of [...url.searchParams.keys()]) {
        if (TRACKING_PARAMS.has(key)) { url.searchParams.delete(key); stripped = true; }
      }
      if (stripped) {
        state.stats.paramsStripped++;
        debouncedSave();
        return { redirectUrl: url.toString() };
      }
    } catch {}
    return {};
  },
  { urls: ['<all_urls>'], types: ['main_frame','sub_frame'] },
  ['blocking']
);

// HTTPS upgrade
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!state.enabled || !state.modules.httpsUpgrade) return {};
    const url = details.url;
    if (url.includes('localhost') || url.includes('127.0.0.1') ||
        url.includes('192.168.') || url.includes('10.0.')) return {};
    state.stats.httpsUpgraded++;
    debouncedSave();
    return { redirectUrl: url.replace(/^http:\/\//, 'https://') };
  },
  { urls: ['http://*/*'], types: ['main_frame'] },
  ['blocking']
);

// Strip 3rd-party cookies on ad domains
browser.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (!state.enabled || isTabWhitelisted(details.tabId)) return {};
    return { requestHeaders: details.requestHeaders.filter(h => h.name.toLowerCase() !== 'cookie') };
  },
  { urls: AD_DOMAINS, types: ['xmlhttprequest','script','image','sub_frame'] },
  ['blocking','requestHeaders']
);

// Strip Set-Cookie on ad domains
browser.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (!state.enabled || isTabWhitelisted(details.tabId)) return {};
    return { responseHeaders: details.responseHeaders.filter(h => h.name.toLowerCase() !== 'set-cookie') };
  },
  { urls: AD_DOMAINS },
  ['blocking','responseHeaders']
);

browser.tabs.onActivated.addListener(({ tabId }) => updateBadge(tabId));
browser.tabs.onRemoved.addListener((tabId) => delete state.sessionStats[tabId]);
browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading' && state.sessionStats[tabId]) {
    state.sessionStats[tabId].ads = 0;
    state.sessionStats[tabId].trackers = 0;
  }
});

browser.runtime.onMessage.addListener(async (msg) => {
  switch (msg.type) {
    case 'GET_STATE': {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      const tabId = tab?.id;
      const tabDomain = tab?.url ? getDomain(tab.url) : '';
      return {
        enabled: state.enabled,
        modules: { ...state.modules },
        stats: { ...state.stats },
        tabStats: tabId ? (state.sessionStats[tabId] || { ads:0, trackers:0 }) : { ads:0, trackers:0 },
        tabDomain,
        isWhitelisted: state.whitelist.has(tabDomain),
      };
    }
    case 'TOGGLE_ENABLED': {
      state.enabled = !state.enabled;
      await saveSettings();
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) updateBadge(tab.id);
      return { enabled: state.enabled };
    }
    case 'TOGGLE_MODULE': {
      if (msg.module in state.modules) {
        state.modules[msg.module] = !state.modules[msg.module];
        await saveSettings();
      }
      return { modules: { ...state.modules } };
    }
    case 'TOGGLE_WHITELIST': {
      const d = msg.domain;
      if (!d) return { success: false };
      if (state.whitelist.has(d)) state.whitelist.delete(d);
      else state.whitelist.add(d);
      await saveSettings();
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        if (!state.sessionStats[tab.id]) state.sessionStats[tab.id] = { ads:0, trackers:0 };
        state.sessionStats[tab.id].whitelisted = state.whitelist.has(d);
        updateBadge(tab.id);
      }
      return { isWhitelisted: state.whitelist.has(d) };
    }
    case 'COOKIE_BANNER_BLOCKED': {
      state.stats.cookieBannersBlocked++;
      debouncedSave();
      return { success: true };
    }
    case 'RESET_STATS': {
      Object.keys(state.stats).forEach(k => state.stats[k] = 0);
      await saveStats();
      return { success: true };
    }
  }
});

async function init() {
  await loadState();
  console.log('[AdCookie Clear] v2.0 initialized');
}
init();
