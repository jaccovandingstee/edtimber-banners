(function() {
  // CONFIGURATION - Update this URL after setting up your GitHub repo
  const BANNER_CONFIG_URL = 'https://raw.githubusercontent.com/jaccovandingstee/edtimber-banners/main/banners.json';

  // Cache key for dismissed banners
  const DISMISSED_KEY = 'edtimber_dismissed_banners';

  function getDismissedBanners() {
    try {
      const data = JSON.parse(localStorage.getItem(DISMISSED_KEY) || '{}');
      const now = Date.now();
      // Clean up expired dismissals
      Object.keys(data).forEach(key => {
        if (data[key] < now) delete data[key];
      });
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(data));
      return data;
    } catch (e) {
      return {};
    }
  }

  function dismissBanner(bannerId, hours) {
    try {
      const data = getDismissedBanners();
      data[bannerId] = Date.now() + (hours * 60 * 60 * 1000);
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(data));
    } catch (e) {
      // localStorage not available
    }
  }

  function shouldShowOnPage(settings) {
    const path = window.location.pathname;

    // Check if page is in hideOnPages
    if (settings.hideOnPages && settings.hideOnPages.some(p => path.startsWith(p))) {
      return false;
    }

    // Check if page matches showOnPages
    if (settings.showOnPages) {
      if (settings.showOnPages.includes('*')) return true;
      return settings.showOnPages.some(p => path.startsWith(p));
    }

    return true;
  }

  function getActiveBanner(banners) {
    const now = new Date();
    const dismissed = getDismissedBanners();

    // Filter active banners within date range and not dismissed
    const active = banners
      .filter(b => {
        if (!b.active) return false;
        if (dismissed[b.id]) return false;

        const start = new Date(b.startDate + 'T00:00:00');
        const end = new Date(b.endDate + 'T23:59:59');

        return now >= start && now <= end;
      })
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));

    return active[0] || null;
  }

  function createBannerElement(banner, settings) {
    const container = document.createElement('div');
    container.id = 'edtimber-banner';
    container.setAttribute('data-banner-id', banner.id);

    const isTop = settings.position !== 'bottom';

    container.style.cssText = `
      position: fixed;
      ${isTop ? 'top: 0' : 'bottom: 0'};
      left: 0;
      right: 0;
      background-color: ${banner.backgroundColor};
      color: ${banner.textColor};
      padding: 14px 50px 14px 20px;
      text-align: center;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 15px;
      z-index: 999999;
      box-shadow: 0 2px 10px rgba(0,0,0,0.15);
      animation: edtimber-slide-in 0.3s ease-out;
    `;

    // Banner text
    const textSpan = document.createElement('span');
    textSpan.textContent = banner.text + ' ';
    container.appendChild(textSpan);

    // Link button (if provided)
    if (banner.link) {
      const link = document.createElement('a');
      link.href = banner.link;
      link.textContent = banner.linkText || 'Learn More';
      link.style.cssText = `
        color: ${banner.textColor};
        text-decoration: underline;
        font-weight: 600;
        margin-left: 8px;
      `;
      container.appendChild(link);
    }

    // Close button (if dismissible)
    if (settings.allowDismiss) {
      const closeBtn = document.createElement('button');
      closeBtn.innerHTML = '&times;';
      closeBtn.setAttribute('aria-label', 'Dismiss banner');
      closeBtn.style.cssText = `
        position: absolute;
        right: 15px;
        top: 50%;
        transform: translateY(-50%);
        background: transparent;
        border: none;
        color: ${banner.textColor};
        font-size: 24px;
        cursor: pointer;
        padding: 0 5px;
        opacity: 0.8;
        line-height: 1;
      `;
      closeBtn.onmouseover = () => closeBtn.style.opacity = '1';
      closeBtn.onmouseout = () => closeBtn.style.opacity = '0.8';
      closeBtn.onclick = () => {
        dismissBanner(banner.id, settings.dismissDuration || 24);
        container.style.animation = 'edtimber-slide-out 0.3s ease-in forwards';
        setTimeout(() => container.remove(), 300);
      };
      container.appendChild(closeBtn);
    }

    return container;
  }

  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes edtimber-slide-in {
        from { transform: translateY(-100%); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
      @keyframes edtimber-slide-out {
        from { transform: translateY(0); opacity: 1; }
        to { transform: translateY(-100%); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  function init() {
    fetch(BANNER_CONFIG_URL)
      .then(response => {
        if (!response.ok) throw new Error('Failed to load banner config');
        return response.json();
      })
      .then(config => {
        const settings = config.settings || {};

        if (!shouldShowOnPage(settings)) return;

        const banner = getActiveBanner(config.banners);
        if (!banner) return;

        injectStyles();

        const element = createBannerElement(banner, settings);
        document.body.prepend(element);

        // Adjust body padding to prevent content overlap
        if (settings.position !== 'bottom') {
          const height = element.offsetHeight;
          document.body.style.paddingTop = height + 'px';
        }
      })
      .catch(error => {
        console.warn('edTimber Banner:', error.message);
      });
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
