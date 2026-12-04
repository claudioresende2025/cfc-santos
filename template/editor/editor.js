const fields = [
  "nomeCurto",
  "nomeCompleto",
  "nomeComercial",
  "cidade",
  "telefoneDisplay",
  "telefoneE164",
  "endereco",
  "enderecoCurto",
  "notaGoogle",
  "totalAvaliacoes",
  "horarioDestaque",
];

const colorFields = ["blue", "blueDark", "navy", "yellow", "yellowHover"];

const els = {
  clientSelect: document.getElementById("clientSelect"),
  form: document.getElementById("brandForm"),
  status: document.getElementById("status"),
  previewFrame: document.getElementById("previewFrame"),
  previewTitle: document.getElementById("previewTitle"),
  logoFile: document.getElementById("logoFile"),
  logoPreview: document.getElementById("logoPreview"),
  saveAsBtn: document.getElementById("saveAsBtn"),
  reloadBtn: document.getElementById("reloadBtn"),
  previewBtn: document.getElementById("previewBtn"),
};

let logoBase64 = null;

function setStatus(message, isError = false) {
  els.status.textContent = message || "";
  els.status.classList.toggle("error", Boolean(isError));
}

function readFormBrand() {
  const brand = {};
  for (const key of fields) brand[key] = document.getElementById(key).value.trim();
  brand.cores = {};
  for (const key of colorFields) brand.cores[key] = document.getElementById(key).value;
  return brand;
}

function fillForm(brand) {
  for (const key of fields) {
    document.getElementById(key).value = brand[key] || "";
  }
  for (const key of colorFields) {
    document.getElementById(key).value = brand.cores?.[key] || "#000000";
  }
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Falha na requisição");
  return data;
}

function refreshPreview(client) {
  const path = `/${encodeURIComponent(client)}/index.html?t=${Date.now()}`;
  els.previewFrame.src = path;
  els.previewTitle.textContent = `Prévia · ${client}`;
}

async function loadClients(selectName) {
  const data = await api("/api/clients");
  els.clientSelect.innerHTML = "";
  for (const name of data.clients) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    els.clientSelect.appendChild(opt);
  }
  if (!data.clients.length) {
    setStatus("Nenhum site encontrado. Crie uma pasta com index.html.", true);
    return;
  }
  if (selectName && data.clients.includes(selectName)) {
    els.clientSelect.value = selectName;
  }
  await loadSelected();
}

async function loadSelected() {
  const client = els.clientSelect.value;
  if (!client) return;
  setStatus("Carregando…");
  const data = await api(`/api/brand?client=${encodeURIComponent(client)}`);
  fillForm(data.brand);
  logoBase64 = null;
  els.logoFile.value = "";
  els.logoPreview.hidden = true;
  refreshPreview(client);
  setStatus(`Editando: ${client}`);
}

els.clientSelect.addEventListener("change", () => {
  loadSelected().catch((err) => setStatus(err.message, true));
});

els.reloadBtn.addEventListener("click", () => {
  loadSelected().catch((err) => setStatus(err.message, true));
});

els.previewBtn.addEventListener("click", () => {
  const client = els.clientSelect.value;
  if (!client) return;
  window.open(`/${encodeURIComponent(client)}/index.html`, "_blank");
});

els.logoFile.addEventListener("change", async () => {
  const file = els.logoFile.files?.[0];
  if (!file) {
    logoBase64 = null;
    els.logoPreview.hidden = true;
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    logoBase64 = String(reader.result);
    els.logoPreview.src = logoBase64;
    els.logoPreview.hidden = false;
  };
  reader.readAsDataURL(file);
});

els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const client = els.clientSelect.value;
  try {
    setStatus("Salvando…");
    await api("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client,
        brand: readFormBrand(),
        logoBase64,
      }),
    });
    logoBase64 = null;
    els.logoFile.value = "";
    refreshPreview(client);
    setStatus(`Salvo em “${client}”.`);
  } catch (err) {
    setStatus(err.message, true);
  }
});

els.saveAsBtn.addEventListener("click", async () => {
  const client = els.clientSelect.value;
  const newName = prompt("Nome da nova pasta do cliente:", "Nova Auto Escola");
  if (!newName) return;
  try {
    setStatus("Criando novo site…");
    const result = await api("/api/save-as", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client,
        newName,
        brand: readFormBrand(),
        logoBase64,
      }),
    });
    logoBase64 = null;
    els.logoFile.value = "";
    await loadClients(result.client);
    setStatus(`Novo site criado em “${result.client}”.`);
  } catch (err) {
    setStatus(err.message, true);
  }
});

loadClients().catch((err) => setStatus(err.message, true));
