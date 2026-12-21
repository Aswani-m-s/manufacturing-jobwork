--
-- PostgreSQL database dump
--

\restrict xaC1BEQNQhUw0Fm0wECcWCTQjYZW8MHgXLvzTULUVQmkSFP3t2NY2dwd6MSfMcj

-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: create_job_work(text, uuid, numeric, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_job_work(p_job_number text, p_output_item_id uuid, p_quantity numeric, p_bom_id uuid, p_subcontractor_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_job_id uuid;
  v_process text;
begin
  if p_quantity <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;

  select process_name into v_process
  from bom_headers
  where id = p_bom_id
    and output_item_id = p_output_item_id
    and is_active = true;

  if not found then
    raise exception 'Active BOM not found for output item';
  end if;

  if not exists (
    select 1 from items
    where id = p_output_item_id and is_active = true
  ) then
    raise exception 'Output item is inactive';
  end if;

  if not exists (
    select 1 from subcontractors
    where id = p_subcontractor_id and is_active = true
  ) then
    raise exception 'Subcontractor is inactive';
  end if;

  if not exists (
    select 1 from subcontractor_processes
    where subcontractor_id = p_subcontractor_id
      and lower(process_name) = lower(v_process)
  ) then
    raise exception 'Subcontractor does not offer this process';
  end if;

  if not exists (
    select 1 from bom_inputs
    where bom_id = p_bom_id
  ) then
    raise exception 'BOM has no input materials';
  end if;

  if exists (
    select 1
    from bom_inputs bi
    join items i on i.id = bi.input_item_id
    where bi.bom_id = p_bom_id
      and (bi.input_item_id = p_output_item_id or i.is_active = false)
  ) then
    raise exception 'BOM contains an invalid or inactive input item';
  end if;

  insert into job_works (
    job_number, output_item_id, bom_id,
    subcontractor_id, process_name, planned_quantity
  )
  values (
    p_job_number, p_output_item_id, p_bom_id,
    p_subcontractor_id, v_process, p_quantity
  )
  returning id into v_job_id;

  -- Save the BOM quantities as a permanent job snapshot.
  insert into job_work_inputs (
    job_work_id, input_item_id, required_quantity
  )
  select
    v_job_id,
    input_item_id,
    quantity_per_unit * p_quantity
  from bom_inputs
  where bom_id = p_bom_id;

  return v_job_id;
end;
$$;


--
-- Name: dispatch_job_work(uuid, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dispatch_job_work(p_job_work_id uuid, p_challan_number text, p_items jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_dispatch_id uuid;
  v_job job_works%rowtype;
  v_line record;
  v_available numeric;
  v_required numeric;
  v_dispatched numeric;
begin
  select * into v_job
  from job_works
  where id = p_job_work_id
  for update;

  if not found or v_job.status = 'cancelled' then
    raise exception 'Invalid or cancelled job work';
  end if;

  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Dispatch items are required';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_items)
      as x(item_id uuid, quantity numeric)
    group by item_id
    having count(*) > 1
  ) then
    raise exception 'Duplicate items in dispatch';
  end if;

  insert into dispatches (
    job_work_id, challan_number
  )
  values (
    p_job_work_id, p_challan_number
  )
  returning id into v_dispatch_id;

  for v_line in
    select * from jsonb_to_recordset(p_items)
      as x(item_id uuid, quantity numeric)
  loop
    if v_line.quantity is null or v_line.quantity <= 0 then
      raise exception 'Dispatch quantity must be positive';
    end if;

    select required_quantity into v_required
    from job_work_inputs
    where job_work_id = p_job_work_id
      and input_item_id = v_line.item_id;

    if not found then
      raise exception 'Item is not part of this job BOM';
    end if;

    select coalesce(sum(di.quantity), 0)
    into v_dispatched
    from dispatch_items di
    join dispatches d on d.id = di.dispatch_id
    where d.job_work_id = p_job_work_id
      and di.item_id = v_line.item_id;

    if v_dispatched + v_line.quantity > v_required then
      raise exception 'Dispatch exceeds BOM required quantity';
    end if;

    -- Serialize stock checks for this item.
    perform pg_advisory_xact_lock(
      hashtext(v_line.item_id::text)
    );

    select coalesce(sum(quantity_delta), 0)
    into v_available
    from stock_movements
    where item_id = v_line.item_id
      and location_type = 'factory';

    if v_available < v_line.quantity then
      raise exception 'Insufficient factory stock for item %',
        v_line.item_id;
    end if;

    insert into dispatch_items (
      dispatch_id, item_id, quantity
    )
    values (
      v_dispatch_id, v_line.item_id, v_line.quantity
    );

    insert into stock_movements (
      item_id, location_type, quantity_delta,
      movement_type, reference_id, reason
    )
    values (
      v_line.item_id, 'factory', -v_line.quantity,
      'dispatch', v_dispatch_id, 'Material sent to subcontractor'
    );

    insert into stock_movements (
      item_id, location_type, subcontractor_id,
      quantity_delta, movement_type, reference_id, reason
    )
    values (
      v_line.item_id, 'subcontractor',
      v_job.subcontractor_id, v_line.quantity,
      'dispatch', v_dispatch_id, 'Material received by subcontractor'
    );
  end loop;

  update job_works
  set status = 'dispatched'
  where id = p_job_work_id;

  return v_dispatch_id;
end;
$$;


--
-- Name: prevent_record_mutation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prevent_record_mutation() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  raise exception
    'This record is immutable. Use a reversal or adjustment.';
end;
$$;


--
-- Name: protect_item_master(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.protect_item_master() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if (
    new.item_type is distinct from old.item_type
    or new.uom is distinct from old.uom
  ) and exists (
    select 1 from stock_movements
    where item_id = old.id
  ) then
    raise exception
      'Item type and unit cannot change after stock transactions';
  end if;

  return new;
end;
$$;


--
-- Name: receive_job_work(uuid, text, numeric, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.receive_job_work(p_job_work_id uuid, p_receipt_number text, p_accepted numeric, p_rejected numeric, p_lost numeric) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_receipt_id uuid;
  v_job job_works%rowtype;
  v_previous numeric;
  v_total numeric;
begin
  select * into v_job
  from job_works
  where id = p_job_work_id
  for update;

  if not found or v_job.status in ('created', 'cancelled') then
    raise exception 'Job work cannot receive materials';
  end if;

  if p_accepted < 0 or p_rejected < 0 or p_lost < 0 then
    raise exception 'Return quantities cannot be negative';
  end if;

  v_total := p_accepted + p_rejected + p_lost;

  if v_total <= 0 then
    raise exception 'Enter a return, rejection or loss quantity';
  end if;

  select coalesce(sum(
    ri.accepted_quantity +
    ri.rejected_quantity +
    ri.lost_quantity
  ), 0)
  into v_previous
  from receipt_items ri
  join receipts r on r.id = ri.receipt_id
  where r.job_work_id = p_job_work_id;

  if v_previous + v_total > v_job.planned_quantity then
    raise exception 'Return exceeds planned output quantity';
  end if;

  insert into receipts (
    job_work_id, receipt_number
  )
  values (
    p_job_work_id, p_receipt_number
  )
  returning id into v_receipt_id;

  insert into receipt_items (
    receipt_id, output_item_id,
    accepted_quantity, rejected_quantity, lost_quantity
  )
  values (
    v_receipt_id, v_job.output_item_id,
    p_accepted, p_rejected, p_lost
  );

  -- Only accepted output becomes factory stock.
  if p_accepted > 0 then
    insert into stock_movements (
      item_id, location_type, quantity_delta,
      movement_type, reference_id, reason
    )
    values (
      v_job.output_item_id, 'factory', p_accepted,
      'receipt', v_receipt_id, 'Accepted job work output'
    );
  end if;

  update job_works
  set status = case
    when v_previous + v_total >= v_job.planned_quantity
      then 'completed'
    else 'partially_returned'
  end
  where id = p_job_work_id;

  return v_receipt_id;
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: bom_headers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bom_headers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    output_item_id uuid NOT NULL,
    process_name text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT bom_headers_version_check CHECK ((version > 0))
);


--
-- Name: bom_inputs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bom_inputs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bom_id uuid NOT NULL,
    input_item_id uuid NOT NULL,
    quantity_per_unit numeric(14,4) NOT NULL,
    CONSTRAINT bom_inputs_quantity_per_unit_check CHECK ((quantity_per_unit > (0)::numeric))
);


--
-- Name: dispatch_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dispatch_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    dispatch_id uuid NOT NULL,
    item_id uuid NOT NULL,
    quantity numeric(14,4) NOT NULL,
    CONSTRAINT dispatch_items_quantity_check CHECK ((quantity > (0)::numeric))
);


--
-- Name: dispatches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dispatches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_work_id uuid NOT NULL,
    challan_number text NOT NULL,
    dispatch_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    item_type text NOT NULL,
    uom text NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT items_item_type_check CHECK ((item_type = ANY (ARRAY['Raw Material'::text, 'Finished Good'::text])))
);


--
-- Name: job_work_inputs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_work_inputs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_work_id uuid NOT NULL,
    input_item_id uuid NOT NULL,
    required_quantity numeric(14,4) NOT NULL,
    CONSTRAINT job_work_inputs_required_quantity_check CHECK ((required_quantity > (0)::numeric))
);


--
-- Name: job_works; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_works (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_number text NOT NULL,
    output_item_id uuid NOT NULL,
    bom_id uuid NOT NULL,
    subcontractor_id uuid NOT NULL,
    process_name text NOT NULL,
    planned_quantity numeric(14,4) NOT NULL,
    status text DEFAULT 'created'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT job_works_planned_quantity_check CHECK ((planned_quantity > (0)::numeric)),
    CONSTRAINT job_works_status_check CHECK ((status = ANY (ARRAY['created'::text, 'dispatched'::text, 'partially_returned'::text, 'completed'::text, 'cancelled'::text])))
);


--
-- Name: receipt_input_consumption; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receipt_input_consumption (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    receipt_id uuid NOT NULL,
    item_id uuid NOT NULL,
    consumed_quantity numeric(14,4) NOT NULL,
    CONSTRAINT receipt_input_consumption_consumed_quantity_check CHECK ((consumed_quantity > (0)::numeric))
);


--
-- Name: receipt_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receipt_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    receipt_id uuid NOT NULL,
    output_item_id uuid NOT NULL,
    accepted_quantity numeric(14,4) DEFAULT 0 NOT NULL,
    rejected_quantity numeric(14,4) DEFAULT 0 NOT NULL,
    lost_quantity numeric(14,4) DEFAULT 0 NOT NULL,
    CONSTRAINT receipt_items_accepted_quantity_check CHECK ((accepted_quantity >= (0)::numeric)),
    CONSTRAINT receipt_items_check CHECK ((((accepted_quantity + rejected_quantity) + lost_quantity) > (0)::numeric)),
    CONSTRAINT receipt_items_lost_quantity_check CHECK ((lost_quantity >= (0)::numeric)),
    CONSTRAINT receipt_items_rejected_quantity_check CHECK ((rejected_quantity >= (0)::numeric))
);


--
-- Name: receipts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receipts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_work_id uuid NOT NULL,
    receipt_number text NOT NULL,
    receipt_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: stock_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stock_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    item_id uuid NOT NULL,
    location_type text NOT NULL,
    subcontractor_id uuid,
    quantity_delta numeric(14,4) NOT NULL,
    movement_type text NOT NULL,
    reference_id uuid,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT stock_movements_check CHECK ((((location_type = 'factory'::text) AND (subcontractor_id IS NULL)) OR ((location_type = 'subcontractor'::text) AND (subcontractor_id IS NOT NULL)))),
    CONSTRAINT stock_movements_location_type_check CHECK ((location_type = ANY (ARRAY['factory'::text, 'subcontractor'::text]))),
    CONSTRAINT stock_movements_movement_type_check CHECK ((movement_type = ANY (ARRAY['opening'::text, 'dispatch'::text, 'receipt'::text, 'reversal'::text, 'adjustment'::text, 'material_return'::text]))),
    CONSTRAINT stock_movements_quantity_delta_check CHECK ((quantity_delta <> (0)::numeric))
);


--
-- Name: stock_summary; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.stock_summary AS
 SELECT i.id AS item_id,
    i.code,
    i.name,
    i.uom,
    COALESCE(sum(
        CASE
            WHEN (sm.location_type = 'factory'::text) THEN sm.quantity_delta
            ELSE (0)::numeric
        END), (0)::numeric) AS factory_stock,
    COALESCE(sum(
        CASE
            WHEN (sm.location_type = 'subcontractor'::text) THEN sm.quantity_delta
            ELSE (0)::numeric
        END), (0)::numeric) AS subcontractor_stock
   FROM (public.items i
     LEFT JOIN public.stock_movements sm ON ((sm.item_id = i.id)))
  GROUP BY i.id, i.code, i.name, i.uom;


--
-- Name: subcontractor_processes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subcontractor_processes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subcontractor_id uuid NOT NULL,
    process_name text NOT NULL
);


--
-- Name: subcontractors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subcontractors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    contact_person text,
    phone text,
    email text,
    address text,
    gst_number text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: bom_headers bom_headers_output_item_id_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_headers
    ADD CONSTRAINT bom_headers_output_item_id_version_key UNIQUE (output_item_id, version);


--
-- Name: bom_headers bom_headers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_headers
    ADD CONSTRAINT bom_headers_pkey PRIMARY KEY (id);


--
-- Name: bom_inputs bom_inputs_bom_id_input_item_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_inputs
    ADD CONSTRAINT bom_inputs_bom_id_input_item_id_key UNIQUE (bom_id, input_item_id);


--
-- Name: bom_inputs bom_inputs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_inputs
    ADD CONSTRAINT bom_inputs_pkey PRIMARY KEY (id);


--
-- Name: dispatch_items dispatch_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatch_items
    ADD CONSTRAINT dispatch_items_pkey PRIMARY KEY (id);


--
-- Name: dispatches dispatches_challan_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatches
    ADD CONSTRAINT dispatches_challan_number_key UNIQUE (challan_number);


--
-- Name: dispatches dispatches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatches
    ADD CONSTRAINT dispatches_pkey PRIMARY KEY (id);


--
-- Name: items items_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_code_key UNIQUE (code);


--
-- Name: items items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.items
    ADD CONSTRAINT items_pkey PRIMARY KEY (id);


--
-- Name: job_work_inputs job_work_inputs_job_work_id_input_item_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_work_inputs
    ADD CONSTRAINT job_work_inputs_job_work_id_input_item_id_key UNIQUE (job_work_id, input_item_id);


--
-- Name: job_work_inputs job_work_inputs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_work_inputs
    ADD CONSTRAINT job_work_inputs_pkey PRIMARY KEY (id);


--
-- Name: job_works job_works_job_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_works
    ADD CONSTRAINT job_works_job_number_key UNIQUE (job_number);


--
-- Name: job_works job_works_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_works
    ADD CONSTRAINT job_works_pkey PRIMARY KEY (id);


--
-- Name: receipt_input_consumption receipt_input_consumption_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_input_consumption
    ADD CONSTRAINT receipt_input_consumption_pkey PRIMARY KEY (id);


--
-- Name: receipt_items receipt_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_items
    ADD CONSTRAINT receipt_items_pkey PRIMARY KEY (id);


--
-- Name: receipts receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipts
    ADD CONSTRAINT receipts_pkey PRIMARY KEY (id);


--
-- Name: receipts receipts_receipt_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipts
    ADD CONSTRAINT receipts_receipt_number_key UNIQUE (receipt_number);


--
-- Name: stock_movements stock_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_pkey PRIMARY KEY (id);


--
-- Name: subcontractor_processes subcontractor_processes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcontractor_processes
    ADD CONSTRAINT subcontractor_processes_pkey PRIMARY KEY (id);


--
-- Name: subcontractor_processes subcontractor_processes_subcontractor_id_process_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcontractor_processes
    ADD CONSTRAINT subcontractor_processes_subcontractor_id_process_name_key UNIQUE (subcontractor_id, process_name);


--
-- Name: subcontractors subcontractors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcontractors
    ADD CONSTRAINT subcontractors_pkey PRIMARY KEY (id);


--
-- Name: idx_dispatch_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dispatch_job ON public.dispatches USING btree (job_work_id);


--
-- Name: idx_job_work_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_job_work_status ON public.job_works USING btree (status);


--
-- Name: idx_receipt_job; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receipt_job ON public.receipts USING btree (job_work_id);


--
-- Name: idx_stock_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stock_item ON public.stock_movements USING btree (item_id);


--
-- Name: idx_stock_location; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_stock_location ON public.stock_movements USING btree (location_type, subcontractor_id);


--
-- Name: receipt_input_consumption trg_consumption_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_consumption_immutable BEFORE DELETE OR UPDATE ON public.receipt_input_consumption FOR EACH ROW EXECUTE FUNCTION public.prevent_record_mutation();


--
-- Name: dispatches trg_dispatch_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_dispatch_immutable BEFORE DELETE OR UPDATE ON public.dispatches FOR EACH ROW EXECUTE FUNCTION public.prevent_record_mutation();


--
-- Name: dispatch_items trg_dispatch_items_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_dispatch_items_immutable BEFORE DELETE OR UPDATE ON public.dispatch_items FOR EACH ROW EXECUTE FUNCTION public.prevent_record_mutation();


--
-- Name: items trg_protect_item_master; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_protect_item_master BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.protect_item_master();


--
-- Name: receipt_items trg_receipt_items_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_receipt_items_immutable BEFORE DELETE OR UPDATE ON public.receipt_items FOR EACH ROW EXECUTE FUNCTION public.prevent_record_mutation();


--
-- Name: receipts trg_receipts_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_receipts_immutable BEFORE DELETE OR UPDATE ON public.receipts FOR EACH ROW EXECUTE FUNCTION public.prevent_record_mutation();


--
-- Name: stock_movements trg_stock_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stock_immutable BEFORE DELETE OR UPDATE ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.prevent_record_mutation();


--
-- Name: bom_headers bom_headers_output_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_headers
    ADD CONSTRAINT bom_headers_output_item_id_fkey FOREIGN KEY (output_item_id) REFERENCES public.items(id);


--
-- Name: bom_inputs bom_inputs_bom_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_inputs
    ADD CONSTRAINT bom_inputs_bom_id_fkey FOREIGN KEY (bom_id) REFERENCES public.bom_headers(id);


--
-- Name: bom_inputs bom_inputs_input_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bom_inputs
    ADD CONSTRAINT bom_inputs_input_item_id_fkey FOREIGN KEY (input_item_id) REFERENCES public.items(id);


--
-- Name: dispatch_items dispatch_items_dispatch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatch_items
    ADD CONSTRAINT dispatch_items_dispatch_id_fkey FOREIGN KEY (dispatch_id) REFERENCES public.dispatches(id);


--
-- Name: dispatch_items dispatch_items_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatch_items
    ADD CONSTRAINT dispatch_items_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: dispatches dispatches_job_work_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dispatches
    ADD CONSTRAINT dispatches_job_work_id_fkey FOREIGN KEY (job_work_id) REFERENCES public.job_works(id);


--
-- Name: job_work_inputs job_work_inputs_input_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_work_inputs
    ADD CONSTRAINT job_work_inputs_input_item_id_fkey FOREIGN KEY (input_item_id) REFERENCES public.items(id);


--
-- Name: job_work_inputs job_work_inputs_job_work_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_work_inputs
    ADD CONSTRAINT job_work_inputs_job_work_id_fkey FOREIGN KEY (job_work_id) REFERENCES public.job_works(id);


--
-- Name: job_works job_works_bom_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_works
    ADD CONSTRAINT job_works_bom_id_fkey FOREIGN KEY (bom_id) REFERENCES public.bom_headers(id);


--
-- Name: job_works job_works_output_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_works
    ADD CONSTRAINT job_works_output_item_id_fkey FOREIGN KEY (output_item_id) REFERENCES public.items(id);


--
-- Name: job_works job_works_subcontractor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_works
    ADD CONSTRAINT job_works_subcontractor_id_fkey FOREIGN KEY (subcontractor_id) REFERENCES public.subcontractors(id);


--
-- Name: receipt_input_consumption receipt_input_consumption_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_input_consumption
    ADD CONSTRAINT receipt_input_consumption_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: receipt_input_consumption receipt_input_consumption_receipt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_input_consumption
    ADD CONSTRAINT receipt_input_consumption_receipt_id_fkey FOREIGN KEY (receipt_id) REFERENCES public.receipts(id);


--
-- Name: receipt_items receipt_items_output_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_items
    ADD CONSTRAINT receipt_items_output_item_id_fkey FOREIGN KEY (output_item_id) REFERENCES public.items(id);


--
-- Name: receipt_items receipt_items_receipt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipt_items
    ADD CONSTRAINT receipt_items_receipt_id_fkey FOREIGN KEY (receipt_id) REFERENCES public.receipts(id);


--
-- Name: receipts receipts_job_work_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receipts
    ADD CONSTRAINT receipts_job_work_id_fkey FOREIGN KEY (job_work_id) REFERENCES public.job_works(id);


--
-- Name: stock_movements stock_movements_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.items(id);


--
-- Name: stock_movements stock_movements_subcontractor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_movements
    ADD CONSTRAINT stock_movements_subcontractor_id_fkey FOREIGN KEY (subcontractor_id) REFERENCES public.subcontractors(id);


--
-- Name: subcontractor_processes subcontractor_processes_subcontractor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subcontractor_processes
    ADD CONSTRAINT subcontractor_processes_subcontractor_id_fkey FOREIGN KEY (subcontractor_id) REFERENCES public.subcontractors(id);


--
-- Name: bom_headers Allow public BOM header management; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public BOM header management" ON public.bom_headers TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: bom_inputs Allow public BOM input management; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public BOM input management" ON public.bom_inputs TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: dispatches Allow public dispatch reading; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public dispatch reading" ON public.dispatches FOR SELECT TO authenticated, anon USING (true);


--
-- Name: items Allow public item management; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public item management" ON public.items TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: items Allow public item reading; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public item reading" ON public.items FOR SELECT TO authenticated, anon USING (true);


--
-- Name: job_work_inputs Allow public job work inputs reading; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public job work inputs reading" ON public.job_work_inputs FOR SELECT TO authenticated, anon USING (true);


--
-- Name: job_works Allow public job work reading; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public job work reading" ON public.job_works FOR SELECT TO authenticated, anon USING (true);


--
-- Name: receipts Allow public receipt reading; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public receipt reading" ON public.receipts FOR SELECT TO authenticated, anon USING (true);


--
-- Name: stock_movements Allow public stock movement reading; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public stock movement reading" ON public.stock_movements FOR SELECT TO authenticated, anon USING (true);


--
-- Name: subcontractors Allow public subcontractor management; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public subcontractor management" ON public.subcontractors TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: subcontractor_processes Allow public subcontractor process management; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow public subcontractor process management" ON public.subcontractor_processes TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: bom_headers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.bom_headers ENABLE ROW LEVEL SECURITY;

--
-- Name: bom_inputs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.bom_inputs ENABLE ROW LEVEL SECURITY;

--
-- Name: dispatch_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dispatch_items ENABLE ROW LEVEL SECURITY;

--
-- Name: dispatches; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.dispatches ENABLE ROW LEVEL SECURITY;

--
-- Name: items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

--
-- Name: job_work_inputs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.job_work_inputs ENABLE ROW LEVEL SECURITY;

--
-- Name: job_works; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.job_works ENABLE ROW LEVEL SECURITY;

--
-- Name: bom_headers manage_master; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY manage_master ON public.bom_headers TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: bom_inputs manage_master; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY manage_master ON public.bom_inputs TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: items manage_master; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY manage_master ON public.items TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: subcontractor_processes manage_master; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY manage_master ON public.subcontractor_processes TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: subcontractors manage_master; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY manage_master ON public.subcontractors TO authenticated, anon USING (true) WITH CHECK (true);


--
-- Name: bom_headers read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.bom_headers FOR SELECT TO authenticated, anon USING (true);


--
-- Name: bom_inputs read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.bom_inputs FOR SELECT TO authenticated, anon USING (true);


--
-- Name: dispatch_items read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.dispatch_items FOR SELECT TO authenticated, anon USING (true);


--
-- Name: dispatches read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.dispatches FOR SELECT TO authenticated, anon USING (true);


--
-- Name: items read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.items FOR SELECT TO authenticated, anon USING (true);


--
-- Name: job_work_inputs read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.job_work_inputs FOR SELECT TO authenticated, anon USING (true);


--
-- Name: job_works read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.job_works FOR SELECT TO authenticated, anon USING (true);


--
-- Name: receipt_input_consumption read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.receipt_input_consumption FOR SELECT TO authenticated, anon USING (true);


--
-- Name: receipt_items read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.receipt_items FOR SELECT TO authenticated, anon USING (true);


--
-- Name: receipts read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.receipts FOR SELECT TO authenticated, anon USING (true);


--
-- Name: stock_movements read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.stock_movements FOR SELECT TO authenticated, anon USING (true);


--
-- Name: subcontractor_processes read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.subcontractor_processes FOR SELECT TO authenticated, anon USING (true);


--
-- Name: subcontractors read_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY read_public ON public.subcontractors FOR SELECT TO authenticated, anon USING (true);


--
-- Name: receipt_input_consumption; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.receipt_input_consumption ENABLE ROW LEVEL SECURITY;

--
-- Name: receipt_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.receipt_items ENABLE ROW LEVEL SECURITY;

--
-- Name: receipts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

--
-- Name: stock_movements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

--
-- Name: subcontractor_processes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subcontractor_processes ENABLE ROW LEVEL SECURITY;

--
-- Name: subcontractors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subcontractors ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict xaC1BEQNQhUw0Fm0wECcWCTQjYZW8MHgXLvzTULUVQmkSFP3t2NY2dwd6MSfMcj

