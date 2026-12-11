/**
 * Tipos generados para Supabase (LuzRD).
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type OutageReportType =
  | "MANUAL"
  | "WIFI_DROP"
  | "CHARGER_DROP"
  | "AUTOMATIC_PREDICTION"
  | "REMOTE";
export type OutageStatus = "SIN_LUZ" | "CON_LUZ";
export type OutageStatusState =
  | "ACTIVE"
  | "RESOLVING"
  | "RESTORED"
  | "UNSTABLE";

export interface Profile {
  id: string;
  username: string | null;
  trust_score: number;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
  last_known_location?: unknown;
  last_location_updated_at?: string | null;
  expo_push_token?: string | null;
}

export interface OutageReport {
  id: string;
  user_id: string;
  location: string;
  report_type: OutageReportType;
  status: OutageStatus;
  created_at: string;
  weight?: number;
  gps_verified?: boolean;
}

export interface ActiveOutage {
  id: string;
  center_location: string;
  report_count: number;
  first_report_at: string;
  last_report_at: string;
  created_at: string;
  notified_at: string | null;
}

export interface ActiveOutageGeo {
  id: string;
  lat: number;
  lng: number;
  report_count: number;
  first_report_at: string;
  last_report_at: string;
  created_at: string;
  status?: OutageStatusState;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & { id: string };
        Update: Partial<Omit<Profile, "id">>;
      };
      outage_reports: {
        Row: OutageReport;
        Insert: {
          id?: string;
          user_id: string;
          location: string;
          report_type: OutageReportType;
          status: OutageStatus;
          created_at?: string;
          weight?: number;
          gps_verified?: boolean;
        };
        Update: {
          id?: string;
          user_id?: string;
          location?: string;
          report_type?: OutageReportType;
          status?: OutageStatus;
          created_at?: string;
          weight?: number;
          gps_verified?: boolean;
        };
      };
      active_outages: {
        Row: ActiveOutage;
        Insert: {
          id?: string;
          center_location: string;
          report_count: number;
          first_report_at: string;
          last_report_at: string;
          created_at?: string;
          notified_at?: string | null;
        };
        Update: {
          id?: string;
          center_location?: string;
          report_count?: number;
          first_report_at?: string;
          last_report_at?: string;
          created_at?: string;
          notified_at?: string | null;
        };
      };
      user_saved_locations: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          location: string;
          notify_enabled: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          location?: string;
          notify_enabled?: boolean;
          created_at?: string;
          lat?: number;
          lng?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          location?: string;
          notify_enabled?: boolean;
          created_at?: string;
          lat?: number;
          lng?: number;
        };
      };
      app_settings: {
        Row: {
          key: string;
          value: Json;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: Json;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: Json;
          updated_at?: string;
        };
      };
      grid_status: {
        Row: {
          h3_index: string;
          status: string;
          sin_luz_count: number;
          con_luz_count: number;
          total_weight: number;
          last_update_at: string;
          service_ratio: number;
        };
        Insert: never;
        Update: never;
      };
      raw_reports: {
        Row: {
          id: string;
          device_hash: string;
          h3_index: string;
          status: string;
          report_type: string;
          ip_address: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
      };
    };
    Views: {
      active_outages_geo: {
        Row: ActiveOutageGeo;
      };
    };
    Functions: {
      adjust_trust_score: {
        Args: { p_user_id: string; p_delta: number };
        Returns: void;
      };
      ban_user_low_trust: {
        Args: { p_user_id: string };
        Returns: void;
      };
      insert_outage_report: {
        Args: {
          p_user_id: string;
          p_lat: number;
          p_lng: number;
          p_report_type: string;
          p_status: string;
          p_gps_verified?: boolean;
        };
        Returns: {
          ok: boolean;
          report_id: string | null;
          reason: string | null;
          confirmed: boolean | null;
        };
      };
      get_zone_status: {
        Args: { p_lat: number; p_lng: number; p_radius_m: number };
        Returns: {
          unstable: boolean;
          stability: string;
          message: string | null;
          sin_luz_count_24h: number;
        };
      };
      upsert_profile_location: {
        Args: { p_user_id: string; p_lat: number; p_lng: number };
        Returns: void;
      };
      add_saved_location: {
        Args: { p_name: string; p_lat: number; p_lng: number };
        Returns: {
          ok: boolean;
          id: string | null;
          reason: string | null;
        };
      };
      get_zone_outage_prediction: {
        Args: { p_lat: number; p_lng: number };
        Returns: {
          formatted_time: string;
          is_fallback: boolean;
          avg_minutes: number;
        };
      };
      get_user_monthly_impact: {
        Args: { p_user_id: string };
        Returns: {
          total_minutes: number;
          total_hours: number;
        };
      };
      get_saved_locations_with_coords: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          name: string;
          notify_enabled: boolean;
          created_at: string;
          lat: number;
          lng: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
