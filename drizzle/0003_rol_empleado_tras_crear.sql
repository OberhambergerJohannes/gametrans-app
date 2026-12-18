-- Staff accounts created with auth.admin.createUser({ app_metadata: { rol: 'EMPLEADO' } })
-- ended up as CLIENTE: Supabase Auth inserts the auth.users row first and writes
-- app_metadata in a later UPDATE, so privado.crear_usuario() (AFTER INSERT) never
-- saw the role. This migration promotes the account when the role arrives later,
-- and repairs the accounts that were already created that way.
--
-- The role still comes only from app_metadata, which only the server can write
-- (RQG-004): a public sign-up can never become EMPLEADO.

-- Turns an existing CLIENTE account into EMPLEADO. Its automatic client record is
-- removed when nothing refers to it, otherwise only unlinked from the account.
CREATE OR REPLACE FUNCTION privado.promover_a_empleado(p_id uuid, p_app jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_cliente integer;
  v_nombre  text;
BEGIN
  SELECT nombre_usuario INTO v_nombre FROM public.usuarios WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.usuarios SET rol = 'EMPLEADO' WHERE id = p_id AND rol <> 'EMPLEADO';

  INSERT INTO public.empleados (usuario_id, nombre, puesto)
  VALUES (p_id,
          left(coalesce(nullif(btrim(p_app->>'nombre'), ''), v_nombre), 120),
          left(p_app->>'puesto', 120))
  ON CONFLICT (usuario_id) DO NOTHING;

  SELECT id INTO v_cliente FROM public.clientes WHERE usuario_id = p_id;
  IF v_cliente IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.ordenes_carga WHERE cliente_id = v_cliente)
       OR EXISTS (SELECT 1 FROM public.albaranes WHERE cliente_id = v_cliente)
       OR EXISTS (SELECT 1 FROM public.encuestas WHERE cliente_id = v_cliente) THEN
      UPDATE public.clientes SET usuario_id = NULL WHERE id = v_cliente;
    ELSE
      DELETE FROM public.clientes WHERE id = v_cliente;
    END IF;
  END IF;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION privado.promover_a_empleado(uuid, jsonb) FROM PUBLIC;--> statement-breakpoint

CREATE OR REPLACE FUNCTION privado.actualizar_rol_usuario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.raw_app_meta_data->>'rol' = 'EMPLEADO'
     AND OLD.raw_app_meta_data->>'rol' IS DISTINCT FROM 'EMPLEADO' THEN
    PERFORM privado.promover_a_empleado(NEW.id, NEW.raw_app_meta_data);
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION privado.actualizar_rol_usuario() FROM PUBLIC;--> statement-breakpoint

DROP TRIGGER IF EXISTS al_cambiar_rol_usuario ON auth.users;--> statement-breakpoint
CREATE TRIGGER al_cambiar_rol_usuario
  AFTER UPDATE OF raw_app_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION privado.actualizar_rol_usuario();--> statement-breakpoint

-- Repair the accounts created before this migration.
SELECT privado.promover_a_empleado(a.id, a.raw_app_meta_data)
FROM auth.users a
JOIN public.usuarios u ON u.id = a.id
WHERE a.raw_app_meta_data->>'rol' = 'EMPLEADO' AND u.rol <> 'EMPLEADO';
