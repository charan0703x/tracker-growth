-- BizGrowth Labs - Instagram Growth Tracker Database Schema
-- Paste this entire file into Supabase -> SQL Editor -> New Query -> Run

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  handle TEXT NOT NULL DEFAULT '',
  industry TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  monthly_target_views BIGINT NOT NULL DEFAULT 0,
  campaign_start DATE,
  campaign_end DATE,
  ig_account_id TEXT DEFAULT '',
  ig_access_token TEXT DEFAULT '',
  ig_api_status TEXT NOT NULL DEFAULT 'disconnected' CHECK (ig_api_status IN ('connected', 'expired', 'disconnected')),
  ig_refresh_interval_hours INT NOT NULL DEFAULT 24,
  ig_last_sync_at TIMESTAMPTZ,
  ig_last_error TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  shortcode TEXT NOT NULL,
  url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT DEFAULT '',
  published_at DATE,
  data_source TEXT NOT NULL DEFAULT 'manual' CHECK (data_source IN ('api', 'manual')),
  current_views BIGINT NOT NULL DEFAULT 0,
  previous_views BIGINT NOT NULL DEFAULT 0,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, shortcode)
);

CREATE TABLE IF NOT EXISTS reel_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id UUID NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  views BIGINT NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('api', 'manual')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (reel_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_clients_slug ON clients(slug);
CREATE INDEX IF NOT EXISTS idx_reels_client_id ON reels(client_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_reel_date ON reel_snapshots(reel_id, snapshot_date);
