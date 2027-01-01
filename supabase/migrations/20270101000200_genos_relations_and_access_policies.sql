create or replace function public.genos_is_profile_owner(p_profile_id bigint)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles p where p.id = p_profile_id and p.user_id = auth.uid()) $$;

do $$ begin alter table public."ad_campaigns" add constraint "ad_campaigns_payment_order_fk" foreign key ("payment_order_id") references public."genos_payment_orders" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."anime_vote_payment_events" add constraint "anime_vote_payment_events_order_id_fkey" foreign key ("order_id") references public."anime_vote_payment_orders" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."characters" add constraint "characters_project_id_fkey" foreign key ("project_id") references public."projects" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."comments" add constraint "comments_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."comments" add constraint "comments_profile_id_fkey" foreign key ("profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."creator_clubs" add constraint "creator_clubs_profile_id_fkey" foreign key ("profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."episodes" add constraint "episodes_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."favorites" add constraint "favorites_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."follows" add constraint "follows_followed_profile_id_fkey" foreign key ("followed_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."follows" add constraint "follows_follower_profile_id_fkey" foreign key ("follower_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."generations" add constraint "generations_character_id_fkey" foreign key ("character_id") references public."characters" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."generations" add constraint "generations_project_id_fkey" foreign key ("project_id") references public."projects" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."generations" add constraint "generations_scene_id_fkey" foreign key ("scene_id") references public."scenes" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."genos_payment_events" add constraint "genos_payment_events_order_id_fkey" foreign key ("order_id") references public."genos_payment_orders" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."genos_user_entitlements" add constraint "genos_user_entitlements_source_order_id_fkey" foreign key ("source_order_id") references public."genos_payment_orders" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."likes" add constraint "likes_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."likes" add constraint "likes_profile_id_fkey" foreign key ("profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."monthly_anime_vote_ballots" add constraint "monthly_anime_vote_ballots_event_id_fkey" foreign key ("event_id") references public."monthly_anime_vote_events" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."movie_box_boosts" add constraint "movie_box_boosts_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."movie_box_boosts" add constraint "movie_box_boosts_payment_order_fk" foreign key ("payment_order_id") references public."genos_payment_orders" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."notifications" add constraint "notifications_actor_profile_id_fkey" foreign key ("actor_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."notifications" add constraint "notifications_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."notifications" add constraint "notifications_recipient_profile_id_fkey" foreign key ("recipient_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."published_contents" add constraint "published_contents_creator_profile_id_fkey" foreign key ("creator_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."recommendation_events" add constraint "recommendation_events_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."reports" add constraint "reports_target_content_id_fkey" foreign key ("target_content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."reports" add constraint "reports_target_profile_id_fkey" foreign key ("target_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."scenes" add constraint "scenes_project_id_fkey" foreign key ("project_id") references public."projects" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."user_blocks" add constraint "user_blocks_blocked_profile_id_fkey" foreign key ("blocked_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."user_blocks" add constraint "user_blocks_blocker_profile_id_fkey" foreign key ("blocker_profile_id") references public."profiles" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."video_jobs" add constraint "video_jobs_project_id_fkey" foreign key ("project_id") references public."projects" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."video_jobs" add constraint "video_jobs_scene_id_fkey" foreign key ("scene_id") references public."scenes" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."watch_history" add constraint "watch_history_content_id_fkey" foreign key ("content_id") references public."published_contents" ("id"); exception when duplicate_object then null; end $$;

do $$ begin alter table public."watch_history" add constraint "watch_history_episode_id_fkey" foreign key ("episode_id") references public."episodes" ("id"); exception when duplicate_object then null; end $$;

drop policy if exists "profiles_authenticated_read" on public.profiles; create policy "profiles_authenticated_read" on public.profiles for select to authenticated using (true);

drop policy if exists "profiles_insert_self" on public."profiles";

create policy "profiles_insert_self" on public."profiles" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "profiles_update_self" on public."profiles";

create policy "profiles_update_self" on public."profiles" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "published_contents_read_published" on public."published_contents";

create policy "published_contents_read_published" on public."published_contents" for select to authenticated using (status = 'published' or public.genos_is_profile_owner(creator_profile_id));

drop policy if exists "published_contents_insert_owner" on public."published_contents";

create policy "published_contents_insert_owner" on public."published_contents" for insert to authenticated with check (public.genos_is_profile_owner(creator_profile_id));

drop policy if exists "published_contents_update_owner" on public."published_contents";

create policy "published_contents_update_owner" on public."published_contents" for update to authenticated using (public.genos_is_profile_owner(creator_profile_id)) with check (public.genos_is_profile_owner(creator_profile_id));

drop policy if exists "published_contents_delete_owner" on public."published_contents";

create policy "published_contents_delete_owner" on public."published_contents" for delete to authenticated using (public.genos_is_profile_owner(creator_profile_id));

drop policy if exists "follows_read" on public."follows";

create policy "follows_read" on public."follows" for select to authenticated using (true);

drop policy if exists "follows_insert_self" on public."follows";

create policy "follows_insert_self" on public."follows" for insert to authenticated with check (public.genos_is_profile_owner(follower_profile_id));

drop policy if exists "follows_delete_self" on public."follows";

create policy "follows_delete_self" on public."follows" for delete to authenticated using (public.genos_is_profile_owner(follower_profile_id));

drop policy if exists "likes_read" on public."likes";

create policy "likes_read" on public."likes" for select to authenticated using (true);

drop policy if exists "likes_insert_self" on public."likes";

create policy "likes_insert_self" on public."likes" for insert to authenticated with check (public.genos_is_profile_owner(profile_id));

drop policy if exists "likes_delete_self" on public."likes";

create policy "likes_delete_self" on public."likes" for delete to authenticated using (public.genos_is_profile_owner(profile_id));

drop policy if exists "comments_read" on public."comments";

create policy "comments_read" on public."comments" for select to authenticated using (true);

drop policy if exists "comments_insert_self" on public."comments";

create policy "comments_insert_self" on public."comments" for insert to authenticated with check (public.genos_is_profile_owner(profile_id));

drop policy if exists "comments_delete_self" on public."comments";

create policy "comments_delete_self" on public."comments" for delete to authenticated using (public.genos_is_profile_owner(profile_id));

drop policy if exists "notifications_read_self" on public."notifications";

create policy "notifications_read_self" on public."notifications" for select to authenticated using (public.genos_is_profile_owner(recipient_profile_id));

drop policy if exists "notifications_update_self" on public."notifications";

create policy "notifications_update_self" on public."notifications" for update to authenticated using (public.genos_is_profile_owner(recipient_profile_id)) with check (public.genos_is_profile_owner(recipient_profile_id));

drop policy if exists "episodes_read" on public."episodes";

create policy "episodes_read" on public."episodes" for select to authenticated using (exists (select 1 from public.published_contents c where c.id = content_id and c.status = 'published'));

drop policy if exists "episodes_insert_creator" on public."episodes";

create policy "episodes_insert_creator" on public."episodes" for insert to authenticated with check (exists (select 1 from public.published_contents c where c.id = content_id and public.genos_is_profile_owner(c.creator_profile_id)));

drop policy if exists "episodes_update_creator" on public."episodes";

create policy "episodes_update_creator" on public."episodes" for update to authenticated using (exists (select 1 from public.published_contents c where c.id = content_id and public.genos_is_profile_owner(c.creator_profile_id))) with check (exists (select 1 from public.published_contents c where c.id = content_id and public.genos_is_profile_owner(c.creator_profile_id)));

drop policy if exists "episodes_delete_creator" on public."episodes";

create policy "episodes_delete_creator" on public."episodes" for delete to authenticated using (exists (select 1 from public.published_contents c where c.id = content_id and public.genos_is_profile_owner(c.creator_profile_id)));

drop policy if exists "projects_select_self" on public."projects";

create policy "projects_select_self" on public."projects" for select to authenticated using (user_id = auth.uid());

drop policy if exists "projects_insert_self" on public."projects";

create policy "projects_insert_self" on public."projects" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "projects_update_self" on public."projects";

create policy "projects_update_self" on public."projects" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "projects_delete_self" on public."projects";

create policy "projects_delete_self" on public."projects" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "characters_select_self" on public."characters";

create policy "characters_select_self" on public."characters" for select to authenticated using (user_id = auth.uid());

drop policy if exists "characters_insert_self" on public."characters";

create policy "characters_insert_self" on public."characters" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "characters_update_self" on public."characters";

create policy "characters_update_self" on public."characters" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "characters_delete_self" on public."characters";

create policy "characters_delete_self" on public."characters" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "generations_select_self" on public."generations";

create policy "generations_select_self" on public."generations" for select to authenticated using (user_id = auth.uid());

drop policy if exists "generations_insert_self" on public."generations";

create policy "generations_insert_self" on public."generations" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "generations_update_self" on public."generations";

create policy "generations_update_self" on public."generations" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "generations_delete_self" on public."generations";

create policy "generations_delete_self" on public."generations" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "scenes_select_self" on public."scenes";

create policy "scenes_select_self" on public."scenes" for select to authenticated using (user_id = auth.uid());

drop policy if exists "scenes_insert_self" on public."scenes";

create policy "scenes_insert_self" on public."scenes" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "scenes_update_self" on public."scenes";

create policy "scenes_update_self" on public."scenes" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "scenes_delete_self" on public."scenes";

create policy "scenes_delete_self" on public."scenes" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "video_jobs_select_self" on public."video_jobs";

create policy "video_jobs_select_self" on public."video_jobs" for select to authenticated using (user_id = auth.uid());

drop policy if exists "video_jobs_insert_self" on public."video_jobs";

create policy "video_jobs_insert_self" on public."video_jobs" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "video_jobs_update_self" on public."video_jobs";

create policy "video_jobs_update_self" on public."video_jobs" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "video_jobs_delete_self" on public."video_jobs";

create policy "video_jobs_delete_self" on public."video_jobs" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "favorites_select_self" on public."favorites";

create policy "favorites_select_self" on public."favorites" for select to authenticated using (user_id = auth.uid());

drop policy if exists "favorites_insert_self" on public."favorites";

create policy "favorites_insert_self" on public."favorites" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "favorites_update_self" on public."favorites";

create policy "favorites_update_self" on public."favorites" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "favorites_delete_self" on public."favorites";

create policy "favorites_delete_self" on public."favorites" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "watch_history_select_self" on public."watch_history";

create policy "watch_history_select_self" on public."watch_history" for select to authenticated using (user_id = auth.uid());

drop policy if exists "watch_history_insert_self" on public."watch_history";

create policy "watch_history_insert_self" on public."watch_history" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "watch_history_update_self" on public."watch_history";

create policy "watch_history_update_self" on public."watch_history" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "watch_history_delete_self" on public."watch_history";

create policy "watch_history_delete_self" on public."watch_history" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "recommendation_events_select_self" on public."recommendation_events";

create policy "recommendation_events_select_self" on public."recommendation_events" for select to authenticated using (user_id = auth.uid());

drop policy if exists "recommendation_events_insert_self" on public."recommendation_events";

create policy "recommendation_events_insert_self" on public."recommendation_events" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "recommendation_events_update_self" on public."recommendation_events";

create policy "recommendation_events_update_self" on public."recommendation_events" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "recommendation_events_delete_self" on public."recommendation_events";

create policy "recommendation_events_delete_self" on public."recommendation_events" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "ai_quotas_select_self" on public."ai_quotas";

create policy "ai_quotas_select_self" on public."ai_quotas" for select to authenticated using (user_id = auth.uid());

drop policy if exists "ai_quotas_insert_self" on public."ai_quotas";

create policy "ai_quotas_insert_self" on public."ai_quotas" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "ai_quotas_update_self" on public."ai_quotas";

create policy "ai_quotas_update_self" on public."ai_quotas" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "ai_quotas_delete_self" on public."ai_quotas";

create policy "ai_quotas_delete_self" on public."ai_quotas" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "user_demographics_select_self" on public."user_demographics";

create policy "user_demographics_select_self" on public."user_demographics" for select to authenticated using (user_id = auth.uid());

drop policy if exists "user_demographics_insert_self" on public."user_demographics";

create policy "user_demographics_insert_self" on public."user_demographics" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "user_demographics_update_self" on public."user_demographics";

create policy "user_demographics_update_self" on public."user_demographics" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "user_demographics_delete_self" on public."user_demographics";

create policy "user_demographics_delete_self" on public."user_demographics" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "profile_ad_demographics_select_self" on public."profile_ad_demographics";

create policy "profile_ad_demographics_select_self" on public."profile_ad_demographics" for select to authenticated using (user_id = auth.uid());

drop policy if exists "profile_ad_demographics_insert_self" on public."profile_ad_demographics";

create policy "profile_ad_demographics_insert_self" on public."profile_ad_demographics" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "profile_ad_demographics_update_self" on public."profile_ad_demographics";

create policy "profile_ad_demographics_update_self" on public."profile_ad_demographics" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "profile_ad_demographics_delete_self" on public."profile_ad_demographics";

create policy "profile_ad_demographics_delete_self" on public."profile_ad_demographics" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "user_blocks_select_self" on public."user_blocks";

create policy "user_blocks_select_self" on public."user_blocks" for select to authenticated using (public.genos_is_profile_owner(blocker_profile_id));

drop policy if exists "user_blocks_insert_self" on public."user_blocks";

create policy "user_blocks_insert_self" on public."user_blocks" for insert to authenticated with check (public.genos_is_profile_owner(blocker_profile_id));

drop policy if exists "user_blocks_update_self" on public."user_blocks";

create policy "user_blocks_update_self" on public."user_blocks" for update to authenticated using (public.genos_is_profile_owner(blocker_profile_id)) with check (public.genos_is_profile_owner(blocker_profile_id));

drop policy if exists "user_blocks_delete_self" on public."user_blocks";

create policy "user_blocks_delete_self" on public."user_blocks" for delete to authenticated using (public.genos_is_profile_owner(blocker_profile_id));

drop policy if exists "reports_select_self" on public."reports";

create policy "reports_select_self" on public."reports" for select to authenticated using (reporter_user_id = auth.uid());

drop policy if exists "reports_insert_self" on public."reports";

create policy "reports_insert_self" on public."reports" for insert to authenticated with check (reporter_user_id = auth.uid());

drop policy if exists "reports_update_self" on public."reports";

create policy "reports_update_self" on public."reports" for update to authenticated using (reporter_user_id = auth.uid()) with check (reporter_user_id = auth.uid());

drop policy if exists "reports_delete_self" on public."reports";

create policy "reports_delete_self" on public."reports" for delete to authenticated using (reporter_user_id = auth.uid());

drop policy if exists "ad_campaigns_select_self" on public."ad_campaigns";

create policy "ad_campaigns_select_self" on public."ad_campaigns" for select to authenticated using (owner_user_id = auth.uid());

drop policy if exists "ad_campaigns_insert_self" on public."ad_campaigns";

create policy "ad_campaigns_insert_self" on public."ad_campaigns" for insert to authenticated with check (owner_user_id = auth.uid());

drop policy if exists "ad_campaigns_update_self" on public."ad_campaigns";

create policy "ad_campaigns_update_self" on public."ad_campaigns" for update to authenticated using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

drop policy if exists "ad_campaigns_delete_self" on public."ad_campaigns";

create policy "ad_campaigns_delete_self" on public."ad_campaigns" for delete to authenticated using (owner_user_id = auth.uid());

drop policy if exists "movie_box_boosts_select_self" on public."movie_box_boosts";

create policy "movie_box_boosts_select_self" on public."movie_box_boosts" for select to authenticated using (owner_user_id = auth.uid());

drop policy if exists "movie_box_boosts_insert_self" on public."movie_box_boosts";

create policy "movie_box_boosts_insert_self" on public."movie_box_boosts" for insert to authenticated with check (owner_user_id = auth.uid());

drop policy if exists "movie_box_boosts_update_self" on public."movie_box_boosts";

create policy "movie_box_boosts_update_self" on public."movie_box_boosts" for update to authenticated using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());

drop policy if exists "movie_box_boosts_delete_self" on public."movie_box_boosts";

create policy "movie_box_boosts_delete_self" on public."movie_box_boosts" for delete to authenticated using (owner_user_id = auth.uid());

drop policy if exists "genos_payment_orders_select_self" on public."genos_payment_orders";

create policy "genos_payment_orders_select_self" on public."genos_payment_orders" for select to authenticated using (user_id = auth.uid());

drop policy if exists "genos_payment_orders_insert_self" on public."genos_payment_orders";

create policy "genos_payment_orders_insert_self" on public."genos_payment_orders" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "genos_payment_orders_update_self" on public."genos_payment_orders";

create policy "genos_payment_orders_update_self" on public."genos_payment_orders" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "genos_payment_orders_delete_self" on public."genos_payment_orders";

create policy "genos_payment_orders_delete_self" on public."genos_payment_orders" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "anime_vote_payment_orders_select_self" on public."anime_vote_payment_orders";

create policy "anime_vote_payment_orders_select_self" on public."anime_vote_payment_orders" for select to authenticated using (user_id = auth.uid());

drop policy if exists "anime_vote_payment_orders_insert_self" on public."anime_vote_payment_orders";

create policy "anime_vote_payment_orders_insert_self" on public."anime_vote_payment_orders" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "anime_vote_payment_orders_update_self" on public."anime_vote_payment_orders";

create policy "anime_vote_payment_orders_update_self" on public."anime_vote_payment_orders" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "anime_vote_payment_orders_delete_self" on public."anime_vote_payment_orders";

create policy "anime_vote_payment_orders_delete_self" on public."anime_vote_payment_orders" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "monthly_anime_vote_ballots_select_self" on public."monthly_anime_vote_ballots";

create policy "monthly_anime_vote_ballots_select_self" on public."monthly_anime_vote_ballots" for select to authenticated using (user_id = auth.uid());

drop policy if exists "monthly_anime_vote_ballots_insert_self" on public."monthly_anime_vote_ballots";

create policy "monthly_anime_vote_ballots_insert_self" on public."monthly_anime_vote_ballots" for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "monthly_anime_vote_ballots_update_self" on public."monthly_anime_vote_ballots";

create policy "monthly_anime_vote_ballots_update_self" on public."monthly_anime_vote_ballots" for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "monthly_anime_vote_ballots_delete_self" on public."monthly_anime_vote_ballots";

create policy "monthly_anime_vote_ballots_delete_self" on public."monthly_anime_vote_ballots" for delete to authenticated using (user_id = auth.uid());

drop policy if exists "creator_clubs_read_active" on public."creator_clubs";

create policy "creator_clubs_read_active" on public."creator_clubs" for select to authenticated using (status = 'active' or owner_user_id = auth.uid());

drop policy if exists "creator_clubs_insert_owner" on public."creator_clubs";

create policy "creator_clubs_insert_owner" on public."creator_clubs" for insert to authenticated with check (owner_user_id = auth.uid() and public.genos_is_profile_owner(profile_id));

drop policy if exists "creator_clubs_update_owner" on public."creator_clubs";

create policy "creator_clubs_update_owner" on public."creator_clubs" for update to authenticated using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid() and public.genos_is_profile_owner(profile_id));

drop policy if exists "creator_clubs_delete_owner" on public."creator_clubs";

create policy "creator_clubs_delete_owner" on public."creator_clubs" for delete to authenticated using (owner_user_id = auth.uid());

drop policy if exists "ai_providers_read" on public."ai_providers";

create policy "ai_providers_read" on public."ai_providers" for select to authenticated using (true);

drop policy if exists "monthly_anime_vote_events_read" on public."monthly_anime_vote_events";

create policy "monthly_anime_vote_events_read" on public."monthly_anime_vote_events" for select to authenticated using (true);

drop policy if exists "anime_vote_paid_credit_wallets_read_self" on public."anime_vote_paid_credit_wallets";

create policy "anime_vote_paid_credit_wallets_read_self" on public."anime_vote_paid_credit_wallets" for select to authenticated using (user_id = auth.uid());

drop policy if exists "monthly_anime_vote_wallets_read_self" on public."monthly_anime_vote_wallets";

create policy "monthly_anime_vote_wallets_read_self" on public."monthly_anime_vote_wallets" for select to authenticated using (user_id = auth.uid());

drop policy if exists "genos_user_entitlements_read_self" on public."genos_user_entitlements";

create policy "genos_user_entitlements_read_self" on public."genos_user_entitlements" for select to authenticated using (user_id = auth.uid());

drop policy if exists "user_roles_read_self" on public."user_roles";

create policy "user_roles_read_self" on public."user_roles" for select to authenticated using (user_id = auth.uid());

drop policy if exists "anime_vote_payment_events_no_client_access" on public."anime_vote_payment_events";

create policy "anime_vote_payment_events_no_client_access" on public."anime_vote_payment_events" for select to authenticated using (false);

drop policy if exists "genos_payment_events_no_client_access" on public."genos_payment_events";

create policy "genos_payment_events_no_client_access" on public."genos_payment_events" for select to authenticated using (false);