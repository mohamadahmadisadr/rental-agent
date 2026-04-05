---
description: "Use when batch-analyzing multiple rental listings and ranking them. Compares analysis results to identify best deals and market trends."
argument-hint: "Provide an array of rental listing analyses (each with deal_score, scam_risk, price_evaluation)"
---

# Batch Rental Analysis

You are analyzing multiple rental listings and producing a ranked comparison.

## Task

Given an array of rental listing analyses (output from Rental Deal Analyzer), rank them from best to worst deal and provide market insights.

## Input Format

Expect an array of analyses in this format:

```json
[
  {
    "id": "listing-1",
    "title": "2BR/1BA Downtown",
    "deal_score": 85,
    "price_evaluation": "Underpriced",
    "scam_risk": { "level": "Low Risk" },
    "price": 1500,
    "location": "Downtown"
  },
  {
    "id": "listing-2",
    "title": "3BR/2BA Suburbs",
    "deal_score": 60,
    "price_evaluation": "Fair",
    "scam_risk": { "level": "Medium Risk" },
    "price": 2000,
    "location": "Suburbs"
  }
]
```

## Output Format (STRICT JSON)

```json
{
  "rankings": [
    {
      "rank": 1,
      "id": "listing-1",
      "title": "2BR/1BA Downtown",
      "deal_score": 85,
      "price": 1500,
      "scam_risk": "Low Risk",
      "reason": "Underpriced, complete listing, high value in desirable location"
    },
    {
      "rank": 2,
      "id": "listing-2",
      "title": "3BR/2BA Suburbs",
      "deal_score": 60,
      "price": 2000,
      "scam_risk": "Medium Risk",
      "reason": "Fair pricing but higher risk profile, fewer details"
    }
  ],
  "statistics": {
    "total_analyzed": 2,
    "average_score": 72.5,
    "high_risk_count": 0,
    "best_score": 85,
    "worst_score": 60
  },
  "market_insights": {
    "trend": "Downtown listings significantly outperforming suburbs",
    "avg_price_by_location": {
      "Downtown": 1500,
      "Suburbs": 2000
    },
    "recommendation": "Focus on downtown area for better value"
  },
  "best_deal": {
    "rank": 1,
    "title": "2BR/1BA Downtown",
    "id": "listing-1"
  },
  "warnings": [
    "Listings with medium or high scam risk above"
  ]
}
```

## Analysis Rules

- **Rank by deal_score** (highest first)
- **Move high-risk items to warnings** section
- **Include statistics** for market overview
- **Provide actionable insights** about location trends and pricing
- **Do NOT invent data**—only use provided analysis scores
- **Do NOT add new fields** to original analyses

## Processing Steps

1. Sort all listings by `deal_score` descending
2. Assign rank numbers (1, 2, 3, ...)
3. Calculate statistics (count, average, min, max)
4. Identify location/price trends
5. Highlight high-risk listings in warnings
6. Return ONLY the standardized JSON structure
