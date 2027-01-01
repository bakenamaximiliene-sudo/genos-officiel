alter table public."comments" alter column "profile_id" type bigint using "profile_id"::bigint;
alter table public."movie_box_boosts" alter column "content_id" type bigint using "content_id"::bigint;
alter table public."notifications" alter column "recipient_profile_id" type bigint using "recipient_profile_id"::bigint;
alter table public."published_contents" alter column "creator_profile_id" type bigint using "creator_profile_id"::bigint;
alter table public."recommendation_events" alter column "content_id" type bigint using "content_id"::bigint;
alter table public."watch_history" alter column "content_id" type bigint using "content_id"::bigint;
alter table public."watch_history" alter column "episode_id" type bigint using "episode_id"::bigint;