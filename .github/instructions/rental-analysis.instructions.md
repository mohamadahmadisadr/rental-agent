---
description: "Use when implementing rental listing analysis workflow. Defines the data pipeline for scraping, normalizing, and analyzing rental listings using the Rental Deal Analyzer agent."
applyTo: "src/**/*.js,src/**/*.ts,scripts/**"
---

# Rental Analysis Workflow

This instruction defines the complete workflow for analyzing rental listings in the AI-Rental system.

## System Architecture

```
Raw Listings → Normalizer → Rental Deal Analyzer Agent → Alerts/Rankings
```

## Step 1: Scrape Rental Data

Extract listings from your data source (Craigslist, Zillow, custom API, etc.) in any format.

## Step 2: Normalize to Standard JSON

Convert all scraped data into this exact structure **BEFORE** sending to the agent:

```json
{
  "id": "unique-identifier",
  "title": "2BR/1BA Apartment",
  "price": 1500,
  "location": "Downtown, City, State",
  "bedrooms": 2,
  "bathrooms": 1,
  "sqft": 850,
  "description": "Full listing description...",
  "link": "https://listing-url.com",
  "contact": {
    "name": "John Doe",
    "phone": "+1234567890",
    "email": "contact@example.com"
  },
  "amenities": ["WiFi", "Parking", "Laundry"],
  "posted_date": "2026-04-04",
  "last_updated": "2026-04-04"
}
```

## Step 3: Validate JSON

Before sending to the agent, validate:
- All required fields present
- No null values
- Price is numeric
- Location is string
- Link is valid URL

## Step 4: Send to Rental Deal Analyzer Agent

Pass the normalized JSON object to the Rental Deal Analyzer subagent:

```javascript
const analysis = await rentalDealAnalyzer.analyze(normalizedListing);
// Returns strict JSON with deal_score, scam_risk, etc.
```

## Step 5: Process Agent Response

Use the analysis JSON for:

- **Ranking**: Sort by `deal_score` (highest = best deals)
- **Alerts**: Alert when `scam_risk.level` is "High Risk"
- **Notifications**: Send deals with `deal_score` > 75 to Telegram/app
- **Filtering**: Hide deals with price outliers

## Example Integration

```javascript
// 1. Scrape listings
const rawListings = await scraper.fetchListings();

// 2. Normalize
const normalized = rawListings.map(listing => normalizeFormat(listing));

// 3. Validate
const valid = normalized.filter(l => validateJSON(l));

// 4. Analyze
const analyzed = await Promise.all(
  valid.map(l => rentalDealAnalyzer.analyze(l))
);

// 5. Rank & alert
const ranked = analyzed.sort((a, b) => b.deal_score - a.deal_score);
const alertsNeeded = analyzed.filter(a => a.scam_risk.level === "High Risk");
```

## Rules

- ✅ Always normalize before sending to agent
- ✅ Validate JSON structure before analysis
- ✅ Never send raw HTML or unstructured text
- ✅ Always expect strict JSON output only
- ❌ Do NOT skip validation—malformed JSON fails silently
- ❌ Do NOT modify agent output—use as-is for rankings
