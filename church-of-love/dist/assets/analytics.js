(() => {
  const consentKey = 'church.analytics';
  const notice = document.getElementById('analyticsNotice');
  const settings = document.getElementById('analyticsSettings');
  let enabled = false;
  let preference = '';
  try { preference = localStorage.getItem(consentKey) || ''; } catch {}
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  function consent(state) {
    return { analytics_storage: state, ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  }
  function load(src) {
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    document.head.appendChild(script);
  }
  function start() {
    if (enabled) return;
    enabled = true;
    gtag('consent', 'default', consent('denied'));
    gtag('consent', 'update', consent('granted'));
    gtag('js', new Date());
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.clarity('consentv2', { analytics_Storage: 'granted', ad_Storage: 'denied' });
    load('https://www.googletagmanager.com/gtm.js?id=GTM-PZ326N2G');
    load('https://www.clarity.ms/tag/zelsx2t314');
  }
  function choose(value) {
    try { localStorage.setItem(consentKey, value); } catch {}
    notice.hidden = true;
    if (value === 'allow') start();
    else if (enabled) {
      gtag('consent', 'update', consent('denied'));
      window.clarity('consentv2', { analytics_Storage: 'denied', ad_Storage: 'denied' });
      window.location.reload();
    }
  }
  document.getElementById('analyticsAllow').onclick = () => choose('allow');
  document.getElementById('analyticsDecline').onclick = () => choose('decline');
  settings.onclick = () => { notice.hidden = false; document.getElementById('analyticsDecline').focus(); };
  if (preference === 'allow') start();
  else if (preference !== 'decline') notice.hidden = false;
})();
