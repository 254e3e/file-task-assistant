CREATE OR REPLACE FUNCTION public.adjust_inventory(_product text, _mode text, _quantity integer, _threshold integer, _reason text, _actor uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE r public.inventory_levels; n integer; BEGIN IF _mode NOT IN('set','increase','decrease') OR _quantity<0 OR _threshold<0 OR length(trim(_reason))<3 THEN RAISE EXCEPTION 'Invalid adjustment'; END IF; PERFORM pg_advisory_xact_lock(hashtextextended(_product,0)); SELECT * INTO r FROM public.inventory_levels WHERE product_id=_product FOR UPDATE; IF NOT FOUND AND _mode<>'set' THEN RAISE EXCEPTION 'Count stock before increasing or decreasing'; END IF; n=CASE _mode WHEN 'set' THEN _quantity WHEN 'increase' THEN r.quantity+_quantity ELSE r.quantity-_quantity END; IF n<0 THEN RAISE EXCEPTION 'Stock cannot be negative'; END IF; INSERT INTO public.inventory_levels(product_id,quantity,low_threshold) VALUES(_product,n,_threshold) ON CONFLICT(product_id) DO UPDATE SET quantity=n,low_threshold=_threshold,updated_at=now(); INSERT INTO public.stock_movements(product_id,before_quantity,after_quantity,reason,actor) VALUES(_product,r.quantity,n,_reason,_actor); INSERT INTO public.admin_activity(actor,action,target,details) VALUES(_actor,'Inventory adjusted',_product,jsonb_build_object('before',r.quantity,'after',n,'reason',_reason)); RETURN n; END; $function$


CREATE OR REPLACE FUNCTION public.admin_permission(_section text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT EXISTS(SELECT 1 FROM public.admin_access WHERE user_id=auth.uid() AND active AND(role='super_admin' OR _section=ANY(permissions))) $function$


CREATE OR REPLACE FUNCTION public.allow_submission(_key text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE r public.submission_limits; BEGIN INSERT INTO public.submission_limits(key) VALUES(_key) ON CONFLICT DO NOTHING; SELECT * INTO r FROM public.submission_limits WHERE key=[REDACTED] FOR UPDATE; IF r.window_start<now()-interval '1 hour' THEN UPDATE public.submission_limits SET window_start=now(),attempts=1 WHERE key=[REDACTED] RETURN true; END IF; UPDATE public.submission_limits SET attempts=attempts+1 WHERE key=[REDACTED] RETURN r.attempts<10; END; $function$


CREATE OR REPLACE FUNCTION public.claim_customer_orders()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN IF NEW.email_confirmed_at IS NOT NULL THEN UPDATE public.checkout_orders SET user_id=NEW.id WHERE user_id IS NULL AND lower(billing->>'email')=lower(NEW.email); END IF; RETURN NEW; END; $function$


CREATE OR REPLACE FUNCTION public.convert_incomplete_checkout(_id uuid, _order jsonb, _actor uuid, _email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE abandoned public.incomplete_orders; completed public.checkout_orders; fresh boolean=false; BEGIN SELECT * INTO abandoned FROM public.incomplete_orders WHERE id=_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Incomplete order not found'; END IF; IF abandoned.converted_order_id IS NOT NULL THEN SELECT * INTO completed FROM public.checkout_orders WHERE id=abandoned.converted_order_id; RETURN jsonb_build_object('order',to_jsonb(completed),'created',false); END IF; INSERT INTO public.checkout_orders(submission_id,order_number,customer_name,billing,shipping_address,items,shipping_method,shipping_label,payment_method,notes,subtotal,shipping_fee,vat_rate,vat_amount,total,quote_required,coupon_code,discount) SELECT abandoned.session_id,'CM-'||upper(substr(gen_random_uuid()::text,1,12)),_order->>'customer_name',_order->'billing',_order->'shipping_address',_order->'items',_order->>'shipping_method',_order->>'shipping_label','cod',coalesce(_order->>'notes',''),(_order->>'subtotal')::numeric,(_order->>'shipping_fee')::numeric,(_order->>'vat_rate')::numeric,(_order->>'vat_amount')::numeric,(_order->>'total')::numeric,(_order->>'quote_required')::boolean,coalesce(_order->>'coupon_code',''),coalesce((_order->>'discount')::numeric,0) ON CONFLICT(submission_id) DO NOTHING RETURNING * INTO completed; IF FOUND THEN fresh=true; ELSE SELECT * INTO completed FROM public.checkout_orders WHERE submission_id=abandoned.session_id; END IF; UPDATE public.incomplete_orders SET status='converted',converted_order_id=completed.id,last_activity_at=now() WHERE id=_id; IF fresh THEN INSERT INTO public.order_status_history(order_id,status,note,changed_by,changed_by_email) VALUES(completed.id,'pending','Recovered from incomplete checkout',_actor,_email); INSERT INTO public.admin_activity(actor,actor_email,action,target) VALUES(_actor,_email,'Incomplete order converted',completed.order_number); IF completed.discount>0 THEN UPDATE public.coupons SET used_count=used_count+1 WHERE code=completed.coupon_code; END IF; END IF; RETURN jsonb_build_object('order',to_jsonb(completed),'created',fresh); END; $function$


CREATE OR REPLACE FUNCTION public.create_customer_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN INSERT INTO public.profiles(id,full_name,phone) VALUES(NEW.id,left(coalesce(NEW.raw_user_meta_data->>'full_name',NEW.raw_user_meta_data->>'name',''),120),left(coalesce(NEW.raw_user_meta_data->>'phone',''),30)) ON CONFLICT(id) DO NOTHING; RETURN NEW; END; $function$


CREATE OR REPLACE FUNCTION public.deduct_order_stock()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE line record; r public.inventory_levels; BEGIN FOR line IN SELECT value->>'id' product_id,sum((value->>'qty')::integer) qty FROM jsonb_array_elements(NEW.items) GROUP BY value->>'id' ORDER BY value->>'id' LOOP SELECT * INTO r FROM public.inventory_levels WHERE product_id=line.product_id FOR UPDATE; IF FOUND THEN IF r.quantity<line.qty THEN RAISE EXCEPTION 'Insufficient stock'; END IF; UPDATE public.inventory_levels SET quantity=quantity-line.qty,updated_at=now() WHERE product_id=line.product_id; INSERT INTO public.stock_movements(product_id,before_quantity,after_quantity,reason,order_id) VALUES(line.product_id,r.quantity,r.quantity-line.qty,'Order placed',NEW.id); END IF; END LOOP; RETURN NEW; END; $function$


CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT (_user_id=auth.uid() OR auth.role()='service_role') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $function$


CREATE OR REPLACE FUNCTION public.import_inventory(_rows jsonb, _actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE r jsonb; BEGIN FOR r IN SELECT value FROM jsonb_array_elements(_rows) ORDER BY value->>'id' LOOP PERFORM public.adjust_inventory(r->>'id','set',(r->>'quantity')::integer,(r->>'threshold')::integer,'Stock list import',_actor); END LOOP; END; $function$


CREATE OR REPLACE FUNCTION public.incomplete_checkout_stats()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT jsonb_build_object('incomplete',count(*) FILTER(WHERE status='incomplete'),'today',count(*) FILTER(WHERE status='incomplete' AND(created_at AT TIME ZONE 'Asia/Dubai')::date=(now() AT TIME ZONE 'Asia/Dubai')::date),'recovered',count(*) FILTER(WHERE status IN('recovered','converted')),'revenue',coalesce(sum(total) FILTER(WHERE status IN('incomplete','recovered')),0)) FROM public.incomplete_orders $function$


CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ SELECT (_user_id=auth.uid() OR auth.role()='service_role') AND EXISTS(SELECT 1 FROM public.admin_access WHERE user_id=_user_id AND active) $function$


CREATE OR REPLACE FUNCTION public.link_completed_checkout()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN UPDATE public.incomplete_orders SET status='converted',converted_order_id=NEW.id,last_activity_at=now() WHERE session_id=NEW.submission_id AND converted_order_id IS NULL; RETURN NEW; END; $function$


CREATE OR REPLACE FUNCTION public.management_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ BEGIN IF TG_TABLE_NAME='checkout_orders' THEN INSERT INTO public.admin_notifications(section,title,target) VALUES('orders','New order '||NEW.order_number,NEW.id::text); ELSIF TG_TABLE_NAME='profiles' THEN INSERT INTO public.admin_notifications(section,title,target) VALUES('customers','New customer',NEW.id::text); ELSIF TG_TABLE_NAME='contact_messages' THEN INSERT INTO public.admin_notifications(section,title,target) VALUES('messages','New contact message',NEW.id::text); ELSIF TG_TABLE_NAME='return_requests' THEN INSERT INTO public.admin_notifications(section,title,target) VALUES('returns','New return request',NEW.id::text); ELSIF TG_TABLE_NAME='inventory_levels' AND NEW.quantity<=NEW.low_threshold THEN INSERT INTO public.admin_notifications(section,title,target) VALUES('inventory',CASE WHEN NEW.quantity=0 THEN 'Out of stock' ELSE 'Low stock' END,NEW.product_id); END IF; RETURN NEW; END; $function$


CREATE OR REPLACE FUNCTION public.protect_super_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ BEGIN PERFORM pg_advisory_xact_lock(77261114); IF OLD.role='super_admin' AND OLD.active AND(TG_OP='DELETE' OR NOT NEW.active OR NEW.role<>'super_admin') AND NOT EXISTS(SELECT 1 FROM public.admin_access WHERE role='super_admin' AND active AND user_id<>OLD.user_id) THEN RAISE EXCEPTION 'The last active Super Admin cannot be removed or disabled'; END IF; IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END; $function$


CREATE OR REPLACE FUNCTION public.save_incomplete_checkout(_session uuid, _hash text, _revision bigint, _snapshot jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE row public.incomplete_orders; BEGIN INSERT INTO public.incomplete_orders(session_id,token_hash) VALUES(_session,_hash) ON CONFLICT(session_id) DO NOTHING; SELECT * INTO row FROM public.incomplete_orders WHERE session_id=_session FOR UPDATE; IF row.token_hash<>_hash THEN RAISE EXCEPTION 'Invalid checkout session'; END IF; IF row.status='converted' OR row.revision>=_revision THEN RETURN false; END IF; UPDATE public.incomplete_orders SET billing=row.billing||coalesce(_snapshot->'billing','{}'::jsonb),shipping_address=CASE WHEN _snapshot ? 'shipping_address' THEN _snapshot->'shipping_address' ELSE row.shipping_address END,customer_name=trim(coalesce(_snapshot->'billing'->>'first_name',row.billing->>'first_name','')||' '||coalesce(_snapshot->'billing'->>'last_name',row.billing->>'last_name','')),phone=coalesce(_snapshot->'billing'->>'phone',row.phone),email=coalesce(_snapshot->'billing'->>'email',row.email),items=coalesce(_snapshot->'items',row.items),shipping_method=coalesce(_snapshot->>'shipping_method',row.shipping_method),notes=coalesce(_snapshot->>'notes',row.notes),coupon_code=coalesce(_snapshot->>'coupon_code',row.coupon_code),subtotal=coalesce((_snapshot->>'subtotal')::numeric,row.subtotal),shipping_fee=coalesce((_snapshot->>'shipping_fee')::numeric,row.shipping_fee),vat_amount=coalesce((_snapshot->>'vat_amount')::numeric,row.vat_amount),total=coalesce((_snapshot->>'total')::numeric,row.total),quote_required=coalesce((_snapshot->>'quote_required')::boolean,row.quote_required),revision=_revision,last_activity_at=now() WHERE id=row.id; RETURN true; END; $function$


CREATE OR REPLACE FUNCTION public.submit_return(_order uuid, _user uuid, _items jsonb, _reason text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE o public.checkout_orders; line jsonb; ordered integer; used integer; rid uuid; BEGIN SELECT * INTO o FROM public.checkout_orders WHERE id=_order AND user_id=_user FOR UPDATE; IF NOT FOUND OR o.status IN('cancelled','refunded') THEN RAISE EXCEPTION 'Order unavailable for return'; END IF; IF jsonb_array_length(_items)<1 OR length(trim(_reason))<5 THEN RAISE EXCEPTION 'Invalid return'; END IF; IF(SELECT count(*) FROM jsonb_array_elements(_items))<>(SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(_items)) THEN RAISE EXCEPTION 'Duplicate return items'; END IF; FOR line IN SELECT value FROM jsonb_array_elements(_items) LOOP SELECT sum((value->>'qty')::integer) INTO ordered FROM jsonb_array_elements(o.items) WHERE value->>'id'=line->>'id'; SELECT coalesce(sum((i.value->>'qty')::integer),0) INTO used FROM public.return_requests r CROSS JOIN LATERAL jsonb_array_elements(r.items) i WHERE r.order_id=_order AND r.status<>'rejected' AND i.value->>'id'=line->>'id'; IF ordered IS NULL OR(line->>'qty')::integer<1 OR used+(line->>'qty')::integer>ordered THEN RAISE EXCEPTION 'Return quantity exceeds ordered quantity'; END IF; END LOOP; INSERT INTO public.return_requests(order_id,user_id,customer_name,items,reason) VALUES(_order,_user,o.customer_name,_items,_reason) RETURNING id INTO rid; INSERT INTO public.return_history(return_id,status,refund_status,note,actor) VALUES(rid,'pending','not_requested','Customer request',_user); RETURN rid; END; $function$


CREATE OR REPLACE FUNCTION public.update_return_request(_id uuid, _status text, _refund text, _note text, _actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE r public.return_requests; p text; BEGIN SELECT * INTO r FROM public.return_requests WHERE id=_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Return not found'; END IF; SELECT payment_status INTO p FROM public.checkout_orders WHERE id=r.order_id; IF _refund='refunded' AND p NOT IN('paid','refunded') THEN RAISE EXCEPTION 'Unpaid orders cannot be financially refunded'; END IF; UPDATE public.return_requests SET status=_status,refund_status=_refund,internal_notes=_note,updated_at=now() WHERE id=_id; INSERT INTO public.return_history(return_id,status,refund_status,note,actor) VALUES(_id,_status,_refund,_note,_actor); END; $function$
