export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      agencies: {
        Row: {
          billing_customer_id: string | null;
          billing_subscription_id: string | null;
          brand_color: string;
          created_at: string;
          current_period_end: string | null;
          id: string;
          invoice_prefix: string;
          logo_url: string | null;
          name: string;
          onboarding: NonNullable<Json>;
          plan: Database["public"]["Enums"]["plan"];
          plan_status: Database["public"]["Enums"]["plan_status"];
          settings: NonNullable<Json>;
          slug: string;
          timezone: string;
          trial_ends_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          billing_customer_id?: string | null;
          billing_subscription_id?: string | null;
          brand_color?: string;
          created_at?: string;
          current_period_end?: string | null;
          id?: string;
          invoice_prefix?: string;
          logo_url?: string | null;
          name: string;
          onboarding?: NonNullable<Json>;
          plan?: Database["public"]["Enums"]["plan"];
          plan_status?: Database["public"]["Enums"]["plan_status"];
          settings?: NonNullable<Json>;
          slug: string;
          timezone?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          billing_customer_id?: string | null;
          billing_subscription_id?: string | null;
          brand_color?: string;
          created_at?: string;
          current_period_end?: string | null;
          id?: string;
          invoice_prefix?: string;
          logo_url?: string | null;
          name?: string;
          onboarding?: NonNullable<Json>;
          plan?: Database["public"]["Enums"]["plan"];
          plan_status?: Database["public"]["Enums"]["plan_status"];
          settings?: NonNullable<Json>;
          slug?: string;
          timezone?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      agency_members: {
        Row: {
          agency_id: string;
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["agency_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["agency_role"];
          user_id: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["agency_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agency_members_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      billing_rules: {
        Row: {
          client_id: string;
          created_at: string;
          created_by: string | null;
          currency: string;
          effective_from: string;
          id: string;
          model: Database["public"]["Enums"]["billing_model"];
          monthly_cap_cents: number | null;
          price_per_meeting_cents: number;
          retainer_cents: number;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          effective_from?: string;
          id?: string;
          model: Database["public"]["Enums"]["billing_model"];
          monthly_cap_cents?: number | null;
          price_per_meeting_cents?: number;
          retainer_cents?: number;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          effective_from?: string;
          id?: string;
          model?: Database["public"]["Enums"]["billing_model"];
          monthly_cap_cents?: number | null;
          price_per_meeting_cents?: number;
          retainer_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "billing_rules_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      campaigns: {
        Row: {
          agency_id: string;
          client_id: string | null;
          created_at: string;
          external_id: string;
          id: string;
          integration_id: string;
          is_demo: boolean;
          name: string;
          stats: NonNullable<Json>;
          status: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          client_id?: string | null;
          created_at?: string;
          external_id: string;
          id?: string;
          integration_id: string;
          is_demo?: boolean;
          name: string;
          stats?: NonNullable<Json>;
          status?: string | null;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          client_id?: string | null;
          created_at?: string;
          external_id?: string;
          id?: string;
          integration_id?: string;
          is_demo?: boolean;
          name?: string;
          stats?: NonNullable<Json>;
          status?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "campaigns_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "campaigns_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "campaigns_integration_id_fkey";
            columns: ["integration_id"];
            isOneToOne: false;
            referencedRelation: "integrations";
            referencedColumns: ["id"];
          },
        ];
      };
      client_members: {
        Row: {
          client_id: string;
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["client_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["client_role"];
          user_id: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["client_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_members_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          agency_id: string;
          auto_confirm_days: number;
          created_at: string;
          id: string;
          is_demo: boolean;
          logo_url: string | null;
          name: string;
          portal_enabled: boolean;
          report_recipients: string[];
          slug: string;
          status: Database["public"]["Enums"]["client_status"];
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          auto_confirm_days?: number;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          logo_url?: string | null;
          name: string;
          portal_enabled?: boolean;
          report_recipients?: string[];
          slug: string;
          status?: Database["public"]["Enums"]["client_status"];
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          agency_id?: string;
          auto_confirm_days?: number;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          logo_url?: string | null;
          name?: string;
          portal_enabled?: boolean;
          report_recipients?: string[];
          slug?: string;
          status?: Database["public"]["Enums"]["client_status"];
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "clients_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      dispute_comments: {
        Row: {
          author_id: string;
          author_type: string;
          body: string;
          created_at: string;
          dispute_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          author_type: string;
          body: string;
          created_at?: string;
          dispute_id: string;
          id?: string;
        };
        Update: {
          author_id?: string;
          author_type?: string;
          body?: string;
          created_at?: string;
          dispute_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dispute_comments_dispute_id_fkey";
            columns: ["dispute_id"];
            isOneToOne: false;
            referencedRelation: "disputes";
            referencedColumns: ["id"];
          },
        ];
      };
      disputes: {
        Row: {
          agency_id: string;
          created_at: string;
          id: string;
          meeting_id: string;
          opened_by: string | null;
          opened_by_type: string;
          resolution: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          state_before: Database["public"]["Enums"]["meeting_state"];
          status: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          id?: string;
          meeting_id: string;
          opened_by?: string | null;
          opened_by_type: string;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          state_before: Database["public"]["Enums"]["meeting_state"];
          status?: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          id?: string;
          meeting_id?: string;
          opened_by?: string | null;
          opened_by_type?: string;
          resolution?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          state_before?: Database["public"]["Enums"]["meeting_state"];
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "disputes_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "disputes_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      email_log: {
        Row: {
          agency_id: string | null;
          created_at: string;
          error: string | null;
          id: string;
          payload: Json | null;
          priority: number;
          provider_id: string | null;
          sent_at: string | null;
          status: string;
          template: string;
          to_email: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id?: string | null;
          created_at?: string;
          error?: string | null;
          id?: string;
          payload?: Json | null;
          priority?: number;
          provider_id?: string | null;
          sent_at?: string | null;
          status: string;
          template: string;
          to_email: string;
        };
        Update: {
          agency_id?: string | null;
          created_at?: string;
          error?: string | null;
          id?: string;
          payload?: Json | null;
          priority?: number;
          provider_id?: string | null;
          sent_at?: string | null;
          status?: string;
          template?: string;
          to_email?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_log_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      email_preferences: {
        Row: {
          product_updates: boolean;
          report_copies: boolean;
          unsubscribe_token: string;
          updated_at: string;
          user_id: string;
          weekly_digest: boolean;
        };
        ComputedFields: never;
        Insert: {
          product_updates?: boolean;
          report_copies?: boolean;
          unsubscribe_token?: string;
          updated_at?: string;
          user_id: string;
          weekly_digest?: boolean;
        };
        Update: {
          product_updates?: boolean;
          report_copies?: boolean;
          unsubscribe_token?: string;
          updated_at?: string;
          user_id?: string;
          weekly_digest?: boolean;
        };
        Relationships: [];
      };
      events: {
        Row: {
          agency_id: string;
          campaign_id: string | null;
          client_id: string | null;
          created_at: string;
          id: string;
          is_demo: boolean;
          lead_id: string | null;
          occurred_at: string;
          provider: Database["public"]["Enums"]["integration_provider"];
          provider_event_id: string;
          raw: Json | null;
          type: Database["public"]["Enums"]["event_type"];
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          campaign_id?: string | null;
          client_id?: string | null;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          lead_id?: string | null;
          occurred_at: string;
          provider: Database["public"]["Enums"]["integration_provider"];
          provider_event_id: string;
          raw?: Json | null;
          type: Database["public"]["Enums"]["event_type"];
        };
        Update: {
          agency_id?: string;
          campaign_id?: string | null;
          client_id?: string | null;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          lead_id?: string | null;
          occurred_at?: string;
          provider?: Database["public"]["Enums"]["integration_provider"];
          provider_event_id?: string;
          raw?: Json | null;
          type?: Database["public"]["Enums"]["event_type"];
        };
        Relationships: [
          {
            foreignKeyName: "events_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_campaign_id_fkey";
            columns: ["campaign_id"];
            isOneToOne: false;
            referencedRelation: "campaigns";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
      integration_review_items: {
        Row: {
          agency_id: string;
          created_at: string;
          dedupe_key: string | null;
          details: NonNullable<Json>;
          id: string;
          integration_id: string | null;
          kind: string;
          resolved_at: string | null;
          resolved_by: string | null;
          resolved_meeting_id: string | null;
          status: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          created_at?: string;
          dedupe_key?: string | null;
          details?: NonNullable<Json>;
          id?: string;
          integration_id?: string | null;
          kind: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          resolved_meeting_id?: string | null;
          status?: string;
          title: string;
        };
        Update: {
          agency_id?: string;
          created_at?: string;
          dedupe_key?: string | null;
          details?: NonNullable<Json>;
          id?: string;
          integration_id?: string | null;
          kind?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          resolved_meeting_id?: string | null;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "integration_review_items_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "integration_review_items_integration_id_fkey";
            columns: ["integration_id"];
            isOneToOne: false;
            referencedRelation: "integrations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "integration_review_items_resolved_meeting_id_fkey";
            columns: ["resolved_meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      integration_secrets: {
        Row: {
          credentials_encrypted: string | null;
          integration_id: string;
          updated_at: string;
          webhook_secret: string | null;
        };
        ComputedFields: never;
        Insert: {
          credentials_encrypted?: string | null;
          integration_id: string;
          updated_at?: string;
          webhook_secret?: string | null;
        };
        Update: {
          credentials_encrypted?: string | null;
          integration_id?: string;
          updated_at?: string;
          webhook_secret?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "integration_secrets_integration_id_fkey";
            columns: ["integration_id"];
            isOneToOne: true;
            referencedRelation: "integrations";
            referencedColumns: ["id"];
          },
        ];
      };
      integrations: {
        Row: {
          agency_id: string;
          consecutive_failures: number;
          created_at: string;
          credentials_hint: string | null;
          id: string;
          is_demo: boolean;
          label: string;
          last_error: string | null;
          last_synced_at: string | null;
          provider: Database["public"]["Enums"]["integration_provider"];
          settings: NonNullable<Json>;
          status: Database["public"]["Enums"]["integration_status"];
          updated_at: string;
          webhook_token: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          consecutive_failures?: number;
          created_at?: string;
          credentials_hint?: string | null;
          id?: string;
          is_demo?: boolean;
          label: string;
          last_error?: string | null;
          last_synced_at?: string | null;
          provider: Database["public"]["Enums"]["integration_provider"];
          settings?: NonNullable<Json>;
          status?: Database["public"]["Enums"]["integration_status"];
          updated_at?: string;
          webhook_token?: string;
        };
        Update: {
          agency_id?: string;
          consecutive_failures?: number;
          created_at?: string;
          credentials_hint?: string | null;
          id?: string;
          is_demo?: boolean;
          label?: string;
          last_error?: string | null;
          last_synced_at?: string | null;
          provider?: Database["public"]["Enums"]["integration_provider"];
          settings?: NonNullable<Json>;
          status?: Database["public"]["Enums"]["integration_status"];
          updated_at?: string;
          webhook_token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "integrations_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      invites: {
        Row: {
          accepted_at: string | null;
          agency_id: string;
          agency_role: Database["public"]["Enums"]["agency_role"] | null;
          client_id: string | null;
          client_role: Database["public"]["Enums"]["client_role"] | null;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          invited_by: string | null;
          revoked_at: string | null;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          agency_id: string;
          agency_role?: Database["public"]["Enums"]["agency_role"] | null;
          client_id?: string | null;
          client_role?: Database["public"]["Enums"]["client_role"] | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          agency_id?: string;
          agency_role?: Database["public"]["Enums"]["agency_role"] | null;
          client_id?: string | null;
          client_role?: Database["public"]["Enums"]["client_role"] | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invites_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invites_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_counters: {
        Row: {
          agency_id: string;
          last_number: number;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          last_number?: number;
          year: number;
        };
        Update: {
          agency_id?: string;
          last_number?: number;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_counters_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_lines: {
        Row: {
          amount_cents: number;
          description: string;
          id: string;
          invoice_id: string;
          kind: string;
          meeting_id: string | null;
          position: number;
          quantity: number;
          unit_cents: number;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          description: string;
          id?: string;
          invoice_id: string;
          kind: string;
          meeting_id?: string | null;
          position?: number;
          quantity?: number;
          unit_cents: number;
        };
        Update: {
          amount_cents?: number;
          description?: string;
          id?: string;
          invoice_id?: string;
          kind?: string;
          meeting_id?: string | null;
          position?: number;
          quantity?: number;
          unit_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_lines_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          agency_id: string;
          client_id: string;
          created_at: string;
          created_by: string | null;
          currency: string;
          id: string;
          is_demo: boolean;
          notes: string | null;
          number: string;
          paid_at: string | null;
          pdf_path: string | null;
          period_end: string;
          period_start: string;
          sent_at: string | null;
          share_token: string;
          status: Database["public"]["Enums"]["invoice_status"];
          subtotal_cents: number;
          updated_at: string;
          void_reason: string | null;
          voided_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          client_id: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          id?: string;
          is_demo?: boolean;
          notes?: string | null;
          number: string;
          paid_at?: string | null;
          pdf_path?: string | null;
          period_end: string;
          period_start: string;
          sent_at?: string | null;
          share_token?: string;
          status?: Database["public"]["Enums"]["invoice_status"];
          subtotal_cents?: number;
          updated_at?: string;
          void_reason?: string | null;
          voided_at?: string | null;
        };
        Update: {
          agency_id?: string;
          client_id?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          id?: string;
          is_demo?: boolean;
          notes?: string | null;
          number?: string;
          paid_at?: string | null;
          pdf_path?: string | null;
          period_end?: string;
          period_start?: string;
          sent_at?: string | null;
          share_token?: string;
          status?: Database["public"]["Enums"]["invoice_status"];
          subtotal_cents?: number;
          updated_at?: string;
          void_reason?: string | null;
          voided_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      job_locks: {
        Row: {
          holder: string;
          job: string;
          locked_until: string;
        };
        ComputedFields: never;
        Insert: {
          holder: string;
          job: string;
          locked_until: string;
        };
        Update: {
          holder?: string;
          job?: string;
          locked_until?: string;
        };
        Relationships: [];
      };
      job_runs: {
        Row: {
          details: NonNullable<Json>;
          finished_at: string | null;
          id: string;
          job: string;
          started_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          details?: NonNullable<Json>;
          finished_at?: string | null;
          id?: string;
          job: string;
          started_at?: string;
          status?: string;
        };
        Update: {
          details?: NonNullable<Json>;
          finished_at?: string | null;
          id?: string;
          job?: string;
          started_at?: string;
          status?: string;
        };
        Relationships: [];
      };
      leads: {
        Row: {
          agency_id: string;
          client_id: string | null;
          company: string | null;
          company_domain: string | null;
          created_at: string;
          email: string;
          external_ids: NonNullable<Json>;
          full_name: string | null;
          id: string;
          is_demo: boolean;
          linkedin_url: string | null;
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          client_id?: string | null;
          company?: string | null;
          company_domain?: string | null;
          created_at?: string;
          email: string;
          external_ids?: NonNullable<Json>;
          full_name?: string | null;
          id?: string;
          is_demo?: boolean;
          linkedin_url?: string | null;
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          client_id?: string | null;
          company?: string | null;
          company_domain?: string | null;
          created_at?: string;
          email?: string;
          external_ids?: NonNullable<Json>;
          full_name?: string | null;
          id?: string;
          is_demo?: boolean;
          linkedin_url?: string | null;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leads_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_events: {
        Row: {
          action: string;
          actor_id: string | null;
          actor_type: string;
          agency_id: string;
          created_at: string;
          from_state: Database["public"]["Enums"]["meeting_state"] | null;
          id: number;
          meeting_id: string;
          metadata: NonNullable<Json>;
          note: string | null;
          to_state: Database["public"]["Enums"]["meeting_state"] | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          actor_type: string;
          agency_id: string;
          created_at?: string;
          from_state?: Database["public"]["Enums"]["meeting_state"] | null;
          id?: never;
          meeting_id: string;
          metadata?: NonNullable<Json>;
          note?: string | null;
          to_state?: Database["public"]["Enums"]["meeting_state"] | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          actor_type?: string;
          agency_id?: string;
          created_at?: string;
          from_state?: Database["public"]["Enums"]["meeting_state"] | null;
          id?: never;
          meeting_id?: string;
          metadata?: NonNullable<Json>;
          note?: string | null;
          to_state?: Database["public"]["Enums"]["meeting_state"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_events_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_events_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_evidence: {
        Row: {
          added_by: string | null;
          agency_id: string;
          captured_at: string;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["evidence_kind"];
          meeting_id: string;
          source: string;
          storage_path: string | null;
          summary: string | null;
          title: string | null;
          url: string | null;
          visible_to_client: boolean;
        };
        ComputedFields: never;
        Insert: {
          added_by?: string | null;
          agency_id: string;
          captured_at?: string;
          created_at?: string;
          id?: string;
          kind: Database["public"]["Enums"]["evidence_kind"];
          meeting_id: string;
          source?: string;
          storage_path?: string | null;
          summary?: string | null;
          title?: string | null;
          url?: string | null;
          visible_to_client?: boolean;
        };
        Update: {
          added_by?: string | null;
          agency_id?: string;
          captured_at?: string;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["evidence_kind"];
          meeting_id?: string;
          source?: string;
          storage_path?: string | null;
          summary?: string | null;
          title?: string | null;
          url?: string | null;
          visible_to_client?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_evidence_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_evidence_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_transitions: {
        Row: {
          actors: string[];
          from_state: Database["public"]["Enums"]["meeting_state"];
          to_state: Database["public"]["Enums"]["meeting_state"];
        };
        ComputedFields: never;
        Insert: {
          actors: string[];
          from_state: Database["public"]["Enums"]["meeting_state"];
          to_state: Database["public"]["Enums"]["meeting_state"];
        };
        Update: {
          actors?: string[];
          from_state?: Database["public"]["Enums"]["meeting_state"];
          to_state?: Database["public"]["Enums"]["meeting_state"];
        };
        Relationships: [];
      };
      meetings: {
        Row: {
          agency_id: string;
          amount_cents: number | null;
          billing_status: Database["public"]["Enums"]["billing_status"];
          booked_at: string;
          campaign_id: string | null;
          cancel_reason: string | null;
          client_id: string;
          created_at: string;
          created_by: string | null;
          currency: string | null;
          duration_minutes: number | null;
          external_booking_id: string | null;
          held_at: string | null;
          id: string;
          invoice_id: string | null;
          is_demo: boolean;
          last_reminder_at: string | null;
          lead_id: string | null;
          not_qualified_note: string | null;
          not_qualified_reason: Database["public"]["Enums"]["not_qualified_reason"] | null;
          rescheduled_from: string | null;
          scheduled_for: string;
          source: Database["public"]["Enums"]["meeting_source"];
          state: Database["public"]["Enums"]["meeting_state"];
          title: string | null;
          updated_at: string;
          verification_requested_at: string | null;
          verified_at: string | null;
          verified_by: string | null;
          verified_via: string | null;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          amount_cents?: number | null;
          billing_status?: Database["public"]["Enums"]["billing_status"];
          booked_at?: string;
          campaign_id?: string | null;
          cancel_reason?: string | null;
          client_id: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string | null;
          duration_minutes?: number | null;
          external_booking_id?: string | null;
          held_at?: string | null;
          id?: string;
          invoice_id?: string | null;
          is_demo?: boolean;
          last_reminder_at?: string | null;
          lead_id?: string | null;
          not_qualified_note?: string | null;
          not_qualified_reason?: Database["public"]["Enums"]["not_qualified_reason"] | null;
          rescheduled_from?: string | null;
          scheduled_for: string;
          source?: Database["public"]["Enums"]["meeting_source"];
          state?: Database["public"]["Enums"]["meeting_state"];
          title?: string | null;
          updated_at?: string;
          verification_requested_at?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
          verified_via?: string | null;
        };
        Update: {
          agency_id?: string;
          amount_cents?: number | null;
          billing_status?: Database["public"]["Enums"]["billing_status"];
          booked_at?: string;
          campaign_id?: string | null;
          cancel_reason?: string | null;
          client_id?: string;
          created_at?: string;
          created_by?: string | null;
          currency?: string | null;
          duration_minutes?: number | null;
          external_booking_id?: string | null;
          held_at?: string | null;
          id?: string;
          invoice_id?: string | null;
          is_demo?: boolean;
          last_reminder_at?: string | null;
          lead_id?: string | null;
          not_qualified_note?: string | null;
          not_qualified_reason?: Database["public"]["Enums"]["not_qualified_reason"] | null;
          rescheduled_from?: string | null;
          scheduled_for?: string;
          source?: Database["public"]["Enums"]["meeting_source"];
          state?: Database["public"]["Enums"]["meeting_state"];
          title?: string | null;
          updated_at?: string;
          verification_requested_at?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
          verified_via?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "meetings_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_campaign_id_fkey";
            columns: ["campaign_id"];
            isOneToOne: false;
            referencedRelation: "campaigns";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_invoice_fk";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meetings_rescheduled_from_fkey";
            columns: ["rescheduled_from"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          agency_id: string | null;
          body: string | null;
          created_at: string;
          href: string | null;
          id: string;
          read_at: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id?: string | null;
          body?: string | null;
          created_at?: string;
          href?: string | null;
          id?: string;
          read_at?: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        Update: {
          agency_id?: string | null;
          body?: string | null;
          created_at?: string;
          href?: string | null;
          id?: string;
          read_at?: string | null;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          full_name: string | null;
          id: string;
          last_agency_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          full_name?: string | null;
          id: string;
          last_agency_id?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string | null;
          id?: string;
          last_agency_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      rate_limits: {
        Row: {
          hits: number;
          key: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          hits?: number;
          key: string;
          window_start: string;
        };
        Update: {
          hits?: number;
          key?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          agency_id: string;
          ai_draft: Json | null;
          ai_model: string | null;
          approved_at: string | null;
          approved_by: string | null;
          client_id: string;
          created_at: string;
          final_markdown: string | null;
          id: string;
          is_demo: boolean;
          metrics: NonNullable<Json>;
          needs_review: boolean;
          opened_at: string | null;
          period_end: string;
          period_start: string;
          review_reason: string | null;
          sent_at: string | null;
          status: Database["public"]["Enums"]["report_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id: string;
          ai_draft?: Json | null;
          ai_model?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          client_id: string;
          created_at?: string;
          final_markdown?: string | null;
          id?: string;
          is_demo?: boolean;
          metrics?: NonNullable<Json>;
          needs_review?: boolean;
          opened_at?: string | null;
          period_end: string;
          period_start: string;
          review_reason?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          updated_at?: string;
        };
        Update: {
          agency_id?: string;
          ai_draft?: Json | null;
          ai_model?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          client_id?: string;
          created_at?: string;
          final_markdown?: string | null;
          id?: string;
          is_demo?: boolean;
          metrics?: NonNullable<Json>;
          needs_review?: boolean;
          opened_at?: string | null;
          period_end?: string;
          period_start?: string;
          review_reason?: string | null;
          sent_at?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_tokens: {
        Row: {
          created_at: string;
          expires_at: string;
          id: string;
          meeting_id: string;
          token_hash: string;
          used_action: string | null;
          used_at: string | null;
          used_ip: string | null;
          used_user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          meeting_id: string;
          token_hash: string;
          used_action?: string | null;
          used_at?: string | null;
          used_ip?: string | null;
          used_user_agent?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          id?: string;
          meeting_id?: string;
          token_hash?: string;
          used_action?: string | null;
          used_at?: string | null;
          used_ip?: string | null;
          used_user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_tokens_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meetings";
            referencedColumns: ["id"];
          },
        ];
      };
      webhook_deliveries: {
        Row: {
          agency_id: string | null;
          attempts: number;
          error: string | null;
          id: string;
          integration_id: string | null;
          payload: Json | null;
          processed_at: string | null;
          provider: Database["public"]["Enums"]["integration_provider"];
          provider_event_id: string | null;
          received_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          agency_id?: string | null;
          attempts?: number;
          error?: string | null;
          id?: string;
          integration_id?: string | null;
          payload?: Json | null;
          processed_at?: string | null;
          provider: Database["public"]["Enums"]["integration_provider"];
          provider_event_id?: string | null;
          received_at?: string;
          status?: string;
        };
        Update: {
          agency_id?: string | null;
          attempts?: number;
          error?: string | null;
          id?: string;
          integration_id?: string | null;
          payload?: Json | null;
          processed_at?: string | null;
          provider?: Database["public"]["Enums"]["integration_provider"];
          provider_event_id?: string | null;
          received_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_agency_id_fkey";
            columns: ["agency_id"];
            isOneToOne: false;
            referencedRelation: "agencies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "webhook_deliveries_integration_id_fkey";
            columns: ["integration_id"];
            isOneToOne: false;
            referencedRelation: "integrations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      auto_confirm_meetings: { Args: Record<PropertyKey, never>; Returns: number };
      claim_job: {
        Args: { p_holder: string; p_job: string; p_seconds?: number };
        Returns: boolean;
      };
      compute_billing_status: {
        Args: {
          p_current: Database["public"]["Enums"]["billing_status"];
          p_model: Database["public"]["Enums"]["billing_model"];
          p_state: Database["public"]["Enums"]["meeting_state"];
        };
        Returns: Database["public"]["Enums"]["billing_status"];
      };
      create_agency: {
        Args: { p_name: string; p_slug: string; p_timezone?: string };
        Returns: string;
      };
      create_invoice: {
        Args: {
          p_client_id: string;
          p_currency: string;
          p_excluded?: Json;
          p_lines: Json;
          p_notes?: string;
          p_period_end: string;
          p_period_start: string;
        };
        Returns: string;
      };
      current_billing_rule: {
        Args: { p_client_id: string; p_on?: string };
        Returns: {
          client_id: string;
          created_at: string;
          created_by: string | null;
          currency: string;
          effective_from: string;
          id: string;
          model: Database["public"]["Enums"]["billing_model"];
          monthly_cap_cents: number | null;
          price_per_meeting_cents: number;
          retainer_cents: number;
        };
        SetofOptions: {
          from: "*";
          to: "billing_rules";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      delete_agency: { Args: { p_agency_id: string }; Returns: undefined };
      has_agency_role: {
        Args: { p_agency_id: string; p_min: Database["public"]["Enums"]["agency_role"] };
        Returns: boolean;
      };
      hit_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
      is_agency_member: { Args: { p_agency_id: string }; Returns: boolean };
      is_client_approver: { Args: { p_client_id: string }; Returns: boolean };
      is_client_member: { Args: { p_client_id: string }; Returns: boolean };
      is_service_role: { Args: Record<PropertyKey, never>; Returns: boolean };
      purge_demo_data: { Args: { p_agency_id: string }; Returns: undefined };
      release_job: { Args: { p_holder: string; p_job: string }; Returns: undefined };
      transition_meeting: {
        Args: {
          p_actor?: string;
          p_actor_id?: string;
          p_held_at?: string;
          p_meeting_id: string;
          p_metadata?: Json;
          p_new_scheduled_for?: string;
          p_note?: string;
          p_reason?: Database["public"]["Enums"]["not_qualified_reason"];
          p_to_state: Database["public"]["Enums"]["meeting_state"];
          p_verified_via?: string;
        };
        Returns: Json;
      };
      undo_client_review: { Args: { p_actor_id?: string; p_meeting_id: string }; Returns: Json };
      void_invoice: { Args: { p_invoice_id: string; p_reason: string }; Returns: undefined };
    };
    Enums: {
      agency_role: "owner" | "admin" | "member";
      billing_model: "per_held" | "per_qualified" | "retainer" | "hybrid";
      billing_status: "not_billable" | "pending" | "payable" | "invoiced" | "paid" | "written_off";
      client_role: "viewer" | "approver";
      client_status: "active" | "paused" | "archived";
      event_type:
        | "sent"
        | "opened"
        | "clicked"
        | "replied"
        | "positive_reply"
        | "negative_reply"
        | "bounced"
        | "unsubscribed"
        | "meeting_booked"
        | "meeting_rescheduled"
        | "meeting_cancelled"
        | "meeting_held";
      evidence_kind:
        | "calendar_event"
        | "recording"
        | "transcript"
        | "attendance"
        | "note"
        | "file"
        | "email"
        | "link";
      integration_provider:
        | "smartlead"
        | "instantly"
        | "heyreach"
        | "emailbison"
        | "calcom"
        | "calendly"
        | "fathom"
        | "fireflies"
        | "manual"
        | "demo";
      integration_status: "connected" | "syncing" | "error" | "disconnected";
      invoice_status: "draft" | "sent" | "paid" | "void";
      meeting_source:
        | "smartlead"
        | "instantly"
        | "heyreach"
        | "emailbison"
        | "calcom"
        | "calendly"
        | "manual"
        | "demo";
      meeting_state:
        | "booked"
        | "rescheduled"
        | "cancelled"
        | "no_show"
        | "held"
        | "client_verified"
        | "not_qualified"
        | "disputed";
      not_qualified_reason:
        | "wrong_persona"
        | "wrong_company_size"
        | "no_budget"
        | "no_need"
        | "duplicate"
        | "existing_customer"
        | "other";
      plan: "free" | "starter" | "growth" | "scale";
      plan_status: "trialing" | "active" | "past_due" | "canceled";
      report_status: "draft" | "approved" | "sent";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      agency_role: ["owner", "admin", "member"],
      billing_model: ["per_held", "per_qualified", "retainer", "hybrid"],
      billing_status: ["not_billable", "pending", "payable", "invoiced", "paid", "written_off"],
      client_role: ["viewer", "approver"],
      client_status: ["active", "paused", "archived"],
      event_type: [
        "sent",
        "opened",
        "clicked",
        "replied",
        "positive_reply",
        "negative_reply",
        "bounced",
        "unsubscribed",
        "meeting_booked",
        "meeting_rescheduled",
        "meeting_cancelled",
        "meeting_held",
      ],
      evidence_kind: [
        "calendar_event",
        "recording",
        "transcript",
        "attendance",
        "note",
        "file",
        "email",
        "link",
      ],
      integration_provider: [
        "smartlead",
        "instantly",
        "heyreach",
        "emailbison",
        "calcom",
        "calendly",
        "fathom",
        "fireflies",
        "manual",
        "demo",
      ],
      integration_status: ["connected", "syncing", "error", "disconnected"],
      invoice_status: ["draft", "sent", "paid", "void"],
      meeting_source: [
        "smartlead",
        "instantly",
        "heyreach",
        "emailbison",
        "calcom",
        "calendly",
        "manual",
        "demo",
      ],
      meeting_state: [
        "booked",
        "rescheduled",
        "cancelled",
        "no_show",
        "held",
        "client_verified",
        "not_qualified",
        "disputed",
      ],
      not_qualified_reason: [
        "wrong_persona",
        "wrong_company_size",
        "no_budget",
        "no_need",
        "duplicate",
        "existing_customer",
        "other",
      ],
      plan: ["free", "starter", "growth", "scale"],
      plan_status: ["trialing", "active", "past_due", "canceled"],
      report_status: ["draft", "approved", "sent"],
    },
  },
} as const;
