# AI Rental System - Agents Registry

The AI-Rental system uses specialized agents to analyze rental listings and detect deals in real time.

## Agents

### Rental Deal Analyzer
[See: `agents/rental-deal-analyzer.agent.md`]

**Type**: Hidden Sub-Agent (subagent-only, not user-invocable)

**Purpose**: Analyze individual rental listings and score deal quality, pricing fairness, and scam risk

**Input**: Single rental listing as structured JSON
```json
{
  "title": string,
  "price": number,
  "location": string,
  "bedrooms": number,
  "description": string,
  "link": string
}
```

**Output**: Strict JSON analysis with deal score (0-100), price evaluation, pros/cons, scam risk assessment

**Tools**: None (pure reasoning only, no external access)

**Use Case**:  
- Parent agents delegate individual listings for analysis
- Returns complete scoring and risk assessment
- Used by Batch Rental Analysis prompt for ranking

---

## System Design

```
Raw Rental Listings
        ↓
   Normalizer (instructions/rental-analysis.instructions.md)
        ↓
Rental Deal Analyzer Agent
        ↓
Batch Ranking (prompts/batch-rental-analysis.prompt.md)
        ↓
  Alerts & Notifications
```

## System Purpose

- **Real-time deal detection**: Score listings as they're scraped
- **Scam detection**: Identify suspicious patterns and red flags
- **Deal ranking**: Compare and rank multiple listings
- **Smart alerts**: Notify users only of truly good deals

## Related Files

- **Instructions**: `.github/instructions/rental-analysis.instructions.md` — Complete workflow and integration guide
- **Prompts**: `.github/prompts/batch-rental-analysis.prompt.md` — Batch analysis and ranking for multiple listings
- **Agent**: `.github/agents/rental-deal-analyzer.agent.md` — Individual listing analyzer (hidden subagent)