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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ad_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          profile_id: number
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          profile_id: number
          unit_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          profile_id?: number
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_comments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_reactions: {
        Row: {
          liked: boolean
          saved: boolean
          unit_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          liked?: boolean
          saved?: boolean
          unit_id: string
          user_id: string
        }
        Update: {
          liked?: boolean
          saved?: boolean
          unit_id?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_gateway_state: {
        Row: {
          id: string
          message: string | null
          requires: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          message?: string | null
          requires?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          id?: string
          message?: string | null
          requires?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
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
      user_demographics: {
        Row: {
          ad_personalization_consent: boolean
          age: number
          country: string
          created_at: string
          gender: string
          user_id: string
        }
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
          rights_confirmed: boolean
          season_number: number | null
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          synopsis: string
          title: string
          views_count: number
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
          rights_confirmed?: boolean
          season_number?: number | null
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          synopsis?: string
          title: string
          views_count?: number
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
          rights_confirmed?: boolean
          season_number?: number | null
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          synopsis?: string
          title?: string
          views_count?: number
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
      ad_social_counts: { Args: { _unit_id: string }; Returns: Json }
      claim_video_job: { Args: { p_id: string }; Returns: boolean }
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
      record_content_view: { Args: { _content_id: number }; Returns: number }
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
