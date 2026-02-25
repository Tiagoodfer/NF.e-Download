import "dotenv/config";
import { chromium, type Page } from "playwright";
import * as path from "path";
import * as fs from "fs";

// ── Configuração ──────────────────────────────────────────────────────────────
const CNPJ = process.env.NFSE_CNPJ ?? "";
const SENHA = process.env.NFSE_SENHA ?? "";
const LOGIN_URL = "https://www.nfse.gov.br/EmissorNacional/Login";
const DOWNLOADS_DIR = path.resolve(__dirname, "..", "downloads");
const TIMEOUT = 60_000;

// ── Helpers ───────────────────────────────────────────────────────────────────

function ensureDownloadsDir() {
  if (!fs.existsSync(DOWNLOADS_DIR)) {
    fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
  }
}

async function screenshot(page: Page, name: string) {
  const screenshotDir = path.resolve(DOWNLOADS_DIR, "screenshots");
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }
  await page.screenshot({
    path: path.join(screenshotDir, `${name}.png`),
    fullPage: true,
  });
  console.log(`  Screenshot salva: screenshots/${name}.png`);
}

/** Gera os 13 meses anteriores ao mes atual. Cada entrada tem dataInicial e dataFinal. */
function getLast13Months(): { label: string; dataInicial: string; dataFinal: string }[] {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const months: { label: string; dataInicial: string; dataFinal: string }[] = [];

  for (let i = 13; i >= 1; i--) {
    let month = currentMonth - i;
    let year = currentYear;
    if (month < 0) {
      month += 12;
      year -= 1;
    }

    const mm = String(month + 1).padStart(2, "0");
    const yyyy = String(year);
    const lastDay = new Date(year, month + 1, 0).getDate();

    months.push({
      label: `${mm}/${yyyy}`,
      // Apenas digitos: o "/" e preenchido automaticamente pelo portal
      dataInicial: `01${mm}${yyyy}`,
      dataFinal: `${String(lastDay).padStart(2, "0")}${mm}${yyyy}`,
    });
  }

  return months;
}

// ── Login ─────────────────────────────────────────────────────────────────────

async function login(page: Page) {
  console.log("Fazendo login...");
  await page.goto(LOGIN_URL, { waitUntil: "networkidle", timeout: TIMEOUT });

  // Aguarda o formulario de login carregar
  await page.waitForSelector(
    'input[type="text"], input[name*="cnpj" i], input[id*="cnpj" i]',
    { timeout: TIMEOUT }
  );

  // Campo CNPJ
  const cnpjInput =
    (await page.$('input[name*="cnpj" i]')) ??
    (await page.$('input[id*="cnpj" i]')) ??
    (await page.$('input[placeholder*="CNPJ" i]')) ??
    (await page.$('input[type="text"]'));

  if (!cnpjInput) {
    await screenshot(page, "login-cnpj-not-found");
    throw new Error("Campo de CNPJ nao encontrado. Veja screenshot.");
  }
  await cnpjInput.fill(CNPJ);

  // Campo Senha
  const senhaInput =
    (await page.$('input[type="password"]')) ??
    (await page.$('input[name*="senha" i]'));

  if (!senhaInput) {
    await screenshot(page, "login-senha-not-found");
    throw new Error("Campo de senha nao encontrado. Veja screenshot.");
  }
  await senhaInput.fill(SENHA);

  // Botao Entrar
  const loginButton =
    (await page.$('button:has-text("Entrar")')) ??
    (await page.$('input[type="submit"]')) ??
    (await page.$('button[type="submit"]'));

  if (!loginButton) {
    await screenshot(page, "login-button-not-found");
    throw new Error("Botao de entrar nao encontrado. Veja screenshot.");
  }

  await loginButton.click();
  await page.waitForLoadState("networkidle", { timeout: TIMEOUT });

  // Verifica login
  const currentUrl = page.url();
  if (currentUrl.includes("Login")) {
    await screenshot(page, "login-failed");
    throw new Error("Login falhou — ainda na pagina de login. Verifique CNPJ e senha.");
  }

  console.log("Login realizado com sucesso!");
}

// ── Navegacao para NFS-e Emitidas ─────────────────────────────────────────────

async function navigateToNfseEmitidas(page: Page) {
  console.log("Navegando para NFS-e emitidas...");

  // Clica em "NFS-e emitidas" no menu/sidebar
  const emitidas =
    (await page.$('a:has-text("NFS-e emitidas")')) ??
    (await page.$('a:has-text("NFS-e Emitidas")')) ??
    (await page.$('a:has-text("Emitidas")')) ??
    (await page.$('[href*="emitida" i]')) ??
    (await page.$('[href*="Emitida" i]'));

  if (!emitidas) {
    await screenshot(page, "nfse-emitidas-not-found");
    // Tenta procurar em todos os links da pagina
    const allLinks = await page.$$("a");
    console.log("  Links disponiveis na pagina:");
    for (const link of allLinks) {
      const text = (await link.textContent())?.trim();
      if (text && text.length > 0 && text.length < 100) {
        console.log(`    - "${text}"`);
      }
    }
    throw new Error("Link 'NFS-e emitidas' nao encontrado. Veja screenshot e links acima.");
  }

  await emitidas.click();
  await page.waitForLoadState("networkidle", { timeout: TIMEOUT });
  console.log("Pagina NFS-e emitidas carregada!");
  await screenshot(page, "nfse-emitidas");
}

// ── Preencher datas e filtrar ─────────────────────────────────────────────────

async function clearAndType(page: Page, input: any, value: string) {
  // Clica no campo, seleciona tudo e apaga
  await input.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(200);
  // Digita os numeros um a um (o "/" e auto-preenchido pelo portal)
  await input.type(value, { delay: 80 });
  await page.waitForTimeout(200);
}

async function filtrarPorMes(page: Page, dataInicial: string, dataFinal: string) {
  // Os campos sao identificados pelo label "Data Inicial" e "Data Final" visualmente.
  // Usa locator do Playwright por label text para encontrar os inputs adjacentes.
  const campoInicial = page.locator('label:has-text("Data Inicial"), span:has-text("Data Inicial")').locator('..').locator('input').first();
  const campoFinal = page.locator('label:has-text("Data Final"), span:has-text("Data Final")').locator('..').locator('input').first();

  // Fallback: se nao achou por label, busca pela posicao na pagina
  // O portal tem 3 inputs visiveis: busca, data inicial, data final
  let inputInicial = campoInicial;
  let inputFinal = campoFinal;

  const inicialCount = await campoInicial.count();
  const finalCount = await campoFinal.count();

  if (inicialCount === 0 || finalCount === 0) {
    console.log("  Labels nao encontrados, tentando por posicao...");
    // Pega todos os inputs de texto visiveis na pagina
    const allInputs = page.locator('input[type="text"]:visible, input:not([type]):visible');
    const count = await allInputs.count();
    console.log(`  Encontrados ${count} inputs visiveis`);

    // O primeiro input e a barra de busca, o segundo e Data Inicial, o terceiro e Data Final
    if (count >= 3) {
      inputInicial = allInputs.nth(1);
      inputFinal = allInputs.nth(2);
    } else if (count >= 2) {
      inputInicial = allInputs.nth(0);
      inputFinal = allInputs.nth(1);
    } else {
      await screenshot(page, "date-fields-not-found");
      throw new Error("Campos de data nao encontrados. Veja screenshot.");
    }
  }

  // Preenche Data Inicial
  await clearAndType(page, inputInicial, dataInicial);

  // Preenche Data Final
  await clearAndType(page, inputFinal, dataFinal);

  // Clica em Filtrar
  await page.locator('button:has-text("Filtrar")').click();
  await page.waitForLoadState("networkidle", { timeout: TIMEOUT });

  // Aguarda a tabela carregar
  await page.waitForTimeout(2000);
}

// ── Download das notas de uma pagina ──────────────────────────────────────────

async function downloadNotasDaPagina(page: Page): Promise<number> {
  let downloadCount = 0;

  // Verifica se ha notas na pagina
  const bodyText = await page.textContent("body");
  if (
    bodyText?.includes("Nenhum registro encontrado") ||
    bodyText?.includes("Nenhuma nota")
  ) {
    console.log("    Nenhuma nota encontrada neste periodo.");
    return 0;
  }

  // Os 3 pontinhos sao: <a class="icone-trigger"> contendo <i class="glyphicon glyphicon-option-vertical">
  const tresPontinhos = await page.$$("a.icone-trigger");

  if (tresPontinhos.length === 0) {
    console.log("    Nenhuma nota com menu de acoes encontrada.");
    return 0;
  }

  console.log(`    Encontrada(s) ${tresPontinhos.length} nota(s).`);

  for (let i = 0; i < tresPontinhos.length; i++) {
    console.log(`    Processando nota ${i + 1}/${tresPontinhos.length}...`);

    // Re-busca os botoes (DOM pode mudar apos download)
    const botoes = await page.$$("a.icone-trigger");
    if (i >= botoes.length) {
      console.log(`    Nota ${i + 1} nao encontrada (DOM mudou). Pulando.`);
      continue;
    }

    // --- Download DANFS-e (PDF) ---
    await botoes[i].click();
    await page.waitForTimeout(800);

    const danfseLink = page.locator('a.list-group-item:has-text("Download DANFS-e"):visible');
    if ((await danfseLink.count()) > 0) {
      try {
        const [dlPdf] = await Promise.all([
          page.waitForEvent("download", { timeout: 30_000 }),
          danfseLink.click(),
        ]);
        const pdfName = dlPdf.suggestedFilename() || `nfse-${downloadCount + 1}.pdf`;
        await dlPdf.saveAs(path.join(DOWNLOADS_DIR, pdfName));
        console.log(`    PDF baixado: ${pdfName}`);
        downloadCount++;
      } catch (err: any) {
        console.error(`    Falha no download PDF da nota ${i + 1}: ${err.message}`);
      }
    } else {
      console.log(`    Opcao "Download DANFS-e" nao encontrada.`);
      await page.keyboard.press("Escape");
    }

    await page.waitForTimeout(1500);

    // --- Download XML ---
    // Re-busca os botoes e abre o menu de novo
    const botoesXml = await page.$$("a.icone-trigger");
    if (i >= botoesXml.length) continue;

    await botoesXml[i].click();
    await page.waitForTimeout(800);

    const xmlLink = page.locator('a.list-group-item:has-text("Download XML"):visible');
    if ((await xmlLink.count()) > 0) {
      try {
        const [dlXml] = await Promise.all([
          page.waitForEvent("download", { timeout: 30_000 }),
          xmlLink.click(),
        ]);
        const xmlName = dlXml.suggestedFilename() || `nfse-${downloadCount + 1}.xml`;
        await dlXml.saveAs(path.join(DOWNLOADS_DIR, xmlName));
        console.log(`    XML baixado: ${xmlName}`);
        downloadCount++;
      } catch (err: any) {
        console.error(`    Falha no download XML da nota ${i + 1}: ${err.message}`);
      }
    } else {
      console.log(`    Opcao "Download XML" nao encontrada.`);
      await page.keyboard.press("Escape");
    }

    await page.waitForTimeout(1500);
  }

  return downloadCount;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  if (!CNPJ || !SENHA) {
    console.error(
      "Credenciais nao encontradas!\n" +
        "Crie um arquivo .env na raiz do projeto com:\n\n" +
        "  NFSE_CNPJ=12345678000199\n" +
        "  NFSE_SENHA=minhaSenha\n\n" +
        "Depois execute: npm run download"
    );
    process.exit(1);
  }

  ensureDownloadsDir();

  const months = getLast13Months();
  console.log("Iniciando download de NFS-e...");
  console.log(`  CNPJ: ${CNPJ.substring(0, 8)}****`);
  console.log(`  Downloads: ${DOWNLOADS_DIR}`);
  console.log(`  Meses a consultar: ${months.map((m) => m.label).join(", ")}\n`);

  const browser = await chromium.launch({
    headless: false,
    slowMo: 300,
  });

  const context = await browser.newContext({
    acceptDownloads: true,
  });

  const page = await context.newPage();
  page.setDefaultTimeout(TIMEOUT);

  let totalDownloads = 0;

  try {
    // 1. Login
    await login(page);

    // 2. Navegar para NFS-e emitidas
    await navigateToNfseEmitidas(page);

    // 3. Para cada mes, filtrar e baixar notas
    for (const month of months) {
      console.log(`\n========== Mes: ${month.label} ==========`);
      console.log(`  Data inicial: ${month.dataInicial} | Data final: ${month.dataFinal}`);

      await filtrarPorMes(page, month.dataInicial, month.dataFinal);
      await screenshot(page, `filtro-${month.label.replace("/", "-")}`);

      const count = await downloadNotasDaPagina(page);
      totalDownloads += count;

      console.log(`  Notas baixadas neste mes: ${count}`);
    }

    console.log(`\n========================================`);
    console.log(`Download concluido! Total: ${totalDownloads} nota(s) baixada(s).`);
    console.log(`Arquivos salvos em: ${DOWNLOADS_DIR}`);
  } catch (err: any) {
    console.error(`\nErro: ${err.message}`);
    await screenshot(page, "fatal-error");
  } finally {
    await browser.close();
    console.log("\nBrowser fechado.");
  }
}

main();
