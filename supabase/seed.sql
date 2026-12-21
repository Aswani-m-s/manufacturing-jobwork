--
-- PostgreSQL database dump
--

\restrict rzJAkd6CPHuPeiRmCqaMUBXRh4xcbPxxdRTDWkrreH420Y5f8NHnSdV84yij7jm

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
-- Data for Name: items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.items (id, code, name, item_type, uom, description, is_active, created_at) VALUES ('16d6cdc2-3e3a-4a69-b90d-7435feff5c59', 'RM-001', 'Steel Sheet', 'Raw Material', 'Kg', 'Raw material for manufacturing', true, '2026-12-21 09:00:55.146317+00');
INSERT INTO public.items (id, code, name, item_type, uom, description, is_active, created_at) VALUES ('1f9b092d-ef5e-448c-a8c0-808903f86710', 'FG-001', 'Steel Chair', 'Finished Good', 'Nos', NULL, true, '2026-12-21 09:06:01.256015+00');



--
-- Data for Name: bom_headers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.bom_headers (id, output_item_id, process_name, version, is_active, created_at) VALUES ('104a3c0d-ab28-46d5-aa59-304f9a8390fd', '1f9b092d-ef5e-448c-a8c0-808903f86710', 'Fabrication', 1, true, '2026-12-21 09:16:34.117547+00');


--
-- Data for Name: bom_inputs; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.bom_inputs (id, bom_id, input_item_id, quantity_per_unit) VALUES ('d3ea452a-10c8-4ddd-b06c-9fe049b8cbb0', '104a3c0d-ab28-46d5-aa59-304f9a8390fd', '16d6cdc2-3e3a-4a69-b90d-7435feff5c59', 2.0000);


--
-- Data for Name: subcontractors; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.subcontractors (id, name, contact_person, phone, email, address, gst_number, is_active, created_at) VALUES ('592e9211-cee2-4615-8759-40fdf1b4116b', 'ABC Engineering Works', 'Rajesh', '1234567890', 'abc@example.com', 'Coimbatore, Tamil Nadu', NULL, true, '2026-12-21 09:27:14.076072+00');


--
-- Data for Name: subcontractor_processes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.subcontractor_processes (id, subcontractor_id, process_name) VALUES ('f9ec23e7-fced-4fd5-b3cd-c755eac46455', '592e9211-cee2-4615-8759-40fdf1b4116b', 'Fabrication');


--
-- PostgreSQL database dump complete
--

\unrestrict rzJAkd6CPHuPeiRmCqaMUBXRh4xcbPxxdRTDWkrreH420Y5f8NHnSdV84yij7jm

