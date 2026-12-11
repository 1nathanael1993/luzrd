import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export interface AppConfig {
  report_radius_m: number;
  min_weight_to_activate: number;
  restore_threshold: number;
}

const DEFAULT_CONFIG: AppConfig = {
  report_radius_m: 1000,
  min_weight_to_activate: 1.5,
  restore_threshold: 0.75,
};

export function useAppConfig() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Fetch inicial
    const fetchConfig = async () => {
      try {
        const { data, error } = await (supabase.from("app_settings") as any)
          .select("*")
          .eq("key", "outage_config")
          .single();

        if (error) throw error;
        if (data && (data as any).value) {
          setConfig((prev) => ({
            ...prev,
            ...((data as any).value as AppConfig),
          }));
        }
      } catch (err) {
        console.error("Error fetching app config:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();

    // 2. Suscripción a cambios en tiempo real
    const channel = supabase
      .channel("app_settings_changes")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "app_settings",
          filter: "key=eq.'outage_config'",
        },
        (payload) => {
          if (payload.new && "value" in payload.new) {
            const newValue = payload.new.value as AppConfig;
            console.log("App config updated in realtime:", newValue);
            setConfig((prev) => ({ ...prev, ...newValue }));
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return { config, loading };
}
