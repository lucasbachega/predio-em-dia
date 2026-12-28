export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      professionals: {
        Row: {
          bio: string | null;
          category: string;
          id: string;
          name: string;
          price_from_cents: number;
          rating: number;
          region: string;
          reviews_count: number;
        };
        ComputedFields: never;
        Insert: {
          bio?: string | null;
          category: string;
          id?: string;
          name: string;
          price_from_cents: number;
          rating: number;
          region: string;
          reviews_count?: number;
        };
        Update: {
          bio?: string | null;
          category?: string;
          id?: string;
          name?: string;
          price_from_cents?: number;
          rating?: number;
          region?: string;
          reviews_count?: number;
        };
        Relationships: [];
      };
      service_orders: {
        Row: {
          created_at: string;
          id: string;
          notes: string | null;
          preferred_date: string;
          preferred_period: string;
          price_from_cents: number;
          professional_id: string;
          protocol: string | null;
          status: string;
          ticket_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          preferred_date: string;
          preferred_period: string;
          price_from_cents: number;
          professional_id: string;
          protocol?: never;
          status?: string;
          ticket_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          preferred_date?: string;
          preferred_period?: string;
          price_from_cents?: number;
          professional_id?: string;
          protocol?: never;
          status?: string;
          ticket_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'service_orders_professional_id_fkey';
            columns: ['professional_id'];
            isOneToOne: false;
            referencedRelation: 'professionals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'service_orders_ticket_id_fkey';
            columns: ['ticket_id'];
            isOneToOne: false;
            referencedRelation: 'tickets';
            referencedColumns: ['id'];
          },
        ];
      };
      sync_processed_ops: {
        Row: {
          op_id: string;
          processed_at: string;
          result: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          op_id: string;
          processed_at?: string;
          result: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          op_id?: string;
          processed_at?: string;
          result?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          assigned_professional_name: string | null;
          category: string;
          created_at: string;
          deleted_at: string | null;
          description: string | null;
          id: string;
          location: string;
          resolution_cost_cents: number | null;
          resolution_note: string | null;
          resolved_at: string | null;
          status: string;
          title: string;
          updated_at: string;
          urgency: string;
          user_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          assigned_professional_name?: string | null;
          category: string;
          created_at?: string;
          deleted_at?: string | null;
          description?: string | null;
          id: string;
          location: string;
          resolution_cost_cents?: number | null;
          resolution_note?: string | null;
          resolved_at?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
          urgency: string;
          user_id: string;
          version?: number;
        };
        Update: {
          assigned_professional_name?: string | null;
          category?: string;
          created_at?: string;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          location?: string;
          resolution_cost_cents?: number | null;
          resolution_note?: string | null;
          resolved_at?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          urgency?: string;
          user_id?: string;
          version?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_ticket_op: { Args: { p_op: Json }; Returns: Json };
      cancel_service: {
        Args: { p_order_id: string };
        Returns: {
          created_at: string;
          id: string;
          notes: string | null;
          preferred_date: string;
          preferred_period: string;
          price_from_cents: number;
          professional_id: string;
          protocol: string | null;
          status: string;
          ticket_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'service_orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      pull_tickets: {
        Args: { p_after_id?: string; p_after_updated_at?: string; p_limit?: number };
        Returns: Json;
      };
      request_service: {
        Args: {
          p_notes?: string;
          p_preferred_date: string;
          p_preferred_period: string;
          p_professional_id: string;
          p_ticket_id: string;
        };
        Returns: {
          created_at: string;
          id: string;
          notes: string | null;
          preferred_date: string;
          preferred_period: string;
          price_from_cents: number;
          professional_id: string;
          protocol: string | null;
          status: string;
          ticket_id: string;
          user_id: string;
        };
        SetofOptions: {
          from: '*';
          to: 'service_orders';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      ticket_transition_allowed: { Args: { p_from: string; p_to: string }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
