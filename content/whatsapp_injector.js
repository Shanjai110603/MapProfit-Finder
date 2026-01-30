/**
 * WhatsApp Injector (Safe Mode - Passive)
 * - Detects valid chat open
 * - Detects incoming replies (DOM mutation observer)
 */

console.log('Client Acquisition: WA Injector Loaded');

let currentObserver = null;
let currentChatName = null;

// Listen for messages from background/popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // If we need to perform actions
});

// Observe the main app integration
const appObserver = new MutationObserver((mutations) => {
    // Check if a chat is open
    checkForOpenChat();
});

appObserver.observe(document.body, { childList: true, subtree: true });

function checkForOpenChat() {
    // Header title selector (approximate, changes often in WA Web updates)
    // Looking for the main header pane
    const header = document.querySelector('header span[title]');
    if (header) {
        const name = header.getAttribute('title');
        if (currentChatName !== name) {
            currentChatName = name;
            console.log('Chat detected:', name);
            attachChatObserver();
        }
    }
}

function attachChatObserver() {
    if (currentObserver) currentObserver.disconnect();

    const chatPane = document.querySelector('div[role="application"]'); // Rough container
    if (!chatPane) return;

    // Observe specifically for new messages
    currentObserver = new MutationObserver((mutations) => {
        for (const mut of mutations) {
            if (mut.addedNodes.length) {
                // Check if incoming message
                // Class names are minified (e.g., .message-in), so better to check structure or use common known classes if possible.
                // However, detailed message parsing is brittle.
                // We rely on "Is Unread" badge usually for a safer check in the list, 
                // but if we are IN the chat, we look for bubbles on the left side.

                const newNodes = Array.from(mut.addedNodes);
                const incoming = newNodes.find(n => n.classList && n.classList.contains('message-in'));

                if (incoming) {
                    console.log('Incoming message detected!');
                    // Send to background to attempt status update
                    chrome.runtime.sendMessage({
                        action: 'WA_REPLY_DETECTED',
                        beat: true,
                        chatName: currentChatName
                    });
                }
            }
        }
    });

    currentObserver.observe(chatPane, { childList: true, subtree: true });
}
