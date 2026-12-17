CREATE SEQUENCE public.profile_ssid_seq AS bigint;
ALTER TABLE public.profiles ADD COLUMN ssid text;
WITH numbered AS (
 SELECT id, row_number() OVER (ORDER BY created_at ASC NULLS LAST, id ASC) AS n FROM public.profiles
)
UPDATE public.profiles p SET ssid = 'SS-' || lpad(numbered.n::text, greatest(6, length(numbered.n::text)), '0') FROM numbered WHERE p.id = numbered.id;
SELECT setval('public.profile_ssid_seq', greatest((SELECT count(*) FROM public.profiles), 1), (SELECT count(*) > 0 FROM public.profiles));
CREATE UNIQUE INDEX profiles_ssid_key ON public.profiles(ssid);
CREATE OR REPLACE FUNCTION public.assign_permanent_profile_ssid() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE serial_number text;
BEGIN
 IF TG_OP = 'INSERT' THEN
  serial_number := nextval('public.profile_ssid_seq'::regclass)::text;
  NEW.ssid := 'SS-' || lpad(serial_number, greatest(6, length(serial_number)), '0');
 ELSIF NEW.ssid IS DISTINCT FROM OLD.ssid THEN
  RAISE EXCEPTION 'A user SSID cannot be changed' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON SEQUENCE public.profile_ssid_seq FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_permanent_profile_ssid() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER assign_permanent_profile_ssid BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.assign_permanent_profile_ssid();
COMMENT ON COLUMN public.profiles.ssid IS 'Immutable system-assigned identity. Numeric suffix has at least six digits; sequence gaps are permitted.';
DO $$
DECLARE total bigint; distinct_ssids bigint; invalid bigint;
BEGIN
 SELECT count(*), count(DISTINCT ssid), count(*) FILTER (WHERE ssid IS NULL OR ssid !~ '^SS-[0-9]{6,}$') INTO total, distinct_ssids, invalid FROM public.profiles;
 IF total <> distinct_ssids OR invalid <> 0 THEN RAISE EXCEPTION 'SSID backfill validation failed'; END IF;
END;
$$;