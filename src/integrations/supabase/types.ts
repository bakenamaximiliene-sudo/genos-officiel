export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ad_campaigns: {
        Row: {
          budget: number
          call_to_action: string
          clicks_count: number
          created_at: string
          creative_description: string
          currency: string
          destination_url: string
          estimated_impressions: number
          id: string
          impressions_count: number
          name: string
          owner_user_id: string
          payment_order_id: string | null
          price_per_1000: number
          status: string
          target_age_max: number | null
          target_age_min: number | null
          target_countries: string[]
          target_gender: string
          target_person_type: string | null
        }
        ComputedFields: never
        Insert: {
          budget: number
          call_to_action: string
          clicks_count?: number
          created_at?: string
          creative_description?: string
          currency: string
          destination_url: string
          estimated_impressions?: number
          id?: string
          impressions_count?: number
          name: string
          owner_user_id: string
          payment_order_id?: string | null
          price_per_1000: number
          status?: string
          target_age_max?: number | null
          target_age_min?: number | null
          target_countries?: string[]
          target_gender?: string
          target_person_type?: string | null
        }
        Update: {
          budget?: number
          call_to_action?: string
          clicks_count?: number
          created_at?: string
          creative_description?: string
          currency?: string
          destination_url?: string
          estimated_impressions?: number
          id?: string
          impressions_count?: number
          name?: string
          owner_user_id?: string
          payment_order_id?: string | null
          price_per_1000?: number
          status?: string
          target_age_max?: number | null
          target_age_min?: number | null
          target_countries?: string[]
          target_gender?: string
          target_person_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_campaigns_payment_order_fk"
            columns: ["payment_order_id"]
            isOneToOne: false
            referencedRelation: "genos_payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_providers: {
        Row: {
          capabilities: string[]
          id: string
          last_checked_at: string | null
          last_error: string | null
          name: string
          priority: number
          status: string
        }
        ComputedFields: never
        Insert: {
          capabilities?: string[]
          id: string
          last_checked_at?: string | null
          last_error?: string | null
          name: string
          priority?: number
          status?: string
        }
        Update: {
          capabilities?: string[]
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          name?: string
          priority?: number
          status?: string
        }
        Relationships: []
      }
      ai_quotas: {
        Row: {
          daily_limit: number
          day: string
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          daily_limit?: number
          day?: string
          used?: number
          user_id: string
        }
        Update: {
          daily_limit?: number
          day?: string
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      anime_vote_paid_credit_wallets: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      anime_vote_payment_events: {
        Row: {
          event_type: string
          id: string
          order_id: string | null
          payload: NonNullable<Json>
          provider_event_id: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          provider_event_id?: string | null
          received_at?: string
        }
        Update: {
          event_type?: string
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          provider_event_id?: string | null
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "anime_vote_payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "anime_vote_payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      anime_vote_payment_orders: {
        Row: {
          amount: number
          callback_secret_hash: string | null
          checkout_url: string | null
          country_code: string | null
          created_at: string
          currency: string
          fulfilled_at: string | null
          id: string
          merchant_order_id: string | null
          pack_votes: number
          provider: string
          provider_reference: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          callback_secret_hash?: string | null
          checkout_url?: string | null
          country_code?: string | null
          created_at?: string
          currency: string
          fulfilled_at?: string | null
          id?: string
          merchant_order_id?: string | null
          pack_votes: number
          provider?: string
          provider_reference?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          callback_secret_hash?: string | null
          checkout_url?: string | null
          country_code?: string | null
          created_at?: string
          currency?: string
          fulfilled_at?: string | null
          id?: string
          merchant_order_id?: string | null
          pack_votes?: number
          provider?: string
          provider_reference?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      characters: {
        Row: {
          created_at: string
          description: string
          id: string
          image_url: string | null
          name: string
          project_id: string
          user_id: string
          visual_prompt: string
          voice: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          name: string
          project_id: string
          user_id: string
          visual_prompt?: string
          voice?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          name?: string
          project_id?: string
          user_id?: string
          visual_prompt?: string
          voice?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "characters_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          body: string
          content_id: number
          created_at: string
          id: number
          profile_id: number
        }
        ComputedFields: never
        Insert: {
          body: string
          content_id: number
          created_at?: string
          id?: number
          profile_id: number
        }
        Update: {
          body?: string
          content_id?: number
          created_at?: string
          id?: number
          profile_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "comments_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_clubs: {
        Row: {
          activated_at: string | null
          created_at: string
          description: string
          id: number
          owner_user_id: string
          period_end: string | null
          profile_id: number
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          created_at?: string
          description?: string
          id?: number
          owner_user_id: string
          period_end?: string | null
          profile_id: number
          status?: string
          title: string
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          description?: string
          id?: number
          owner_user_id?: string
          period_end?: string | null
          profile_id?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_clubs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          content_id: number
          created_at: string
          duration_seconds: number | null
          id: number
          number: number
          playback_url: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content_id: number
          created_at?: string
          duration_seconds?: number | null
          id?: number
          number: number
          playback_url: string
          title: string
        }
        Update: {
          content_id?: number
          created_at?: string
          duration_seconds?: number | null
          id?: number
          number?: number
          playback_url?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "episodes_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          content_id: number
          created_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: number
          created_at?: string
          id?: number
          user_id: string
        }
        Update: {
          content_id?: number
          created_at?: string
          id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followed_profile_id: number
          follower_profile_id: number
          id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_profile_id: number
          follower_profile_id: number
          id?: number
        }
        Update: {
          created_at?: string
          followed_profile_id?: number
          follower_profile_id?: number
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "follows_followed_profile_id_fkey"
            columns: ["followed_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_profile_id_fkey"
            columns: ["follower_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      generations: {
        Row: {
          character_id: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          kind: string
          model: string | null
          output_url: string | null
          project_id: string | null
          prompt: string
          provider: string | null
          scene_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          character_id?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          kind: string
          model?: string | null
          output_url?: string | null
          project_id?: string | null
          prompt: string
          provider?: string | null
          scene_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          character_id?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          model?: string | null
          output_url?: string | null
          project_id?: string | null
          prompt?: string
          provider?: string | null
          scene_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "generations_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generations_scene_id_fkey"
            columns: ["scene_id"]
            isOneToOne: false
            referencedRelation: "scenes"
            referencedColumns: ["id"]
          },
        ]
      }
      genos_payment_events: {
        Row: {
          event_type: string
          id: string
          order_id: string
          payload: NonNullable<Json>
          provider_event_id: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: string
          order_id: string
          payload?: NonNullable<Json>
          provider_event_id: string
          received_at?: string
        }
        Update: {
          event_type?: string
          id?: string
          order_id?: string
          payload?: NonNullable<Json>
          provider_event_id?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "genos_payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "genos_payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      genos_payment_orders: {
        Row: {
          amount: number
          callback_secret_hash: string | null
          checkout_url: string | null
          country_code: string | null
          created_at: string
          currency: string
          fulfilled_at: string | null
          id: string
          merchant_order_id: string
          metadata: NonNullable<Json>
          product_ref: string | null
          product_type: string
          provider: string
          provider_reference: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          callback_secret_hash?: string | null
          checkout_url?: string | null
          country_code?: string | null
          created_at?: string
          currency: string
          fulfilled_at?: string | null
          id?: string
          merchant_order_id: string
          metadata?: NonNullable<Json>
          product_ref?: string | null
          product_type: string
          provider?: string
          provider_reference: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          callback_secret_hash?: string | null
          checkout_url?: string | null
          country_code?: string | null
          created_at?: string
          currency?: string
          fulfilled_at?: string | null
          id?: string
          merchant_order_id?: string
          metadata?: NonNullable<Json>
          product_ref?: string | null
          product_type?: string
          provider?: string
          provider_reference?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      genos_user_entitlements: {
        Row: {
          created_at: string
          ends_at: string
          entitlement_key: string
          id: string
          metadata: NonNullable<Json>
          source_order_id: string
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          entitlement_key: string
          id?: string
          metadata?: NonNullable<Json>
          source_order_id: string
          starts_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          entitlement_key?: string
          id?: string
          metadata?: NonNullable<Json>
          source_order_id?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "genos_user_entitlements_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "genos_payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      likes: {
        Row: {
          content_id: number
          created_at: string
          id: number
          profile_id: number
        }
        ComputedFields: never
        Insert: {
          content_id: number
          created_at?: string
          id?: number
          profile_id: number
        }
        Update: {
          content_id?: number
          created_at?: string
          id?: number
          profile_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "likes_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_anime_vote_ballots: {
        Row: {
          created_at: string
          event_id: string
          id: string
          option_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          option_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          option_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_anime_vote_ballots_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "monthly_anime_vote_events"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_anime_vote_events: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          left_image_url: string | null
          left_name: string
          left_tagline: string | null
          month_key: string
          results_at: string
          right_image_url: string | null
          right_name: string
          right_tagline: string | null
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          left_image_url?: string | null
          left_name: string
          left_tagline?: string | null
          month_key: string
          results_at: string
          right_image_url?: string | null
          right_name: string
          right_tagline?: string | null
          starts_at: string
          title: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          left_image_url?: string | null
          left_name?: string
          left_tagline?: string | null
          month_key?: string
          results_at?: string
          right_image_url?: string | null
          right_name?: string
          right_tagline?: string | null
          starts_at?: string
          title?: string
        }
        Relationships: []
      }
      monthly_anime_vote_wallets: {
        Row: {
          free_votes_used: number
          month_key: string
          paid_votes_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          free_votes_used?: number
          month_key: string
          paid_votes_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          free_votes_used?: number
          month_key?: string
          paid_votes_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      movie_box_boosts: {
        Row: {
          amount: number
          content_id: number
          created_at: string
          currency: string
          duration_days: number
          ends_at: string | null
          episode_id: number | null
          id: string
          owner_user_id: string
          payment_order_id: string | null
          starts_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          content_id: number
          created_at?: string
          currency?: string
          duration_days: number
          ends_at?: string | null
          episode_id?: number | null
          id?: string
          owner_user_id: string
          payment_order_id?: string | null
          starts_at?: string | null
          status?: string
        }
        Update: {
          amount?: number
          content_id?: number
          created_at?: string
          currency?: string
          duration_days?: number
          ends_at?: string | null
          episode_id?: number | null
          id?: string
          owner_user_id?: string
          payment_order_id?: string | null
          starts_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "movie_box_boosts_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movie_box_boosts_payment_order_fk"
            columns: ["payment_order_id"]
            isOneToOne: false
            referencedRelation: "genos_payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_profile_id: number | null
          content_id: number | null
          created_at: string
          id: number
          read_at: string | null
          recipient_profile_id: number
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_profile_id?: number | null
          content_id?: number | null
          created_at?: string
          id?: number
          read_at?: string | null
          recipient_profile_id: number
          type: string
        }
        Update: {
          actor_profile_id?: number | null
          content_id?: number | null
          created_at?: string
          id?: number
          read_at?: string | null
          recipient_profile_id?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_profile_id_fkey"
            columns: ["recipient_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_ad_demographics: {
        Row: {
          age: number | null
          consented_at: string
          country: string | null
          gender: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          consented_at?: string
          country?: string | null
          gender?: string | null
          user_id: string
        }
        Update: {
          age?: number | null
          consented_at?: string
          country?: string | null
          gender?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: number
          is_official: boolean
          is_verified: boolean
          legacy_email: string | null
          legacy_user_id: string | null
          previous_username: string | null
          status: Database["public"]["Enums"]["profile_status"]
          updated_at: string
          user_id: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          id?: number
          is_official?: boolean
          is_verified?: boolean
          legacy_email?: string | null
          legacy_user_id?: string | null
          previous_username?: string | null
          status?: Database["public"]["Enums"]["profile_status"]
          updated_at?: string
          user_id?: string | null
          username: string
        }
        Update: {
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: number
          is_official?: boolean
          is_verified?: boolean
          legacy_email?: string | null
          legacy_user_id?: string | null
          previous_username?: string | null
          status?: Database["public"]["Enums"]["profile_status"]
          updated_at?: string
          user_id?: string | null
          username?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          brief: string
          cover_url: string | null
          created_at: string
          episode_number: number
          episodes_count: number
          final_video_url: string | null
          genres: string[]
          id: string
          intro_audio_url: string | null
          intro_lyrics: string
          intro_video_url: string | null
          kind: string
          montage_order: string[]
          music_description: string
          music_style: string
          outro_audio_url: string | null
          outro_lyrics: string
          outro_video_url: string | null
          pipeline_stage: string
          publication_title: string | null
          status: string
          steps_saved: boolean
          style: string | null
          subgenre: string | null
          synopsis: string
          target_duration: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brief?: string
          cover_url?: string | null
          created_at?: string
          episode_number?: number
          episodes_count?: number
          final_video_url?: string | null
          genres?: string[]
          id?: string
          intro_audio_url?: string | null
          intro_lyrics?: string
          intro_video_url?: string | null
          kind: string
          montage_order?: string[]
          music_description?: string
          music_style?: string
          outro_audio_url?: string | null
          outro_lyrics?: string
          outro_video_url?: string | null
          pipeline_stage?: string
          publication_title?: string | null
          status?: string
          steps_saved?: boolean
          style?: string | null
          subgenre?: string | null
          synopsis?: string
          target_duration?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          brief?: string
          cover_url?: string | null
          created_at?: string
          episode_number?: number
          episodes_count?: number
          final_video_url?: string | null
          genres?: string[]
          id?: string
          intro_audio_url?: string | null
          intro_lyrics?: string
          intro_video_url?: string | null
          kind?: string
          montage_order?: string[]
          music_description?: string
          music_style?: string
          outro_audio_url?: string | null
          outro_lyrics?: string
          outro_video_url?: string | null
          pipeline_stage?: string
          publication_title?: string | null
          status?: string
          steps_saved?: boolean
          style?: string | null
          subgenre?: string | null
          synopsis?: string
          target_duration?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      published_contents: {
        Row: {
          body: string | null
          content_type: string
          created_at: string
          creator_profile_id: number
          duration_seconds: number | null
          genre: string | null
          id: number
          image_url: string | null
          playback_url: string | null
          poster_path: string | null
          project_id: string | null
          published_at: string | null
          views_count: number
          rights_confirmed: boolean
          season_number: number | null
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          synopsis: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          content_type: string
          created_at?: string
          creator_profile_id: number
          duration_seconds?: number | null
          genre?: string | null
          id?: number
          image_url?: string | null
          playback_url?: string | null
          poster_path?: string | null
          project_id?: string | null
          published_at?: string | null
          views_count?: number
          rights_confirmed?: boolean
          season_number?: number | null
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          synopsis?: string
          title: string
        }
        Update: {
          body?: string | null
          content_type?: string
          created_at?: string
          creator_profile_id?: number
          duration_seconds?: number | null
          genre?: string | null
          id?: number
          image_url?: string | null
          playback_url?: string | null
          poster_path?: string | null
          project_id?: string | null
          published_at?: string | null
          views_count?: number
          rights_confirmed?: boolean
          season_number?: number | null
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          synopsis?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "published_contents_creator_profile_id_fkey"
            columns: ["creator_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendation_events: {
        Row: {
          completion_ratio: number
          content_id: number
          created_at: string
          event_type: string
          id: number
          surface: string
          user_id: string
          watch_seconds: number
        }
        ComputedFields: never
        Insert: {
          completion_ratio?: number
          content_id: number
          created_at?: string
          event_type: string
          id?: never
          surface: string
          user_id: string
          watch_seconds?: number
        }
        Update: {
          completion_ratio?: number
          content_id?: number
          created_at?: string
          event_type?: string
          id?: never
          surface?: string
          user_id?: string
          watch_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "recommendation_events_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: number
          reason: string
          reporter_user_id: string
          target_content_id: number | null
          target_profile_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          reason: string
          reporter_user_id: string
          target_content_id?: number | null
          target_profile_id?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          reason?: string
          reporter_user_id?: string
          target_content_id?: number | null
          target_profile_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_target_content_id_fkey"
            columns: ["target_content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_profile_id_fkey"
            columns: ["target_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scenes: {
        Row: {
          created_at: string
          description: string
          dialogue: string
          episode: number
          id: string
          image_url: string | null
          position: number
          project_id: string
          title: string
          user_id: string
          video_url: string | null
          visual_prompt: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          dialogue?: string
          episode?: number
          id?: string
          image_url?: string | null
          position?: number
          project_id: string
          title?: string
          user_id: string
          video_url?: string | null
          visual_prompt?: string
        }
        Update: {
          created_at?: string
          description?: string
          dialogue?: string
          episode?: number
          id?: string
          image_url?: string | null
          position?: number
          project_id?: string
          title?: string
          user_id?: string
          video_url?: string | null
          visual_prompt?: string
        }
        Relationships: [
          {
            foreignKeyName: "scenes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_profile_id: number
          blocker_profile_id: number
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          blocked_profile_id: number
          blocker_profile_id: number
          created_at?: string
          id?: number
        }
        Update: {
          blocked_profile_id?: number
          blocker_profile_id?: number
          created_at?: string
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_profile_id_fkey"
            columns: ["blocked_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_profile_id_fkey"
            columns: ["blocker_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_demographics: {
        Row: {
          ad_personalization_consent: boolean
          age: number
          country: string
          created_at: string
          gender: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ad_personalization_consent?: boolean
          age: number
          country: string
          created_at?: string
          gender: string
          user_id: string
        }
        Update: {
          ad_personalization_consent?: boolean
          age?: number
          country?: string
          created_at?: string
          gender?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_jobs: {
        Row: {
          aspect_ratio: string
          created_at: string
          duration: number
          episode_number: number
          error: string | null
          gateway_id: string | null
          id: string
          model: string
          output_url: string | null
          progress: number
          project_id: string | null
          prompt: string
          purpose: string
          run_id: string | null
          scene_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aspect_ratio?: string
          created_at?: string
          duration?: number
          episode_number?: number
          error?: string | null
          gateway_id?: string | null
          id?: string
          model?: string
          output_url?: string | null
          progress?: number
          project_id?: string | null
          prompt: string
          purpose?: string
          run_id?: string | null
          scene_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          aspect_ratio?: string
          created_at?: string
          duration?: number
          episode_number?: number
          error?: string | null
          gateway_id?: string | null
          id?: string
          model?: string
          output_url?: string | null
          progress?: number
          project_id?: string | null
          prompt?: string
          purpose?: string
          run_id?: string | null
          scene_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_jobs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_jobs_scene_id_fkey"
            columns: ["scene_id"]
            isOneToOne: false
            referencedRelation: "scenes"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_history: {
        Row: {
          content_id: number
          duration_seconds: number | null
          episode_id: number | null
          id: number
          position_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: number
          duration_seconds?: number | null
          episode_id?: number | null
          id?: number
          position_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          content_id?: number
          duration_seconds?: number | null
          episode_id?: number | null
          id?: number
          position_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watch_history_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "published_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_history_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_set_monthly_anime_vote: {
        Args: {
          p_ends_at: string
          p_left_image_url: string
          p_left_name: string
          p_left_tagline: string
          p_month_key: string
          p_results_at: string
          p_right_image_url: string
          p_right_name: string
          p_right_tagline: string
          p_starts_at: string
        }
        Returns: string
      }
      cast_monthly_anime_vote: { Args: { p_option_key: string }; Returns: Json }
      cast_monthly_anime_votes: {
        Args: { p_option_key: string; p_vote_count: number }
        Returns: Json
      }
      claim_video_job: { Args: { p_id: string }; Returns: boolean }
      fulfill_anime_vote_payment: {
        Args: {
          p_amount: number
          p_currency: string
          p_event_type: string
          p_order_id: string
          p_payload?: Json
          p_provider_event_id: string
          p_provider_reference: string
        }
        Returns: Json
      }
      fulfill_genos_payment: {
        Args: {
          p_amount: number
          p_currency: string
          p_event_type: string
          p_merchant_order_id: string
          p_order_id: string
          p_payload: Json
          p_provider_event_id: string
        }
        Returns: Json
      }
      get_current_anime_vote: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_club_status: { Args: Record<PropertyKey, never>; Returns: Json }
      get_personalized_contents: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_surface?: string
          p_type?: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      home_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      is_blocked_between: { Args: { a: number; b: number }; Returns: boolean }
      list_contents: {
        Args: {
          p_creator?: number
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
          p_type?: string
        }
        Returns: Json
      }
      my_profile_id: { Args: Record<PropertyKey, never>; Returns: number }
      public_profile: { Args: { p_username: string }; Returns: Json }
      record_content_view: {
        Args: { _content_id: number }
        Returns: number
      }
      record_recommendation_event: {
        Args: {
          p_completion_ratio?: number
          p_content_id: number
          p_event_type: string
          p_surface: string
          p_watch_seconds?: number
        }
        Returns: undefined
      }
      request_club_activation: {
        Args: { p_description: string; p_title: string }
        Returns: Json
      }
      request_club_renewal: { Args: Record<PropertyKey, never>; Returns: Json }
      reserve_ai_quota: { Args: { p_user: string }; Returns: boolean }
      search_profiles: {
        Args: { page?: number; page_size?: number; q: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      content_status: "draft" | "processing" | "published" | "rejected"
      profile_status: "active" | "suspended" | "deleted"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      content_status: ["draft", "processing", "published", "rejected"],
      profile_status: ["active", "suspended", "deleted"],
    },
  },
} as const
