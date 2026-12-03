-- Reglas del modelo que no se expresan con columnas: seguridad (RLS), integridad
-- del historial de estados (REST-001, REGN-003), encuestas (REST-003), alta de
-- usuarios desde Supabase Auth, almacén de ficheros y reintento de correos.

-- Esquema privado: no lo expone la API REST de Supabase.
CREATE SCHEMA IF NOT EXISTS privado;--> statement-breakpoint
REVOKE ALL ON SCHEMA privado FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON SCHEMA privado FROM anon, authenticated;--> statement-breakpoint

-- ─── Seguridad: la capa de negocio es la única puerta a los datos ───────────
-- La app accede con su propio rol de servidor; la API REST pública (clave
-- publishable) no puede leer ni escribir ninguna tabla (RQNF-010, RQNF-011).
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;--> statement-breakpoint

-- ─── REST-001 / REGN-001 / REGN-003: historial de estados ──────────────────
CREATE OR REPLACE FUNCTION privado.aplicar_cambio_estado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.estado <> 'PENDIENTE' AND NOT EXISTS (
    SELECT 1 FROM public.cambios_estado WHERE porte_id = NEW.porte_id AND id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'El primer estado de un porte debe ser PENDIENTE (REST-001)';
  END IF;
  UPDATE public.portes
     SET estado_actual   = NEW.estado,
         tuvo_incidencia = tuvo_incidencia OR NEW.estado = 'INCIDENTADO',
         actualizado_en  = now()
   WHERE id = NEW.porte_id;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER al_registrar_cambio_estado
  AFTER INSERT ON public.cambios_estado
  FOR EACH ROW EXECUTE FUNCTION privado.aplicar_cambio_estado();--> statement-breakpoint

CREATE OR REPLACE FUNCTION privado.historial_inmutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'El historial de estados no se puede modificar (REGN-003)';
END $$;--> statement-breakpoint
CREATE TRIGGER historial_inmutable
  BEFORE UPDATE ON public.cambios_estado
  FOR EACH ROW EXECUTE FUNCTION privado.historial_inmutable();--> statement-breakpoint

-- ─── REST-003: solo valora un cliente del porte, y solo si está COMPLETADO ─
CREATE OR REPLACE FUNCTION privado.validar_encuesta()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.portes p
     WHERE p.id = NEW.porte_id AND p.estado_actual = 'COMPLETADO' AND p.eliminado_en IS NULL
  ) THEN
    RAISE EXCEPTION 'Solo se puede valorar un porte completado (REST-003)';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.ordenes_carga o
     WHERE o.porte_id = NEW.porte_id AND o.cliente_id = NEW.cliente_id
  ) THEN
    RAISE EXCEPTION 'El cliente no tiene ninguna orden de carga en este porte (REST-003)';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER validar_encuesta
  BEFORE INSERT ON public.encuestas
  FOR EACH ROW EXECUTE FUNCTION privado.validar_encuesta();--> statement-breakpoint

-- ─── Alta de usuarios (CU-011) ─────────────────────────────────────────────
-- Cada cuenta de Supabase Auth crea su Usuario y su Cliente/Empleado en la misma
-- transacción. El rol EMPLEADO solo se puede asignar desde el servidor
-- (app_metadata); cualquier registro público es siempre CLIENTE (RQG-004).
CREATE OR REPLACE FUNCTION privado.crear_usuario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_meta   jsonb := coalesce(NEW.raw_user_meta_data, '{}'::jsonb);
  v_app    jsonb := coalesce(NEW.raw_app_meta_data, '{}'::jsonb);
  v_rol    public.rol_usuario := CASE WHEN v_app->>'rol' = 'EMPLEADO'
                                      THEN 'EMPLEADO'::public.rol_usuario
                                      ELSE 'CLIENTE'::public.rol_usuario END;
  v_nombre_usuario text := left(coalesce(nullif(btrim(v_meta->>'nombre_usuario'), ''),
                                         split_part(NEW.email, '@', 1)), 60);
BEGIN
  INSERT INTO public.usuarios (id, nombre_usuario, email, rol)
  VALUES (NEW.id, v_nombre_usuario, NEW.email, v_rol);

  IF v_rol = 'EMPLEADO' THEN
    INSERT INTO public.empleados (usuario_id, nombre, puesto)
    VALUES (NEW.id,
            left(coalesce(nullif(btrim(v_app->>'nombre'), ''), v_nombre_usuario), 120),
            left(v_app->>'puesto', 120));
  ELSE
    INSERT INTO public.clientes (usuario_id, nombre, persona_contacto, telefono, email,
                                 domicilio_oficinas, domicilio_cargas, forma_pago)
    VALUES (NEW.id,
            left(coalesce(nullif(btrim(v_meta->>'nombre'), ''), v_nombre_usuario), 200),
            left(v_meta->>'persona_contacto', 200),
            left(coalesce(v_meta->>'telefono', ''), 40),
            NEW.email,
            left(v_meta->>'domicilio_oficinas', 300),
            left(v_meta->>'domicilio_cargas', 300),
            left(v_meta->>'forma_pago', 100));
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION privado.crear_usuario() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER al_crear_usuario
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION privado.crear_usuario();--> statement-breakpoint

-- ─── Almacén de ficheros (DAS §2.2): PDFs, albaranes escaneados, exportaciones
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('documentos', 'documentos', false, 10485760,
        ARRAY['application/pdf', 'image/jpeg', 'image/png', 'text/csv'])
ON CONFLICT (id) DO NOTHING;--> statement-breakpoint

-- ─── Reintento de correos (RQF-006, RQNF-008) ──────────────────────────────
-- Cada minuto, si hay correos pendientes, la base de datos llama al endpoint
-- interno de la app. La URL y el secreto se guardan en Supabase Vault por
-- entorno (los crea scripts/setup); sin ellos la función no hace nada.
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_cron;--> statement-breakpoint
CREATE OR REPLACE FUNCTION privado.procesar_notificaciones()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_url    text;
  v_secret text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.notificaciones
     WHERE estado = 'PENDIENTE' AND proximo_intento_en <= now()
  ) THEN
    RETURN;
  END IF;
  SELECT decrypted_secret INTO v_url    FROM vault.decrypted_secrets WHERE name = 'gametrans_app_url';
  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'gametrans_cron_secret';
  IF v_url IS NULL OR v_secret IS NULL THEN
    RETURN;
  END IF;
  PERFORM net.http_post(
    url     := v_url || '/api/internal/notificaciones',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret,
                                  'Content-Type', 'application/json'),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION privado.procesar_notificaciones() FROM PUBLIC;--> statement-breakpoint
SELECT cron.schedule('gametrans-procesar-notificaciones', '* * * * *',
                     'SELECT privado.procesar_notificaciones()');
