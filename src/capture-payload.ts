import "dotenv/config";
import { chromium, type Page, type Request, type Response } from "playwright";
import * as path from "path";
import * as fs from "fs";

// ── Configuracao ──────────────────────────────────────────────────────────────

const LOGIN_URL = "https://www.nfse.gov.br/EmissorNacional/Login";
const PAYLOADS_DIR = path.resolve(__dirname, "..", "payloads");
const ENV_PATH = path.resolve(__dirname, "..", ".env");
const SESSION_DURATION_MS = 10 * 60 * 1000; // 10 minutos
const CONSOLE_BODY_MAX_CHARS = 2000;
const SLOW_MO = 200;
const REDACTED = "***REDACTED***";

/** Palavras-chave para filtrar URLs relevantes (case-insensitive). */
const URL_FILTER_KEYWORDS = [
  "nfse",
  "dps",
  "emissor",
  "nota",
  "contribuinte",
  "servico",
  "documento",
  "emitir",
  "consulta",
  "recibo",
  "api",
];

/** Metodos HTTP capturados. */
const CAPTURED_METHODS = new Set(["POST", "PUT", "PATCH"]);

// ── Redaction ─────────────────────────────────────────────────────────────────

/** Segmentos de URL que identificam requests de autenticacao. */
const AUTH_URL_PATTERNS = ["/login", "login", "auth", "token", "session"];

/** Nomes de campo (case-insensitive) cujo valor deve ser mascarado. */
const SENSITIVE_KEYS = [
  "senha",
  "password",
  "__requestverificationtoken",
  "csrf",
  "xsrf",
  "authorization",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "cookie",
  "set-cookie",
  "inscricao",
  "cnpj",
  "cpf",
  "documento",
  "email",
  "telefone",
  "phone",
  "cep",
  "endereco",
  "logradouro",
  "bairro",
  "numero",
  "complemento",
];

/** Chaves cujo valor pode manter os ultimos digitos (documentos). */
const PARTIAL_REDACT_KEYS = ["inscricao", "cnpj", "cpf", "documento"];

function isAuthUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return AUTH_URL_PATTERNS.some((p) => lower.includes(p));
}

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return SENSITIVE_KEYS.some((sk) => lower === sk || lower.includes(sk));
}

function redactValue(key: string, value: unknown): string {
  const lower = key.toLowerCase();
  const isPartial = PARTIAL_REDACT_KEYS.some(
    (pk) => lower === pk || lower.includes(pk),
  );

  if (isPartial && typeof value === "string") {
    // Extrai so digitos para pegar os ultimos 4
    const digits = value.replace(/\D/g, "");
    if (digits.length >= 4) {
      return REDACTED + digits.slice(-4);
    }
  }

  return REDACTED;
}

/** Percorre um objeto/array recursivamente e mascara campos sensiveis. */
function redactObjectDeep(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => redactObjectDeep(item));
  }

  if (typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        result[key] = redactValue(key, value);
      } else if (typeof value === "object" && value !== null) {
        result[key] = redactObjectDeep(value);
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  return obj;
}

/** Parseia application/x-www-form-urlencoded para um objeto. */
function parseFormUrlEncoded(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const params = new URLSearchParams(raw);
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function ensurePayloadsDir(): void {
  if (!fs.existsSync(PAYLOADS_DIR)) {
    fs.mkdirSync(PAYLOADS_DIR, { recursive: true });
  }
}

function matchesFilter(url: string): boolean {
  const lower = url.toLowerCase();
  return URL_FILTER_KEYWORDS.some((kw) => lower.includes(kw));
}

function sanitizeForFilename(url: string): string {
  try {
    const parsed = new URL(url);
    const slug = (parsed.pathname + parsed.search)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
      .substring(0, 80);
    return slug || "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Parseia o body raw, aplica redaction, e retorna dados prontos para
 * exibicao no console e persistencia em arquivo.
 */
function processBody(
  raw: string | null,
  contentType: string | null,
): {
  display: string;
  redactedPayload: unknown;
  bodyRedacted: boolean;
  bodyIsJson: boolean;
} {
  if (!raw) {
    return {
      display: "(empty body)",
      redactedPayload: null,
      bodyRedacted: false,
      bodyIsJson: false,
    };
  }

  const ct = (contentType ?? "").toLowerCase();

  // ── JSON ──
  if (ct.includes("application/json") || ct === "") {
    try {
      const parsed = JSON.parse(raw);
      const redacted = redactObjectDeep(parsed);
      const pretty = JSON.stringify(redacted, null, 2);
      const display =
        pretty.length > CONSOLE_BODY_MAX_CHARS
          ? pretty.substring(0, CONSOLE_BODY_MAX_CHARS) +
            "\n  ... [truncado, body completo salvo no arquivo]"
          : pretty;
      return { display, redactedPayload: redacted, bodyRedacted: true, bodyIsJson: true };
    } catch {
      // Nao e JSON valido, tenta como form-urlencoded abaixo
    }
  }

  // ── form-urlencoded ──
  if (ct.includes("x-www-form-urlencoded") || raw.includes("=")) {
    try {
      const parsed = parseFormUrlEncoded(raw);
      // So aceita se gerou pelo menos uma chave
      if (Object.keys(parsed).length > 0) {
        const redacted = redactObjectDeep(parsed);
        const pretty = JSON.stringify(redacted, null, 2);
        const display =
          pretty.length > CONSOLE_BODY_MAX_CHARS
            ? pretty.substring(0, CONSOLE_BODY_MAX_CHARS) +
              "\n  ... [truncado, body completo salvo no arquivo]"
            : pretty;
        return { display, redactedPayload: redacted, bodyRedacted: true, bodyIsJson: false };
      }
    } catch {
      // Fallback abaixo
    }
  }

  // ── multipart/form-data ou outros binarios ──
  if (ct.includes("multipart/form-data")) {
    return {
      display: `(multipart/form-data — ${raw.length} bytes, body nao salvo por seguranca)`,
      redactedPayload: `[multipart/form-data, ${raw.length} bytes, conteudo omitido]`,
      bodyRedacted: true,
      bodyIsJson: false,
    };
  }

  // ── Fallback: raw desconhecido ──
  // Nao sabemos a estrutura, omitimos por seguranca
  return {
    display: `(formato desconhecido — ${raw.length} bytes, body nao salvo por seguranca)`,
    redactedPayload: `[formato desconhecido, ${raw.length} bytes, conteudo omitido]`,
    bodyRedacted: true,
    bodyIsJson: false,
  };
}

function parseCliArgs(): { duration: number; url: string } {
  const args = process.argv.slice(2);
  let duration = SESSION_DURATION_MS;
  let url = LOGIN_URL;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--duration" && args[i + 1]) {
      const mins = parseInt(args[i + 1], 10);
      if (!isNaN(mins) && mins > 0) {
        duration = mins * 60 * 1000;
      }
      i++;
    }
    if (args[i] === "--url" && args[i + 1]) {
      url = args[i + 1];
      i++;
    }
  }

  return { duration, url };
}

// ── Extracao automatica do Prestador para .env ──────────────────────────────

/** Mapeamento: chave do payload → variavel VITE no .env */
const PRESTADOR_FIELD_MAP: Record<string, string> = {
  "Prestador.Inscricao": "VITE_PRESTADOR_CNPJ",
  "Prestador.Nome": "VITE_PRESTADOR_NOME",
  "Prestador.Telefone": "VITE_PRESTADOR_TELEFONE",
  "Prestador.Email": "VITE_PRESTADOR_EMAIL",
  "Prestador.InscricaoMunicipal": "VITE_PRESTADOR_INSCRICAO_MUNICIPAL",
  "Prestador.EnderecoNacional.CEP": "VITE_PRESTADOR_CEP",
  "Prestador.EnderecoNacional.Logradouro": "VITE_PRESTADOR_LOGRADOURO",
  "Prestador.EnderecoNacional.Numero": "VITE_PRESTADOR_NUMERO",
  "Prestador.EnderecoNacional.Complemento": "VITE_PRESTADOR_COMPLEMENTO",
  "Prestador.EnderecoNacional.Bairro": "VITE_PRESTADOR_BAIRRO",
  "Prestador.EnderecoNacional.NomeMunicipio": "VITE_PRESTADOR_MUNICIPIO",
  "Prestador.EnderecoNacional.CodigoMunicipio": "VITE_PRESTADOR_CODIGO_MUNICIPIO",
};

let prestadorExtraido = false;

/**
 * Tenta extrair dados do Prestador de um payload raw (antes da redacao).
 * Se encontrar, atualiza/cria as variaveis VITE_PRESTADOR_* no .env.
 */
function tryExtractPrestador(raw: string, contentType: string | null): void {
  if (prestadorExtraido) return;

  let data: Record<string, string> | null = null;
  const ct = (contentType ?? "").toLowerCase();

  // Tenta parsear como JSON
  if (ct.includes("application/json") || ct === "") {
    try {
      data = JSON.parse(raw);
    } catch { /* ignora */ }
  }

  // Tenta parsear como form-urlencoded
  if (!data && (ct.includes("x-www-form-urlencoded") || raw.includes("="))) {
    try {
      const parsed: Record<string, string> = {};
      for (const [k, v] of new URLSearchParams(raw).entries()) parsed[k] = v;
      if (Object.keys(parsed).length > 0) data = parsed;
    } catch { /* ignora */ }
  }

  if (!data || !data["Prestador.Inscricao"]) return;

  // Extrai os campos do Prestador
  const envVars: Record<string, string> = {};
  for (const [payloadKey, envKey] of Object.entries(PRESTADOR_FIELD_MAP)) {
    envVars[envKey] = data[payloadKey] ?? "";
  }

  // Le o .env atual (se existir)
  let envContent = "";
  if (fs.existsSync(ENV_PATH)) {
    envContent = fs.readFileSync(ENV_PATH, "utf-8");
  }

  // Atualiza ou adiciona cada variavel
  for (const [key, value] of Object.entries(envVars)) {
    const regex = new RegExp(`^${key}=.*$`, "m");
    if (regex.test(envContent)) {
      envContent = envContent.replace(regex, `${key}=${value}`);
    } else {
      envContent += `${envContent.endsWith("\n") || envContent === "" ? "" : "\n"}${key}=${value}\n`;
    }
  }

  fs.writeFileSync(ENV_PATH, envContent, "utf-8");
  prestadorExtraido = true;

  console.log("\n" + "=".repeat(80));
  console.log("  [PRESTADOR] Dados do Prestador extraidos e salvos no .env!");
  console.log("  O simulador web ja pode usar esses dados.");
  console.log("=".repeat(80));
}

// ── Persistencia ──────────────────────────────────────────────────────────────

let captureCount = 0;

function savePayload(
  method: string,
  url: string,
  contentType: string | null,
  redactedPayload: unknown,
  bodyRedacted: boolean,
  bodyIsJson: boolean,
): void {
  captureCount++;
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const slug = sanitizeForFilename(url);
  const filename = `${timestamp}_${method}_${slug}.json`;
  const filepath = path.join(PAYLOADS_DIR, filename);

  const fileContent = {
    captureIndex: captureCount,
    timestamp: new Date().toISOString(),
    method,
    url,
    contentType,
    bodyRedacted,
    bodyIsJson,
    payload: redactedPayload,
  };

  fs.writeFileSync(filepath, JSON.stringify(fileContent, null, 2), "utf-8");
  console.log(`  Salvo: payloads/${filename}`);
}

// ── Captura de requests ───────────────────────────────────────────────────────

function setupRequestCapture(page: Page): void {
  page.on("request", (req: Request) => {
    const method = req.method();
    if (!CAPTURED_METHODS.has(method)) return;

    const url = req.url();
    if (!matchesFilter(url)) return;

    // ── Bloqueia requests de autenticacao ──
    if (isAuthUrl(url)) {
      console.log(`\n  [AUTH REDACTED] ${method} ${url}`);
      return; // Nao salva arquivo, nao loga body/headers
    }

    const raw = req.postData();
    const contentType = req.headers()["content-type"] ?? null;

    // Extrai dados do Prestador ANTES da redacao (salva no .env)
    if (raw) tryExtractPrestador(raw, contentType);

    const { display, redactedPayload, bodyRedacted, bodyIsJson } =
      processBody(raw, contentType);

    console.log("\n" + "=".repeat(80));
    console.log(`  [CAPTURED] ${method} ${url}`);
    console.log("=".repeat(80));
    console.log(`  Content-Type: ${contentType ?? "(nao definido)"}`);
    console.log(`  Body (redacted):`);
    console.log(`  ${display}`);

    savePayload(method, url, contentType, redactedPayload, bodyRedacted, bodyIsJson);
  });

  page.on("response", (res: Response) => {
    const req = res.request();
    const method = req.method();
    if (!CAPTURED_METHODS.has(method)) return;

    const url = req.url();
    if (!matchesFilter(url)) return;

    if (isAuthUrl(url)) return; // Silencia responses de auth tambem

    console.log(`  [RESPONSE] ${method} ${url} -> ${res.status()}`);
  });
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const { duration, url } = parseCliArgs();

  ensurePayloadsDir();

  console.log("=".repeat(80));
  console.log("  NFS-e Payload Capture (com redaction de dados sensiveis)");
  console.log("=".repeat(80));
  console.log(`  URL inicial:  ${url}`);
  console.log(`  Payloads:     ${PAYLOADS_DIR}`);
  console.log(`  Duracao:      ${duration / 60000} minutos`);
  console.log(`  Filtros URL:  ${URL_FILTER_KEYWORDS.join(", ")}`);
  console.log(`  Metodos:      ${[...CAPTURED_METHODS].join(", ")}`);
  console.log(`  Auth blocked: ${AUTH_URL_PATTERNS.join(", ")}`);
  console.log("=".repeat(80));
  console.log("");
  console.log("  O browser vai abrir. Faca login manualmente.");
  console.log("  Requests de login/auth NAO serao salvos.");
  console.log("  Dados sensiveis serao mascarados automaticamente.");
  console.log("  Pressione Ctrl+C para encerrar a qualquer momento.");
  console.log("");

  const browser = await chromium.launch({
    headless: false,
    slowMo: SLOW_MO,
  });

  const context = await browser.newContext();
  const page = await context.newPage();

  // Registra captura ANTES da navegacao para pegar tudo
  setupRequestCapture(page);

  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  console.log("  Browser aberto. Aguardando interacao do usuario...\n");

  // ── Graceful shutdown ───────────────────────────────────────────────────────
  let shuttingDown = false;

  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log("\n" + "=".repeat(80));
    console.log(`  Encerrando... ${captureCount} payload(s) capturado(s).`);
    console.log(`  Arquivos salvos em: ${PAYLOADS_DIR}`);
    console.log("=".repeat(80));

    await browser.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGBREAK", shutdown);

  // Auto-encerramento apos a duracao configurada
  const timer = setTimeout(async () => {
    console.log(
      `\n  Tempo limite atingido (${duration / 60000} min). Encerrando...`,
    );
    await shutdown();
  }, duration);

  // Detecta se o usuario fechou o browser manualmente
  browser.on("disconnected", () => {
    clearTimeout(timer);
    if (!shuttingDown) {
      console.log("\n  Browser fechado pelo usuario.");
      console.log(`  ${captureCount} payload(s) capturado(s).`);
      console.log(`  Arquivos salvos em: ${PAYLOADS_DIR}`);
      process.exit(0);
    }
  });
}

main().catch((err) => {
  console.error(`Erro fatal: ${err.message}`);
  process.exit(1);
});
