// This file was auto-generated. Do not edit.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      certificate: {
        Row: {
          content: string | null
          digest: string
          expires_at: string
          id: string
          issued_at: string
          revoked_at: string | null
          token_hash: string
          withdrawn_at: string | null
          worker_id: string | null
        }
        Insert: {
          content?: string | null
          digest: string
          expires_at: string
          id?: string
          issued_at?: string
          revoked_at?: string | null
          token_hash: string
          withdrawn_at?: string | null
          worker_id?: string | null
        }
        Update: {
          content?: string | null
          digest?: string
          expires_at?: string
          id?: string
          issued_at?: string
          revoked_at?: string | null
          token_hash?: string
          withdrawn_at?: string | null
          worker_id?: string | null
        }
        Relationships: []
      }
      confirmation: {
        Row: {
          created_at: string
          decision: string
          id: string
          role: string
          seen_hash: string
          signer_id: string
          version_id: string
        }
        Insert: {
          created_at?: string
          decision: string
          id?: string
          role: string
          seen_hash: string
          signer_id: string
          version_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          role?: string
          seen_hash?: string
          signer_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "confirmation_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "payment_status"
            referencedColumns: ["version_id"]
          },
          {
            foreignKeyName: "confirmation_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "payment_version"
            referencedColumns: ["id"]
          },
        ]
      }
      letter: {
        Row: {
          constancia_digest: string
          constancia_id: string
          created_at: string
          final_text: string
          id: string
          input_tokens: number
          language: string
          model_id: string | null
          notice: string | null
          origin: string
          output_tokens: number
          prompt_version: string | null
          purpose: string
        }
        Insert: {
          constancia_digest: string
          constancia_id: string
          created_at?: string
          final_text: string
          id?: string
          input_tokens: number
          language: string
          model_id?: string | null
          notice?: string | null
          origin: string
          output_tokens: number
          prompt_version?: string | null
          purpose: string
        }
        Update: {
          constancia_digest?: string
          constancia_id?: string
          created_at?: string
          final_text?: string
          id?: string
          input_tokens?: number
          language?: string
          model_id?: string | null
          notice?: string | null
          origin?: string
          output_tokens?: number
          prompt_version?: string | null
          purpose?: string
        }
        Relationships: [
          {
            foreignKeyName: "letter_constancia_id_fkey"
            columns: ["constancia_id"]
            isOneToOne: false
            referencedRelation: "certificate"
            referencedColumns: ["id"]
          },
        ]
      }
      link: {
        Row: {
          accepted_at: string | null
          created_at: string
          display_name: string
          id: string
          last_hash: string
          last_seq: number
          status: string
          witness_closed_at: string | null
          witness_id: string | null
          witness_was_new: boolean | null
          worker_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          display_name: string
          id?: string
          last_hash?: string
          last_seq?: number
          status?: string
          witness_closed_at?: string | null
          witness_id?: string | null
          witness_was_new?: boolean | null
          worker_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          display_name?: string
          id?: string
          last_hash?: string
          last_seq?: number
          status?: string
          witness_closed_at?: string | null
          witness_id?: string | null
          witness_was_new?: boolean | null
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_witness_id_fkey"
            columns: ["witness_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "link_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["user_id"]
          },
        ]
      }
      payment: {
        Row: {
          id: string
          link_id: string
          recorded_at: string
        }
        Insert: {
          id?: string
          link_id: string
          recorded_at?: string
        }
        Update: {
          id?: string
          link_id?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "link"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_version: {
        Row: {
          amount_minor: number
          author_id: string
          created_at: string
          currency: string
          hash: string
          id: string
          link_id: string
          method: string
          number: number
          origin: string
          paid_on: string
          payment_id: string
          prev_hash: string
          reference: string | null
          seq: number
        }
        Insert: {
          amount_minor: number
          author_id: string
          created_at?: string
          currency: string
          hash: string
          id?: string
          link_id: string
          method: string
          number: number
          origin?: string
          paid_on: string
          payment_id: string
          prev_hash: string
          reference?: string | null
          seq: number
        }
        Update: {
          amount_minor?: number
          author_id?: string
          created_at?: string
          currency?: string
          hash?: string
          id?: string
          link_id?: string
          method?: string
          number?: number
          origin?: string
          paid_on?: string
          payment_id?: string
          prev_hash?: string
          reference?: string | null
          seq?: number
        }
        Relationships: [
          {
            foreignKeyName: "payment_version_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "link"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_version_payment_id_link_id_fkey"
            columns: ["payment_id", "link_id"]
            isOneToOne: false
            referencedRelation: "payment"
            referencedColumns: ["id", "link_id"]
          },
        ]
      }
      profile: {
        Row: {
          certificate_closed_at: string | null
          created_at: string
          demo: boolean
          locale: string
          medicion_investigacion: boolean
          name: string
          time_zone: string
          user_id: string
          witness_deleted_notice: boolean
          worker_deleted_notice: boolean
        }
        Insert: {
          certificate_closed_at?: string | null
          created_at?: string
          demo?: boolean
          locale?: string
          medicion_investigacion?: boolean
          name: string
          time_zone?: string
          user_id?: string
          witness_deleted_notice?: boolean
          worker_deleted_notice?: boolean
        }
        Update: {
          certificate_closed_at?: string | null
          created_at?: string
          demo?: boolean
          locale?: string
          medicion_investigacion?: boolean
          name?: string
          time_zone?: string
          user_id?: string
          witness_deleted_notice?: boolean
          worker_deleted_notice?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      payment_status: {
        Row: {
          amount_minor: number | null
          author_id: string | null
          created_at: string | null
          currency: string | null
          display_name: string | null
          hash: string | null
          link_id: string | null
          method: string | null
          number: number | null
          origin: string | null
          paid_on: string | null
          payment_id: string | null
          recorded_at: string | null
          reference: string | null
          seq: number | null
          status: string | null
          version_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_version_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "link"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invitation: {
        Args: { notice_version: string; token: string }
        Returns: string
      }
      account_deletion_identity: { Args: never; Returns: Json }
      authorize_account_deletion: {
        Args: { code_digest: string; user_id: string }
        Returns: undefined
      }
      confirmacion_abierta: { Args: { version_id: string }; Returns: undefined }
      consume_account_notices: { Args: { notice_kind?: string }; Returns: Json }
      consume_letter_quota: {
        Args: { certificate_id: string; worker: string }
        Returns: boolean
      }
      consume_screenshot_quota: {
        Args: { link_id: string; worker: string }
        Returns: boolean
      }
      correct_payment: {
        Args: {
          amount_minor: number
          currency: string
          current_hash: string
          method: string
          origin?: string
          paid_on: string
          payment_id: string
          reference?: string
        }
        Returns: string
      }
      create_profile: {
        Args: {
          data_consent: boolean
          is_adult: boolean
          locale?: string
          name: string
          notice_version: string
          time_zone?: string
        }
        Returns: {
          certificate_closed_at: string | null
          created_at: string
          demo: boolean
          locale: string
          medicion_investigacion: boolean
          name: string
          time_zone: string
          user_id: string
          witness_deleted_notice: boolean
          worker_deleted_notice: boolean
        }
        SetofOptions: {
          from: "*"
          to: "profile"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_my_account: { Args: never; Returns: Json }
      export_my_data: { Args: never; Returns: Json }
      find_letter: {
        Args: {
          certificate_id: string
          letter_language: string
          letter_purpose: string
        }
        Returns: Json
      }
      heartbeat: { Args: never; Returns: string }
      invite_witness: { Args: { display_name: string }; Returns: string }
      issue_certificate: {
        Args: {
          content: string
          digest: string
          from_date: string
          include_references?: boolean
          link_ids: string[]
          to_date: string
          validity_days: number
        }
        Returns: Json
      }
      leave_link: { Args: { link_id: string }; Returns: string }
      list_certificates: { Args: never; Returns: Json }
      live_room: {
        Args: { action: string; token?: string; value?: number }
        Returns: Json
      }
      m3_piloto: { Args: { worker_ids: string[] }; Returns: Json }
      metricas_piloto: { Args: { worker_ids: string[] }; Returns: Json }
      my_data_export_identity: { Args: never; Returns: Json }
      my_profile: {
        Args: never
        Returns: {
          certificate_closed_at: string | null
          created_at: string
          demo: boolean
          locale: string
          medicion_investigacion: boolean
          name: string
          time_zone: string
          user_id: string
          witness_deleted_notice: boolean
          worker_deleted_notice: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "profile"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      operator_delete_account: { Args: { user_id: string }; Returns: Json }
      pending_auth_deletions: { Args: never; Returns: string[] }
      prepare_certificate: {
        Args: {
          from_date: string
          include_references?: boolean
          link_ids: string[]
          to_date: string
          validity_days: number
        }
        Returns: Json
      }
      preview_invitation: {
        Args: { token: string }
        Returns: {
          display_name: string
          expires_at: string
          worker_name: string
        }[]
      }
      record_payment: {
        Args: {
          request_id?: string
          amount_minor: number
          currency: string
          link_id: string
          method: string
          origin?: string
          paid_on: string
          reference?: string
        }
        Returns: string
      }
      release_account_deletion_attempt: {
        Args: { attempt_id: string }
        Returns: undefined
      }
      reserve_account_deletion_attempt: {
        Args: { user_id: string }
        Returns: string
      }
      reserve_letter_open: {
        Args: {
          certificate_id: string
          letter_language: string
          letter_purpose: string
          worker: string
        }
        Returns: string
      }
      respond_to_version: {
        Args: { decision: string; seen_hash: string; version_id: string }
        Returns: string
      }
      review_letter: { Args: { id: string }; Returns: string }
      revoke_certificate: { Args: { id: string }; Returns: string }
      store_letter: {
        Args: { draft: Json; replace_existing: boolean; worker: string }
        Returns: Json
      }
      update_profile: {
        Args: { locale: string; name: string; time_zone: string }
        Returns: {
          certificate_closed_at: string | null
          created_at: string
          demo: boolean
          locale: string
          medicion_investigacion: boolean
          name: string
          time_zone: string
          user_id: string
          witness_deleted_notice: boolean
          worker_deleted_notice: boolean
        }
        SetofOptions: {
          from: "*"
          to: "profile"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      verify_certificate: { Args: { token: string }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalAmplify">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
