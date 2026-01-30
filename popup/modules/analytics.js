// ==========================================
// ANALYTICS DASHBOARD
// ==========================================

let analyticsData = null;

// Initialize Analytics
export function setupAnalytics() {
    const btnRefresh = document.getElementById('btn-refresh-analytics');
    if (btnRefresh) {
        btnRefresh.addEventListener('click', refreshAnalytics);
    }

    // Load initial data
    refreshAnalytics();
}

async function refreshAnalytics() {
    // Import db to get all leads
    const leads = await window.db.getAllLeads();

    analyticsData = calculateAnalytics(leads);
    renderAllCharts();
}

function calculateAnalytics(leads) {
    const total = leads.length;

    if (total === 0) {
        return {
            total: 0,
            avgScore: 0,
            emailsSent: 0,
            replyRate: 0,
            funnel: {},
            categories: {},
            scoreDistribution: {}
        };
    }

    // Status counts for funnel
    const funnel = {
        NEW: leads.filter(l => l.status === 'NEW').length,
        EMAIL_SENT: leads.filter(l => l.status === 'EMAIL_SENT').length,
        WHATSAPP_SENT: leads.filter(l => l.status === 'WHATSAPP_SENT').length,
        REPLIED: leads.filter(l => l.status === 'REPLIED').length,
        INTERESTED: leads.filter(l => l.status === 'INTERESTED').length,
        CLOSED: leads.filter(l => l.status === 'CLOSED').length
    };

    // Calculate metrics
    const avgScore = Math.round(leads.reduce((sum, l) => sum + (l.masterScore || 0), 0) / total);
    const emailsSent = funnel.EMAIL_SENT + funnel.WHATSAPP_SENT + funnel.REPLIED + funnel.INTERESTED + funnel.CLOSED;
    const replied = funnel.REPLIED + funnel.INTERESTED + funnel.CLOSED;
    const replyRate = emailsSent > 0 ? Math.round((replied / emailsSent) * 100) : 0;

    // Category performance
    const categoryMap = {};
    leads.forEach(lead => {
        const cat = lead.category || 'Unknown';
        if (!categoryMap[cat]) {
            categoryMap[cat] = { total: 0, replied: 0, closed: 0 };
        }
        categoryMap[cat].total++;
        if (lead.status === 'REPLIED' || lead.status === 'INTERESTED' || lead.status === 'CLOSED') {
            categoryMap[cat].replied++;
        }
        if (lead.status === 'CLOSED') {
            categoryMap[cat].closed++;
        }
    });

    // Calculate reply rates per category
    const categories = Object.keys(categoryMap).map(cat => ({
        name: cat,
        total: categoryMap[cat].total,
        replied: categoryMap[cat].replied,
        closed: categoryMap[cat].closed,
        replyRate: categoryMap[cat].total > 0
            ? Math.round((categoryMap[cat].replied / categoryMap[cat].total) * 100)
            : 0
    })).sort((a, b) => b.replyRate - a.replyRate);

    // Score distribution (buckets: 0-20, 21-40, 41-60, 61-80, 81-100)
    const scoreDistribution = {
        '0-20': 0,
        '21-40': 0,
        '41-60': 0,
        '61-80': 0,
        '81-100': 0
    };

    leads.forEach(lead => {
        const score = lead.masterScore || 0;
        if (score <= 20) scoreDistribution['0-20']++;
        else if (score <= 40) scoreDistribution['21-40']++;
        else if (score <= 60) scoreDistribution['41-60']++;
        else if (score <= 80) scoreDistribution['61-80']++;
        else scoreDistribution['81-100']++;
    });

    return {
        total,
        avgScore,
        emailsSent,
        replyRate,
        funnel,
        categories,
        scoreDistribution
    };
}

function renderAllCharts() {
    if (!analyticsData) return;

    renderMetrics();
    renderFunnelChart();
    renderCategoryChart();
    renderScoreHistogram();
}

function renderMetrics() {
    document.getElementById('metric-total').textContent = analyticsData.total;
    document.getElementById('metric-avg-score').textContent = analyticsData.avgScore;
    document.getElementById('metric-emails').textContent = analyticsData.emailsSent;
    document.getElementById('metric-reply-rate').textContent = analyticsData.replyRate + '%';
}

function renderFunnelChart() {
    const container = document.getElementById('funnel-chart');
    if (!container) return;

    const { funnel, total } = analyticsData;

    if (total === 0) {
        container.innerHTML = '<div class="analytics-empty-state"><p>No leads yet. Start scraping to see your funnel!</p></div>';
        return;
    }

    // Funnel stages in order
    const stages = [
        { key: 'NEW', label: 'New Leads', color: '#3b82f6' },
        { key: 'EMAIL_SENT', label: 'Email Sent', color: '#8b5cf6' },
        { key: 'WHATSAPP_SENT', label: 'WhatsApp Sent', color: '#10b981' },
        { key: 'REPLIED', label: 'Replied', color: '#f59e0b' },
        { key: 'INTERESTED', label: 'Interested', color: '#ef4444' },
        { key: 'CLOSED', label: 'Closed Won', color: '#06b6d4' }
    ];

    container.innerHTML = '';

    stages.forEach((stage, index) => {
        const count = funnel[stage.key] || 0;
        const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
        const width = percentage;

        const stageDiv = document.createElement('div');
        stageDiv.className = 'funnel-stage';

        stageDiv.innerHTML = `
            <div class="funnel-bar-wrapper">
                <div class="funnel-label">${stage.label}</div>
                <div class="funnel-bar-container">
                    <div class="funnel-bar" style="width: ${width}%; background: linear-gradient(90deg, ${stage.color}, ${adjustColor(stage.color, 20)})">
                        ${count > 0 ? count : ''}
                    </div>
                </div>
                <div class="funnel-stats">
                    <span class="count">${count}</span>
                    <span class="percentage"> (${percentage}%)</span>
                </div>
            </div>
        `;

        container.appendChild(stageDiv);
    });
}

function renderCategoryChart() {
    const container = document.getElementById('category-chart');
    if (!container) return;

    const { categories } = analyticsData;

    if (categories.length === 0) {
        container.innerHTML = '<div class="analytics-empty-state"><p>No category data available.</p></div>';
        return;
    }

    container.innerHTML = '';

    // Show top 10 categories
    categories.slice(0, 10).forEach(cat => {
        const row = document.createElement('div');
        row.className = 'category-row';

        const barClass = cat.replyRate >= 80 ? 'excellent'
            : cat.replyRate >= 50 ? 'good'
                : cat.replyRate >= 20 ? 'average'
                    : 'poor';

        row.innerHTML = `
            <div class="category-name">${cat.name}</div>
            <div class="category-bar-container">
                <div class="category-bar ${barClass}" style="width: ${cat.replyRate}%"></div>
            </div>
            <div class="category-stats">
                <div class="reply-rate">${cat.replyRate}%</div>
                <div class="leads-count">${cat.total} leads</div>
            </div>
        `;

        container.appendChild(row);
    });
}

function renderScoreHistogram() {
    const container = document.getElementById('score-histogram');
    if (!container) return;

    const { scoreDistribution, total } = analyticsData;

    if (total === 0) {
        container.innerHTML = '<div class="analytics-empty-state"><p>No score data available.</p></div>';
        return;
    }

    const bars = document.createElement('div');
    bars.className = 'histogram-container';

    const buckets = ['0-20', '21-40', '41-60', '61-80', '81-100'];
    const maxCount = Math.max(...Object.values(scoreDistribution));

    buckets.forEach(bucket => {
        const count = scoreDistribution[bucket] || 0;
        const heightPercent = maxCount > 0 ? (count / maxCount) * 100 : 0;

        const bar = document.createElement('div');
        bar.className = 'histogram-bar';
        bar.style.height = heightPercent + '%';

        bar.innerHTML = `
            <span class="histogram-value">${count}</span>
            <span class="histogram-label">${bucket}</span>
        `;

        bars.appendChild(bar);
    });

    container.innerHTML = '';
    container.appendChild(bars);

    // Add legend
    const legend = document.createElement('div');
    legend.className = 'histogram-legend';
    legend.innerHTML = `
        <div class="legend-item">
            <div class="legend-color" style="background: var(--danger);"></div>
            <span>Low Quality (0-60)</span>
        </div>
        <div class="legend-item">
            <div class="legend-color" style="background: var(--warning);"></div>
            <span>Medium (61-80)</span>
        </div>
        <div class="legend-item">
            <div class="legend-color" style="background: var(--success);"></div>
            <span>High Quality (81-100)</span>
        </div>
    `;
    container.appendChild(legend);
}

// Helper: Lighten/darken color
function adjustColor(color, percent) {
    const num = parseInt(color.replace("#", ""), 16);
    const amt = Math.round(2.55 * percent);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;
    return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
        (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
        (B < 255 ? B < 1 ? 0 : B : 255))
        .toString(16).slice(1);
}

// Export
window.Analytics = {
    setupAnalytics,
    refreshAnalytics
};
