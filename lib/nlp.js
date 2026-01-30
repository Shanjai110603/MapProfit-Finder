// ==========================================
// SMART REPLY DETECTION
// ==========================================

/**
 * Analyzes email subject for reply indicators
 * @param {string} subject - Email subject line
 * @returns {Object} Reply detection result
 */
export function detectReply(subject) {
    if (!subject) return { isReply: false, type: null };

    const subjectLower = subject.toLowerCase().trim();

    // Reply indicators
    const replyPrefixes = ['re:', 'fwd:', 'fw:', 're :', 'reply:', 'response:'];
    const isReply = replyPrefixes.some(prefix => subjectLower.startsWith(prefix));

    // Forward detection
    const isForward = ['fwd:', 'fw:'].some(prefix => subjectLower.startsWith(prefix));

    return {
        isReply: isReply && !isForward,
        isForward,
        type: isForward ? 'forward' : (isReply ? 'reply' : null)
    };
}

/**
 * Basic sentiment analysis based on keywords
 * @param {string} text - Email body or subject
 * @returns {Object} Sentiment result
 */
export function analyzeSentiment(text) {
    if (!text) return { sentiment: 'neutral', score: 0, confidence: 0 };

    const textLower = text.toLowerCase();

    // Positive indicators
    const positiveKeywords = [
        'interested', 'yes', 'sounds good', 'perfect', 'great', 'excellent',
        'love', 'appreciate', 'thank you', 'thanks', 'definitely', 'absolutely',
        'would love', 'let\'s do it', 'count me in', 'when can we', 'schedule'
    ];

    // Negative indicators
    const negativeKeywords = [
        'not interested', 'no thanks', 'no thank you', 'unsubscribe', 'remove',
        'stop', 'don\'t contact', 'spam', 'already have', 'not looking',
        'not a good fit', 'maybe later', 'in the future'
    ];

    // Neutral/Question indicators  
    const questionKeywords = [
        'how much', 'pricing', 'cost', 'more information', 'tell me more',
        'details', 'what is', 'can you', 'do you', 'is this'
    ];

    let positiveCount = 0;
    let negativeCount = 0;
    let questionCount = 0;

    positiveKeywords.forEach(keyword => {
        if (textLower.includes(keyword)) positiveCount++;
    });

    negativeKeywords.forEach(keyword => {
        if (textLower.includes(keyword)) negativeCount += 2; // Weight negative higher
    });

    questionKeywords.forEach(keyword => {
        if (textLower.includes(keyword)) questionCount++;
    });

    // Determine sentiment
    let sentiment = 'neutral';
    let score = 0;

    if (negativeCount > 0) {
        sentiment = 'negative';
        score = -negativeCount;
    } else if (positiveCount > 0) {
        sentiment = 'positive';
        score = positiveCount;
    } else if (questionCount > 0) {
        sentiment = 'curious';
        score = questionCount * 0.5;
    }

    const confidence = Math.min((Math.abs(score) / 5) * 100, 100); // 0-100%

    return {
        sentiment,
        score,
        confidence: Math.round(confidence),
        indicators: {
            positive: positiveCount,
            negative: negativeCount,
            questions: questionCount
        }
    };
}

/**
 * Categorizes reply intent
 * @param {string} text - Email body
 * @returns {string} Category
 */
export function categorizeReply(text) {
    if (!text) return 'unknown';

    const textLower = text.toLowerCase();

    // Pricing inquiry
    if (textLower.match(/price|pricing|cost|how much|rates|quote|budget/)) {
        return 'pricing_inquiry';
    }

    // Meeting request
    if (textLower.match(/meeting|call|schedule|calendar|zoom|demo|available/)) {
        return 'meeting_request';
    }

    // More information request
    if (textLower.match(/more info|tell me more|details|explain|how does|what is/)) {
        return 'info_request';
    }

    // Rejection
    if (textLower.match(/not interested|no thanks|already have|not looking|remove/)) {
        return 'rejection';
    }

    // Positive interest
    if (textLower.match(/interested|sounds good|let's do|count me in|yes|perfect/)) {
        return 'positive_interest';
    }

    // Out of office / unavailable
    if (textLower.match(/out of office|away|vacation|unavailable|automatic reply/)) {
        return 'out_of_office';
    }

    return 'general_reply';
}

/**
 * Suggests next action based on reply analysis
 * @param {Object} analysis - Reply analysis result
 * @returns {Object} Action suggestion
 */
export function suggestNextAction(analysis) {
    const { sentiment, category } = analysis;

    const actions = {
        'pricing_inquiry': {
            action: 'send_pricing',
            priority: 'high',
            message: 'Send pricing information and schedule a call'
        },
        'meeting_request': {
            action: 'schedule_meeting',
            priority: 'high',
            message: 'Send calendar link or availability'
        },
        'info_request': {
            action: 'send_info',
            priority: 'medium',
            message: 'Send detailed information packet'
        },
        'rejection': {
            action: 'mark_closed',
            priority: 'low',
            message: 'Mark as closed and add to nurture campaign'
        },
        'positive_interest': {
            action: 'schedule_demo',
            priority: 'high',
            message: 'Schedule a demo or proposal call'
        },
        'out_of_office': {
            action: 'followup_later',
            priority: 'low',
            message: 'Follow up in 1 week'
        },
        'general_reply': {
            action: 'review',
            priority: 'medium',
            message: 'Review reply and respond appropriately'
        }
    };

    return actions[category] || actions['general_reply'];
}

/**
 * Full reply analysis
 * @param {Object} email - Email object with subject and body
 * @returns {Object} Complete analysis
 */
export function analyzeReply(email) {
    const replyDetection = detectReply(email.subject);
    const sentiment = analyzeSentiment(email.body || email.subject);
    const category = categorizeReply(email.body || email.subject);
    const nextAction = suggestNextAction({ sentiment: sentiment.sentiment, category });

    return {
        isReply: replyDetection.isReply,
        isForward: replyDetection.isForward,
        sentiment: sentiment.sentiment,
        sentimentScore: sentiment.score,
        sentimentConfidence: sentiment.confidence,
        category,
        suggestedAction: nextAction.action,
        actionPriority: nextAction.priority,
        actionMessage: nextAction.message,
        analyzedAt: new Date().toISOString()
    };
}

// Export
window.SmartReplyDetection = {
    detectReply,
    analyzeSentiment,
    categorizeReply,
    suggestNextAction,
    analyzeReply
};
