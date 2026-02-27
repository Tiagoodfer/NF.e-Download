# NF.e-Download

Bot de automacao Playwright para download de NFS-e (Nota Fiscal de Servico Eletronica) do Emissor Nacional + simulador web para montar payloads de emissao.

## Pre-requisitos

Antes de tudo, voce precisa ter o **Node.js** instalado na maquina. O Node.js ja inclui o **npm** (gerenciador de pacotes).

### Instalando o Node.js

**Windows** (PowerShell como administrador):
```powershell
winget install OpenJS.NodeJS.LTS
```

**macOS** (Terminal):
```bash
# Com Homebrew (https://brew.sh)
brew install node@20
```

**Linux (Ubuntu/Debian)**:
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

**Linux (Fedora/RHEL)**:
```bash
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs
```

Apos instalar, confirme no terminal:
```bash
node --version   # ex: v20.x.x
npm --version    # ex: 10.x.x
```

## Setup

```bash
# 1. Instale as dependencias do projeto
npm install

# 2. Instale o Playwright e os browsers necessarios
npm install -D @playwright/test@latest
npx playwright install --with-deps
```

> O passo 2 baixa o Chromium e dependencias do sistema (pode levar alguns minutos na primeira vez).

## Configuracao

Copie o arquivo de exemplo e preencha as credenciais de login:

```bash
cp .env.example .env
```

Abra o `.env` e preencha:

```env
NFSE_CNPJ=12345678000199
NFSE_SENHA=suaSenhaAqui
```

Os dados do **Prestador** (CNPJ, nome, endereco, etc.) sao preenchidos automaticamente pelo `npm run capture` — veja a secao abaixo.

**Nunca commite o `.env`** — ele ja esta no `.gitignore`.

## Scripts

| Comando | Descricao |
|---------|-----------|
| `npm run download` | Baixa PDFs e XMLs das NFS-e emitidas (ultimos 13 meses) |
| `npm run capture` | Captura payloads HTTP do portal para analise |
| `npm run sim:dev` | Inicia o simulador web em modo desenvolvimento |
| `npm run sim:build` | Gera build de producao do simulador |

---

## Download automatizado (`npm run download`)

Faz login automaticamente no Emissor Nacional (usando CNPJ/senha do `.env`), navega ate "NFS-e emitidas", filtra os ultimos 13 meses e baixa PDF (DANFS-e) e XML de cada nota.

Os arquivos ficam em `downloads/`.

### Uso

```bash
npm run download
```

---

## Capturador de Payloads (`npm run capture`)

Abre o browser em modo visivel para voce navegar **manualmente** no portal do Emissor Nacional. O script escuta o trafego de rede e grava tudo que o browser envia ao servidor — voce nao precisa instalar nada extra, so usar o site normalmente.

### Passo a passo — como capturar

1. **Inicie o capture:**
   ```bash
   npm run capture
   ```
   Um browser (Chromium) vai abrir automaticamente na pagina de login do Emissor Nacional.

2. **Faca login normalmente** com seu certificado digital ou CNPJ/senha.

3. **Inicie o preenchimento de uma nota** — clique em "Emitir NFS-e" e preencha os 3 passos do formulario:
   - **Passo 1 — Pessoas**: dados do Tomador (CNPJ, nome, endereco)
   - **Passo 2 — Servico**: codigo de tributacao, descricao do servico
   - **Passo 3 — Valores**: valor do servico, tributos

4. **Avance ate a ultima pagina (revisao/confirmacao)**. A cada passo que voce avanca, o portal envia os dados para o servidor e o script captura automaticamente.

   > **IMPORTANTE:** Voce **NAO precisa confirmar/emitir a nota de verdade**. Basta chegar ate a tela de revisao com os dados corretos preenchidos. O payload ja foi capturado nos passos anteriores. Se nao quiser emitir, basta fechar o browser ou pressionar `Ctrl+C`.

5. **Pronto!** No terminal voce vera algo como:
   ```
   [CAPTURED] POST https://www.nfse.gov.br/EmissorNacional/DPS/Salvar
   [PRESTADOR] Dados do Prestador extraidos e salvos no .env!
   ```

### O que acontece por tras

- O script captura as requisicoes **POST/PUT/PATCH** que o portal faz ao servidor
- Os payloads sao salvos como JSON na pasta `payloads/`
- Os dados do **Prestador** (sua empresa) sao extraidos automaticamente e gravados no `.env` — isso configura o simulador web sem precisar preencher nada manualmente
- Dados sensiveis nos arquivos de payload sao mascarados (CNPJ, senha, email, etc.)
- Requests de login/auth **nao sao salvos**

### Uso

```bash
# Padrao: 10 minutos
npm run capture

# Duracao customizada (30 minutos)
npm run capture -- --duration 30
```

Para parar: pressione `Ctrl+C` no terminal ou feche o browser.

### Seguranca

- **Requests de login/auth NAO sao salvos.** URLs contendo `login`, `auth`, `token` ou `session` sao bloqueadas.
- **Dados sensiveis sao mascarados automaticamente** nos arquivos de payload: senha, CNPJ, CPF, email, telefone, endereco, tokens CSRF, cookies, etc.
- Para CNPJ/CPF, os ultimos 4 digitos sao preservados (ex.: `***REDACTED***1234`).
- A pasta `payloads/` esta no `.gitignore` e nunca sera commitada.
- O `.env` com seus dados reais tambem esta no `.gitignore`.

---

## Simulador NFS-e (web)

Interface web para montar payloads de emissao de NFS-e sem precisar acessar o portal real. Permite criar templates reutilizaveis para clientes recorrentes.

### Setup do simulador

Na primeira vez, instale as dependencias do simulador:

```bash
npm run sim:install
```

Depois, para iniciar:

```bash
npm run sim:dev
```

O simulador abre em `http://localhost:5173`.

> Voce so precisa rodar `sim:install` uma vez. Nas proximas vezes, basta `npm run sim:dev`.

### Funcionalidades

- **Dados do Prestador via `.env`**: seus dados ficam fora do codigo, cada pessoa configura o seu
- **Salvar como template**: preencha os campos de um cliente e salve para uso futuro (fica no localStorage)
- **Criar template do zero**: defina quais campos sao editaveis e quais ficam travados
- **Busca por CNPJ**: preenche automaticamente nome, endereco, CEP, municipio (BrasilAPI)
- **Busca por CEP**: preenche automaticamente logradouro, bairro, municipio (ViaCEP)
- **Codigo de tributacao**: select com busca dos ~198 codigos da LC 116/2003
- **Campos obrigatorios**: indicados com asterisco vermelho, igual ao portal real
- **Gerar payload**: gera o JSON completo no mesmo formato que o Emissor Nacional envia

---

## Estrutura do projeto

```
NF.e-Download/
  src/
    download-nfse.ts      # Script de download automatizado
    capture-payload.ts    # Script de captura de payloads
  web/                    # Simulador NFS-e (React + Vite)
    src/
      App.tsx             # Componente principal
      types.ts            # Tipos e constantes compartilhadas
      defaults.ts         # Payload completo (le dados do Prestador do .env)
      templates.ts        # Template base (em branco)
  payloads/               # Payloads capturados (gitignored)
  downloads/              # PDFs e XMLs baixados (gitignored)
  .env.example            # Modelo de configuracao (commitado)
  .env                    # Suas credenciais e dados (gitignored)
```
