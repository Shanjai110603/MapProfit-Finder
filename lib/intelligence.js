/**
 * Intelligence Engine
 * Infers Roles, Needs, and Opportunities based on Business Category and Data.
 */

const KNOWLEDGE_BASE = {
    // CATEGORY: { role: "Owner", needs: [] }
    "marketing": { role: "Founder/CEO", needs: ["White Label Services", "Outsourcing", "Partnerships"] },
    "agency": { role: "Founder/CEO", needs: ["White Label Services", "Outsourcing", "Partnerships"] },
    "software": { role: "CTO/Founder", needs: ["DevOps", "Scaling", "B2B Sales"] },
    "saas": { role: "Founder", needs: ["Growth Hacking", "User Acquisition", "CRO"] },
    "real estate": { role: "Principal Agent", needs: ["Lead Gen", "Personal Branding", "Social Media"] },
    "dentist": { role: "Dr./Owner", needs: ["Local SEO", "Reputation Management", "Patient Booking System"] },
    "dental": { role: "Dr./Owner", needs: ["Local SEO", "Reputation Management", "Patient Booking System"] },
    "clinic": { role: "Medical Director", needs: ["Local SEO", "PPC Ads", "Appointment Automation"] },
    "doctor": { role: "Dr./Owner", needs: ["Local SEO", "Personal Branding"] },
    "lawyer": { role: "Partner", needs: ["High Ticket Lead Gen", "SEO", "Authority Building"] },
    "law firm": { role: "Managing Partner", needs: ["High Ticket Lead Gen", "SEO", "Authority Building"] },
    "gym": { role: "Owner/Manager", needs: ["Membership Sales", "Local Ads", "Retention Systems"] },
    "fitness": { role: "Owner", needs: ["Membership Sales", "Instagram Growth"] },
    "restaurant": { role: "Owner/Manager", needs: ["Local SEO", "Food Delivery Optimization", "Social Media"] },
    "cafe": { role: "Owner", needs: ["Foot Traffic", "Social Media", "Loyalty Programs"] },
    "salon": { role: "Owner", needs: ["Booking System", "Instagram Ads", "Local SEO"] },
    "spa": { role: "Owner", needs: ["Booking System", "High Value Clients", "Local SEO"] },
    "contractor": { role: "Owner", needs: ["Google Ads", "Local SEO", "Quote Automation"] },
    "plumber": { role: "Owner", needs: ["Emergency Leads", "Local SEO"] },
    "electrician": { role: "Owner", needs: ["Emergency Leads", "Local SEO"] },
    "roofer": { role: "Owner", needs: ["High Ticket Leads", "Storm Chasing Ads"] },
    "coach": { role: "Coach", needs: ["Personal Branding", "High Ticket Sales", "Funnel Building"] },
    "consultant": { role: "Principal", needs: ["LinkedIn Growth", "Lead Gen", "Authority"] }
};

const Intelligence = {
    /**
     * Infers the probable decision maker role and key business needs.
     * @param {string} category - The raw category string from Google Maps.
     * @returns {Object} { role: string, needs: string[], tags: string[] }
     */
    analyzeCategory(category) {
        if (!category) return { role: "Owner", needs: ["Digital Growth"], tags: [] };

        const lowerCat = category.toLowerCase();
        let match = null;

        // Find best partial match
        for (const [key, data] of Object.entries(KNOWLEDGE_BASE)) {
            if (lowerCat.includes(key)) {
                match = data;
                break; // Take first match
            }
        }

        if (match) {
            return {
                role: match.role,
                needs: match.needs,
                tags: [`Role: ${match.role}`]
            };
        }

        // Default Fallback
        return {
            role: "Owner",
            needs: ["More Clients", "Online Visibility"],
            tags: ["Role: Owner"]
        };
    },

    /**
     * Analyzes website signals (to be used by Deep Scan)
     * @param {string} htmlContent - Raw HTML of the page
     * @returns {Object} { stack: [], hasPixel: bool, hasAds: bool }
     */
    analyzeTechStack(htmlContent) {
        const stack = [];
        let hasPixel = false;
        let hasAds = false;

        const lowerHtml = htmlContent.toLowerCase();

        // 1. CMS Detection
        if (lowerHtml.includes('wp-content')) stack.push('WordPress');
        if (lowerHtml.includes('shopify.com')) stack.push('Shopify');
        if (lowerHtml.includes('wix.com')) stack.push('Wix');
        if (lowerHtml.includes('squarespace')) stack.push('Squarespace');
        if (lowerHtml.includes('webflow')) stack.push('Webflow');

        // 2. Ads / Pixel Detection
        if (lowerHtml.includes('fbevents.js') || lowerHtml.includes('fbq(')) {
            hasPixel = true;
            stack.push('Facebook Pixel');
        }
        if (lowerHtml.includes('googletagmanager.com') || lowerHtml.includes('gtag(')) {
            stack.push('GTM/Analytics');
        }
        if (lowerHtml.includes('googleadservices')) {
            hasAds = true;
            stack.push('Google Ads');
        }

        // 3. Tools
        if (lowerHtml.includes('hotjar')) stack.push('Hotjar');
        if (lowerHtml.includes('intercom')) stack.push('Intercom');
        if (lowerHtml.includes('calendly')) stack.push('Calendly');
        if (lowerHtml.includes('hubspot')) stack.push('HubSpot');

        return {
            stack,
            hasPixel,
            hasAds
        };
    }
};

// Make it globally available
if (typeof window !== 'undefined') {
    window.Intelligence = Intelligence;
}
