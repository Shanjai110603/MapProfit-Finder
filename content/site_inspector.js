/**
 * Site Inspector (Deep Scan Agent)
 * - Injected via chrome.scripting.executeScript
 * - Scans DOM for Tech Stack, Pixels, and Metadata
 */

(function () {
    console.log('MapProfit: Deep Scan Started...');

    const html = document.documentElement.outerHTML;

    // Analyze using the Intelligence Logic (We assume Intelligence is not injected here, so we copy logic or return raw)
    // Actually, we can just return the raw HTML analysis here to keep it simple and independent.

    const stack = [];
    let hasPixel = false;
    let hasAds = false;
    let ssl = window.location.protocol === 'https:';

    const lowerHtml = html.toLowerCase();

    // 1. CMS Detection
    if (lowerHtml.includes('wp-content')) stack.push('WordPress');
    else if (lowerHtml.includes('shopify.com')) stack.push('Shopify');
    else if (lowerHtml.includes('wix.com')) stack.push('Wix');
    else if (lowerHtml.includes('squarespace')) stack.push('Squarespace');
    else if (lowerHtml.includes('webflow')) stack.push('Webflow');

    // 2. Ads / Pixel Detection
    if (lowerHtml.includes('fbevents.js') || lowerHtml.includes('fbq(')) {
        hasPixel = true;
        stack.push('Facebook Pixel');
    }
    if (lowerHtml.includes('googletagmanager.com') || lowerHtml.includes('gtag(')) {
        stack.push('GTM');
    }
    if (lowerHtml.includes('googleadservices')) {
        hasAds = true;
        stack.push('Google Ads');
    }

    // 3. Tools
    if (lowerHtml.includes('hotjar')) stack.push('Hotjar');
    if (lowerHtml.includes('intercom')) stack.push('Intercom');
    if (lowerHtml.includes('calendly') || lowerHtml.includes('calendly.com')) stack.push('Calendly');
    if (lowerHtml.includes('hubspot')) stack.push('HubSpot');

    // 4. Broken SEO Check
    const title = document.title;
    const descMeta = document.querySelector('meta[name="description"]');
    const desc = descMeta ? descMeta.getAttribute('content') : '';
    let seoIssues = [];

    if (!ssl) seoIssues.push('Not Secure (HTTP)');
    if (!title || title.toLowerCase() === 'home' || title.length < 5) seoIssues.push('Bad Title');
    if (!desc || desc.length < 20) seoIssues.push('Missing Meta Desc');

    return {
        success: true,
        data: {
            stack,
            hasPixel,
            hasAds,
            seoIssues,
            ssl
        }
    };

})();
