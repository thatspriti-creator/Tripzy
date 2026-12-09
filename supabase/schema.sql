-- ============================================================================
-- Tripzy — Production Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Paste into Supabase SQL Editor and run once.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. PROFILES (extends auth.users with role flag)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically create a profile row when a new user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, is_admin)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    FALSE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper function to safely check admin status inside RLS policies
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_admin = TRUE
  );
$$;

-- ============================================================================
-- 2. DESTINATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.destinations (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'mountains', 'beaches', 'budget', 'luxury',
      'wildlife', 'heritage', 'adventure', 'backwaters', 'spiritual'
    )
  ),
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  date_range TEXT NOT NULL DEFAULT '',
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.8 CHECK (rating >= 0 AND rating <= 5),
  rating_label TEXT NOT NULL DEFAULT '4.8 Rating',
  price_display TEXT NOT NULL,
  price_value INTEGER NOT NULL CHECK (price_value >= 0),
  duration TEXT NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 5 CHECK (duration_days >= 1),
  note TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  inclusions JSONB NOT NULL DEFAULT '[]'::jsonb,
  exclusions JSONB NOT NULL DEFAULT '[]'::jsonb,
  itinerary JSONB NOT NULL DEFAULT '[]'::jsonb,
  modes JSONB NOT NULL DEFAULT '["hotel","flight","train"]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_destinations_category ON public.destinations(category);
CREATE INDEX IF NOT EXISTS idx_destinations_price ON public.destinations(price_value);
CREATE INDEX IF NOT EXISTS idx_destinations_active ON public.destinations(is_active);

-- ============================================================================
-- 3. TRAVEL DEALS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.travel_deals (
  id BIGSERIAL PRIMARY KEY,
  tagline TEXT NOT NULL,
  discount TEXT NOT NULL,
  discount_percent INTEGER NOT NULL DEFAULT 15 CHECK (discount_percent BETWEEN 1 AND 90),
  description TEXT NOT NULL,
  validity TEXT NOT NULL,
  bg_image TEXT NOT NULL,
  destination_id BIGINT REFERENCES public.destinations(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. BOOKINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  destination_id BIGINT REFERENCES public.destinations(id) ON DELETE SET NULL,
  package_title TEXT NOT NULL,
  destination_location TEXT NOT NULL,
  booking_mode TEXT NOT NULL DEFAULT 'hotel' CHECK (booking_mode IN ('hotel', 'flight', 'train')),
  traveler_name TEXT NOT NULL,
  traveler_email TEXT NOT NULL,
  traveler_phone TEXT NOT NULL,
  travel_date DATE NOT NULL,
  return_date DATE,
  duration_days INTEGER NOT NULL DEFAULT 5 CHECK (duration_days >= 1 AND duration_days <= 30),
  adults INTEGER NOT NULL DEFAULT 2 CHECK (adults >= 1 AND adults <= 20),
  children INTEGER NOT NULL DEFAULT 0 CHECK (children >= 0 AND children <= 20),
  rooms INTEGER NOT NULL DEFAULT 1 CHECK (rooms >= 1 AND rooms <= 10),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  special_notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_user ON public.bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_ref ON public.bookings(booking_ref);
CREATE INDEX IF NOT EXISTS idx_bookings_created ON public.bookings(created_at DESC);

-- ============================================================================
-- 5. WISHLISTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destination_id BIGINT NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, destination_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlists_user ON public.wishlists(user_id);

-- ============================================================================
-- 6. TESTIMONIALS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.testimonials (
  id BIGSERIAL PRIMARY KEY,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  heading TEXT NOT NULL,
  comment TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  avatar_url TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. INQUIRIES (Contact messages, package inquiries, support tickets)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT UNIQUE NOT NULL,
  inquiry_type TEXT NOT NULL DEFAULT 'contact' CHECK (inquiry_type IN ('contact', 'package', 'support')),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  destination TEXT DEFAULT '',
  category TEXT DEFAULT '',
  booking_ref TEXT DEFAULT '',
  travel_date DATE,
  travelers INTEGER DEFAULT 2,
  subject TEXT DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inquiries_created ON public.inquiries(created_at DESC);

-- ============================================================================
-- UPDATED_AT TRIGGER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_destinations_updated ON public.destinations;
CREATE TRIGGER trg_destinations_updated BEFORE UPDATE ON public.destinations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_deals_updated ON public.travel_deals;
CREATE TRIGGER trg_deals_updated BEFORE UPDATE ON public.travel_deals
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated ON public.bookings;
CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

-- PROFILES: users read/update own non-admin fields; admins can read all
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin_user());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND is_admin = (SELECT p.is_admin FROM public.profiles p WHERE p.id = auth.uid())
  );

-- DESTINATIONS: public read active; admins full CRUD
DROP POLICY IF EXISTS "destinations_public_select" ON public.destinations;
CREATE POLICY "destinations_public_select"
  ON public.destinations FOR SELECT
  USING (is_active = TRUE OR public.is_admin_user());

DROP POLICY IF EXISTS "destinations_admin_insert" ON public.destinations;
CREATE POLICY "destinations_admin_insert"
  ON public.destinations FOR INSERT
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "destinations_admin_update" ON public.destinations;
CREATE POLICY "destinations_admin_update"
  ON public.destinations FOR UPDATE
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "destinations_admin_delete" ON public.destinations;
CREATE POLICY "destinations_admin_delete"
  ON public.destinations FOR DELETE
  USING (public.is_admin_user());

-- TRAVEL DEALS: public read active; admins full CRUD
DROP POLICY IF EXISTS "deals_public_select" ON public.travel_deals;
CREATE POLICY "deals_public_select"
  ON public.travel_deals FOR SELECT
  USING (is_active = TRUE OR public.is_admin_user());

DROP POLICY IF EXISTS "deals_admin_all" ON public.travel_deals;
CREATE POLICY "deals_admin_all"
  ON public.travel_deals FOR ALL
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- BOOKINGS: authenticated users read/insert/delete own; admins read/update/delete all
DROP POLICY IF EXISTS "bookings_select_own_or_admin" ON public.bookings;
CREATE POLICY "bookings_select_own_or_admin"
  ON public.bookings FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin_user());

DROP POLICY IF EXISTS "bookings_insert_authenticated" ON public.bookings;
CREATE POLICY "bookings_insert_authenticated"
  ON public.bookings FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

DROP POLICY IF EXISTS "bookings_update_admin" ON public.bookings;
CREATE POLICY "bookings_update_admin"
  ON public.bookings FOR UPDATE
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "bookings_delete_own_or_admin" ON public.bookings;
CREATE POLICY "bookings_delete_own_or_admin"
  ON public.bookings FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin_user());

-- WISHLISTS: authenticated users manage only their own rows
DROP POLICY IF EXISTS "wishlists_own_select" ON public.wishlists;
CREATE POLICY "wishlists_own_select"
  ON public.wishlists FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlists_own_insert" ON public.wishlists;
CREATE POLICY "wishlists_own_insert"
  ON public.wishlists FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "wishlists_own_delete" ON public.wishlists;
CREATE POLICY "wishlists_own_delete"
  ON public.wishlists FOR DELETE
  USING (auth.uid() = user_id);

-- TESTIMONIALS: public read; admins full CRUD
DROP POLICY IF EXISTS "testimonials_public_select" ON public.testimonials;
CREATE POLICY "testimonials_public_select"
  ON public.testimonials FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "testimonials_admin_all" ON public.testimonials;
CREATE POLICY "testimonials_admin_all"
  ON public.testimonials FOR ALL
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- INQUIRIES: anyone can submit; only admins can read/manage
DROP POLICY IF EXISTS "inquiries_public_insert" ON public.inquiries;
CREATE POLICY "inquiries_public_insert"
  ON public.inquiries FOR INSERT
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "inquiries_admin_select" ON public.inquiries;
CREATE POLICY "inquiries_admin_select"
  ON public.inquiries FOR SELECT
  USING (public.is_admin_user());

DROP POLICY IF EXISTS "inquiries_admin_update" ON public.inquiries;
CREATE POLICY "inquiries_admin_update"
  ON public.inquiries FOR UPDATE
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());
