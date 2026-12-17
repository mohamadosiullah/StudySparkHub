ALTER TABLE public.profiles ALTER COLUMN ssid SET NOT NULL;
DO $$
DECLARE first_ssid text; second_ssid text; unchanged_ssid text;
BEGIN
 CREATE TEMP TABLE ssid_rule_test (id integer PRIMARY KEY, ssid text UNIQUE NOT NULL, full_name text) ON COMMIT DROP;
 CREATE TRIGGER test_assign_ssid BEFORE INSERT OR UPDATE ON ssid_rule_test FOR EACH ROW EXECUTE FUNCTION public.assign_permanent_profile_ssid();
 INSERT INTO ssid_rule_test(id, ssid) VALUES (1, 'SS-999999') RETURNING ssid INTO first_ssid;
 INSERT INTO ssid_rule_test(id) VALUES (2) RETURNING ssid INTO second_ssid;
 IF first_ssid = second_ssid OR first_ssid = 'SS-999999' OR first_ssid !~ '^SS-[0-9]{6,}$' OR second_ssid !~ '^SS-[0-9]{6,}$' THEN
  RAISE EXCEPTION 'Automatic unique SSID assignment test failed';
 END IF;
 BEGIN
  UPDATE ssid_rule_test SET ssid = 'SS-123456' WHERE id = 1;
  RAISE EXCEPTION 'Immutable SSID test failed';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 UPDATE ssid_rule_test SET full_name = 'Updated test name' WHERE id = 1 RETURNING ssid INTO unchanged_ssid;
 IF unchanged_ssid IS DISTINCT FROM first_ssid THEN RAISE EXCEPTION 'Profile edit preservation test failed'; END IF;
END;
$$;