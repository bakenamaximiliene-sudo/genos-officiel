DROP POLICY "Follows are public" ON public.follows;
CREATE POLICY "Follows between active profiles are visible" ON public.follows FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.profiles a WHERE a.id = follower_profile_id AND a.status = 'active')
   AND EXISTS (SELECT 1 FROM public.profiles b WHERE b.id = followed_profile_id AND b.status = 'active'));

DROP POLICY "Likes are public" ON public.likes;
CREATE POLICY "Likes on published content are visible" ON public.likes FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.published_contents c WHERE c.id = content_id AND c.status = 'published'));

DROP POLICY "Comments are public" ON public.comments;
CREATE POLICY "Comments on published content are visible" ON public.comments FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.published_contents c WHERE c.id = content_id AND c.status = 'published')
   AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = profile_id AND p.status = 'active'));

DROP POLICY "Providers are public" ON public.ai_providers;
CREATE POLICY "Signed in users read providers" ON public.ai_providers FOR SELECT TO authenticated
USING (auth.uid() IS NOT NULL);

DROP POLICY "Signed in read AI status" ON public.ai_gateway_state;
CREATE POLICY "Signed in users read AI status" ON public.ai_gateway_state FOR SELECT TO authenticated
USING (auth.uid() IS NOT NULL);