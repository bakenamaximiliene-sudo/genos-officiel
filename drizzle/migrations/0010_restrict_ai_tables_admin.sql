DROP POLICY IF EXISTS "Signed in users read providers" ON public.ai_providers;
DROP POLICY IF EXISTS "Signed in users read AI status" ON public.ai_gateway_state;
CREATE POLICY "Admins read providers" ON public.ai_providers FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins read AI status" ON public.ai_gateway_state FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));