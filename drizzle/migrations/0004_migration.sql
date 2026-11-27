DO $$ DECLARE f text; BEGIN
FOREACH f IN ARRAY ARRAY[
 'public.adjust_inventory(text,text,integer,integer,text,uuid)','public.allow_submission(text)','public.claim_customer_orders()','public.create_customer_profile()','public.deduct_order_stock()','public.import_inventory(jsonb,uuid)','public.link_completed_checkout()','public.management_event()','public.submit_return(uuid,uuid,jsonb,text)','public.update_return_request(uuid,text,text,text,uuid)','public.save_incomplete_checkout(uuid,text,bigint,jsonb)','public.convert_incomplete_checkout(uuid,jsonb,uuid,text)','public.incomplete_checkout_stats()','public.protect_super_admin()']
LOOP EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f); EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f); END LOOP;
FOREACH f IN ARRAY ARRAY['public.admin_permission(text)','public.is_staff(uuid)','public.has_role(uuid,app_role)']
LOOP EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f); EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', f); END LOOP;
END $$;