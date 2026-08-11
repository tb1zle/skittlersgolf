# Skittlers League Organiser

A practical web app for running the Isle of Wedmore Golf Club Skittlers League. It replaces the weekly workbook workflow with score entry, automatic totals and placing, league tables, Joker handling, and prize-money reporting.

## Stack

- Next.js App Router, React and TypeScript
- Vercel hosting
- Supabase Postgres for persistent league state
- Server-side database access; the Supabase secret is never sent to browsers

## Supabase setup

1. Create or choose a Supabase project.
2. In Supabase SQL Editor, run `supabase/migrations/202608110001_create_league_state.sql`.
3. Copy `.env.example` to `.env.local` and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `ORGANISER_ACCESS_KEY` — choose a long random phrase for score-saving access.

The table has Row Level Security enabled and grants no direct browser access. The Next.js API route reads and writes using the server-only Supabase secret. Saves additionally require the organiser access key.

## Local development

```bash
pnpm install
pnpm dev
```

## Deploy to Vercel

1. Import `tb1zle/skittlersgolf` as a new Vercel project.
2. Choose the Next.js framework preset and leave the root directory as the repository root.
3. Add the three environment variables listed above for Production and Preview.
4. Deploy. Every later push to `main` will trigger a production deployment.

You can instead install Supabase from the Vercel Marketplace and connect an existing Supabase account. Vercel will synchronize the Supabase environment variables; add `ORGANISER_ACCESS_KEY` separately.

## Production hardening

The shared organiser key is appropriate for the first club pilot. The next security upgrade should replace it with Supabase Auth accounts and an `organiser` role, then split the compact state record into normalized seasons, divisions, competitions, teams, entries, scores and prize allocations.
