-- supabase/migrations/20260508000002_audit_trigger.sql

CREATE OR REPLACE FUNCTION public.log_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.log_history (log_id, plant_id, op, old_data, new_data, changed_by)
    VALUES (NEW.id, NEW.plant_id, 'INSERT', NULL, to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.log_history (log_id, plant_id, op, old_data, new_data, changed_by)
    VALUES (NEW.id, NEW.plant_id, 'UPDATE', to_jsonb(OLD), to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.log_history (log_id, plant_id, op, old_data, new_data, changed_by)
    VALUES (OLD.id, OLD.plant_id, 'DELETE', to_jsonb(OLD), NULL, auth.uid());
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER daily_logs_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.log_changes();
