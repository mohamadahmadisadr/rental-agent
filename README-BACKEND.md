# AI Rental Backend

Backend system for analyzing rental listings using AI-powered deal detection and scam risk assessment.

**Now powered by Supabase!** ☁️

## Features

- 📊 **REST API** — Fetch listings, analyze deals, manage alerts
- 🤖 **Rental Deal Analyzer Integration** — Automated listing scoring and analysis
- 📧 **Multi-channel Notifications** — Telegram, Email, In-app Dashboard
- 🔄 **Background Worker** — Schedule periodic scans and analysis
- ☁️ **Supabase Database** — Cloud-hosted PostgreSQL with real-time API
- 📈 **Deal Ranking** — Identify top deals and opportunities
- ⚠️ **Scam Detection** — Flag suspicious listings and risk patterns

## Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: Supabase (PostgreSQL)
- **Job Queue**: Redis + Bull
- **Notifications**: Telegram Bot API, Nodemailer
- **Logging**: Pino

## Quick Start

### Prerequisites

- Node.js 18+
- Supabase account (free tier works great!)
- (Optional) Telegram bot token for notifications

### Installation

```bash
# Clone and navigate
cd /path/to/AI-Rental

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your Supabase credentials

# Build
npm run build

# Start server
npm run dev
```

Server runs on `http://localhost:3000`

### Database Setup

See [SUPABASE_SETUP.md](SUPABASE_SETUP.md) for detailed Supabase configuration.

**Quick summary:**
1. Create account at [supabase.com](https://supabase.com)
2. Create a new project
3. Copy credentials to `.env`
4. Run `npm run migrate` to create tables

## Project Structure

```
src/
├── config/              # Configuration & logging
├── db/                  # Database migrations
├── routes/              # API route handlers
├── services/            # Business logic
│   ├── analyzerService.ts      # Rental analysis
│   ├── notificationService.ts  # Telegram, Email
│   ├── scraperService.ts       # Data loading
│   └── listingRepository.ts    # Database access (Supabase)
├── types/               # TypeScript interfaces
├── utils/
│   └── supabase/        # Supabase client helpers
├── workers/             # Background jobs
├── app.ts               # Express setup
└── index.ts             # Entry point

data/
├── listings.json        # Sample rental data
```

## API Endpoints

### Listings

- `GET /api/listings?limit=20&offset=0` — Get paginated listings
- `GET /api/listings/:id` — Get single listing
- `GET /api/deals?limit=10` — Get top deals by score

### Analysis

- `POST /api/analyze` — Analyze listings
  ```json
  {
    "listings": [
      {
        "title": "2BR Apartment",
        "price": 1500,
        "location": "Downtown",
        "bedrooms": 2,
        "description": "Nice apartment"
      }
    ]
  }
  ```

### Notifications

- `POST /api/notify` — Send notification
  ```json
  {
    "type": "telegram|email",
    "message": "text message"
  }
  ```

### Health

- `GET /api/health` — Health check

## Usage

### Development Mode

```bash
npm run dev
```

Server with hot-reload via ts-node.

### Production Build

```bash
npm run build
npm start
```

### Run Migrations

```bash
npm run migrate
```

Creates database tables in Supabase.

### Background Worker

```bash
npm run worker
```

Periodically:
1. Loads listings from `data/listings.json`
2. Analyzes each using Rental Deal Analyzer
3. Saves to Supabase
4. Sends alerts for great deals

Configure interval in `.env`:
```
SCRAPER_INTERVAL_MINUTES=30
```

## Environment Variables

See `.env.example` for complete list:

| Variable | Description | Required |
|----------|-----------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | ✅ Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase key | ✅ Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret Supabase key | ✅ Yes |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token | ❌ Optional |
| `TELEGRAM_CHAT_ID` | Telegram chat ID | ❌ Optional |
| `SMTP_*` | Email settings | ❌ Optional |

## Database Schema

### listings
Stores rental listing data
- `id` - UUID primary key
- `title`, `price`, `location`, `bedrooms`, etc.
- Timestamps: `created_at`, `updated_at`

### analyses
AI analysis results for each listing
- `listing_id` - Foreign key
- `deal_score` (0-100)
- `price_evaluation` (Underpriced|Fair|Overpriced)
- `scam_risk_level` (Low|Medium|High)
- Alert fields for notifications

### alerts
Notification records
- `listing_id`, `analysis_id` - Foreign keys
- `alert_type`, `message`, `channels`
- `sent`, `sent_at` - Tracking

## Integration with Rental Deal Analyzer Agent

The backend integrates with the VS Code Copilot **Rental Deal Analyzer** agent.

Currently uses local analysis function. To use actual agent API:

```typescript
// In src/services/analyzerService.ts
private async analyzeSingleListing(listing: RentalListing): Promise<RentalAnalysis | null> {
  const response = await axios.post(
    `${config.agent.apiUrl}/analyze`,
    { listing }
  );
  return response.data;
}
```

## Workflow Example

```bash
# Terminal 1: Start dev server
npm run dev
# > Server started on http://localhost:3000

# Terminal 2: Start background worker
npm run worker
# > Rental worker started
# > Processing rental listings...
# > Analyzing...
# > Saving to Supabase...
# > Sending alerts...
```

**Test the API:**
```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/deals
```

**Monitor in real-time:**
- Supabase Dashboard → Table Editor → listings/analyses/alerts
- Check Telegram for notifications

## Deployment

### Option 1: Railway.app (Recommended)

```bash
# Deploy with Railway
npm install -g railway
railway init
railway up
```

### Option 2: Heroku

```bash
heroku create ai-rental-backend
git push heroku main
```

### Option 3: Vercel / Netlify

Can host as serverless functions (requires refactoring to use API handlers).

### Environment Variables for Production

Set on your hosting platform:
- All `NEXT_PUBLIC_SUPABASE_*` keys
- `SUPABASE_SERVICE_ROLE_KEY`
- Telegram & Email credentials

## Troubleshooting

### Supabase Connection Failed

```
Error: unable to determine transport target
```

- Install logging: `npm install pino-pretty`

### Permission Denied

```
Error: permission denied
```

- Check you're using `SUPABASE_SERVICE_ROLE_KEY` for backend
- Use `NEXT_PUBLIC_SUPABASE_ANON_KEY` for client-side

### Tables Don't Exist

```
Error: relation "listings" does not exist
```

- Run: `npm run migrate`
- Or create tables in Supabase SQL Editor

### Rate Limit Exceeded

Supabase free tier: 100K req/month. For higher volume:
- Upgrade to Pro plan ($25/month)
- Implement caching (Redis)
- Batch requests

## Development

### Lint Code

```bash
npm run lint
```

### Run Tests

```bash
npm test
```

### Rebuild on Changes

```bash
npm run build
```

## Documentation

- [README-BACKEND.md](README-BACKEND.md) — This file
- [SUPABASE_SETUP.md](SUPABASE_SETUP.md) — Supabase configuration
- [SETUP_GUIDE.md](SETUP_GUIDE.md) — Local development setup
- [.github/instructions/](./github/instructions/) — Agent instructions

## API Examples

### Get All Listings

```javascript
const response = await fetch('http://localhost:3000/api/listings?limit=20');
const { data } = await response.json();
console.log(data); // Array of listings
```

### Analyze a Listing

```javascript
const listing = {
  title: "Modern 2BR Apartment",
  price: 1500,
  location: "Downtown, NYC",
  bedrooms: 2,
  description: "Beautiful modern apartment with great views"
};

const response = await fetch('http://localhost:3000/api/analyze', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ listings: [listing] })
});

const analysis = await response.json();
console.log(analysis[0].deal_score); // 0-100 score
```

### Send Telegram Alert

```javascript
const response = await fetch('http://localhost:3000/api/notify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'telegram',
    message: '🎯 Great deal found: 2BR for $1500/mo'
  })
});
```

## License

MIT

