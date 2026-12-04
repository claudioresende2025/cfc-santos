import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const PORT = 3847;
const SKIP = new Set([".git", "template", "node_modules", ".github"]);

const DEFAULT_BRAND = {
  nomeCurto: "CFC Exemplo",
  nomeCompleto: "Centro de Formação de Condutores Exemplo",
  nomeComercial: "Auto Escola Exemplo",
  cidade: "Cidade - UF",
  telefoneDisplay: "(00) 0000-0000",
  telefoneE164: "5500000000000",
  endereco: "Endereço completo",
  enderecoCurto: "Rua Principal",
  notaGoogle: "5,0",
  totalAvaliacoes: "10",
  horarioDestaque: "20h",
  cores: {
    blue: "#0033A0",
    blueDark: "#002270",
    navy: "#06133B",
    yellow: "#FFE600",
    yellowHover: "#E6CF00",
  },
};

function send(res, status, data, type = "application/json; charset=utf-8") {
  const body = typeof data === "string" ? data : JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function safeClientName(name) {
  if (!name || typeof name !== "string") return null;
  const cleaned = name.trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, "");
  if (!cleaned || cleaned === "." || cleaned === ".." || SKIP.has(cleaned)) return null;
  return cleaned;
}

function clientPath(name) {
  const safe = safeClientName(name);
  if (!safe) return null;
  const full = path.join(ROOT, safe);
  if (!full.startsWith(ROOT)) return null;
  return full;
}

async function listClients() {
  const entries = await fsp.readdir(ROOT, { withFileTypes: true });
  const clients = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
    const indexFile = path.join(ROOT, entry.name, "index.html");
    if (fs.existsSync(indexFile)) clients.push(entry.name);
  }
  return clients.sort((a, b) => a.localeCompare(b, "pt-BR"));
}

async function readBrand(dir) {
  const brandFile = path.join(dir, "brand.json");
  if (!fs.existsSync(brandFile)) return structuredClone(DEFAULT_BRAND);
  const raw = await fsp.readFile(brandFile, "utf8");
  return { ...structuredClone(DEFAULT_BRAND), ...JSON.parse(raw), cores: { ...DEFAULT_BRAND.cores, ...(JSON.parse(raw).cores || {}) } };
}

function replaceAll(haystack, search, replacement) {
  if (!search || search === replacement) return haystack;
  return haystack.split(search).join(replacement);
}

function applyBrandToHtml(html, previous, next) {
  let out = html;

  const colorPairs = [
    [previous.cores.blue, next.cores.blue],
    [previous.cores.blueDark, next.cores.blueDark],
    [previous.cores.navy, next.cores.navy],
    [previous.cores.yellow, next.cores.yellow],
    [previous.cores.yellowHover, next.cores.yellowHover],
    [previous.cores.blue.toLowerCase(), next.cores.blue],
    [previous.cores.blueDark.toLowerCase(), next.cores.blueDark],
    [previous.cores.navy.toLowerCase(), next.cores.navy],
    [previous.cores.yellow.toLowerCase(), next.cores.yellow],
    [previous.cores.yellowHover.toLowerCase(), next.cores.yellowHover],
  ];

  for (const [from, to] of colorPairs) {
    out = replaceAll(out, from, to);
  }

  const textPairs = [
    [previous.nomeCompleto, next.nomeCompleto],
    [previous.nomeComercial, next.nomeComercial],
    [previous.nomeCurto, next.nomeCurto],
    [previous.cidade, next.cidade],
    [previous.telefoneDisplay, next.telefoneDisplay],
    [previous.telefoneE164, next.telefoneE164],
    [previous.endereco, next.endereco],
    [previous.enderecoCurto, next.enderecoCurto],
  ];

  for (const [from, to] of textPairs) {
    if (from && to) out = replaceAll(out, from, to);
  }

  // Rating snippets commonly used in the template
  out = replaceAll(
    out,
    `${previous.notaGoogle} de 5,0`,
    `${next.notaGoogle} de 5,0`
  );
  out = replaceAll(
    out,
    `${previous.totalAvaliacoes} avaliações`,
    `${next.totalAvaliacoes} avaliações`
  );
  out = replaceAll(out, `até às <strong>${previous.horarioDestaque}</strong>`, `até às <strong>${next.horarioDestaque}</strong>`);
  out = replaceAll(out, `Até ${previous.horarioDestaque}`, `Até ${next.horarioDestaque}`);

  out = out.replace(
    /<title>.*?<\/title>/,
    `<title>${next.nomeCurto} | Centro de Formação de Condutores em ${next.cidade}</title>`
  );
  out = out.replace(
    /<meta name="description" content=".*?"\s*\/?>/,
    `<meta name="description" content="${next.nomeCompleto} em ${next.cidade}. 1ª Habilitação (A, B, AB), Adição de Categoria e Aulas para Habilitados.">`
  );

  return out;
}

async function copyDir(src, dest) {
  await fsp.mkdir(dest, { recursive: true });
  const entries = await fsp.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) await copyDir(from, to);
    else await fsp.copyFile(from, to);
  }
}

async function saveClient({ client, brand, logoBase64, asNew }) {
  const targetName = safeClientName(asNew || client);
  if (!targetName) throw new Error("Nome de pasta inválido.");

  const targetDir = path.join(ROOT, targetName);
  const sourceName = safeClientName(client);
  const sourceDir = sourceName ? path.join(ROOT, sourceName) : null;
  const baseDir = path.join(ROOT, "template", "base");

  if (asNew) {
    if (fs.existsSync(targetDir)) throw new Error(`A pasta "${targetName}" já existe.`);
    const origin = sourceDir && fs.existsSync(path.join(sourceDir, "index.html")) ? sourceDir : baseDir;
    await copyDir(origin, targetDir);
  } else if (!fs.existsSync(path.join(targetDir, "index.html"))) {
    throw new Error(`Site "${targetName}" não encontrado.`);
  }

  const previous = await readBrand(targetDir);
  const next = {
    ...structuredClone(DEFAULT_BRAND),
    ...brand,
    cores: { ...DEFAULT_BRAND.cores, ...(brand.cores || {}) },
  };

  const indexPath = path.join(targetDir, "index.html");
  const html = await fsp.readFile(indexPath, "utf8");
  const updated = applyBrandToHtml(html, previous, next);
  await fsp.writeFile(indexPath, updated, "utf8");
  await fsp.writeFile(path.join(targetDir, "brand.json"), JSON.stringify(next, null, 2), "utf8");

  if (logoBase64) {
    const match = String(logoBase64).match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) throw new Error("Logo inválida. Use PNG ou JPG.");
    const ext = match[1].includes("jpeg") || match[1].includes("jpg") ? "jpg" : "png";
    const buffer = Buffer.from(match[2], "base64");
    const assetsDir = path.join(targetDir, "assets");
    await fsp.mkdir(assetsDir, { recursive: true });
    const logoPath = path.join(assetsDir, ext === "jpg" ? "logo.jpg" : "logo.png");
    await fsp.writeFile(logoPath, buffer);
    // Keep template expecting logo.png
    if (ext === "jpg") {
      await fsp.copyFile(logoPath, path.join(assetsDir, "logo.png"));
    }
  }

  // Keep template/base in sync only when editing the canonical base flow is not required
  return { client: targetName, brand: next };
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return (
    {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".mjs": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".svg": "image/svg+xml",
      ".webp": "image/webp",
      ".ico": "image/x-icon",
    }[ext] || "application/octet-stream"
  );
}

async function serveStatic(req, res, urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  let relative = decoded === "/" ? "/template/editor/index.html" : decoded;
  if (relative === "/editor" || relative === "/editor/") relative = "/template/editor/index.html";

  const full = path.normalize(path.join(ROOT, relative.replace(/^\/+/, "")));
  if (!full.startsWith(ROOT)) return send(res, 403, { error: "Acesso negado" });

  try {
    const stat = await fsp.stat(full);
    const file = stat.isDirectory() ? path.join(full, "index.html") : full;
    const data = await fsp.readFile(file);
    send(res, 200, data, contentType(file));
  } catch {
    send(res, 404, { error: "Arquivo não encontrado" });
  }
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && url.pathname === "/api/clients") {
      return send(res, 200, { clients: await listClients() });
    }

    if (req.method === "GET" && url.pathname === "/api/brand") {
      const client = safeClientName(url.searchParams.get("client"));
      if (!client) return send(res, 400, { error: "Cliente inválido" });
      const dir = clientPath(client);
      if (!dir || !fs.existsSync(path.join(dir, "index.html"))) {
        return send(res, 404, { error: "Site não encontrado" });
      }
      const brand = await readBrand(dir);
      return send(res, 200, { client, brand, previewPath: `/${encodeURIComponent(client)}/index.html` });
    }

    if (req.method === "POST" && url.pathname === "/api/save") {
      const body = await readBody(req);
      const result = await saveClient({
        client: body.client,
        brand: body.brand,
        logoBase64: body.logoBase64,
        asNew: null,
      });
      return send(res, 200, { ok: true, ...result });
    }

    if (req.method === "POST" && url.pathname === "/api/save-as") {
      const body = await readBody(req);
      const result = await saveClient({
        client: body.client,
        brand: body.brand,
        logoBase64: body.logoBase64,
        asNew: body.newName,
      });
      return send(res, 200, { ok: true, ...result });
    }

    return serveStatic(req, res, url.pathname);
  } catch (error) {
    console.error(error);
    send(res, 500, { error: error.message || "Erro interno" });
  }
});

server.listen(PORT, () => {
  console.log("");
  console.log("Editor de sites de autoescolas");
  console.log(`Abra: http://localhost:${PORT}/editor`);
  console.log(`Pasta raiz: ${ROOT}`);
  console.log("");
});
