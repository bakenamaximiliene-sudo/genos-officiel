-- GENOS Creator Clubs: eligibility, activation requests and renewals.
CREATE TABLE IF NOT EXISTS public.creator_clubs (
  id bigserial PRIMARY KEY,
  creator_profile_id integer NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  title varchar(80) NOT NULL,
  description varchar(500) NOT NULL DEFAULT '',
  status varchar(20) NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment','active','expired','suspended')),
  activated_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.club_payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id bigint NOT NULL REFERENCES public.creator_clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  payment_kind varchar(20) NOT NULL CHECK (payment_kind IN ('creation','renewal')),
  amount_usd numeric(8,2) NOT NULL CHECK (amount_usd > 0),
  status varchar(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid','failed','cancelled')),
  provider varchar(40),
  provider_reference varchar(160),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS club_payment_intents_club_idx
  ON public.club_payment_intents(club_id, created_at DESC);

ALTER TABLE public.creator_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_payment_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active clubs are public" ON public.creator_clubs;
CREATE POLICY "Active clubs are public" ON public.creator_clubs
  FOR SELECT TO anon, authenticated USING (status = 'active');
DROP POLICY IF EXISTS "Creators read own club" ON public.creator_clubs;
CREATE POLICY "Creators read own club" ON public.creator_clubs
  FOR SELECT TO authenticated
  USING (creator_profile_id = public.my_profile_id());
DROP POLICY IF EXISTS "Creators read own club payments" ON public.club_payment_intents;
CREATE POLICY "Creators read own club payments" ON public.club_payment_intents
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON public.creator_clubs, public.club_payment_intents FROM anon, authenticated;
GRANT SELECT ON public.creator_clubs, public.club_payment_intents TO anon, authenticated;
GRANT ALL ON public.creator_clubs, public.club_payment_intents TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_club_status()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_profile integer;
  v_followers integer;
  v_club public.creator_clubs%ROWTYPE;
  v_intent public.club_payment_intents%ROWTYPE;
BEGIN
  v_profile := public.my_profile_id();
  IF v_profile IS NULL THEN
    RETURN jsonb_build_object('hasProfile', false, 'eligible', false, 'followers', 0, 'requiredFollowers', 1000, 'club', null, 'pendingPayment', null);
  END IF;
  SELECT count(*)::integer INTO v_followers FROM public.follows WHERE followed_profile_id = v_profile;
  SELECT * INTO v_club FROM public.creator_clubs WHERE creator_profile_id = v_profile;
  IF FOUND THEN
    SELECT * INTO v_intent FROM public.club_payment_intents
      WHERE club_id = v_club.id AND status = 'pending'
      ORDER BY created_at DESC LIMIT 1;
    RETURN jsonb_build_object(
      'hasProfile', true, 'eligible', v_followers >= 1000, 'followers', v_followers,
      'requiredFollowers', 1000,
      'club', jsonb_build_object('id',v_club.id,'title',v_club.title,'description',v_club.description,'status',v_club.status,'activatedAt',v_club.activated_at,'periodEnd',v_club.current_period_end),
      'pendingPayment', CASE WHEN v_intent.id IS NULL THEN NULL ELSE jsonb_build_object('id',v_intent.id,'kind',v_intent.payment_kind,'amountUsd',v_intent.amount_usd,'status',v_intent.status) END
    );
  END IF;
  RETURN jsonb_build_object('hasProfile', true, 'eligible', v_followers >= 1000, 'followers', v_followers,
    'requiredFollowers', 1000, 'club', null, 'pendingPayment', null);
END $$;

CREATE OR REPLACE FUNCTION public.request_club_activation(p_title text, p_description text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_profile integer;
  v_user uuid := auth.uid();
  v_followers integer;
  v_club_id bigint;
  v_title text := left(btrim(coalesce(p_title,'')),80);
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Connectez-vous pour créer un Club.'; END IF;
  v_profile := public.my_profile_id();
  IF v_profile IS NULL THEN RAISE EXCEPTION 'Créez votre profil créateur avant de continuer.'; END IF;
  SELECT count(*)::integer INTO v_followers FROM public.follows WHERE followed_profile_id = v_profile;
  IF v_followers < 1000 THEN RAISE EXCEPTION 'Il faut au moins 1 000 abonnés pour créer un Club.'; END IF;
  IF length(v_title) < 3 THEN RAISE EXCEPTION 'Le nom du Club doit contenir au moins 3 caractères.'; END IF;
  IF EXISTS (SELECT 1 FROM public.creator_clubs WHERE creator_profile_id = v_profile) THEN
    RAISE EXCEPTION 'Un Club existe déjà pour ce profil.';
  END IF;
  INSERT INTO public.creator_clubs(creator_profile_id,title,description,status)
    VALUES(v_profile,v_title,left(coalesce(p_description,''),500),'pending_payment')
    RETURNING id INTO v_club_id;
  INSERT INTO public.club_payment_intents(club_id,user_id,payment_kind,amount_usd)
    VALUES(v_club_id,v_user,'creation',3.00);
  RETURN jsonb_build_object('clubId',v_club_id,'paymentStatus','pending','amountUsd',3.00,'message','Votre demande est créée. Le Club sera activé après confirmation du paiement.');
END $$;

CREATE OR REPLACE FUNCTION public.request_club_renewal()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_profile integer;
  v_user uuid := auth.uid();
  v_club public.creator_clubs%ROWTYPE;
  v_intent uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Connectez-vous pour renouveler votre Club.'; END IF;
  v_profile := public.my_profile_id();
  SELECT * INTO v_club FROM public.creator_clubs WHERE creator_profile_id = v_profile FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Vous ne possédez pas encore de Club.'; END IF;
  IF v_club.status = 'suspended' THEN RAISE EXCEPTION 'Ce Club est suspendu. Contactez GENOS.'; END IF;
  IF v_club.status = 'pending_payment' THEN RAISE EXCEPTION 'Le paiement de création doit être confirmé avant le renouvellement.'; END IF;
  IF EXISTS (SELECT 1 FROM public.club_payment_intents WHERE club_id=v_club.id AND status='pending') THEN
    RAISE EXCEPTION 'Un paiement est déjà en attente.';
  END IF;
  INSERT INTO public.club_payment_intents(club_id,user_id,payment_kind,amount_usd)
    VALUES(v_club.id,v_user,'renewal',7.99) RETURNING id INTO v_intent;
  RETURN jsonb_build_object('paymentIntentId',v_intent,'paymentStatus','pending','amountUsd',7.99,
    'message','Le renouvellement sera appliqué après confirmation du paiement.');
END $$;

REVOKE ALL ON FUNCTION public.get_my_club_status(), public.request_club_activation(text,text), public.request_club_renewal() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_club_status(), public.request_club_activation(text,text), public.request_club_renewal() TO authenticated;
