/* ============ Utilidades ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const linkWA = (msg) => `https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent(msg)}`;
const abrirWA = (msg, tipo = "whatsapp", item = "") => {
  rastrear("contato", { tipo, item });
  window.open(linkWA(msg), "_blank", "noopener");
};

/* ============ Funil de acessos (GoatCounter: gratuito, anônimo, sem cookies) ============
   Etapas: visita → área → interesse → contato (WhatsApp).
   No painel do GoatCounter aparecem assim:
     "/"                      → visitas à página inicial (com a origem: Instagram, Google…)
     "/aparelhos", "/agendar" → quem entrou em cada área
     "interesse: …"           → abriu um aparelho, começou o agendamento etc.  (evento)
     "whatsapp: …"            → chamou no WhatsApp e por qual motivo           (evento)
   Sem código configurado em dados.js, nada é enviado e o site funciona igual. */
let areaAtual = "inicio";
const filaGC = [];
function enviarGC(dados) {
  if (window.goatcounter?.count) window.goatcounter.count(dados);
  else filaGC.push(dados);
}
function carregarGoatCounter() {
  const cod = (EMPRESA.goatcounter || "").trim();
  if (!cod || !/^[a-z0-9-]+$/i.test(cod)) return;
  window.goatcounter = { no_onload: true };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = `https://${cod}.goatcounter.com/count`;
  s.onload = () => filaGC.splice(0).forEach((d) => window.goatcounter.count?.(d));
  document.head.append(s);
}
function rastrear(ev, extra = {}) {
  try {
    if (!EMPRESA.goatcounter) return;
    if (ev === "area") {
      const h = document.querySelector(`#${areaAtual} h2`);
      enviarGC({ path: `/${areaAtual}`, title: h?.textContent || areaAtual });
    } else if (ev === "interesse") {
      enviarGC({ path: `interesse: ${extra.item || areaAtual}`, title: "Mostrou interesse", event: true });
    } else if (ev === "contato") {
      const motivo = [extra.tipo || "whatsapp", extra.item].filter(Boolean).join(" – ");
      enviarGC({ path: `whatsapp: ${motivo}`, title: "Chamou no WhatsApp", event: true });
    }
  } catch { /* o funil nunca pode quebrar o site */ }
}
function registrarVisita() {
  carregarGoatCounter();
  if (!EMPRESA.goatcounter) return;
  // origem: ?origem=instagram (ou utm_source/ref); sem isso o GoatCounter usa o site de onde veio
  const p = new URLSearchParams(location.search);
  const origem = p.get("origem") || p.get("utm_source") || p.get("ref");
  enviarGC({ path: "/", title: "Início", ...(origem ? { referrer: origem } : {}) });
}
// Qualquer link de WhatsApp clicado conta como contato
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="https://wa.me"]');
  if (a) rastrear("contato", { tipo: a.dataset.tipo || "whatsapp", item: a.dataset.item || "" });
});

/* ============ Ilustrações (SVG) ============ */
function svgAparelho(tipo, cor = "var(--marca)") {
  if (tipo === "portatil") {
    return `<svg viewBox="0 0 220 170" aria-hidden="true">
      <rect x="40" y="10" width="140" height="92" rx="8" fill="#1d2b3a"/>
      <rect x="48" y="18" width="124" height="76" rx="4" fill="#05080c"/>
      <path d="M110 30 L72 86 A60 60 0 0 0 148 86 Z" fill="#2a3a48" opacity=".9"/>
      <path d="M110 30 L80 80 A50 50 0 0 0 140 80 Z" fill="url(#g)" opacity=".7"/>
      <defs><radialGradient id="g" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#cfd8de"/><stop offset="1" stop-color="#2a3a48"/></radialGradient></defs>
      <path d="M30 104 h160 l16 40 H14 Z" fill="#e7edf3" stroke="#b8c5d2"/>
      <rect x="60" y="112" width="100" height="18" rx="4" fill="#cfd9e3"/>
      <circle cx="170" cy="122" r="7" fill="${cor}"/>
      <path d="M190 128 q22 10 14 30" stroke="#5a6a7a" stroke-width="3" fill="none"/>
      <rect x="196" y="150" width="16" height="12" rx="4" fill="${cor}"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 200 260" aria-hidden="true">
    <rect x="45" y="6" width="110" height="74" rx="6" fill="#1d2b3a"/>
    <rect x="51" y="12" width="98" height="62" rx="3" fill="#05080c"/>
    <path d="M100 20 L70 66 A48 48 0 0 0 130 66 Z" fill="#3a4a58"/>
    <rect x="96" y="80" width="8" height="16" fill="#8796a5"/>
    <path d="M30 96 h140 l8 40 H22 Z" fill="#e7edf3" stroke="#b8c5d2"/>
    <rect x="70" y="104" width="60" height="20" rx="4" fill="#1d2b3a"/>
    <circle cx="150" cy="114" r="7" fill="${cor}"/><circle cx="50" cy="114" r="5" fill="#9fb0c0"/>
    <rect x="40" y="136" width="120" height="86" rx="8" fill="#f4f7fa" stroke="#c6d2de"/>
    <rect x="52" y="146" width="96" height="10" rx="3" fill="${cor}" opacity=".85"/>
    <rect x="52" y="164" width="40" height="46" rx="4" fill="#dfe7ef"/><rect x="108" y="164" width="40" height="46" rx="4" fill="#dfe7ef"/>
    <rect x="34" y="222" width="132" height="10" rx="4" fill="#9fb0c0"/>
    <circle cx="46" cy="244" r="10" fill="#33414f"/><circle cx="154" cy="244" r="10" fill="#33414f"/>
    <path d="M170 116 q22 20 4 70" stroke="#5a6a7a" stroke-width="3" fill="none"/>
  </svg>`;
}

function svgPeca(tipo) {
  const base = `stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const formas = {
    convexo: `<path d="M18 30 Q32 14 46 30 L42 44 H22 Z" ${base}/><path d="M32 44 V58" ${base}/>`,
    linear: `<path d="M16 22 H48 L44 42 H20 Z" ${base}/><path d="M32 42 V58" ${base}/>`,
    endo: `<path d="M28 6 Q32 2 36 6 V40 H28 Z" ${base}/><rect x="24" y="40" width="16" height="10" rx="3" ${base}/><path d="M32 50 V60" ${base}/>`,
    setorial: `<rect x="24" y="16" width="16" height="28" rx="5" ${base}/><path d="M32 44 V58" ${base}/><path d="M22 12 H42" ${base}/>`,
    placa: `<rect x="10" y="14" width="44" height="36" rx="4" ${base}/><path d="M18 24 h10 v10 h-10 z M36 24 h10 M36 32 h10 M18 42 h28" ${base}/>`,
  };
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${formas[tipo] || formas.convexo}</svg>`;
}

/* ============ Dados da empresa no HTML ============ */
function aplicarEmpresa() {
  $$("[data-empresa]").forEach((el) => { el.textContent = EMPRESA[el.dataset.empresa]; });
  $$("[data-wa]").forEach((a) => { a.href = linkWA(`Olá, ${EMPRESA.nome}! Vim pelo site.`); a.target = "_blank"; a.rel = "noopener"; });
  $$("[data-mail]").forEach((a) => { a.href = `mailto:${EMPRESA.email}`; });
  $("#listaCreditos").innerHTML = CREDITOS_FOTOS.map(([o, a, l]) =>
    `<li>${esc(o)}: ${esc(a)} (${esc(l)}), via Wikimedia Commons</li>`).join("");
}

/* ============ Áreas: uma por vez, com o botão Voltar do navegador ============ */
function iniciarAreas() {
  const views = $$(".view");
  const tituloBase = `${EMPRESA.nome} — Assistência técnica e venda de ultrassom`;
  // link "Início" no topo de cada área
  views.filter((v) => v.id !== "inicio").forEach((v) => {
    v.querySelector(".wrap").insertAdjacentHTML("afterbegin", `<a class="voltar" href="#inicio">← Início</a>`);
  });

  function mostrar() {
    const id = decodeURIComponent(location.hash.slice(1)) || "inicio";
    const alvo = document.getElementById(id);
    const view = alvo?.closest(".view") || $("#inicio");
    if (view.id !== areaAtual) {
      areaAtual = view.id;
      if (view.id !== "inicio") rastrear("area");
    }
    const trocar = () => {
      views.forEach((v) => { v.hidden = v !== view; });
      $$("#menu a, .rod-links a").forEach((a) => {
        a.getAttribute("href") === `#${view.id}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
      });
      const h = view.querySelector("h1, h2");
      document.title = view.id === "inicio" ? tituloBase : `${h.textContent} — ${EMPRESA.nome}`;
      if (alvo && alvo !== view) alvo.scrollIntoView({ block: "start" });
      else window.scrollTo({ top: 0, behavior: "instant" });
    };
    const anima = document.startViewTransition && !document.hidden &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!anima) return trocar();
    const t = document.startViewTransition(trocar);
    t.ready.catch(() => {});      // transição abortada (aba oculta etc.): a troca acontece igual
    t.finished.catch(() => {});
  }
  window.addEventListener("hashchange", mostrar);
  mostrar();
}

/* ============ Menu (popover) fecha ao clicar num link ============ */
function iniciarMenu() {
  const menu = $("#menu");
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a") && menu.matches(":popover-open")) menu.hidePopover();
  });
}

/* ============ Diálogos ============ */
function iniciarDialogo(dlg) {
  // Fallback de "light dismiss" para navegadores sem closedby (ex.: Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dlg.addEventListener("click", (ev) => {
      if (ev.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      const dentro = r.top <= ev.clientY && ev.clientY <= r.bottom && r.left <= ev.clientX && ev.clientX <= r.right;
      if (!dentro) dlg.close();
    });
  }
  dlg.addEventListener("click", (ev) => { if (ev.target.closest("[data-fechar]")) dlg.close(); });
}

/* ============ Validação (só após interação) ============ */
const suportaUserInvalid = CSS.supports("selector(:user-invalid)");
function campoInvalido(el) {
  return suportaUserInvalid ? el.matches(":user-invalid") : el.classList.contains("user-invalid-fallback");
}
function ligarErro(el, invalido) {
  const msg = el.parentElement.querySelector(".erro");
  if (!msg) return;
  if (!msg.id) msg.id = `erro-${el.id}`;
  const ids = new Set((el.getAttribute("aria-describedby") || "").split(" ").filter(Boolean));
  invalido ? ids.add(msg.id) : ids.delete(msg.id);
  ids.size ? el.setAttribute("aria-describedby", [...ids].join(" ")) : el.removeAttribute("aria-describedby");
}
function sincronizar(el) {
  if (!el.matches?.("input, select, textarea")) return;
  if (!suportaUserInvalid) el.classList.toggle("user-invalid-fallback", el.dataset.tocado === "1" && !el.checkValidity());
  const inv = campoInvalido(el);
  el.setAttribute("aria-invalid", inv ? "true" : "false");
  ligarErro(el, inv);
}
function iniciarValidacao(form) {
  $$("input, select, textarea", form).forEach((el) => sincronizar(el));
  form.addEventListener("blur", (e) => { if (e.target.dataset) e.target.dataset.tocado = "1"; sincronizar(e.target); }, true);
  form.addEventListener("input", (e) => sincronizar(e.target));
  form.addEventListener("change", (e) => { if (e.target.dataset) e.target.dataset.tocado = "1"; sincronizar(e.target); }, true);
  form.addEventListener("invalid", (e) => { e.target.dataset.tocado = "1"; sincronizar(e.target); }, true);
}
// Envia só se válido; marca todos os campos e foca o primeiro inválido.
function validar(form) {
  const campos = $$("input, select, textarea", form);
  campos.forEach((el) => { el.dataset.tocado = "1"; });
  const ok = form.reportValidity ? form.checkValidity() : true;
  campos.forEach((el) => { el.checkValidity(); sincronizar(el); });
  if (!ok) {
    const primeiro = campos.find((el) => !el.checkValidity());
    primeiro?.focus();
    $("#avisos").textContent = "Há campos a corrigir no formulário.";
  }
  return ok;
}

/* ============ Telefone: (51) 99336-0910 ============ */
function mascaraTelefone(el) {
  el.addEventListener("input", () => {
    let n = el.value.replace(/\D/g, "").replace(/^0+/, "");
    if (n.length > 11 && n.startsWith("55")) n = n.slice(2);   // colado com +55
    n = n.slice(0, 11);
    let v = n;
    if (n.length > 2) v = `(${n.slice(0, 2)}) ${n.slice(2)}`;
    if (n.length > 6) {
      const meio = n.length === 11 ? 7 : 6;   // celular: 5+4 dígitos; fixo: 4+4
      v = `(${n.slice(0, 2)}) ${n.slice(2, meio)}-${n.slice(meio)}`;
    }
    el.value = v;
  });
}

/* ============ CEP → endereço (ViaCEP, gratuito e sem cadastro) ============ */
function iniciarCEP() {
  const cep = $("#ag-cep");
  const status = $("#cep-status");
  const campos = { logradouro: $("#ag-rua"), bairro: $("#ag-bairro"), localidade: $("#ag-cid"), uf: $("#ag-uf") };
  const padrao = status.textContent;
  let ultimo = "";
  const aviso = (txt, cls = "") => { status.textContent = txt; status.className = `mini cep-status ${cls}`; };

  cep.addEventListener("input", async () => {
    // máscara 00000-000
    const n = cep.value.replace(/\D/g, "").slice(0, 8);
    cep.value = n.length > 5 ? `${n.slice(0, 5)}-${n.slice(5)}` : n;
    if (n.length < 8) { ultimo = ""; if (!n) aviso(padrao); return; }
    if (n === ultimo) return;
    ultimo = n;
    aviso("Buscando endereço…", "buscando");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${n}/json/`);
      const d = await r.json();
      if (n !== ultimo) return;                 // o CEP mudou enquanto buscava
      if (!r.ok || d.erro) { aviso("CEP não encontrado. Confira ou preencha o endereço abaixo.", "aviso-cep"); return; }
      for (const [k, el] of Object.entries(campos)) {
        if (d[k]) { el.value = d[k]; el.dataset.tocado = "1"; sincronizar(el); }
      }
      aviso("");
      (d.logradouro ? $("#ag-num") : $("#ag-rua")).focus();
    } catch {
      if (n === ultimo) aviso("Sem conexão para buscar o CEP. Preencha o endereço abaixo.", "aviso-cep");
    }
  });
}

/* ============ Agendamento ============ */
function iniciarAgenda() {
  const form = $("#formAgenda");
  const data = $("#ag-data");
  const amanha = new Date(); amanha.setDate(amanha.getDate() + 1);
  data.min = amanha.toISOString().slice(0, 10);
  data.addEventListener("change", () => {
    const d = data.valueAsDate;
    data.setCustomValidity(d && d.getUTCDay() === 0 ? "Não atendemos aos domingos." : "");
  });
  iniciarValidacao(form);
  iniciarCEP();
  mascaraTelefone($("#ag-tel"));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validar(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const dataBR = new Date(f.data + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
    const msg = [
      `*Pedido de visita técnica*${f.urgente ? " — 🔴 URGENTE" : ""}`,
      ``,
      `👤 ${f.nome}${f.local ? ` (${f.local})` : ""}`,
      `📞 ${f.tel}`,
      `📍 ${f.rua}, ${f.numero}${f.complemento ? " – " + f.complemento : ""}`,
      `     ${f.bairro ? f.bairro + ", " : ""}${f.cidade}/${f.uf.toUpperCase()} – CEP ${f.cep}`,
      ``,
      `🩻 Aparelho: ${f.marca}${f.modelo ? " " + f.modelo : ""}`,
      `🔧 Serviço: ${f.servico}`,
      f.descricao ? `📝 ${f.descricao}` : null,
      ``,
      `📅 Preferência: ${dataBR}, ${f.periodo.toLowerCase()}`,
    ].filter((l) => l !== null).join("\n");
    abrirWA(msg, "agendamento", f.servico);
  });
  form.addEventListener("focusin", () => rastrear("interesse", { item: "Formulário de agendamento" }), { once: true });
}

/* ============ Banco de dados (Supabase) — só se configurado em dados.js ============ */
const temBanco = !!(SUPABASE.url && SUPABASE.chave);
async function api(caminho, opcoes = {}) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/${caminho}`, {
    ...opcoes,
    headers: { apikey: SUPABASE.chave, "Content-Type": "application/json", ...(opcoes.headers || {}) },
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
// fotos de exemplo ficam no próprio site (img/...); as enviadas pelo painel ficam no Storage
const urlFoto = (caminho) => /^(https?:|img[/])/.test(caminho) ? caminho : `${SUPABASE.url}/storage/v1/object/public/anuncios/${caminho.split("/").map(encodeURIComponent).join("/")}`;
const separar = (t) => String(t || "").split(",").map((x) => x.trim()).filter(Boolean);
// anúncio do banco → mesmo formato dos exemplos de dados.js
const doBanco = (a) => ({
  id: a.id, marca: a.marca, modelo: a.modelo, tipo: a.tipo, condicao: a.condicao, origem: a.origem,
  ano: a.ano, cidade: a.cidade,   // preço nunca vem do banco: na vitrine é sempre "Sob consulta"
  especialidades: separar(a.especialidades), transdutores: separar(a.transdutores),
  garantia: a.origem === "cliente" ? (a.quer_vistoria ? "Vistoria P&B solicitada pelo anunciante" : "Vistoria P&B disponível") : "Consulte",
  descricao: a.descricao || "", fotos: (a.fotos || []).map(urlFoto),
});

/* ============ Vitrine ============ */
let aparelhos = temBanco ? [] : APARELHOS;
const fotoDe = (a) => a.fotos?.[0] || (a.foto ? `img/${a.foto}` : "");
function midiaAparelho(a, lazy = true) {
  const src = fotoDe(a);
  return src
    ? `<img src="${esc(src)}" alt="${esc(a.marca)} ${esc(a.modelo)}" width="800" height="600"${lazy ? ' loading="lazy"' : ""} decoding="async">`
    : svgAparelho(a.tipo);
}
function cartaoAparelho(a) {
  const tags = [
    `<span class="tag ${a.condicao === "novo" ? "tag-novo" : ""}">${a.condicao === "novo" ? "Novo" : "Usado"}</span>`,
    a.origem === "cliente" ? `<span class="tag tag-cli">Anúncio de clínica</span>` : "",
    `<span class="tag">${a.tipo === "portatil" ? "Portátil" : "Fixo"}</span>`,
  ].join("");
  return `<li class="cartao ap">
    <div class="ap-img">${midiaAparelho(a)}<div class="tags">${tags}</div></div>
    <div class="ap-corpo">
      <p class="ap-marca">${[esc(a.marca), a.ano, a.cidade && esc(a.cidade)].filter(Boolean).join(" · ")}</p>
      <h3>${esc(a.modelo)}</h3>
      <p class="ap-esp">${a.especialidades.map(esc).join(" · ")}</p>
      <div class="ap-rodape">
        <p class="preco">Sob consulta<small>${a.origem === "cliente" ? "anúncio de clínica" : "nota fiscal e garantia"}</small></p>
        <button class="btn btn-sec" type="button" data-ver="${a.id}">Ver detalhes</button>
      </div>
    </div>
  </li>`;
}

async function iniciarVitrine() {
  const lista = $("#listaAparelhos");
  const filtros = $("#filtros");
  const selMarca = $("#f-marca");
  const normal = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  let erroBanco = false;
  function render() {
    const f = Object.fromEntries(new FormData(filtros));
    const busca = normal(f.busca || "");
    const itens = aparelhos.filter((a) =>
      (f.cond === "todos" || (f.cond === "cliente" ? a.origem === "cliente" : a.condicao === f.cond)) &&
      (!f.tipo || a.tipo === f.tipo) &&
      (!f.marca || a.marca === f.marca) &&
      (!busca || normal([a.marca, a.modelo, ...a.especialidades].join(" ")).includes(busca))
    );
    lista.innerHTML = itens.length ? itens.map(cartaoAparelho).join("") :
      `<li class="vazio">${erroBanco ? "Não foi possível carregar a vitrine agora. " : aparelhos.length ? "Nenhum aparelho com esses filtros. " : "Novos aparelhos em breve. "}<a href="${linkWA("Olá! Procuro um aparelho de ultrassom que não encontrei no site.")}" data-tipo="procura aparelho" target="_blank" rel="noopener">Diga o que procura</a> e buscamos para você.</li>`;
    $("#contagem").textContent = `${itens.length} ${itens.length === 1 ? "aparelho encontrado" : "aparelhos encontrados"}`;
  }
  filtros.addEventListener("input", render);
  filtros.addEventListener("submit", (e) => e.preventDefault());

  const dlg = $("#dlgAparelho");
  iniciarDialogo(dlg);
  lista.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ver]");
    if (!b) return;
    const a = aparelhos.find((x) => String(x.id) === b.dataset.ver);
    if (!a) return;
    const ref = `${a.marca} ${a.modelo}${a.ano ? ` (${a.ano})` : ""} — cód. ${a.id}`;
    const nomeAp = `${a.marca} ${a.modelo}`;
    const galeria = a.fotos?.length > 1
      ? `<div class="galeria">${a.fotos.map((u, i) => `<button type="button" data-foto="${esc(u)}" aria-label="Ver foto ${i + 1}"${i === 0 ? ' aria-current="true"' : ""}><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : "";
    const linha = (rot, val) => (val ? `<dt>${rot}</dt><dd>${val}</dd>` : "");
    $("#dlgApConteudo").innerHTML = `
      <header class="dlg-cab"><div><p class="ap-marca">${esc(a.marca)} · ${a.condicao === "novo" ? "Novo" : "Usado"}${a.origem === "cliente" ? " · Anúncio de clínica" : ""}</p>
      <h2 id="dlgApTitulo">${esc(a.modelo)}</h2></div><button class="fechar" type="button" data-fechar aria-label="Fechar">×</button></header>
      <div class="dlg-img">${midiaAparelho(a, false)}</div>
      ${galeria}
      ${a.credito ? `<p class="mini">Foto ilustrativa: ${esc(a.credito)}</p>` : ""}
      ${a.descricao ? `<p>${esc(a.descricao)}</p>` : ""}
      <dl class="ficha">
        ${linha("Preço", "Sob consulta — fale conosco pelo WhatsApp")}
        ${linha("Ano", a.ano)}
        ${linha("Tipo", a.tipo === "portatil" ? "Portátil" : "Fixo (carrinho)")}
        ${linha("Cidade", a.cidade && esc(a.cidade))}
        ${linha("Especialidades", a.especialidades.map(esc).join(", "))}
        ${linha("Transdutores", a.transdutores.map(esc).join(", "))}
        ${linha("Garantia", a.garantia && esc(a.garantia))}
      </dl>
      <div class="dlg-acoes">
        <a class="btn btn-pri" data-tipo="compra de aparelho" data-item="${esc(nomeAp)}" target="_blank" rel="noopener" href="${linkWA(`Olá! Tenho interesse no ${ref}. Ainda está disponível? Qual o valor?`)}">Tenho interesse</a>
        ${a.origem === "cliente" ? `<a class="btn btn-sec" data-tipo="vistoria" data-item="${esc(nomeAp)}" target="_blank" rel="noopener" href="${linkWA(`Olá! Quero agendar uma vistoria técnica do ${ref} antes de comprar.`)}">Pedir vistoria técnica</a>` : ""}
      </div>`;
    dlg.showModal();
    rastrear("interesse", { item: nomeAp });
  });
  // troca a foto principal ao clicar numa miniatura
  $("#dlgApConteudo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-foto]");
    if (!b) return;
    $("#dlgApConteudo .dlg-img img").src = b.dataset.foto;
    $$("#dlgApConteudo [data-foto]").forEach((x) => x.toggleAttribute("aria-current", x === b));
  });

  if (temBanco) {
    lista.innerHTML = `<li class="vazio">Carregando aparelhos…</li>`;
    try {
      aparelhos = (await api("vitrine?select=*&order=origem.asc,criado_em.desc")).map(doBanco);
    } catch { erroBanco = true; }
  }
  [...new Set(aparelhos.map((a) => a.marca))].sort().forEach((m) => selMarca.add(new Option(m, m)));
  render();
}

/* ============ Anunciar aparelho ============ */
function iniciarAnuncio() {
  const dlg = $("#dlgAnunciar");
  const form = $("#formAnunciar");
  iniciarDialogo(dlg);
  iniciarValidacao(form);
  $$("#abrirAnunciar, [data-anunciar]").forEach((b) => b.addEventListener("click", () => {
    rastrear("interesse", { item: "Anunciar aparelho" });
    // com o banco ligado, o cliente anuncia pela área restrita (com fotos e aprovação)
    if (temBanco) location.href = "painel.html?anunciar=1";
    else dlg.showModal();
  }));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validar(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const msg = [
      `*Quero anunciar meu aparelho no site*`,
      ``,
      `👤 ${f.nome} — ${f.cidade}`,
      `🩻 ${f.marca} ${f.modelo}${f.ano ? ` (${f.ano})` : ""}`,
      f.transdutores ? `📡 Transdutores: ${f.transdutores}` : null,
      `💰 Preço pretendido: ${f.preco ? "R$ " + f.preco : "a combinar"}`,
      f.vistoria ? `✅ Quero vistoria técnica` : null,
      ``,
      `Vou enviar as fotos a seguir.`,
    ].filter((l) => l !== null).join("\n");
    abrirWA(msg, "anúncio de aparelho", `${f.marca} ${f.modelo}`);
    dlg.close();
    form.reset();
  });
}

/* ============ Peças e planos ============ */
function iniciarPecas() {
  $("#listaPecas").innerHTML = PECAS.map((p) => `<li class="cartao pc">${p.foto
    ? `<img src="img/${esc(p.foto)}" alt="${esc(p.nome)}" width="320" height="240" loading="lazy">` : svgPeca(p.icone)}<h3>${esc(p.nome)}</h3><p>${esc(p.uso)}</p></li>`).join("");
  const b = $("#btnPeca");
  b.href = linkWA("Olá! Gostaria de um orçamento de conserto/venda de transdutor. Marca e modelo do aparelho: ");
  b.target = "_blank"; b.rel = "noopener"; b.dataset.tipo = "orçamento de transdutor";
  $$("[data-plano]").forEach((btn) => btn.addEventListener("click", () =>
    abrirWA(`Olá! Tenho interesse no contrato de manutenção *${btn.dataset.plano}*. Quantos aparelhos: `,
      "contrato de manutenção", `Plano ${btn.dataset.plano}`)));
}

/* ============ Ordem de serviço ============ */
const ETAPAS = ["Recebido", "Em análise", "Orçamento enviado", "Em reparo", "Pronto para entrega"];
function iniciarOS() {
  const form = $("#formOS");
  const res = $("#osResultado");
  const fim = $("#os-fim");
  fim.addEventListener("input", () => { fim.value = fim.value.replace(/\D/g, "").slice(0, 4); });
  if (temBanco) $("#osDemo").hidden = true;
  const dataBR = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
  const brl2 = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const num = $("#os-num").value.replace(/\D/g, "");
    const final = fim.value.replace(/\D/g, "");
    const botao = $("[type=submit]", form);
    rastrear("interesse", { item: "Consulta de OS" });

    let os = null;
    if (temBanco) {
      botao.disabled = true;
      res.innerHTML = `<p class="vazio">Consultando…</p>`;
      try {
        os = await api("rpc/consultar_os", { method: "POST", body: JSON.stringify({ p_numero: +num, p_final: final }) });
      } catch {
        res.innerHTML = `<h3>Não foi possível consultar agora</h3><p>Tente de novo em instantes ou <a data-tipo="ordem de serviço" target="_blank" rel="noopener" href="${linkWA(`Olá! Quero saber o andamento da OS ${num}.`)}">fale conosco pelo WhatsApp</a>.</p>`;
        return;
      } finally { botao.disabled = false; }
    } else if (ORDENS_DEMO[num]) {
      const d = ORDENS_DEMO[num];
      os = { numero: num, aparelho: d.aparelho, etapa: d.etapa, observacao: d.obs, atualizado: d.atualizado, historico: [] };
    }

    if (!os) {
      res.innerHTML = `<h3>OS ${esc(num || "—")} não encontrada</h3><p>Confira o número no comprovante e os 4 últimos dígitos do telefone informado na abertura, ou <a data-tipo="ordem de serviço" target="_blank" rel="noopener" href="${linkWA(`Olá! Quero saber o andamento da OS ${num}.`)}">fale conosco pelo WhatsApp</a>.</p>`;
      return;
    }
    const atualizado = os.atualizado || (os.atualizado_em ? new Date(os.atualizado_em).toLocaleDateString("pt-BR") : "");
    const linha = (rot, val) => (val ? `<dt>${rot}</dt><dd>${val}</dd>` : "");
    res.innerHTML = `
      <p class="ap-marca">OS ${esc(os.numero)}${atualizado ? ` · atualizado em ${esc(atualizado)}` : ""}</p>
      <h3>${esc(os.aparelho)}</h3>
      <ol class="linha-tempo">${ETAPAS.map((t, i) =>
        `<li class="${i < os.etapa ? "feito" : i === os.etapa ? "feito atual" : ""}"${i === os.etapa ? ' aria-current="step"' : ""}>${t}</li>`).join("")}</ol>
      ${os.observacao ? `<p>${esc(os.observacao)}</p>` : ""}
      <dl class="ficha">
        ${linha("Serviço", os.servico && esc(os.servico))}
        ${linha("Nº de série", os.numero_serie && esc(os.numero_serie))}
        ${linha("Abertura", dataBR(os.data_abertura))}
        ${os.etapa === 4 ? linha("Concluída em", dataBR(os.data_conclusao)) : linha("Previsão de conclusão", dataBR(os.previsao_conclusao))}
        ${linha("Técnico", os.tecnico && esc(os.tecnico))}
        ${linha("Orçamento", os.valor_orcamento != null ? brl2(os.valor_orcamento) : "")}
      </dl>
      ${os.historico?.length ? `<details><summary>Histórico de atualizações</summary><ol class="os-hist">${os.historico.map((h) =>
        `<li><b>${ETAPAS[h.etapa]}</b> · ${new Date(h.em).toLocaleDateString("pt-BR")}${h.comentario ? ` — ${esc(h.comentario)}` : ""}</li>`).join("")}</ol></details>` : ""}
      <a class="btn btn-sec" data-tipo="ordem de serviço" target="_blank" rel="noopener" href="${linkWA(`Olá! Sobre a OS ${os.numero} (${os.aparelho}): `)}">Falar sobre esta OS</a>`;
  });
}

/* ============ Início ============ */
aplicarEmpresa();
iniciarMenu();
iniciarAgenda();
iniciarVitrine();
iniciarAnuncio();
iniciarPecas();
iniciarOS();
iniciarAreas();
registrarVisita();
