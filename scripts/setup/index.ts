/**
 * Provisioning of the whole Gametrans infrastructure, idempotent (safe to re-run).
 *
 *   npm run setup
 *
 * Reads credentials from ~/.config/gametrans/secrets.env and keeps generated
 * state (DB passwords, internal secrets, ids) in ~/.config/gametrans/state.json.
 * Neither file lives in the repository.
 *
 *   GitHub   private repo + Actions secrets/variables
 *   Supabase two projects in Frankfurt (prod, preview): DB, Auth (+Brevo SMTP), Storage
 *   Vercel   project in fra1 with env vars per environment and a *.vercel.app domain
 *   Brevo    validates the API key and the verified sender
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const CONFIG_DIR = path.join(homedir(), ".config", "gametrans");
const APP_DIR = path.resolve(import.meta.dirname, "..", "..");
const REPO_NAME = "gametrans-app";
const VERCEL_PROJECT = "gametrans";
const DOMAIN_CANDIDATES = ["gametrans", "grupo-gametrans", "gametrans-sevilla", "gametrans-app", "gametrans-ir2627"];
const SUPABASE_REGION = "eu-central-1"; // Frankfurt (RGPD: data stays in the EU)
const ENTORNOS = { prod: "gametrans-prod", preview: "gametrans-preview" } as const;
type Entorno = keyof typeof ENTORNOS;

/* ─────────────────────────────── helpers ─────────────────────────────── */

const log = (msg: string) => console.log(`\x1b[36m›\x1b[0m ${msg}`);
const ok = (msg: string) => console.log(`\x1b[32m✓\x1b[0m ${msg}`);
const warn = (msg: string) => console.log(`\x1b[33m!\x1b[0m ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const secreto = (bytes = 32) => randomBytes(bytes).toString("base64url");

function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const secrets = parseEnv(readFileSync(path.join(CONFIG_DIR, "secrets.env"), "utf8"));
const REQUIRED = [
  "GITHUB_TOKEN",
  "VERCEL_TOKEN",
  "SUPABASE_ACCESS_TOKEN",
  "BREVO_API_KEY",
  "BREVO_SMTP_LOGIN",
  "BREVO_SMTP_KEY",
  "BREVO_SENDER_EMAIL",
  "TRAFICO_EMAIL",
] as const;
const missing = REQUIRED.filter((k) => !secrets[k]);
if (missing.length) {
  console.error(`Faltan valores en ~/.config/gametrans/secrets.env: ${missing.join(", ")}`);
  process.exit(1);
}

type EstadoEntorno = {
  ref?: string;
  dbPass?: string;
  pgVersion?: string;
  publishableKey?: string;
  secretKey?: string;
  databaseUrl?: string;
  directUrl?: string;
  cronSecret?: string;
  encuestaSecret?: string;
};
type Estado = {
  githubOwner?: string;
  supabaseOrg?: string;
  vercelTeamId?: string | null;
  vercelOrgId?: string;
  vercelProjectId?: string;
  vercelScopeSlug?: string;
  productionUrl?: string;
  backupPassphrase?: string;
  entornos: Partial<Record<Entorno, EstadoEntorno>>;
};
const STATE_FILE = path.join(CONFIG_DIR, "state.json");
const estado: Estado = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, "utf8"))
  : { entornos: {} };
const guardar = () => writeFileSync(STATE_FILE, JSON.stringify(estado, null, 2), { mode: 0o600 });

async function api<T = unknown>(
  base: string,
  token: string,
  method: string,
  ruta: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<{ status: number; data: T }> {
  const res = await fetch(`${base}${ruta}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      "content-type": "application/json",
      accept: "application/json",
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, data: data as T };
}

function esperar2xx<T>(r: { status: number; data: T }, que: string): T {
  if (r.status < 200 || r.status >= 300) {
    throw new Error(`${que} → HTTP ${r.status}: ${JSON.stringify(r.data).slice(0, 600)}`);
  }
  return r.data;
}

const supa = <T>(method: string, ruta: string, body?: unknown) =>
  api<T>("https://api.supabase.com", secrets.SUPABASE_ACCESS_TOKEN, method, ruta, body);
const vercel = <T>(method: string, ruta: string, body?: unknown) => {
  const sep = ruta.includes("?") ? "&" : "?";
  const team = estado.vercelTeamId ? `${sep}teamId=${estado.vercelTeamId}` : "";
  return api<T>("https://api.vercel.com", secrets.VERCEL_TOKEN, method, `${ruta}${team}`, body);
};

function gh(args: string[], input?: string): string {
  return execFileSync("gh", args, {
    env: { ...process.env, GH_TOKEN: secrets.GITHUB_TOKEN },
    input,
    encoding: "utf8",
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
  }).trim();
}

/* ───────────────────────────────── Brevo ───────────────────────────────── */

async function comprobarBrevo() {
  log("Brevo: comprobando la clave y el remitente…");
  const cuenta = await api<{ email?: string }>("https://api.brevo.com", "", "GET", "/v3/account", undefined, {
    "api-key": secrets.BREVO_API_KEY,
  });
  esperar2xx(cuenta, "Brevo /v3/account (¿BREVO_API_KEY correcta?)");
  const senders = await api<{ senders?: { email: string; active: boolean }[] }>(
    "https://api.brevo.com",
    "",
    "GET",
    "/v3/senders",
    undefined,
    { "api-key": secrets.BREVO_API_KEY },
  );
  const lista = esperar2xx(senders, "Brevo /v3/senders").senders ?? [];
  const remitente = lista.find((s) => s.email.toLowerCase() === secrets.BREVO_SENDER_EMAIL.toLowerCase());
  if (!remitente) {
    throw new Error(
      `El remitente ${secrets.BREVO_SENDER_EMAIL} no está en Brevo. Añádelo y verifícalo en https://app.brevo.com/senders`,
    );
  }
  if (!remitente.active) warn(`El remitente ${remitente.email} aún no está verificado en Brevo: revisa tu correo.`);
  ok(`Brevo listo (remitente ${remitente.email})`);
}

/* ──────────────────────────────── GitHub ──────────────────────────────── */

function prepararGithub() {
  log("GitHub: comprobando la cuenta y el repositorio…");
  estado.githubOwner = gh(["api", "user", "--jq", ".login"]);
  const repo = `${estado.githubOwner}/${REPO_NAME}`;
  try {
    gh(["repo", "view", repo, "--json", "name"]);
    ok(`Repositorio ${repo} ya existe`);
  } catch {
    gh([
      "repo",
      "create",
      repo,
      "--private",
      "--description",
      "Prototipo funcional del Sistema Gametrans (IR 2026/27, grupo IR-G2-08)",
    ]);
    ok(`Repositorio privado ${repo} creado`);
  }
  guardar();
  return repo;
}

/* ─────────────────────────────── Supabase ─────────────────────────────── */

type Proyecto = { ref: string; name: string; status: string; database?: { version: string } };

async function prepararSupabase() {
  log("Supabase: buscando la organización…");
  const orgs = esperar2xx(await supa<{ slug: string; name: string }[]>("GET", "/v1/organizations"), "organizaciones");
  if (orgs.length === 0) throw new Error("Tu cuenta de Supabase no tiene ninguna organización. Crea una en el panel.");
  estado.supabaseOrg ??= orgs[0].slug;
  ok(`Organización: ${orgs.find((o) => o.slug === estado.supabaseOrg)?.name ?? estado.supabaseOrg}`);

  const existentes = esperar2xx(await supa<Proyecto[]>("GET", "/v1/projects"), "proyectos");
  for (const [entorno, nombre] of Object.entries(ENTORNOS) as [Entorno, string][]) {
    const e = (estado.entornos[entorno] ??= {});
    const encontrado = existentes.find((p) => p.name === nombre);
    if (encontrado) {
      e.ref = encontrado.ref;
      if (!e.dbPass) throw new Error(`El proyecto ${nombre} existe pero no tengo su contraseña en state.json.`);
      ok(`Proyecto ${nombre} ya existe (${e.ref})`);
    } else {
      e.dbPass ??= secreto(24);
      guardar();
      log(`Creando el proyecto ${nombre} en ${SUPABASE_REGION}…`);
      const creado = esperar2xx(
        await supa<{ ref: string }>("POST", "/v1/projects", {
          name: nombre,
          organization_slug: estado.supabaseOrg,
          db_pass: e.dbPass,
          region_selection: { type: "specific", code: SUPABASE_REGION },
          data_api_revoke_default_privileges: true,
        }),
        `crear proyecto ${nombre} (el plan gratuito admite 2 proyectos activos)`,
      );
      e.ref = creado.ref;
      ok(`Proyecto ${nombre} creado (${e.ref})`);
    }
    guardar();
  }

  for (const [entorno, nombre] of Object.entries(ENTORNOS) as [Entorno, string][]) {
    const e = estado.entornos[entorno]!;
    log(`Esperando a que ${nombre} esté operativo…`);
    for (let i = 0; ; i++) {
      const p = esperar2xx(await supa<Proyecto>("GET", `/v1/projects/${e.ref}`), "estado del proyecto");
      if (p.status === "ACTIVE_HEALTHY") {
        e.pgVersion = p.database?.version;
        break;
      }
      if (p.status === "INACTIVE") {
        log(`${nombre} estaba en pausa: restaurando…`);
        await supa("POST", `/v1/projects/${e.ref}/restore`);
      }
      if (i > 90) throw new Error(`${nombre} no arranca (estado ${p.status})`);
      await sleep(10_000);
    }
    ok(`${nombre} operativo (Postgres ${e.pgVersion})`);

    // API keys: new publishable/secret keys (create them if the project only has legacy ones).
    type Clave = { name: string; type: string | null; api_key: string | null };
    let claves = esperar2xx(await supa<Clave[]>("GET", `/v1/projects/${e.ref}/api-keys?reveal=true`), "api keys");
    for (const tipo of ["publishable", "secret"] as const) {
      if (!claves.some((c) => c.type === tipo)) {
        esperar2xx(
          await supa("POST", `/v1/projects/${e.ref}/api-keys`, { type: tipo, name: `gametrans_${tipo}` }),
          `crear clave ${tipo}`,
        );
      }
    }
    claves = esperar2xx(await supa<Clave[]>("GET", `/v1/projects/${e.ref}/api-keys?reveal=true`), "api keys");
    e.publishableKey = claves.find((c) => c.type === "publishable")?.api_key ?? undefined;
    e.secretKey = claves.find((c) => c.type === "secret")?.api_key ?? undefined;
    if (!e.publishableKey || !e.secretKey) throw new Error(`No pude obtener las claves de ${nombre}`);

    // Connection strings through Supavisor (IPv4): 6543 transaction (app), 5432 session (migrations, backups).
    type Pool = { db_user: string; db_host: string; db_name: string; database_type: string };
    const pools = esperar2xx(
      await supa<Pool[]>("GET", `/v1/projects/${e.ref}/config/database/pooler`),
      "configuración del pooler",
    );
    const pool = pools.find((p) => p.database_type === "PRIMARY") ?? pools[0];
    const cred = `${encodeURIComponent(pool.db_user)}:${encodeURIComponent(e.dbPass!)}`;
    e.databaseUrl = `postgresql://${cred}@${pool.db_host}:6543/${pool.db_name}`;
    e.directUrl = `postgresql://${cred}@${pool.db_host}:5432/${pool.db_name}`;
    e.cronSecret ??= secreto();
    e.encuestaSecret ??= secreto();
    guardar();
  }
  estado.backupPassphrase ??= secreto(32);
  guardar();
}

/* ──────────────────────────────── Vercel ──────────────────────────────── */

async function prepararVercel() {
  log("Vercel: comprobando la cuenta…");
  const { user } = esperar2xx(
    await api<{ user: { id: string; username: string; defaultTeamId?: string | null } }>(
      "https://api.vercel.com",
      secrets.VERCEL_TOKEN,
      "GET",
      "/v2/user",
    ),
    "Vercel /v2/user (¿VERCEL_TOKEN correcto?)",
  );
  estado.vercelTeamId = user.defaultTeamId ?? null;
  estado.vercelOrgId = user.defaultTeamId ?? user.id;
  if (user.defaultTeamId) {
    const team = await vercel<{ slug: string }>("GET", `/v2/teams/${user.defaultTeamId}`);
    estado.vercelScopeSlug = team.status === 200 ? team.data.slug : user.username;
  } else {
    estado.vercelScopeSlug = user.username;
  }
  ok(`Vercel: ${user.username}`);

  type Proyecto = { id: string; name: string };
  let proyecto: Proyecto;
  const existente = await vercel<Proyecto>("GET", `/v9/projects/${VERCEL_PROJECT}`);
  if (existente.status === 200) {
    proyecto = existente.data;
    ok(`Proyecto Vercel ${VERCEL_PROJECT} ya existe`);
  } else {
    proyecto = esperar2xx(
      await vercel<Proyecto>("POST", "/v11/projects", {
        name: VERCEL_PROJECT,
        framework: "nextjs",
        serverlessFunctionRegion: "fra1",
      }),
      "crear proyecto Vercel",
    );
    ok(`Proyecto Vercel ${VERCEL_PROJECT} creado`);
  }
  estado.vercelProjectId = proyecto.id;
  esperar2xx(
    await vercel("PATCH", `/v9/projects/${proyecto.id}`, { nodeVersion: "24.x", serverlessFunctionRegion: "fra1" }),
    "configurar proyecto Vercel",
  );

  // Public production domain on *.vercel.app.
  type Dominio = { name: string };
  const dominios = esperar2xx(
    await vercel<{ domains: Dominio[] }>("GET", `/v9/projects/${proyecto.id}/domains`),
    "dominios",
  ).domains;
  let dominio = dominios.find((d) => d.name.endsWith(".vercel.app"))?.name;
  if (!dominio) {
    for (const c of DOMAIN_CANDIDATES) {
      const r = await vercel<Dominio>("POST", `/v10/projects/${proyecto.id}/domains`, { name: `${c}.vercel.app` });
      if (r.status >= 200 && r.status < 300) {
        dominio = r.data.name;
        break;
      }
    }
  }
  if (!dominio) throw new Error("No encontré un subdominio *.vercel.app libre; añade otro candidato en DOMAIN_CANDIDATES");
  estado.productionUrl = `https://${dominio}`;
  guardar();
  ok(`Dominio de producción: ${estado.productionUrl}`);
}

async function variablesVercel() {
  log("Vercel: configurando variables de entorno…");
  const prod = estado.entornos.prod!;
  const prev = estado.entornos.preview!;
  type Var = { key: string; value: string; type: "plain" | "encrypted" | "sensitive"; target: string[] };
  const comunes = (e: EstadoEntorno, target: "production" | "preview" | "development"): Var[] => {
    const sensible = target === "development" ? "encrypted" : "sensitive";
    return [
      { key: "NEXT_PUBLIC_SUPABASE_URL", value: `https://${e.ref}.supabase.co`, type: "plain", target: [target] },
      { key: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", value: e.publishableKey!, type: "plain", target: [target] },
      { key: "SUPABASE_SECRET_KEY", value: e.secretKey!, type: sensible, target: [target] },
      { key: "DATABASE_URL", value: e.databaseUrl!, type: sensible, target: [target] },
      { key: "BREVO_API_KEY", value: secrets.BREVO_API_KEY, type: sensible, target: [target] },
      { key: "EMAIL_FROM", value: secrets.BREVO_SENDER_EMAIL, type: "plain", target: [target] },
      { key: "EMAIL_FROM_NAME", value: "Grupo Gametrans", type: "plain", target: [target] },
      { key: "TRAFICO_EMAIL", value: secrets.TRAFICO_EMAIL, type: "plain", target: [target] },
      { key: "CRON_SECRET", value: e.cronSecret!, type: sensible, target: [target] },
      { key: "ENCUESTA_SECRET", value: e.encuestaSecret!, type: sensible, target: [target] },
    ];
  };
  const vars: Var[] = [
    ...comunes(prod, "production"),
    { key: "APP_URL", value: estado.productionUrl!, type: "plain", target: ["production"] },
    ...comunes(prev, "preview"),
    { key: "EMAIL_OVERRIDE_TO", value: secrets.TRAFICO_EMAIL, type: "plain", target: ["preview"] },
    ...comunes(prev, "development"),
    { key: "EMAIL_OVERRIDE_TO", value: secrets.TRAFICO_EMAIL, type: "plain", target: ["development"] },
  ];
  for (const v of vars) {
    esperar2xx(
      await vercel("POST", `/v10/projects/${estado.vercelProjectId}/env?upsert=true`, v),
      `variable ${v.key} (${v.target})`,
    );
  }
  ok(`${vars.length} variables configuradas (producción, previsualización y desarrollo)`);
}

/* ─────────────────────── Supabase Auth, migraciones, Vault ─────────────────────── */

const PLANTILLA_RECUPERACION = `<h2>Restablece tu contraseña</h2>
<p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta en Grupo Gametrans.</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Elegir una contraseña nueva</a></p>
<p>Si no lo has pedido tú, ignora este correo: tu contraseña no cambiará.</p>
<p>Grupo Gametrans · 954 999 138</p>`;

async function configurarAuth() {
  for (const entorno of Object.keys(ENTORNOS) as Entorno[]) {
    const e = estado.entornos[entorno]!;
    const urls =
      entorno === "prod"
        ? [`${estado.productionUrl}/**`]
        : [`https://*-${estado.vercelScopeSlug}.vercel.app/**`, "http://localhost:3000/**"];
    esperar2xx(
      await supa("PATCH", `/v1/projects/${e.ref}/config/auth`, {
        site_url: entorno === "prod" ? estado.productionUrl : "http://localhost:3000",
        uri_allow_list: urls.join(","),
        external_email_enabled: true,
        mailer_autoconfirm: true, // CU-011: registering signs the client in straight away
        password_min_length: 8,
        smtp_host: "smtp-relay.brevo.com",
        smtp_port: "587",
        smtp_user: secrets.BREVO_SMTP_LOGIN,
        smtp_pass: secrets.BREVO_SMTP_KEY,
        smtp_admin_email: secrets.BREVO_SENDER_EMAIL,
        smtp_sender_name: "Grupo Gametrans",
        mailer_subjects_recovery: "Restablece tu contraseña de Grupo Gametrans",
        mailer_templates_recovery_content: PLANTILLA_RECUPERACION,
      }),
      `configurar Auth (${entorno})`,
    );
    ok(`Auth configurado en ${ENTORNOS[entorno]} (correo vía Brevo, idioma español)`);
  }
}

function migrar() {
  for (const entorno of Object.keys(ENTORNOS) as Entorno[]) {
    log(`Aplicando migraciones en ${ENTORNOS[entorno]}…`);
    execFileSync("npx", ["drizzle-kit", "migrate"], {
      cwd: APP_DIR,
      env: { ...process.env, DIRECT_URL: estado.entornos[entorno]!.directUrl },
      stdio: "inherit",
    });
    ok(`Migraciones aplicadas en ${ENTORNOS[entorno]}`);
  }
}

async function sql(entorno: Entorno, query: string) {
  return esperar2xx(
    await supa<unknown[]>("POST", `/v1/projects/${estado.entornos[entorno]!.ref}/database/query`, { query }),
    `SQL en ${entorno}`,
  );
}

async function configurarVault() {
  // Only production calls back into the app; preview deployments sit behind Vercel Authentication.
  const e = estado.entornos.prod!;
  const lit = (s: string) => `'${s.replace(/'/g, "''")}'`;
  for (const [nombre, valor] of [
    ["gametrans_app_url", estado.productionUrl!],
    ["gametrans_cron_secret", e.cronSecret!],
  ]) {
    await sql(
      "prod",
      `DO $$ BEGIN
         IF EXISTS (SELECT 1 FROM vault.secrets WHERE name = ${lit(nombre)}) THEN
           PERFORM vault.update_secret((SELECT id FROM vault.secrets WHERE name = ${lit(nombre)}), ${lit(valor)});
         ELSE
           PERFORM vault.create_secret(${lit(valor)}, ${lit(nombre)});
         END IF;
       END $$;`,
    );
  }
  ok("Vault de producción: URL de la app y secreto del cron guardados");
}

function sembrar() {
  for (const entorno of Object.keys(ENTORNOS) as Entorno[]) {
    const e = estado.entornos[entorno]!;
    log(`Datos iniciales en ${ENTORNOS[entorno]}…`);
    execFileSync("npx", ["tsx", "scripts/seed.ts"], {
      cwd: APP_DIR,
      env: {
        ...process.env,
        DIRECT_URL: e.directUrl,
        NEXT_PUBLIC_SUPABASE_URL: `https://${e.ref}.supabase.co`,
        SUPABASE_SECRET_KEY: e.secretKey,
        DEMO_EMAIL_BASE: secrets.TRAFICO_EMAIL,
        DEMO_ACCOUNTS_FILE: path.join(CONFIG_DIR, `cuentas-demo-${entorno}.txt`),
      },
      stdio: "inherit",
    });
  }
}

/* ──────────────────── GitHub Actions: secretos y variables ──────────────────── */

function secretosGithub(repo: string) {
  log("GitHub Actions: guardando secretos y variables…");
  const pg = (v?: string) => (v?.match(/^(\d+)/)?.[1] ?? "17");
  const sec: Record<string, string> = {
    VERCEL_TOKEN: secrets.VERCEL_TOKEN,
    VERCEL_ORG_ID: estado.vercelOrgId!,
    VERCEL_PROJECT_ID: estado.vercelProjectId!,
    PROD_DIRECT_URL: estado.entornos.prod!.directUrl!,
    PREVIEW_DIRECT_URL: estado.entornos.preview!.directUrl!,
    BACKUP_PASSPHRASE: estado.backupPassphrase!,
  };
  for (const [k, v] of Object.entries(sec)) gh(["secret", "set", k, "--repo", repo], v);
  const vars: Record<string, string> = {
    PRODUCTION_URL: estado.productionUrl!,
    PG_MAJOR: pg(estado.entornos.prod!.pgVersion),
  };
  for (const [k, v] of Object.entries(vars)) gh(["variable", "set", k, "--repo", repo, "--body", v]);
  ok(`${Object.keys(sec).length} secretos y ${Object.keys(vars).length} variables en ${repo}`);
}

function envLocal() {
  const e = estado.entornos.preview!;
  const contenido = [
    "# Desarrollo local contra la base de datos de PREVISUALIZACIÓN (generado por npm run setup)",
    `NEXT_PUBLIC_SUPABASE_URL=https://${e.ref}.supabase.co`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${e.publishableKey}`,
    `SUPABASE_SECRET_KEY=${e.secretKey}`,
    `DATABASE_URL=${e.databaseUrl}`,
    `DIRECT_URL=${e.directUrl}`,
    `BREVO_API_KEY=${secrets.BREVO_API_KEY}`,
    `EMAIL_FROM=${secrets.BREVO_SENDER_EMAIL}`,
    "EMAIL_FROM_NAME=Grupo Gametrans",
    `TRAFICO_EMAIL=${secrets.TRAFICO_EMAIL}`,
    `EMAIL_OVERRIDE_TO=${secrets.TRAFICO_EMAIL}`,
    `CRON_SECRET=${e.cronSecret}`,
    `ENCUESTA_SECRET=${e.encuestaSecret}`,
    "",
  ].join("\n");
  writeFileSync(path.join(APP_DIR, ".env.local"), contenido, { mode: 0o600 });
  ok(".env.local generado para desarrollo local");
}

/* ───────────────────────────────── main ───────────────────────────────── */

const pasos = new Set(process.argv.slice(2));
const todo = pasos.size === 0;
const paso = (p: string) => todo || pasos.has(p);

if (paso("brevo")) await comprobarBrevo();
const repo = paso("github") || paso("secretos") ? prepararGithub() : `${estado.githubOwner}/${REPO_NAME}`;
if (paso("supabase")) await prepararSupabase();
if (paso("vercel")) await prepararVercel();
if (paso("auth")) await configurarAuth();
if (paso("migrar")) migrar();
if (paso("vault")) await configurarVault();
if (paso("variables")) await variablesVercel();
if (paso("sembrar")) sembrar();
if (paso("secretos")) secretosGithub(repo);
if (paso("envlocal")) envLocal();

console.log(`\n\x1b[1mInfraestructura lista.\x1b[0m
  Producción:  ${estado.productionUrl}
  Repositorio: https://github.com/${repo}
  Supabase:    https://supabase.com/dashboard/project/${estado.entornos.prod?.ref}
  Vercel:      https://vercel.com/${estado.vercelScopeSlug}/${VERCEL_PROJECT}`);
