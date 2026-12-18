ALTER TABLE "albaranes" ADD COLUMN "participantes" text;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "cif" text;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "aviso_correo" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "aviso_sms" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "aviso_encuesta" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "encuestas" ADD COLUMN "registrada_por" uuid;--> statement-breakpoint
ALTER TABLE "ordenes_carga" ADD COLUMN "fecha_entrega" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ordenes_carga" ADD COLUMN "observaciones" text;--> statement-breakpoint
ALTER TABLE "ordenes_carga" ADD COLUMN "chofer" text;--> statement-breakpoint
ALTER TABLE "encuestas" ADD CONSTRAINT "encuestas_registrada_por_empleados_usuario_id_fk" FOREIGN KEY ("registrada_por") REFERENCES "public"."empleados"("usuario_id") ON DELETE set null ON UPDATE no action;