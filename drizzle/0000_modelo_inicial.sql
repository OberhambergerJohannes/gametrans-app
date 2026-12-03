CREATE TYPE "public"."estado_notificacion" AS ENUM('PENDIENTE', 'ENVIADA', 'FALLIDA');--> statement-breakpoint
CREATE TYPE "public"."estado_porte" AS ENUM('PENDIENTE', 'EN_PROGRESO', 'INCIDENTADO', 'COMPLETADO', 'CANCELADO');--> statement-breakpoint
CREATE TYPE "public"."rol_usuario" AS ENUM('CLIENTE', 'EMPLEADO');--> statement-breakpoint
CREATE TYPE "public"."tipo_notificacion" AS ENUM('RECEPCION_CLIENTE', 'AVISO_TRAFICO', 'CAMBIO_ESTADO', 'INCIDENCIA', 'CANCELACION', 'ORDEN_CARGA_TRANSPORTISTA');--> statement-breakpoint
CREATE TYPE "public"."tipo_servicio" AS ENUM('CARGA_COMPLETA', 'GRUPAJE', 'CARGA_PARCIAL');--> statement-breakpoint
CREATE TABLE "albaranes" (
	"id" serial PRIMARY KEY NOT NULL,
	"porte_id" integer NOT NULL,
	"cliente_id" integer NOT NULL,
	"orden_carga_id" integer,
	"fecha" timestamp with time zone NOT NULL,
	"mercancia" text NOT NULL,
	"destinatario" text NOT NULL,
	"datos_adicionales" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"archivo_path" text,
	"registrado_por" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cambios_estado" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"porte_id" integer NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	"estado" "estado_porte" NOT NULL,
	"comentario" text,
	"autor_id" uuid
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" serial PRIMARY KEY NOT NULL,
	"usuario_id" uuid,
	"nombre" text NOT NULL,
	"persona_contacto" text,
	"telefono" text NOT NULL,
	"email" text NOT NULL,
	"domicilio_oficinas" text,
	"domicilio_cargas" text,
	"forma_pago" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clientes_usuario_id_unique" UNIQUE("usuario_id")
);
--> statement-breakpoint
CREATE TABLE "contenidos" (
	"clave" text PRIMARY KEY NOT NULL,
	"valor" jsonb NOT NULL,
	"actualizado_por" uuid,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "empleados" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"puesto" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encuestas" (
	"id" serial PRIMARY KEY NOT NULL,
	"porte_id" integer NOT NULL,
	"cliente_id" integer NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	"valoracion" smallint NOT NULL,
	"comentario" text,
	CONSTRAINT "encuestas_valoracion_rango" CHECK ("encuestas"."valoracion" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "exportaciones_meribia" (
	"id" serial PRIMARY KEY NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_por" uuid,
	"filtro" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"num_portes" integer NOT NULL,
	"archivo_path" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notificaciones" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tipo" "tipo_notificacion" NOT NULL,
	"destinatario" text NOT NULL,
	"asunto" text NOT NULL,
	"html" text NOT NULL,
	"texto" text NOT NULL,
	"adjuntos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"porte_id" integer,
	"estado" "estado_notificacion" DEFAULT 'PENDIENTE' NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"proximo_intento_en" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_error" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"enviado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ordenes_carga" (
	"id" serial PRIMARY KEY NOT NULL,
	"porte_id" integer NOT NULL,
	"cliente_id" integer NOT NULL,
	"transportista_id" integer,
	"tipo_servicio" "tipo_servicio" NOT NULL,
	"origen" text NOT NULL,
	"destino" text NOT NULL,
	"fecha_transporte" timestamp with time zone NOT NULL,
	"mercancia" text,
	"matricula_tractora" text,
	"matricula_remolque" text,
	"precio_transportista" numeric(10, 2),
	"precio_cliente" numeric(10, 2),
	"datos_adicionales" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"pdf_path" text,
	"enviada_transportista_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portes" (
	"id" serial PRIMARY KEY NOT NULL,
	"estado_actual" "estado_porte" DEFAULT 'PENDIENTE' NOT NULL,
	"tuvo_incidencia" boolean DEFAULT false NOT NULL,
	"eliminado_en" timestamp with time zone,
	"motivo_eliminacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transportistas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"cif" text NOT NULL,
	"telefono" text,
	"email" text NOT NULL,
	"domicilio" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transportistas_cif_unique" UNIQUE("cif")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre_usuario" text NOT NULL,
	"email" text NOT NULL,
	"rol" "rol_usuario" DEFAULT 'CLIENTE' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "albaranes" ADD CONSTRAINT "albaranes_porte_id_portes_id_fk" FOREIGN KEY ("porte_id") REFERENCES "public"."portes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "albaranes" ADD CONSTRAINT "albaranes_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "albaranes" ADD CONSTRAINT "albaranes_orden_carga_id_ordenes_carga_id_fk" FOREIGN KEY ("orden_carga_id") REFERENCES "public"."ordenes_carga"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "albaranes" ADD CONSTRAINT "albaranes_registrado_por_empleados_usuario_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."empleados"("usuario_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cambios_estado" ADD CONSTRAINT "cambios_estado_porte_id_portes_id_fk" FOREIGN KEY ("porte_id") REFERENCES "public"."portes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cambios_estado" ADD CONSTRAINT "cambios_estado_autor_id_empleados_usuario_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."empleados"("usuario_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contenidos" ADD CONSTRAINT "contenidos_actualizado_por_usuarios_id_fk" FOREIGN KEY ("actualizado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "empleados" ADD CONSTRAINT "empleados_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encuestas" ADD CONSTRAINT "encuestas_porte_id_portes_id_fk" FOREIGN KEY ("porte_id") REFERENCES "public"."portes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encuestas" ADD CONSTRAINT "encuestas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exportaciones_meribia" ADD CONSTRAINT "exportaciones_meribia_creado_por_empleados_usuario_id_fk" FOREIGN KEY ("creado_por") REFERENCES "public"."empleados"("usuario_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_porte_id_portes_id_fk" FOREIGN KEY ("porte_id") REFERENCES "public"."portes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordenes_carga" ADD CONSTRAINT "ordenes_carga_porte_id_portes_id_fk" FOREIGN KEY ("porte_id") REFERENCES "public"."portes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordenes_carga" ADD CONSTRAINT "ordenes_carga_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ordenes_carga" ADD CONSTRAINT "ordenes_carga_transportista_id_transportistas_id_fk" FOREIGN KEY ("transportista_id") REFERENCES "public"."transportistas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "albaranes_porte_cliente_key" ON "albaranes" USING btree ("porte_id","cliente_id");--> statement-breakpoint
CREATE INDEX "cambios_estado_porte_idx" ON "cambios_estado" USING btree ("porte_id","fecha");--> statement-breakpoint
CREATE INDEX "clientes_email_idx" ON "clientes" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "encuestas_porte_cliente_key" ON "encuestas" USING btree ("porte_id","cliente_id");--> statement-breakpoint
CREATE INDEX "notificaciones_cola_idx" ON "notificaciones" USING btree ("estado","proximo_intento_en");--> statement-breakpoint
CREATE INDEX "ordenes_carga_porte_idx" ON "ordenes_carga" USING btree ("porte_id");--> statement-breakpoint
CREATE INDEX "ordenes_carga_cliente_idx" ON "ordenes_carga" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "ordenes_carga_transportista_idx" ON "ordenes_carga" USING btree ("transportista_id");--> statement-breakpoint
CREATE INDEX "portes_estado_idx" ON "portes" USING btree ("estado_actual");--> statement-breakpoint
CREATE INDEX "portes_creado_idx" ON "portes" USING btree ("creado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_nombre_usuario_key" ON "usuarios" USING btree (lower("nombre_usuario"));