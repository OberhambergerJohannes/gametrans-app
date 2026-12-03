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

Siete módulos del monolito modular del DAS: `usuarios` · `portes` · `notificaciones` (ya implementados en la base de infraestructura) y `documentos` · `encuestas` · `meribia` · `contenidos` (se añaden con las pantallas).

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
- El formato de importación de Meribia no está documentado (RQNF-021, estabilidad baja): la exportación es CSV con separador `;` y codificación UTF-8 con BOM, a validar con el cliente.
