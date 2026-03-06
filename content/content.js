/**
 * AdCookie Clear – Content Script v2.0
 * - Removes cookie banners via 150+ selectors
 * - Auto-clicks "Reject/Ablehnen" buttons
 * - Removes ad elements
 * - Text-based consent dialog detection
 * - Fixes scroll lock
 */
'use strict';

// ─── Settings from background ─────────────────────────────────────────────────
let moduleSettings = { cookieBanners: true, autoReject: true, ads: true };
browser.storage.local.get('modules').then(s => {
  if (s.modules) Object.assign(moduleSettings, s.modules);
}).catch(() => {});

// ─── Cookie Banner Selectors ──────────────────────────────────────────────────
const BANNER_SELECTORS = [
  // Generic IDs
  '#cookie-banner','#cookie-notice','#cookie-consent','#cookie-policy',
  '#cookie-bar','#cookie-popup','#cookie-overlay','#cookie-modal',
  '#cookie-disclaimer','#gdpr-banner','#gdpr-notice','#gdpr-popup',
  '#gdpr-overlay','#consent-banner','#consent-modal','#consent-popup',
  '#privacy-banner','#privacy-notice','#privacy-popup',
  '#cookieConsent','#cookieNotice','#cookieBanner',
  '#CookieConsent','#CookieNotice','#CookieBanner',
  // Generic classes
  '.cookie-banner','.cookie-notice','.cookie-consent','.cookie-bar',
  '.cookie-popup','.cookie-overlay','.cookie-modal','.cookie-disclaimer',
  '.cookie-warning','.gdpr-banner','.gdpr-notice','.gdpr-popup',
  '.consent-banner','.consent-modal','.consent-popup',
  '.privacy-banner','.privacy-notice',
  '.cookieBanner','.cookieConsent','.cookieNotice',
  '.CookieBanner','.CookieConsent',
  // Attributes
  '[data-cookiebanner]','[data-cookie-notice]',
  '[class*="CookieConsent"]','[class*="cookie-consent"]',
  '[id*="cookie-consent"]','[id*="gdpr"]',
  // OneTrust
  '#onetrust-banner-sdk','#onetrust-consent-sdk',
  '.onetrust-pc-dark-filter','#onetrust-pc-sdk',
  '#onetrust-accept-btn-handler',
  // Cookiebot
  '#Cookiebot','#CybotCookiebotDialog','#CybotCookiebotDialogBody',
  '.CybotCookiebotDialogActive',
  // Cookie Information
  '.cc-window','.cc-banner','.cc-overlay',
  // Cookielaw
  '#cookielaw-info-bar','.cookielaw-info-bar',
  // TrustArc
  '#consent_blackbar','.consent_bumper','#truste-consent-content','.truste_overlay',
  // Quantcast
  '#qc-cmp2-ui','.qc-cmp2-container','#qc-cmp2-container',
  // Didomi
  '#didomi-notice','#didomi-popup','.didomi-popup-container',
  // Usercentrics
  '#usercentrics-root',
  // Complianz
  '.cmplz-cookiebanner','#cmplz-cookiebanner',
  // Borlabs
  '#BorlabsCookieBox','.BorlabsCookie',
  // CookieYes
  '.cky-consent-container','#cky-consent-handler',
  // Sourcepoint
  '#sourcepoint-modal','.sourcepoint-modal',
  'div[id^="sp_message_container"]','[id^="sp_message"]',
  // Piano / TinyPass
  '#piano-id-modal','.tp-modal','.tp-backdrop','#tp-backdrop',
  // Utiq / Axel Springer
  'utiq-c2p','utiq-optin','[class*="utiq"]','[id*="utiq"]','[data-utiq]',
  // Pea Cookie
  '.pea_cook_wrapper','#pea_cook_wrapper',
  // Cookie Notice
  '#cookie_notice','.cookie_notice',
  // Consent overlays
  '.sso-modal','#sso-modal','.consent-modal-overlay','.consent-overlay',
  '[class*="ConsentModal"]','[class*="consent-modal"]',
  '[class*="ModalOverlay"]','[id*="consent-overlay"]',
  // Cookie Script
  '#cookie-script-banner','.cookie-script-banner',
  // iubenda
  '#iubenda-cs-banner','.iubenda-cs-container',
  // Termly
  '#termly-code-snippet-support','.termly-styles',
  // WP Cookie Notice
  '#cookie-notice','.cookie-notice-container',
  // Cookie Consent by Insites
  '.cc-revoke','.cc-grower',
  // Klaro
  '.klaro','.cookie-modal',
  // Admiral
  '.adm-container','#adm-container',
  // Civic Cookie Control
  '#ccc','#ccc-overlay','.ccc-overlay',
  // Cookiefirst
  '[id^="cookiefirst"]','[class^="cookiefirst"]',
  // Pandectes
  '#pandectes-gdpr-compliance','[id*="pandectes"]',
  // Swell
  '#swell-consent-banner',
  // Generic overlays
  '.modal-backdrop','.overlay-backdrop',
  '[aria-label*="cookie" i]','[aria-label*="consent" i]',
];

// ─── Ad Element Selectors ─────────────────────────────────────────────────────
const AD_SELECTORS = [
  'ins.adsbygoogle','[id^="google_ads"]','[id^="div-gpt-ad"]',
  '[class*="adsbygoogle"]','[class*="AdSense"]',
  'iframe[src*="doubleclick.net"]','iframe[src*="googlesyndication"]',
  'iframe[src*="adnxs.com"]','[data-ad-slot]','[data-ad-unit]',
  '[data-google-query-id]','.ad-container','.ad-wrapper',
  '[id^="taboola-"]','[id^="outbrain-"]',
  '.widget_taboola','.OUTBRAIN',
];

// ─── Auto-Reject: Button text patterns ───────────────────────────────────────
// Priority 1: Reject/Decline buttons (click these first)
const REJECT_PATTERNS = [
  // German
  /^ablehnen$/i, /^alle ablehnen$/i, /^nicht einwilligen$/i,
  /^nein danke$/i, /^nur notwendige$/i, /^nur essenzielle$/i,
  /^nur technisch notwendige$/i, /^weiter ohne einwilligung$/i,
  /^ohne zustimmung fortfahren$/i, /^ablehnen und schlie/i,
  /^einstellungen speichern$/i, /^nur erforderliche/i,
  /^notwendige cookies/i, /^nur notwendige cookies/i,
  // English
  /^reject all$/i, /^decline all$/i, /^reject$/i, /^decline$/i,
  /^deny$/i, /^deny all$/i, /^refuse$/i, /^refuse all$/i,
  /^no thanks$/i, /^not now$/i, /^necessary only$/i,
  /^essential only$/i, /^only necessary$/i, /^only essential$/i,
  /^use necessary cookies only$/i, /^continue without accepting$/i,
  /^continue without consent$/i, /^save preferences$/i,
  /^save settings$/i, /^manage preferences$/i,
  // French
  /^tout refuser$/i, /^refuser$/i, /^continuer sans accepter$/i,
  // Spanish
  /^rechazar todo$/i, /^rechazar$/i,
  // Italian
  /^rifiuta tutto$/i, /^rifiuta$/i,
];

// Priority 2: Close/X buttons on banners
const CLOSE_PATTERNS = [
  /^×$/, /^✕$/, /^✗$/, /^close$/i, /^schließen$/i,
  /^fermer$/i, /^chiudi$/i, /^cerrar$/i,
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
let reportedBanners = false;

function reportBlocked() {
  if (!reportedBanners) {
    reportedBanners = true;
    browser.runtime.sendMessage({ type: 'COOKIE_BANNER_BLOCKED' }).catch(() => {});
  }
}

function fixBodyScroll() {
  document.documentElement.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('position');
  document.documentElement.style.removeProperty('height');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('position');
  document.body.style.removeProperty('height');
}

function isBannerSized(el) {
  // Don't remove tiny invisible elements that might be real UI
  try {
    const r = el.getBoundingClientRect();
    return r.width > 20 || r.height > 20;
  } catch { return true; }
}

// ─── Auto-Reject Engine ───────────────────────────────────────────────────────
function tryAutoReject() {
  if (!moduleSettings.autoReject) return false;

  // Look for reject buttons inside known banner containers OR globally
  const containers = [
    ...document.querySelectorAll(BANNER_SELECTORS.join(',')),
    document.body,
  ].filter(Boolean);

  for (const container of containers) {
    const buttons = container.querySelectorAll(
      'button, a[role="button"], [class*="button"], [class*="btn"], input[type="button"]'
    );
    for (const btn of buttons) {
      const text = (btn.innerText || btn.value || btn.getAttribute('aria-label') || '').trim();
      if (REJECT_PATTERNS.some(p => p.test(text))) {
        try {
          btn.click();
          return true;
        } catch {}
      }
    }
  }

  // Try close buttons on visible banners
  for (const container of containers) {
    const buttons = container.querySelectorAll('button, [role="button"]');
    for (const btn of buttons) {
      const text = (btn.innerText || btn.getAttribute('aria-label') || '').trim();
      if (CLOSE_PATTERNS.some(p => p.test(text))) {
        try { btn.click(); return true; } catch {}
      }
    }
  }

  return false;
}

// ─── Remove Elements ──────────────────────────────────────────────────────────
function removeBySelectors(selectors) {
  let count = 0;
  selectors.forEach(sel => {
    try {
      document.querySelectorAll(sel).forEach(el => {
        if (isBannerSized(el)) { el.remove(); count++; }
      });
    } catch {}
  });
  return count;
}

// ─── Text-based Dialog Detection ─────────────────────────────────────────────
const CONSENT_PHRASES_DE = [
  'einwilligung','einwilligen','zustimmen','datenschutzeinstellungen',
  'cookie-einstellungen','wir verwenden cookies','wir nutzen cookies',
  'diese website verwendet cookies','utiq','telekommunikationsanbieter',
  'personalisierte werbung','browsing-aktivitäten',
];
const CONSENT_PHRASES_EN = [
  'we use cookies','this site uses cookies','cookie settings',
  'privacy settings','consent settings','manage cookies',
  'your privacy','cookie policy','gdpr','ccpa',
];
const ALL_PHRASES = [...CONSENT_PHRASES_DE, ...CONSENT_PHRASES_EN];

function removeConsentDialogsByText() {
  const fixed = document.querySelectorAll(
    '[style*="position: fixed"],[style*="position:fixed"],[role="dialog"],[role="alertdialog"]'
  );
  fixed.forEach(el => {
    if (!isBannerSized(el)) return;
    const text = (el.innerText || '').toLowerCase();
    if (ALL_PHRASES.some(p => text.includes(p))) {
      // Try to remove parent overlay too
      const parent = el.parentElement;
      if (parent && parent !== document.body && parent !== document.documentElement) {
        const ps = window.getComputedStyle(parent);
        if (ps.position === 'fixed' || parseInt(ps.zIndex) > 100) {
          parent.remove(); return;
        }
      }
      el.remove();
    }
  });
}

function removeHighZIndexOverlays() {
  document.querySelectorAll('*').forEach(el => {
    try {
      const s = window.getComputedStyle(el);
      const z = parseInt(s.zIndex) || 0;
      if (z < 999) return;
      if (s.position !== 'fixed' && s.position !== 'absolute') return;
      const text = (el.innerText || '').toLowerCase();
      const bg = s.backgroundColor;
      const isDarkOverlay = bg.includes('rgba(0, 0, 0') || bg === 'rgb(0, 0, 0)';
      if (isDarkOverlay && el.children.length <= 2) { el.remove(); return; }
      if (ALL_PHRASES.some(p => text.includes(p))) el.remove();
    } catch {}
  });
}

// ─── Main Clean Function ──────────────────────────────────────────────────────
let cleanScheduled = false;

function cleanPage() {
  cleanScheduled = false;

  if (!moduleSettings.cookieBanners) return;

  // Step 1: Try to auto-reject first (cleanest approach)
  const rejected = tryAutoReject();

  // Short delay then remove whatever remains
  setTimeout(() => {
    const removed = removeBySelectors(BANNER_SELECTORS);
    removeConsentDialogsByText();
    removeHighZIndexOverlays();
    if (moduleSettings.ads) removeBySelectors(AD_SELECTORS);

    if (removed > 0 || rejected) {
      fixBodyScroll();
      reportBlocked();
    }
  }, rejected ? 600 : 0);
}

function scheduleCleaning(delay = 120) {
  if (cleanScheduled) return;
  cleanScheduled = true;
  setTimeout(cleanPage, delay);
}

// ─── MutationObserver ─────────────────────────────────────────────────────────
const TRIGGER_KEYWORDS = [
  'cookie','consent','gdpr','privacy','dsgvo','banner','notice',
  'modal','overlay','popup','dialog','utiq','cookiebot','onetrust',
  'didomi','usercentrics','quantcast','sourcepoint',
];

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const id = (node.id || '').toLowerCase();
      const cls = (typeof node.className === 'string' ? node.className : '').toLowerCase();
      if (TRIGGER_KEYWORDS.some(k => id.includes(k) || cls.includes(k))) {
        scheduleCleaning(200);
        return;
      }
      // Shadow DOM support
      if (node.shadowRoot) {
        scheduleCleaning(300);
        return;
      }
    }
  }
});

// ─── Init ─────────────────────────────────────────────────────────────────────
function init() {
  scheduleCleaning(0);
  document.addEventListener('DOMContentLoaded', () => scheduleCleaning(100), { once: true });
  window.addEventListener('load', () => scheduleCleaning(500), { once: true });

  // Retry a few times for late-loading banners
  [1500, 3000, 5000].forEach(t => setTimeout(() => scheduleCleaning(0), t));

  observer.observe(document.documentElement, { childList: true, subtree: true });
}

init();
