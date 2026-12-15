// Generated from the linked production public schema with Supabase CLI. Do not edit table shapes by hand.
// Refresh with: pnpm exec supabase gen types typescript --remote --schema public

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
      buildx_announcements: {
        Row: {
          announcement_type: string | null
          content: string
          created_at: string
          department_id: string | null
          expires_at: string | null
          id: string
          published_at: string | null
          published_by: string | null
          status: string
          title: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          announcement_type?: string | null
          content: string
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          id?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          title: string
          visibility?: string
        }
        Update: {
          announcement_type?: string | null
          content?: string
          created_at?: string
          department_id?: string | null
          expires_at?: string | null
          id?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_announcements_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_announcements_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_table: string | null
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_table?: string | null
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_table?: string | null
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "buildx_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_background_jobs: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          id: string
          job_type: string
          last_error: string | null
          payload: NonNullable<Json>
          scheduled_at: string
          started_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          job_type: string
          last_error?: string | null
          payload?: NonNullable<Json>
          scheduled_at?: string
          started_at?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          id?: string
          job_type?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          scheduled_at?: string
          started_at?: string | null
          status?: string
        }
        Relationships: []
      }
      buildx_certificate_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          template_asset_id: string | null
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          template_asset_id?: string | null
          template_name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          template_asset_id?: string | null
          template_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_certificate_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_certificates: {
        Row: {
          certificate_asset_id: string | null
          certificate_number: string
          certificate_title: string
          certificate_url: string | null
          created_at: string
          description: string | null
          id: string
          issued_at: string
          issued_by: string | null
          issuing_organization: string | null
          related_event_id: string | null
          related_project_id: string | null
          revocation_reason: string | null
          revoked_at: string | null
          status: string
          student_id: string
          verification_code: string
        }
        ComputedFields: never
        Insert: {
          certificate_asset_id?: string | null
          certificate_number: string
          certificate_title: string
          certificate_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          issuing_organization?: string | null
          related_event_id?: string | null
          related_project_id?: string | null
          revocation_reason?: string | null
          revoked_at?: string | null
          status?: string
          student_id: string
          verification_code?: string
        }
        Update: {
          certificate_asset_id?: string | null
          certificate_number?: string
          certificate_title?: string
          certificate_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          issuing_organization?: string | null
          related_event_id?: string | null
          related_project_id?: string | null
          revocation_reason?: string | null
          revoked_at?: string | null
          status?: string
          student_id?: string
          verification_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_certificates_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_certificates_related_event_id_fkey"
            columns: ["related_event_id"]
            isOneToOne: false
            referencedRelation: "buildx_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_certificates_related_project_id_fkey"
            columns: ["related_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_media_asset_fk"
            columns: ["certificate_asset_id"]
            isOneToOne: false
            referencedRelation: "buildx_media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_event_attendance: {
        Row: {
          attendance_status: string
          attendance_time: string | null
          event_id: string
          id: string
          marked_by: string | null
          student_id: string
          verification_reference: string | null
        }
        ComputedFields: never
        Insert: {
          attendance_status?: string
          attendance_time?: string | null
          event_id: string
          id?: string
          marked_by?: string | null
          student_id: string
          verification_reference?: string | null
        }
        Update: {
          attendance_status?: string
          attendance_time?: string | null
          event_id?: string
          id?: string
          marked_by?: string | null
          student_id?: string
          verification_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "buildx_event_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "buildx_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_event_attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_event_attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_event_feedback: {
        Row: {
          created_at: string
          event_id: string
          feedback: string | null
          id: string
          rating: number
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          feedback?: string | null
          id?: string
          rating: number
          student_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          feedback?: string | null
          id?: string
          rating?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_event_feedback_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "buildx_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_event_feedback_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_event_registrations: {
        Row: {
          cancelled_at: string | null
          event_id: string
          id: string
          registered_at: string
          registration_status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          event_id: string
          id?: string
          registered_at?: string
          registration_status?: string
          student_id: string
        }
        Update: {
          cancelled_at?: string | null
          event_id?: string
          id?: string
          registered_at?: string
          registration_status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "buildx_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_event_registrations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_events: {
        Row: {
          cover_image_path: string | null
          cover_media_asset_id: string | null
          created_at: string
          created_by: string
          department_id: string | null
          description: string | null
          ends_at: string
          event_category: string | null
          event_type: string | null
          id: string
          max_participants: number | null
          meeting_url: string | null
          organizer_id: string | null
          registration_ends_at: string | null
          registration_starts_at: string | null
          slug: string | null
          starts_at: string
          status: string
          title: string
          updated_at: string
          venue: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          cover_image_path?: string | null
          cover_media_asset_id?: string | null
          created_at?: string
          created_by: string
          department_id?: string | null
          description?: string | null
          ends_at: string
          event_category?: string | null
          event_type?: string | null
          id?: string
          max_participants?: number | null
          meeting_url?: string | null
          organizer_id?: string | null
          registration_ends_at?: string | null
          registration_starts_at?: string | null
          slug?: string | null
          starts_at: string
          status?: string
          title: string
          updated_at?: string
          venue?: string | null
          visibility?: string
        }
        Update: {
          cover_image_path?: string | null
          cover_media_asset_id?: string | null
          created_at?: string
          created_by?: string
          department_id?: string | null
          description?: string | null
          ends_at?: string
          event_category?: string | null
          event_type?: string | null
          id?: string
          max_participants?: number | null
          meeting_url?: string | null
          organizer_id?: string | null
          registration_ends_at?: string | null
          registration_starts_at?: string | null
          slug?: string | null
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
          venue?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_events_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_events_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_cover_media_asset_fk"
            columns: ["cover_media_asset_id"]
            isOneToOne: false
            referencedRelation: "buildx_media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_media_access_logs: {
        Row: {
          accessed_by: string | null
          action: string
          asset_id: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          accessed_by?: string | null
          action: string
          asset_id: string
          created_at?: string
          id?: string
        }
        Update: {
          accessed_by?: string | null
          action?: string
          asset_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_media_access_logs_accessed_by_fkey"
            columns: ["accessed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_media_access_logs_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "buildx_media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_media_assets: {
        Row: {
          asset_type: string
          cloudflare_account_reference: string | null
          created_at: string
          file_size_bytes: number | null
          id: string
          image_delivery_url: string | null
          image_variant: string | null
          metadata: NonNullable<Json>
          mime_type: string | null
          object_key: string | null
          original_filename: string | null
          owner_id: string | null
          processing_status: string
          provider: string
          provider_asset_id: string | null
          related_record_id: string | null
          related_table: string | null
          storage_bucket: string | null
          storage_reservation_id: string | null
          stream_dash_url: string | null
          stream_hls_url: string | null
          stream_thumbnail_url: string | null
          stream_uid: string | null
          updated_at: string
          video_duration_seconds: number | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          asset_type: string
          cloudflare_account_reference?: string | null
          created_at?: string
          file_size_bytes?: number | null
          id?: string
          image_delivery_url?: string | null
          image_variant?: string | null
          metadata?: NonNullable<Json>
          mime_type?: string | null
          object_key?: string | null
          original_filename?: string | null
          owner_id?: string | null
          processing_status?: string
          provider: string
          provider_asset_id?: string | null
          related_record_id?: string | null
          related_table?: string | null
          storage_bucket?: string | null
          storage_reservation_id?: string | null
          stream_dash_url?: string | null
          stream_hls_url?: string | null
          stream_thumbnail_url?: string | null
          stream_uid?: string | null
          updated_at?: string
          video_duration_seconds?: number | null
          visibility?: string
        }
        Update: {
          asset_type?: string
          cloudflare_account_reference?: string | null
          created_at?: string
          file_size_bytes?: number | null
          id?: string
          image_delivery_url?: string | null
          image_variant?: string | null
          metadata?: NonNullable<Json>
          mime_type?: string | null
          object_key?: string | null
          original_filename?: string | null
          owner_id?: string | null
          processing_status?: string
          provider?: string
          provider_asset_id?: string | null
          related_record_id?: string | null
          related_table?: string | null
          storage_bucket?: string | null
          storage_reservation_id?: string | null
          stream_dash_url?: string | null
          stream_hls_url?: string | null
          stream_thumbnail_url?: string | null
          stream_uid?: string | null
          updated_at?: string
          video_duration_seconds?: number | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_media_assets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_media_upload_reservations: {
        Row: {
          asset_id: string | null
          created_at: string | null
          expires_at: string | null
          file_size_bytes: number
          id: string
          object_key: string | null
          owner_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          created_at?: string | null
          expires_at?: string | null
          file_size_bytes: number
          id?: string
          object_key?: string | null
          owner_id: string
          status?: string
        }
        Update: {
          asset_id?: string | null
          created_at?: string | null
          expires_at?: string | null
          file_size_bytes?: number
          id?: string
          object_key?: string | null
          owner_id?: string
          status?: string
        }
        Relationships: []
      }
      buildx_notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string | null
          notification_type: string
          read_at: string | null
          recipient_id: string
          related_record_id: string | null
          related_table: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          notification_type: string
          read_at?: string | null
          recipient_id: string
          related_record_id?: string | null
          related_table?: string | null
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          notification_type?: string
          read_at?: string | null
          recipient_id?: string
          related_record_id?: string | null
          related_table?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_organization_invitations: {
        Row: {
          created_at: string
          id: string
          invited_by: string
          invited_student_id: string
          organization_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by: string
          invited_student_id: string
          organization_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string
          invited_student_id?: string
          organization_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_organization_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_organization_invitations_invited_student_id_fkey"
            columns: ["invited_student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "buildx_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_organization_members: {
        Row: {
          created_at: string
          id: string
          joined_at: string | null
          membership_status: string
          organization_id: string
          position: string | null
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          joined_at?: string | null
          membership_status?: string
          organization_id: string
          position?: string | null
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          joined_at?: string | null
          membership_status?: string
          organization_id?: string
          position?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "buildx_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_organization_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_organizations: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          logo_asset_id: string | null
          name: string
          organization_type: string
          slug: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          logo_asset_id?: string | null
          name: string
          organization_type?: string
          slug?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          logo_asset_id?: string | null
          name?: string
          organization_type?: string
          slug?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_platform_settings: {
        Row: {
          description: string | null
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          setting_key: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "buildx_platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_storage_quota: {
        Row: {
          id: number
          max_bytes: number
          reserved_bytes: number
          updated_at: string | null
          used_bytes: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          max_bytes?: number
          reserved_bytes?: number
          updated_at?: string | null
          used_bytes?: number
        }
        Update: {
          id?: number
          max_bytes?: number
          reserved_bytes?: number
          updated_at?: string | null
          used_bytes?: number
        }
        Relationships: []
      }
      buildx_support_messages: {
        Row: {
          attachment_asset_id: string | null
          created_at: string
          id: string
          message: string
          sender_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_asset_id?: string | null
          created_at?: string
          id?: string
          message: string
          sender_id: string
          ticket_id: string
        }
        Update: {
          attachment_asset_id?: string | null
          created_at?: string
          id?: string
          message?: string
          sender_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_support_messages_attachment_asset_id_fkey"
            columns: ["attachment_asset_id"]
            isOneToOne: false
            referencedRelation: "buildx_media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_support_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "buildx_support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_support_tickets: {
        Row: {
          assigned_to: string | null
          category: string | null
          created_at: string
          description: string
          id: string
          priority: string
          status: string
          subject: string
          submitted_by: string
          ticket_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category?: string | null
          created_at?: string
          description: string
          id?: string
          priority?: string
          status?: string
          subject: string
          submitted_by: string
          ticket_number: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string | null
          created_at?: string
          description?: string
          id?: string
          priority?: string
          status?: string
          subject?: string
          submitted_by?: string
          ticket_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_support_tickets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_support_tickets_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_team_invitations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          invitation_status: string
          invited_by: string
          invited_student_id: string
          message: string | null
          responded_at: string | null
          team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          invitation_status?: string
          invited_by: string
          invited_student_id: string
          message?: string | null
          responded_at?: string | null
          team_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          invitation_status?: string
          invited_by?: string
          invited_student_id?: string
          message?: string | null
          responded_at?: string | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_team_invitations_invited_student_id_fkey"
            columns: ["invited_student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_team_invitations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "buildx_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_team_members: {
        Row: {
          id: string
          joined_at: string | null
          membership_status: string
          position: string
          student_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string | null
          membership_status?: string
          position?: string
          student_id: string
          team_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          membership_status?: string
          position?: string
          student_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_team_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "buildx_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_teams: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          project_id: string | null
          status: string
          team_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          project_id?: string | null
          status?: string
          team_type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          project_id?: string | null
          status?: string
          team_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buildx_teams_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buildx_teams_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      buildx_webhook_events: {
        Row: {
          attempts: number
          event_type: string
          external_event_id: string | null
          id: string
          last_error: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          processing_status: string
          provider: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          event_type: string
          external_event_id?: string | null
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_status?: string
          provider: string
          received_at?: string
        }
        Update: {
          attempts?: number
          event_type?: string
          external_event_id?: string | null
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_status?: string
          provider?: string
          received_at?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          created_at: string
          department_code: string
          department_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department_code: string
          department_name: string
          id?: string
        }
        Update: {
          created_at?: string
          department_code?: string
          department_name?: string
          id?: string
        }
        Relationships: []
      }
      education_details: {
        Row: {
          created_at: string
          degree: string | null
          expected_graduation_year: number | null
          id: string
          program: string | null
          semester: string | null
          start_year: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          degree?: string | null
          expected_graduation_year?: number | null
          id?: string
          program?: string | null
          semester?: string | null
          start_year?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          degree?: string | null
          expected_graduation_year?: number | null
          id?: string
          program?: string | null
          semester?: string | null
          start_year?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "education_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          attempts: number
          bcc_emails: string[]
          cc_emails: string[]
          created_at: string
          created_by: string | null
          html_body: string | null
          id: string
          last_error: string | null
          payload: NonNullable<Json>
          reply_to: string | null
          scheduled_at: string
          sender_identity_id: string
          sent_at: string | null
          status: string
          subject: string
          template_id: string | null
          text_body: string | null
          thread_id: string | null
          to_email: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          bcc_emails?: string[]
          cc_emails?: string[]
          created_at?: string
          created_by?: string | null
          html_body?: string | null
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          reply_to?: string | null
          scheduled_at?: string
          sender_identity_id: string
          sent_at?: string | null
          status?: string
          subject: string
          template_id?: string | null
          text_body?: string | null
          thread_id?: string | null
          to_email: string
        }
        Update: {
          attempts?: number
          bcc_emails?: string[]
          cc_emails?: string[]
          created_at?: string
          created_by?: string | null
          html_body?: string | null
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          reply_to?: string | null
          scheduled_at?: string
          sender_identity_id?: string
          sent_at?: string | null
          status?: string
          subject?: string
          template_id?: string | null
          text_body?: string | null
          thread_id?: string | null
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_sender_identity_id_fkey"
            columns: ["sender_identity_id"]
            isOneToOne: false
            referencedRelation: "email_sender_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "email_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "email_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sender_identities: {
        Row: {
          created_at: string
          display_name: string
          email_address: string
          id: string
          is_enabled: boolean
          is_system: boolean
          owner_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          email_address: string
          id?: string
          is_enabled?: boolean
          is_system?: boolean
          owner_user_id?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string
          email_address?: string
          id?: string
          is_enabled?: boolean
          is_system?: boolean
          owner_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_sender_identities_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          html_template: string | null
          id: string
          is_active: boolean
          subject_template: string
          template_key: string
          text_template: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          html_template?: string | null
          id?: string
          is_active?: boolean
          subject_template: string
          template_key: string
          text_template?: string | null
          updated_at?: string
        }
        Update: {
          html_template?: string | null
          id?: string
          is_active?: boolean
          subject_template?: string
          template_key?: string
          text_template?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      email_threads: {
        Row: {
          created_at: string
          external_thread_id: string | null
          id: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_thread_id?: string | null
          id?: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          external_thread_id?: string | null
          id?: string
          subject?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_media_asset_id: string | null
          avatar_path: string | null
          bio: string | null
          created_at: string
          full_name: string | null
          headline: string | null
          id: string
          phone_number: string | null
          roll_number: string | null
          student_registry_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_media_asset_id?: string | null
          avatar_path?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string | null
          headline?: string | null
          id: string
          phone_number?: string | null
          roll_number?: string | null
          student_registry_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_media_asset_id?: string | null
          avatar_path?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string | null
          headline?: string | null
          id?: string
          phone_number?: string | null
          roll_number?: string | null
          student_registry_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_avatar_media_asset_fk"
            columns: ["avatar_media_asset_id"]
            isOneToOne: false
            referencedRelation: "buildx_media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_student_registry_id_fkey"
            columns: ["student_registry_id"]
            isOneToOne: true
            referencedRelation: "student_registry"
            referencedColumns: ["id"]
          },
        ]
      }
      project_change_requests: {
        Row: {
          id: string
          project_id: string
          request_details: string
          requested_at: string
          requested_by: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          project_id: string
          request_details: string
          requested_at?: string
          requested_by: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          id?: string
          project_id?: string
          request_details?: string
          requested_at?: string
          requested_by?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_change_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_change_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_change_responses: {
        Row: {
          attachment_paths: string[]
          id: string
          request_id: string
          response_text: string
          submitted_at: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          attachment_paths?: string[]
          id?: string
          request_id: string
          response_text: string
          submitted_at?: string
          submitted_by: string
        }
        Update: {
          attachment_paths?: string[]
          id?: string
          request_id?: string
          response_text?: string
          submitted_at?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_change_responses_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "project_change_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_change_responses_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          id: string
          joined_at: string
          member_role: string
          project_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          member_role?: string
          project_id: string
          student_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          member_role?: string
          project_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_review_events: {
        Row: {
          action: string
          comments: string | null
          created_at: string
          id: string
          new_status: string | null
          previous_status: string | null
          project_id: string
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          comments?: string | null
          created_at?: string
          id?: string
          new_status?: string | null
          previous_status?: string | null
          project_id: string
          reviewer_id: string
        }
        Update: {
          action?: string
          comments?: string | null
          created_at?: string
          id?: string
          new_status?: string | null
          previous_status?: string | null
          project_id?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_review_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_review_events_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          category: string | null
          cover_image_path: string | null
          cover_media_asset_id: string | null
          demo_url: string | null
          description: string
          github_url: string | null
          id: string
          published_at: string | null
          review_notes: string | null
          reviewed_by: string | null
          status: string
          submission_type: string
          submitted_at: string
          submitted_by: string
          technologies: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          cover_image_path?: string | null
          cover_media_asset_id?: string | null
          demo_url?: string | null
          description: string
          github_url?: string | null
          id?: string
          published_at?: string | null
          review_notes?: string | null
          reviewed_by?: string | null
          status?: string
          submission_type: string
          submitted_at?: string
          submitted_by: string
          technologies?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          cover_image_path?: string | null
          cover_media_asset_id?: string | null
          demo_url?: string | null
          description?: string
          github_url?: string | null
          id?: string
          published_at?: string | null
          review_notes?: string | null
          reviewed_by?: string | null
          status?: string
          submission_type?: string
          submitted_at?: string
          submitted_by?: string
          technologies?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_cover_media_asset_fk"
            columns: ["cover_media_asset_id"]
            isOneToOne: false
            referencedRelation: "buildx_media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_achievements: {
        Row: {
          achieved_on: string | null
          created_at: string
          description: string | null
          evidence_url: string | null
          id: string
          issuing_organization: string | null
          student_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          achieved_on?: string | null
          created_at?: string
          description?: string | null
          evidence_url?: string | null
          id?: string
          issuing_organization?: string | null
          student_id: string
          title: string
        }
        Update: {
          achieved_on?: string | null
          created_at?: string
          description?: string | null
          evidence_url?: string | null
          id?: string
          issuing_organization?: string | null
          student_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_achievements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_certifications: {
        Row: {
          certificate_name: string
          certificate_url: string | null
          created_at: string
          expiry_date: string | null
          id: string
          issue_date: string | null
          issuing_organization: string | null
          student_id: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          certificate_name: string
          certificate_url?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          issue_date?: string | null
          issuing_organization?: string | null
          student_id: string
          verification_status?: string
        }
        Update: {
          certificate_name?: string
          certificate_url?: string | null
          created_at?: string
          expiry_date?: string | null
          id?: string
          issue_date?: string | null
          issuing_organization?: string | null
          student_id?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_certifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_interests: {
        Row: {
          created_at: string
          id: string
          interest_name: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          interest_name: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          interest_name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_interests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_professional_links: {
        Row: {
          created_at: string
          id: string
          platform: string
          student_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform: string
          student_id: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          student_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_professional_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profile_settings: {
        Row: {
          show_email: boolean
          show_phone: boolean
          student_id: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          show_email?: boolean
          show_phone?: boolean
          student_id: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          show_email?: boolean
          show_phone?: boolean
          student_id?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_profile_settings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_registry: {
        Row: {
          academic_year: string | null
          college_email: string
          created_at: string
          department_id: string | null
          id: string
          is_active: boolean
          roll_number: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          college_email: string
          created_at?: string
          department_id?: string | null
          id?: string
          is_active?: boolean
          roll_number: string
        }
        Update: {
          academic_year?: string | null
          college_email?: string
          created_at?: string
          department_id?: string | null
          id?: string
          is_active?: boolean
          roll_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_registry_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      student_skills: {
        Row: {
          created_at: string
          id: string
          proficiency: string | null
          skill_name: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          proficiency?: string | null
          skill_name: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          proficiency?: string | null
          skill_name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_skills_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      buildx_email_delivery_stats: {
        Row: {
          day: string | null
          failed_count: number | null
          pending_count: number | null
          sent_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_buildx_team_invitation: {
        Args: { p_invitation_id: string }
        Returns: boolean
      }
      buildx_restrict_signup_domain: { Args: { event: Json }; Returns: Json }
      cancel_buildx_event_registration: {
        Args: { p_registration_id: string }
        Returns: boolean
      }
      complete_buildx_media_upload: {
        Args: { p_actual_bytes: number; p_reservation_id: string }
        Returns: boolean
      }
      consume_buildx_media_upload: {
        Args: {
          p_asset_id: string
          p_file_size: number
          p_object_key: string
          p_owner_id: string
          p_reservation_id: string
        }
        Returns: boolean
      }
      decline_buildx_team_invitation: {
        Args: { p_invitation_id: string }
        Returns: boolean
      }
      delete_buildx_media_asset_accounting: {
        Args: { p_asset_id: string }
        Returns: boolean
      }
      delete_buildx_media_usage: {
        Args: { p_reservation_id: string }
        Returns: boolean
      }
      get_buildx_admin_projects: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
          demo_url: string
          description: string
          github_url: string
          project_id: string
          status: string
          submission_type: string
          submitted_at: string
          submitter_name: string
          submitter_roll_number: string
          team_members: Json
          technologies: string[]
          title: string
        }[]
      }
      has_buildx_role: { Args: { allowed_roles: string[] }; Returns: boolean }
      invite_buildx_team_member: {
        Args: { p_message?: string; p_student_id: string; p_team_id: string }
        Returns: string
      }
      is_buildx_org_member: {
        Args: { p_organization_id: string }
        Returns: boolean
      }
      is_buildx_team_member: { Args: { p_team_id: string }; Returns: boolean }
      issue_buildx_certificate: {
        Args: {
          p_certificate_asset_id?: string
          p_certificate_number: string
          p_certificate_title: string
          p_certificate_url?: string
          p_description?: string
          p_issuing_organization?: string
          p_related_event_id?: string
          p_related_project_id?: string
          p_student_id: string
        }
        Returns: string
      }
      link_buildx_media_asset: {
        Args: { p_asset_id: string; p_target_id: string; p_target_type: string }
        Returns: boolean
      }
      mark_buildx_event_attendance: {
        Args: {
          p_event_id: string
          p_student_id: string
          p_verification_reference?: string
        }
        Returns: string
      }
      register_buildx_event: { Args: { p_event_id: string }; Returns: string }
      release_buildx_media_upload: {
        Args: { p_reservation_id: string }
        Returns: boolean
      }
      reserve_buildx_media_upload: {
        Args: { p_file_size: number; p_object_key: string; p_owner_id: string }
        Returns: {
          allowed: boolean
          available_bytes: number
          reservation_id: string
        }[]
      }
      respond_to_project_change_request: {
        Args: {
          p_attachment_paths?: string[]
          p_request_id: string
          p_response_text: string
        }
        Returns: string
      }
      review_buildx_project: {
        Args: { p_action: string; p_comments?: string; p_project_id: string }
        Returns: string
      }
      revoke_buildx_certificate: {
        Args: { p_certificate_id: string; p_reason: string }
        Returns: boolean
      }
      search_buildx_students: {
        Args: { search_text?: string }
        Returns: {
          full_name: string
          roll_number: string
          student_id: string
        }[]
      }
      submit_buildx_project: {
        Args: {
          p_category: string
          p_cover_image_path: string
          p_demo_url: string
          p_description: string
          p_github_url: string
          p_leader_id: string
          p_member_ids: string[]
          p_submission_type: string
          p_technologies: string[]
          p_title: string
        }
        Returns: string
      }
      verify_buildx_certificate: {
        Args: { p_verification_code: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

// Production project status is text constrained by the live projects_status_check constraint.
export type ProjectStatus =
  | "pending"
  | "under_review"
  | "changes_requested"
  | "approved"
  | "rejected";
export type AppRole = "student" | "buildx_admin" | "principal" | "hod";
