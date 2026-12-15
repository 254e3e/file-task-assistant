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
      admin_access: {
        Row: {
          active: boolean
          permissions: string[]
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          permissions?: string[]
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          permissions?: string[]
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_activity: {
        Row: {
          action: string
          actor: string | null
          actor_email: string
          created_at: string
          details: NonNullable<Json>
          id: string
          target: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          actor_email?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target?: string
        }
        Update: {
          action?: string
          actor?: string | null
          actor_email?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target?: string
        }
        Relationships: []
      }
      admin_login_names: {
        Row: {
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
          username: string
        }
        Update: {
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          created_at: string
          id: string
          section: string
          target: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          section: string
          target?: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          section?: string
          target?: string
          title?: string
        }
        Relationships: []
      }
      blocked_contacts: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          created_by_email: string
          display_value: string
          expires_at: string | null
          id: string
          internal_note: string
          kind: string
          public_reason: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          created_by_email?: string
          display_value?: string
          expires_at?: string | null
          id?: string
          internal_note?: string
          kind: string
          public_reason?: string
          updated_at?: string
          value: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          created_by_email?: string
          display_value?: string
          expires_at?: string | null
          id?: string
          internal_note?: string
          kind?: string
          public_reason?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      catalog_items: {
        Row: {
          data: NonNullable<Json>
          id: string
          kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
          kind: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          kind?: string
          updated_at?: string
        }
        Relationships: []
      }
      checkout_orders: {
        Row: {
          billing: NonNullable<Json>
          coupon_code: string
          created_at: string
          customer_name: string
          discount: number
          id: string
          internal_notes: string
          items: NonNullable<Json>
          notes: string
          notification_status: string
          order_number: string
          payment_method: string
          payment_status: string
          quote_required: boolean
          shipping_address: NonNullable<Json>
          shipping_fee: number
          shipping_label: string
          shipping_method: string
          status: string
          submission_id: string
          subtotal: number
          total: number
          updated_at: string
          user_id: string | null
          vat_amount: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          billing: NonNullable<Json>
          coupon_code?: string
          created_at?: string
          customer_name: string
          discount?: number
          id?: string
          internal_notes?: string
          items: NonNullable<Json>
          notes?: string
          notification_status?: string
          order_number: string
          payment_method?: string
          payment_status?: string
          quote_required: boolean
          shipping_address: NonNullable<Json>
          shipping_fee: number
          shipping_label: string
          shipping_method: string
          status?: string
          submission_id: string
          subtotal: number
          total: number
          updated_at?: string
          user_id?: string | null
          vat_amount: number
          vat_rate: number
        }
        Update: {
          billing?: NonNullable<Json>
          coupon_code?: string
          created_at?: string
          customer_name?: string
          discount?: number
          id?: string
          internal_notes?: string
          items?: NonNullable<Json>
          notes?: string
          notification_status?: string
          order_number?: string
          payment_method?: string
          payment_status?: string
          quote_required?: boolean
          shipping_address?: NonNullable<Json>
          shipping_fee?: number
          shipping_label?: string
          shipping_method?: string
          status?: string
          submission_id?: string
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          is_read: boolean
          message: string
          name: string
          phone: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          is_read?: boolean
          message: string
          name: string
          phone?: string
          subject: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_read?: boolean
          message?: string
          name?: string
          phone?: string
          subject?: string
        }
        Relationships: []
      }
      coupons: {
        Row: {
          active: boolean
          code: string
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          max_uses: number | null
          min_order: number
          starts_at: string | null
          used_count: number
          value: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          min_order?: number
          starts_at?: string | null
          used_count?: number
          value: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          max_uses?: number | null
          min_order?: number
          starts_at?: string | null
          used_count?: number
          value?: number
        }
        Relationships: []
      }
      customer_addresses: {
        Row: {
          apartment: string | null
          area: string | null
          city: string
          company: string | null
          country: string
          created_at: string
          full_name: string
          id: string
          is_default_billing: boolean
          is_default_shipping: boolean
          label: string
          phone: string
          postal_code: string | null
          state: string | null
          street: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apartment?: string | null
          area?: string | null
          city?: string
          company?: string | null
          country?: string
          created_at?: string
          full_name?: string
          id?: string
          is_default_billing?: boolean
          is_default_shipping?: boolean
          label?: string
          phone?: string
          postal_code?: string | null
          state?: string | null
          street?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          apartment?: string | null
          area?: string | null
          city?: string
          company?: string | null
          country?: string
          created_at?: string
          full_name?: string
          id?: string
          is_default_billing?: boolean
          is_default_shipping?: boolean
          label?: string
          phone?: string
          postal_code?: string | null
          state?: string | null
          street?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      incomplete_orders: {
        Row: {
          billing: NonNullable<Json>
          converted_order_id: string | null
          coupon_code: string
          created_at: string
          customer_name: string
          email: string
          id: string
          items: NonNullable<Json>
          last_activity_at: string
          notes: string
          phone: string
          quote_required: boolean
          revision: number
          session_id: string
          shipping_address: NonNullable<Json>
          shipping_fee: number
          shipping_method: string
          status: string
          subtotal: number
          token_hash: string
          total: number
          vat_amount: number
        }
        ComputedFields: never
        Insert: {
          billing?: NonNullable<Json>
          converted_order_id?: string | null
          coupon_code?: string
          created_at?: string
          customer_name?: string
          email?: string
          id?: string
          items?: NonNullable<Json>
          last_activity_at?: string
          notes?: string
          phone?: string
          quote_required?: boolean
          revision?: number
          session_id: string
          shipping_address?: NonNullable<Json>
          shipping_fee?: number
          shipping_method?: string
          status?: string
          subtotal?: number
          token_hash: string
          total?: number
          vat_amount?: number
        }
        Update: {
          billing?: NonNullable<Json>
          converted_order_id?: string | null
          coupon_code?: string
          created_at?: string
          customer_name?: string
          email?: string
          id?: string
          items?: NonNullable<Json>
          last_activity_at?: string
          notes?: string
          phone?: string
          quote_required?: boolean
          revision?: number
          session_id?: string
          shipping_address?: NonNullable<Json>
          shipping_fee?: number
          shipping_method?: string
          status?: string
          subtotal?: number
          token_hash?: string
          total?: number
          vat_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "incomplete_orders_converted_order_id_fkey"
            columns: ["converted_order_id"]
            isOneToOne: true
            referencedRelation: "checkout_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_levels: {
        Row: {
          low_threshold: number
          product_id: string
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          low_threshold?: number
          product_id: string
          quantity?: number
          updated_at?: string
        }
        Update: {
          low_threshold?: number
          product_id?: string
          quantity?: number
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          consent_at: string
          created_at: string
          email: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          created_at?: string
          email: string
          id?: string
          status?: string
        }
        Update: {
          consent_at?: string
          created_at?: string
          email?: string
          id?: string
          status?: string
        }
        Relationships: []
      }
      notification_receipts: {
        Row: {
          is_read: boolean
          notification_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_read?: boolean
          notification_id: string
          user_id: string
        }
        Update: {
          is_read?: boolean
          notification_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_receipts_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "admin_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          changed_by_email: string
          created_at: string
          id: string
          note: string
          order_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          changed_by_email?: string
          created_at?: string
          id?: string
          note?: string
          order_id: string
          status: string
        }
        Update: {
          changed_by?: string | null
          changed_by_email?: string
          created_at?: string
          id?: string
          note?: string
          order_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "checkout_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          created_at: string
          customer_name: string
          id: string
          product_id: string
          rating: number
          review_text: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          id?: string
          product_id: string
          rating: number
          review_text: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          id?: string
          product_id?: string
          rating?: number
          review_text?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_blocked: boolean
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          is_blocked?: boolean
          phone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_blocked?: boolean
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      return_history: {
        Row: {
          actor: string | null
          created_at: string
          id: string
          note: string
          refund_status: string
          return_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          id?: string
          note?: string
          refund_status: string
          return_id: string
          status: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          id?: string
          note?: string
          refund_status?: string
          return_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_history_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "return_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      return_requests: {
        Row: {
          created_at: string
          customer_name: string
          id: string
          internal_notes: string
          items: NonNullable<Json>
          order_id: string
          reason: string
          refund_status: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          id?: string
          internal_notes?: string
          items: NonNullable<Json>
          order_id: string
          reason: string
          refund_status?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          id?: string
          internal_notes?: string
          items?: NonNullable<Json>
          order_id?: string
          reason?: string
          refund_status?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "checkout_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      site_texts: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          actor: string | null
          after_quantity: number
          before_quantity: number | null
          created_at: string
          id: string
          order_id: string | null
          product_id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          after_quantity: number
          before_quantity?: number | null
          created_at?: string
          id?: string
          order_id?: string | null
          product_id: string
          reason: string
        }
        Update: {
          actor?: string | null
          after_quantity?: number
          before_quantity?: number | null
          created_at?: string
          id?: string
          order_id?: string | null
          product_id?: string
          reason?: string
        }
        Relationships: []
      }
      submission_limits: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_inventory: {
        Args: {
          _actor: string
          _mode: string
          _product: string
          _quantity: number
          _reason: string
          _threshold: number
        }
        Returns: number
      }
      admin_permission: { Args: { _section: string }; Returns: boolean }
      allow_submission: { Args: { _key: string }; Returns: boolean }
      convert_incomplete_checkout: {
        Args: { _actor: string; _email: string; _id: string; _order: Json }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_inventory: {
        Args: { _actor: string; _rows: Json }
        Returns: undefined
      }
      incomplete_checkout_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      revoke_user_sessions: { Args: { _user: string }; Returns: undefined }
      save_incomplete_checkout: {
        Args: {
          _hash: string
          _revision: number
          _session: string
          _snapshot: Json
        }
        Returns: boolean
      }
      submit_return: {
        Args: { _items: Json; _order: string; _reason: string; _user: string }
        Returns: string
      }
      update_return_request: {
        Args: {
          _actor: string
          _id: string
          _note: string
          _refund: string
          _status: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "store_manager"
        | "order_manager"
        | "product_manager"
        | "content_manager"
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
      app_role: [
        "admin",
        "store_manager",
        "order_manager",
        "product_manager",
        "content_manager",
      ],
    },
  },
} as const
