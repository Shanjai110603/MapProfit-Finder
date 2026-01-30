/**
 * Google Maps Scraper (Safe Mode)
 * - User Initiated Only
 * - Scrapes visible list items
 * - Human-like scrolling
 * - Auto-filtering via ScoringSystem
 */

// Import Scoring Logic and Intelligence
// We rely on manifest order or global injection.
// Verified: both scoring.js and intelligence.js should be in keys of manifest for maps.


let isScraping = false;
let scrollInterval = null;
let scrapedIds = new Set();
let scrapeSessionCount = 0;
const MAX_SESSION_RESULTS = 50;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'START_SCRAPE') {
        // Load persisted IDs first
        chrome.storage.local.get(['scrapedIds'], (res) => {
            if (res.scrapedIds && Array.isArray(res.scrapedIds)) {
                scrapedIds = new Set(res.scrapedIds);
                console.log('Restored Scraped IDs count:', scrapedIds.size);
            }
            startScraping();
        });
        sendResponse({ status: 'started' });
    } else if (request.action === 'STOP_SCRAPE') {
        stopScraping();
        // Persist IDs
        chrome.storage.local.set({ scrapedIds: Array.from(scrapedIds) });
        sendResponse({ status: 'stopped' });
    }
});

function startScraping() {
    if (isScraping) return;

    // 0. Dependency Check
    if (!window.ScoringSystem) {
        console.warn('ScoringSystem missing, reloading...');
        window.location.reload();
        return;
    }

    // 1. Selector Hardening (Find the feed)
    // Primary: div[role="feed"]
    let feed = document.querySelector('div[role="feed"]');

    if (!feed) {
        // Fallback: Try finding the container of the first result link
        const firstLink = document.querySelector('a[href*="/maps/place/"]');
        if (firstLink) {
            // Traverse up to find a scrollable parent
            let parent = firstLink.parentElement;
            while (parent && parent !== document.body) {
                const style = window.getComputedStyle(parent);
                if (style.overflowY === 'scroll' || style.overflowY === 'auto') {
                    feed = parent;
                    break;
                }
                parent = parent.parentElement;
            }
        }
    }

    // Fallback 2: The generic "Pane" class often used by Google
    if (!feed) {
        feed = document.querySelector('.m6QErb[aria-label]');
    }

    if (!feed) {
        showInstructionOverlay();
        chrome.runtime.sendMessage({ action: 'SCRAPE_ERROR', message: 'Feed not found. Switch to List View.' });
        return;
    }

    isScraping = true;
    scrapeSessionCount = 0;

    // VISUAL CUES (Immediate)
    document.title = "🟢 SCRAPING... | Google Maps";
    document.body.style.border = "5px solid #22c55e"; // Green Border
    document.body.style.boxSizing = "border-box";

    console.log('MapProfit: Scraping Started');
    showProgressOverlay();
    updateStatus("Initializing Scraper...");

    // Start scrolling loop
    scrollAndExtract(feed);
}

function stopScraping() {
    isScraping = false;
    if (scrollInterval) clearTimeout(scrollInterval);
    removeProgressOverlay();

    // REMOVE VISUAL CUES
    document.title = originalTitle;
    document.body.style.border = "none";

    console.log('MapProfit: Scraping Stopped');
}

let originalTitle = document.title;

/**
 * UI OVERLAYS (STRICT REQUIREMENT)
 */
function showInstructionOverlay() {
    const el = document.createElement('div');
    el.id = 'mpf-instruction';
    el.style.cssText = `
        position: fixed; top: 100px; left: 50%; transform: translateX(-50%);
        background: rgba(0,0,0,0.85); color: white; padding: 20px;
        border-radius: 8px; z-index: 99999; font-family: sans-serif;
        text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;
    el.innerHTML = `
        <h3 style="margin:0 0 10px 0; color: #ffc107;">⚠️ List View Not Found</h3>
        <p style="margin:0 0 15px 0;">Please search for a business (e.g. "Agency in Mumbai") and <b>Switch to List View</b>.</p>
        <button id="mpf-close-inst" style="background:#fff; color:#000; border:none; padding:8px 16px; border-radius:4px; cursor:pointer;">Got it</button>
    `;
    document.body.appendChild(el);
    document.getElementById('mpf-close-inst').addEventListener('click', () => el.remove());
}

function showProgressOverlay() {
    if (document.getElementById('mpf-progress')) return;
    const el = document.createElement('div');
    el.id = 'mpf-progress';
    el.style.cssText = `
        position: fixed; bottom: 20px; right: 20px;
        background: #0f172a; color: white; padding: 15px 25px;
        border-radius: 8px; z-index: 99999; font-family: sans-serif;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3); border-left: 4px solid #2563eb;
    `;
    el.innerHTML = `
        <div style="font-weight:600; margin-bottom:5px;">MapProfit Finder</div>
        <div id="mpf-status" style="font-size:12px; opacity:0.9;">Scraping visible results...</div>
        <div style="display:flex; gap:10px; margin-top:5px;">
             <div>Scanned: <b id="mpf-scanned">0</b></div>
             <div>Saved: <b id="mpf-saved">0</b></div>
        </div>
        <div style="font-size:10px; opacity:0.6; margin-top:5px;">Click STOP in extension to finish.</div>
    `;
    document.body.appendChild(el);
}

function updateProgressCounts(scanned, saved) {
    const elScanned = document.getElementById('mpf-scanned');
    const elSaved = document.getElementById('mpf-saved');
    if (elScanned) elScanned.innerText = scanned;
    if (elSaved) elSaved.innerText = `${saved}`;
}

function removeProgressOverlay() {
    const el = document.getElementById('mpf-progress');
    if (el) el.remove();
}

async function scrollAndExtract(feed) {
    if (!isScraping) return;
    if (scrapeSessionCount >= MAX_SESSION_RESULTS) {
        stopScraping();
        updateStatus("Limit Reached (50). Stopped.");
        chrome.storage.local.set({ scrapedIds: Array.from(scrapedIds) });
        alert('Safe Mode Limit Reached. Scraping stopped.');
        return;
    }

    updateStatus("Scanning for links...");

    // 1. Extract currently visible items
    const placeLinks = Array.from(feed.querySelectorAll('a[href*="/maps/place/"]'));

    if (placeLinks.length === 0) {
        updateStatus("No links visible. Scrolling...");
    }

    const resultCards = [];
    placeLinks.forEach(link => {
        // Find card container (ancestor with specific class or role, or just generic)
        const card = link.closest('div[role="article"]') || link.closest('div.Nv2PK') || link.parentElement.parentElement;
        if (card && !resultCards.includes(card)) {
            resultCards.push(card);
        }
    });

    updateStatus(`Processing ${resultCards.length} cards...`);

    // 2. Process Cards
    if (typeof scanSessionCount === 'undefined') window.scanSessionCount = 0;

    for (const card of resultCards) {
        if (!isScraping) break;

        const link = card.querySelector('a[href*="/maps/place/"]');
        if (!link) continue;
        const id = link.getAttribute('href').split('?')[0];

        if (scrapedIds.has(id)) continue;

        // New Lead Found
        scrapedIds.add(id);
        window.scanSessionCount = (window.scanSessionCount || 0) + 1;
        updateProgressCounts(window.scanSessionCount, scrapeSessionCount);

        // Highlight scanner
        // card.style.border = '1px dashed #3b82f6'; // Blue dash for "seen"

        const lead = extractLeadData(card, id);

        if (!lead) continue; // Skip if extraction failed

        // SAFETY: Check if ScoringSystem loaded
        let calculation = { score: 0, verdict: 'KEEP', breakdown: {} };
        if (window.ScoringSystem && typeof window.ScoringSystem.calculateMasterScore === 'function') {
            calculation = window.ScoringSystem.calculateMasterScore(lead);
        } else {
            console.warn('MapProfit: ScoringSystem not loaded, using default score');
        }

        // Save
        let smartData = { role: 'Owner', needs: [], tags: [] };
        if (window.Intelligence && typeof window.Intelligence.analyzeCategory === 'function') {
            smartData = window.Intelligence.analyzeCategory(lead.category);
        } else {
            console.warn('MapProfit: Intelligence not loaded, using default role');
        }

        const leadWithScore = {
            ...lead,
            masterScore: calculation.score,
            breakdown: calculation.breakdown,
            status: 'NEW',
            verdict: 'KEEP', // Force keep
            smartRole: smartData.role,
            smartNeeds: smartData.needs,
            smartTags: smartData.tags
        };

        chrome.runtime.sendMessage({ action: 'SAVE_LEAD', data: leadWithScore }, (response) => {
            if (response && response.success) {
                scrapeSessionCount++;
                updateProgressCounts(window.scanSessionCount, scrapeSessionCount);
                card.style.border = '2px solid #22c55e'; // Green for saved
                updateStatus(`Saved: ${lead.businessName.substring(0, 15)}...`);
            } else {
                card.style.border = '2px solid #ef4444'; // Red for error
            }
        });

        // Small delay to prevent CPU spike
        await new Promise(r => setTimeout(r, 50));
    }

    // 3. Scroll
    if (isScraping) {
        updateStatus("Scrolling...");
        feed.scrollBy(0, 400); // Larger scroll

        // Random delay (Human-like)
        const delay = Math.floor(Math.random() * 1000) + 1000;
        scrollInterval = setTimeout(() => {
            scrollAndExtract(feed);
        }, delay);
    }
}

function extractLeadData(card, id) {
    // Selectors are fragile, using best-effort labels and hierarchy
    const link = card.querySelector('a[href*="/maps/place/"]');
    if (!link) return null; // Should not happen given caller checks

    const name = link.getAttribute('aria-label') || link.innerText;

    // Text Content Array (lines of text in the card)
    const textLines = card.innerText.split('\n').map(s => s.trim()).filter(s => s.length > 0);

    // Heuristic Parsing
    // Line 0 is usually Name.
    // Line 1 often contains Rating (4.5) or Category.

    let rating = 0;
    let reviewsCount = 0;

    // Rating Parsing
    const ratingSpan = card.querySelector('span[role="img"][aria-label*="stars"]');
    if (ratingSpan) {
        const label = ratingSpan.getAttribute('aria-label');
        const parts = label.split(' ');
        rating = parseFloat(parts[0]) || 0;
        const reviewPart = label.match(/(\d+,?\d*) review/);
        if (reviewPart) reviewsCount = parseInt(reviewPart[1].replace(',', '')) || 0;
    }

    // Category Parsing (Robust)
    // It's usually the text after the rating or in the second line.
    // We'll scan the text lines for known keywords or just grab the second valid line.
    // Actually, capturing the full text blob as 'category' is safer for maximizing intelligence.
    // But let's try to be specific if we can.

    // Website
    const websiteLink = card.querySelector('a[data-value="Website"]');
    const website = websiteLink ? websiteLink.getAttribute('href') : null;

    // Phone (Critical for "No Website" leads)
    // 1. Check for specific phone link (rare in list)
    // 2. Scan full text for phone patterns
    // 3. Look for text nodes starting with + or (
    const fullText = card.innerText;
    const phoneMatch = fullText.match(/(\+91[\-\s]?\d{10})|(\d{3}[\-\s]?\d{3}[\-\s]?\d{4})|(\+?\d{1,4}?[\-\s]?\(?\d{2,3}?\)?[\-\s]?\d{3,4}[\-\s]?\d{3,4})/);
    const phone = phoneMatch ? phoneMatch[0] : null;

    // Address/City
    // We treat the "line after category" or "full text" as address context
    const address = fullText.replace(name, '').replace(/\r?\n|\r/g, ' ').trim();

    // City extraction
    let city = '';
    if (window.ScoringSystem && window.ScoringSystem.KEYWORDS && window.ScoringSystem.KEYWORDS.TIER_1_CITIES) {
        const cities = window.ScoringSystem.KEYWORDS.TIER_1_CITIES;
        for (let c of cities) {
            if (address.toLowerCase().includes(c)) {
                city = c;
                break;
            }
        }
    }

    return {
        id,
        businessName: name,
        category: fullText, // Using full text context for category to ensure we don't miss keywords
        rating,
        reviewsCount,
        address,
        city,
        website,
        phone,
        email: null,
        scrapedAt: new Date().toISOString()
    };
}

/**
 * HELPER FUNCTIONS (Restored)
 */
function updateStatus(msg) {
    const el = document.getElementById('mpf-status');
    if (el) el.innerText = msg;
}

function updateProgressCounts(scanned, saved) {
    const elScanned = document.getElementById('mpf-scanned');
    const elSaved = document.getElementById('mpf-saved');
    if (elScanned) elScanned.innerText = scanned;
    if (elSaved) elSaved.innerText = `${saved}`;
}

function removeProgressOverlay() {
    const el = document.getElementById('mpf-progress');
    if (el) el.remove();
}
