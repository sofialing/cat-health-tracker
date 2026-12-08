# Cat Health Tracker

A comprehensive health tracking application for cats, built with Next.js. Monitor your feline friend's vital statistics, medical records, nutrition, and incidents all in one place.

## Features

- **Cat Management**: Add and manage multiple cats with photos and profiles
- **Health Monitoring**:
  - Weight tracking with visual charts
  - Breathing rate monitoring with historical data
  - Medical records and incident logging
  - Medication tracking
  - Nutrition logging
- **User Authentication**: Secure login and registration with Supabase
- **Responsive Design**: Mobile-first PWA app that works offline
- **Real-time Sync**: Cloud synchronization with Supabase

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **Frontend**: React 19, TypeScript
- **Styling**: Tailwind CSS 4 with shadcn/ui components
- **Database**: Supabase (PostgreSQL)
- **Package Manager**: pnpm
- **PWA**: next-pwa for offline functionality
- **Charts**: Recharts for data visualization
- **File Upload**: Cloudinary integration

## Getting Started

### Prerequisites

- Node.js 18+ with pnpm 10+
- Supabase account
- Cloudinary account (for image uploads)

### Installation

1. Clone the repository
2. Install dependencies:

```bash
pnpm install
```

3. Set up environment variables:
Create a `.env.local` file with:
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
```

### Discord bot integration

The app accepts Discord slash-command interactions at
`/api/discord/interactions`. Configure the following server-side environment
variables in addition to the Supabase variables above:

```
DISCORD_PUBLIC_KEY=your_discord_application_public_key
DISCORD_APPLICATION_ID=your_discord_application_id
DISCORD_BOT_TOKEN=your_discord_bot_token
DISCORD_GUILD_ID=your_development_server_id
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

Apply the Discord account-linking section in `supabase/schema.sql` to your
Supabase project. To allow multiple Discord accounts to use the same app
account, also apply
`supabase/migrations/20261208171500_allow_multiple_discord_accounts.sql`.
The service-role key is used only by the signed interaction endpoint; never
expose it with a `NEXT_PUBLIC_` prefix.

Deploy the app to a public HTTPS URL on a host that supports Next.js `after`
callbacks, and set that URL plus
`/api/discord/interactions` as the Discord application's Interactions Endpoint
URL. Add `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, and
`DISCORD_GUILD_ID` to `.env.local` for local command registration. Then
register the guild slash commands:

```bash
pnpm discord:register
```

Generate a separate one-time, 15-minute link code from the app profile for
each Discord account, then run `/account link code:<code>` from each account.
Commands use an English
resource/subcommand structure: `/cats list`, `/cats info`, `/cats medications`,
`/incidents log`, `/weight log`, and `/breathing log`. Health responses are
private to the invoking Discord user.

### Development

Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Commands

```bash
pnpm dev      # Start development server
pnpm build    # Build for production
pnpm start    # Start production server
pnpm lint     # Run ESLint
pnpm test:discord # Run Discord signature verification tests
```

## Project Structure

- `src/app/` - Next.js app routes and pages
- `src/components/` - Reusable React components
- `src/lib/` - Utilities, actions, and API helpers
- `src/types/` - TypeScript type definitions
- `supabase/` - Database schema and migrations

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com)
