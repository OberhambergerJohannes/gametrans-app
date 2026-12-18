# Sistema Gametrans — prototipo funcional

Prototipo funcional del sistema especificado en la ERS y el DAS del proyecto **IR2627-G2-08** (Ingeniería de Requisitos, Universidad de Sevilla) para **Grupo Gametrans**. Las pantallas siguen el prototipo de Penpot `Interfaz_usuario` (página *Prototipo*).

## Arquitectura (DAS §2)

| Capa del DAS | Implementación | Servicio (plan gratuito) |
|---|---|---|
| Presentación: portal web + panel de gestión interna | Next.js 16 (App Router), Tailwind CSS | **Vercel**, región `fra1` (Fráncfort) |
| Negocio: API, monolito modular | `src/modules/*` + Server Actions / Route Handlers | Vercel Functions |
| Datos: base de datos central | PostgreSQL + Drizzle ORM | **Supabase**, `eu-central-1` (Fráncfort) |
| Datos: almacén de ficheros | Bucket privado `documentos` | Supabase Storage |
| Identidad (usuarios, sesiones, recuperación de contraseña) | Supabase Auth | Supabase |
| Servidor de correo | API transaccional + SMTP | **Brevo** |
| Servicio de mapas | OpenStreetMap (sin clave ni cookies) | — |
| CI/CD y copias de seguridad | GitHub Actions | **GitHub** |

Los datos personales se quedan en la UE (RQNF-011). HTTPS con certificado válido en todo momento (RQNF-012).

### Módulos de negocio (`src/modules`)

Los siete módulos del monolito modular del DAS: `usuarios` · `portes` · `notificaciones` · `documentos` · `encuestas` · `meribia` · `contenidos`.

### Pantallas (prototipo de Penpot → ruta)

| Prototipo | Ruta | Casos de uso |
|---|---|---|
| 01 Web pública (inicio, servicios, quiénes somos, contacto, legal) | `/`, `/quienes-somos`, `/contacto`, `/aviso-legal` | CU-013, CU-014 |
| Solicitar porte (con o sin cuenta) | `/solicitar-porte` | CU-001 |
| Acceso, registro y recuperación de contraseña | `/acceder`, `/crear-cuenta`, `/recuperar-contrasena` | CU-011 |
| 02 Área de cliente: mis portes, detalle, valorar, mi cuenta | `/mis-portes`, `/mis-portes/[id]`, `/mis-portes/[id]/valorar`, `/mi-cuenta` | CU-002, CU-010, CU-012, CU-019 |
| Encuesta desde el correo (cliente sin cuenta) | `/valorar?t=…` | CU-019 |
| 03-1 Portes · 03-2 Revisar solicitud · 03-4 Gestionar porte | `/gestion/portes`, `/gestion/portes/[id]` | CU-003, CU-004, CU-006, CU-007, CU-009 |
| 03-5 Orden de carga · nueva solicitud por teléfono | `/gestion/ordenes`, `/gestion/ordenes/[id]`, `/gestion/ordenes/nueva` | CU-008, CU-016, CU-018 |
| 03-6 Albaranes | `/gestion/albaranes` | CU-017, CU-018 |
| 03-7 En curso e incidencias | `/gestion/en-curso` | CU-007, CU-009 |
| 03-8 Encuestas de satisfacción e informe PDF | `/gestion/encuestas`, `/gestion/encuestas/informe` | CU-020, CU-021 |
| Exportación a Meribia | `/gestion/exportar-meribia` (botón en Portes) | CU-005 |
| Transportistas · contenidos de la web | `/gestion/transportistas`, `/gestion/contenidos` | RQI-002, CU-015 |

Los PDF (orden de carga, albarán, informe) se generan al vuelo en `/documentos/…` y solo los ve el personal o el cliente dueño del documento.

### Garantías importantes de los requisitos

- **RQF-007 / REGN-006** (guardar antes de confirmar): `solicitarPorte` guarda el porte, la orden de carga, el estado inicial y los correos en **una sola transacción**; la confirmación solo se envía después del *commit*.
- **RQF-006 / REGN-007** (un fallo de correo no pierde datos): patrón *outbox*. Los correos se guardan en la tabla `notificaciones`, se intentan enviar justo después de responder y, si fallan, **pg_cron** los reintenta cada minuto con espera exponencial (máx. 6 intentos).
- **RQNF-008** (aviso a Tráfico en < 5 min): envío inmediato + reintento cada minuto.
- **REST-001 / REGN-003**: un *trigger* mantiene `portes.estado_actual` a partir del historial, obliga a que el primer estado sea PENDIENTE e impide modificar el historial.
- **REST-002…004**: `CHECK` de 1 a 5, índice único (porte, cliente) y *trigger* que solo admite encuestas de clientes del porte cuando está COMPLETADO.
- **RQNF-010 / REGN-009**: la API REST pública de Supabase no puede leer ninguna tabla (RLS activado sin políticas y privilegios revocados). Todo pasa por la capa de negocio, que comprueba el rol en el servidor (`modules/usuarios/sesion.ts`).
- **RQNF-003**: copia diaria cifrada (AES-256) de la base de datos de producción, conservada 30 días.

## Entornos y despliegue

| | Producción | Previsualización |
|---|---|---|
| Se despliega con | push a `main` | cada *pull request* |
| Base de datos | `gametrans-prod` | `gametrans-preview` |
| Correos | a los destinatarios reales | todos redirigidos a la bandeja de pruebas (`EMAIL_OVERRIDE_TO`) |
| Acceso | público | solo con sesión en Vercel |

El flujo `.github/workflows/cicd.yml` hace, en este orden: **lint → tipos → comprobación de migraciones → build → migración de la base de datos → despliegue en Vercel → prueba de humo** (`/api/health`). En los PR comenta la URL de previsualización.

## Desarrollo local

```bash
npm install
npm run dev          # http://localhost:3000, usa la base de datos de previsualización (.env.local)
```

`.env.local` lo genera `npm run setup` (ver `.env.example`). Nunca se sube al repositorio.

**Datos de demostración**: `npm run db:seed` crea los contenidos de la web, tres transportistas, dos cuentas de personal (Tráfico y Administración), una cuenta de cliente y doce portes en todos los estados con historial, albaranes y encuestas (los mismos nombres que en el prototipo). Es idempotente: no duplica cuentas ni añade portes si ya hay alguno. Las contraseñas generadas se guardan en el fichero `DEMO_ACCOUNTS_FILE`, fuera del repositorio.

### Cambiar el modelo de datos

1. Edita `src/db/schema.ts`.
2. `npm run db:generate` crea la migración SQL en `drizzle/`.
3. Súbela en un PR: se aplica a la base de datos de previsualización; al fusionar, a producción.

Para reglas que no se expresan con columnas (triggers, RLS…): `npx drizzle-kit generate --custom --name=<nombre>`.

## Operación

- **Estado**: `GET /api/health` → `{"estado":"ok","baseDeDatos":"ok",…}`.
- **Correos atascados**: `select estado, count(*) from notificaciones group by 1;` en el editor SQL de Supabase. Las filas `FALLIDA` tienen el error en `ultimo_error`; para reintentar: `update notificaciones set estado='PENDIENTE', intentos=0, proximo_intento_en=now() where id = …;`.
- **Restaurar una copia**: descarga el artefacto de *Actions → Copia de seguridad diaria*, y luego:
  ```bash
  gpg -d gametrans-AAAA-MM-DD.tgz.gpg | tar xz      # pide la frase de BACKUP_PASSPHRASE
  pg_restore --clean --if-exists --no-owner -d "$DIRECT_URL" datos.dump
  pg_restore --data-only -d "$DIRECT_URL" cuentas.dump
  ```
- **Reaprovisionar / rotar credenciales**: `npm run setup` es idempotente. Se le pueden pasar pasos concretos: `npm run setup -- variables secretos`.

## Restricciones conocidas del prototipo

- Dominio `*.vercel.app` en lugar de `grupogametrans.com` (RQNF-018): basta con añadir el dominio en Vercel y los registros DNS que indique.
- El plan Hobby de Vercel es para uso no comercial; para producción real de la empresa haría falta el plan Pro u otro alojamiento.
- Decisiones no fijadas en la ERS: *Aceptar* una solicitud la pasa a **En progreso** y *Rechazarla* a **Cancelado** con motivo obligatorio; el personal puede anotar encuestas recibidas por teléfono (cuentan en «Anotadas por el personal»).
- La preferencia de avisos por **SMS** se guarda pero no se envía ningún SMS (no hay proveedor en el DAS). Las incidencias y su resolución se comunican siempre por correo, aunque el cliente desactive los avisos.
- El formato de importación de Meribia no está documentado (RQNF-021, estabilidad baja): la exportación es CSV con separador `;` y codificación UTF-8 con BOM, a validar con el cliente.
