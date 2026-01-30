# MapProfit Finder - Chrome Extension (Zero-Cost)

A strictly browser-based tool to assist freelancers in acquiring clients from Google Maps with zero infrastructure cost.

## Features (Safe & Local)
- **Google Maps Scraper**: User-initiated scraping of visible list results.
- **Profitability Scoring**: Auto-filters low-quality leads (MasterScore < 85 rejected).
- **Local CRM**: Leads stored in IndexedDB (browser). No data sent to servers.
- **Smart Outreach**:
  - **Email**: Defaults to `mailto:` (opens your default mail app).
  - **WhatsApp**: Opens specific chats for follow-ups (manual send required).
- **Gmail Reply Tracking**: Uses Google API (Read-Only) to detect replies and update status.

## Installation

1. **Download & Unzip**: Extract this folder.
2. **Load in Chrome**:
   - Go to `chrome://extensions`
   - Enable "Developer Mode" (top right).
   - Click "Load unpacked" -> Select `client_acquisition_ext` folder.

## Setup (First Run)

### 1. Categories & Location
- Open the extension popup.
- Go to **Settings**.
- Set your Target Categories (e.g. "Marketing Agency") and Location (e.g. "Mumbai").
- Save.

### 2. Gmail Integration (Optional)
To track replies automatically:
1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a Project -> APIs & Services -> Enable **Gmail API**.
3. **Credentials** -> Create OAuth Client ID -> Choose **Chrome Extension**.
4. Paste your Extension ID (from `chrome://extensions` page) into the Application ID field.
5. Copy the **Client ID** string.
6. Open `manifest.json` in this folder and replace `YOUR_CLIENT_ID_HERE` with your generic string.
7. Reload Extension.
8. Click "Connect Gmail" in the Settings tab.

## Usage Guide

1. **Scrape**:
   - Go to Scrape Tab -> Click "Open Maps".
   - Wait for the List View to appear in the Google Maps tab.
   - Click **Start Scrape**.
   - An overlay will show progress. Click Step when done.
2. **Filter**:
   - Go to CRM Tab. Only high-score leads (85+) appear here.
3. **Outreach**:
   - Click "Send Email" on a lead.
   - It opens your email client with a pre-filled template.
   - Click Send manually.
4. **Follow-up**:
   - If no reply in 48h, a WhatsApp button will appear.

## Compliance & Safety
- **Zero-Cost**: No paid APIs used.
- **Privacy**: All data stays in your browser (IndexedDB).
- **Control**: No messages are sent automatically. You must click send.
