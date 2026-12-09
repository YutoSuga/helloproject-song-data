// Optional analytics must never become a dependency of rendering or navigation.
const measurementId = 'G-LM2MVTM00Q';
const hostname = 'hellosongdb.com';
const pages = {
  '/': 'ホーム', '/ranking/': 'ランキング', '/search/': '検索',
  '/analysis/': '分析', '/more/': 'その他', '/videos/': '動画',
  '/creators/detail/': '作家詳細', '/songs/detail/': '楽曲詳細',
  '/analysis/detail/': '共同制作詳細'
};

export function initializeAnalytics(win = window, doc = document) {
  try {
    if (win.location.protocol !== 'https:' || win.location.hostname !== hostname) return;
    const path = win.location.pathname.replace(/index\.html$/, '');
    if (!pages[path] || win.__creatorLabAnalytics) return;
    win.__creatorLabAnalytics = true;
    win.dataLayer = win.dataLayer || [];
    const gtag = function () { win.dataLayer.push(arguments); };
    win.gtag = gtag;
    // Never pass the actual query, fragment, dynamic title or internal referrer.
    let referrer = '';
    try {
      const url = new URL(doc.referrer);
      referrer = url.protocol === 'https:' || url.protocol === 'http:' ? url.origin + '/' : '';
    } catch { /* A direct visit has no referrer. */ }
    const page = {
      page_location: `https://${hostname}${path}`,
      page_title: `${pages[path]} | ハロプロ作家研究所`,
      page_referrer: referrer
    };
    const settings = {
      ...page, send_page_view: false,
      allow_google_signals: false, allow_ad_personalization_signals: false
    };
    // The tag can generate a view before the stream config takes effect.
    gtag('set', settings);
    gtag('js', new Date());
    gtag('config', measurementId, settings);
    const view = () => {
      try { gtag('event', 'page_view', { ...page, send_to: measurementId }); } catch { /* Optional. */ }
    };
    view();
    // A restored document is a new visit; same-document filter history is not.
    win.addEventListener('pageshow', event => { if (event.persisted) view(); });
    const script = doc.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    script.onerror = () => {}; // No retries, alerts or fallback network requests.
    doc.head.append(script);
  } catch { /* Analytics failures must not affect the public site. */ }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') initializeAnalytics();
