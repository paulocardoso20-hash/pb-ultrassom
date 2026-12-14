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
  $$("[data-servico]").forEach((a) => { a.href = linkWA(`Olá, ${EMPRESA.nome}! Quero um orçamento de ${a.dataset.servico}. Vim pelo site.`); a.target = "_blank"; a.rel = "noopener"; });
  $$("[data-mail]").forEach((a) => { a.href = `mailto:${EMPRESA.email}`; });
  $("#listaCreditos").innerHTML = CREDITOS_FOTOS.map(([o, a, l]) =>
    `<li>${esc(o)}: ${esc(a)} (${esc(l)}), via Wikimedia Commons</li>`).join("");
}

/* ============ Áreas: uma por vez, com o botão Voltar do navegador ============ */
function iniciarAreas() {
  const views = $$(".view");
  const tituloBase = `${EMPRESA.nome} — Assistência técnica e venda de ultrassom`;

  function mostrar() {
    const id = decodeURIComponent(location.hash.slice(1)) || "inicio";
    const alvo = document.getElementById(id);
    // "#contato" fica no rodapé de todas as páginas: mantém a área aberta e só desce até ele
    const view = alvo?.closest(".view") || (alvo && views.find((v) => !v.hidden)) || $("#inicio");
    if (view.id !== areaAtual) {
      areaAtual = view.id;
      if (view.id !== "inicio") rastrear("area");
    }
    const trocar = () => {
      views.forEach((v) => { v.hidden = v !== view; });
      $$("#menu a, .rod-links a").forEach((a) => {
        a.getAttribute("href") === `#${view.dataset.menu || view.id}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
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
    const alvo = Object.values(campos);
    window.Campos?.carregando(alvo, true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${n}/json/`);
      const d = await r.json();
      if (n !== ultimo) return;                 // o CEP mudou enquanto buscava
      window.Campos?.carregando(alvo, false);
      if (!r.ok || d.erro) { aviso("CEP não encontrado. Confira ou preencha o endereço abaixo.", "aviso-cep"); return; }
      for (const [k, el] of Object.entries(campos)) {
        if (d[k]) { el.value = d[k]; el.dataset.tocado = "1"; sincronizar(el); }
      }
      aviso("");
      (d.logradouro ? $("#ag-num") : $("#ag-rua")).focus();
    } catch {
      window.Campos?.carregando(alvo, false);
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
  // vindo de um serviço da página de serviços: já deixa o serviço escolhido
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-agendar]");
    if (!a) return;
    $("#ag-serv").value = a.dataset.agendar;
    // vindo de um problema da página inicial: já descreve, sem apagar o que a pessoa escreveu
    const desc = $("#ag-desc");
    if (!desc.value || desc.value === desc.dataset.auto) desc.value = desc.dataset.auto = a.dataset.desc || "";
  });
  mascaraTelefone($("#ag-tel"));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validar(form)) return;
    if (anexos.some((a) => a.estado === "enviando")) {
      avisoAnexos(ESPERE);
      $("#anexos").scrollIntoView({ block: "center" });
      return;
    }
    const f = Object.fromEntries(new FormData(form));
    const prontos = anexos.filter((a) => a.estado === "ok");
    if (prontos.length) { f.id = crypto.randomUUID(); f.anexos = prontos.map((a) => a.caminho); }
    const videos = prontos.filter((a) => a.video).length, fotos = prontos.length - videos;
    const conta = [fotos && `${fotos} foto${fotos > 1 ? "s" : ""}`, videos && `${videos} vídeo${videos > 1 ? "s" : ""}`].filter(Boolean).join(" e ");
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
      conta ? `📎 ${conta} no painel: ${EMPRESA.site}painel.html?pedido=${f.id}` : null,
      ``,
      `📅 Preferência: ${dataBR}, ${f.periodo.toLowerCase()}`,
    ].filter((l) => l !== null).join("\n");
    abrirWA(msg, "agendamento", f.servico);   // primeiro o WhatsApp (o navegador bloqueia janela aberta depois de espera)
    salvarAgendamento(f);
  });
  form.addEventListener("focusin", () => rastrear("interesse", { item: "Formulário de agendamento" }), { once: true });
}

/* ============ Banco de dados (Supabase) — só se configurado em dados.js ============ */
const temBanco = !!(SUPABASE.url && SUPABASE.chave);

// Guarda cada pedido de visita na tabela "agendamentos" (o visitante só consegue inserir).
// Roda em segundo plano: se o banco falhar, o pedido pelo WhatsApp já foi aberto do mesmo jeito.
function salvarAgendamento(f) {
  if (!temBanco) return;
  const p = new URLSearchParams(location.search);
  const vazio = (v) => (String(v ?? "").trim() || null);
  const linha = {
    nome: f.nome.trim(), local: vazio(f.local), telefone: f.tel,
    cep: vazio(f.cep), rua: f.rua.trim(), numero: f.numero.trim(), complemento: vazio(f.complemento),
    bairro: vazio(f.bairro), cidade: f.cidade.trim(), uf: f.uf.trim().toUpperCase(),
    marca: f.marca, modelo: vazio(f.modelo), servico: f.servico, descricao: vazio(f.descricao),
    data_preferida: f.data, periodo: f.periodo, urgente: !!f.urgente,
    origem: vazio(p.get("origem") || p.get("utm_source") || p.get("ref")),
    ...(f.anexos ? { id: f.id, anexos: f.anexos } : {}),
  };
  fetch(`${SUPABASE.url}/rest/v1/agendamentos`, {
    method: "POST",
    keepalive: true,
    headers: { apikey: SUPABASE.chave, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(linha),
  }).then((r) => { if (!r.ok) console.warn("Agendamento não foi salvo no banco:", r.status); })
    .catch(() => console.warn("Agendamento não foi salvo no banco (sem conexão)."));
}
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
  garantia: a.origem === "cliente" ? (a.quer_vistoria ? "Vistoria P&B solicitada pelo anunciante" : "Vistoria P&B disponível") : (a.condicao === "novo" ? "Garantia de fábrica" : "90 dias"),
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
// endereço da página do aparelho: a gerada (aparelhos/12-marca-modelo.html) quando há banco;
// se ela ainda não existir (anúncio aprovado há pouco), a 404 leva para aparelho.html?id=12
let caminhoAparelho = (a) => `aparelho.html?id=${encodeURIComponent(a.id)}`;
function cartaoAparelho(a) {
  const href = esc(caminhoAparelho(a));
  const tags = [
    `<span class="tag ${a.condicao === "novo" ? "tag-novo" : ""}">${a.condicao === "novo" ? "Novo" : "Usado"}</span>`,
    a.origem === "cliente" ? `<span class="tag tag-cli">Anúncio de clínica</span>` : "",
    `<span class="tag">${a.tipo === "portatil" ? "Portátil" : "Fixo"}</span>`,
  ].join("");
  return `<li class="cartao ap">
    <div class="ap-img">${midiaAparelho(a)}<div class="tags">${tags}</div></div>
    <div class="ap-corpo">
      <p class="ap-marca">${[esc(a.marca), a.ano, a.cidade && esc(a.cidade)].filter(Boolean).join(" · ")}</p>
      <h3><a href="${href}">${esc(a.modelo)}</a></h3>
      <p class="ap-esp">${a.especialidades.map(esc).join(" · ")}</p>
      <div class="ap-rodape">
        <p class="preco">Sob consulta<small>${a.origem === "cliente" ? "anúncio de clínica" : (a.condicao === "novo" ? "nota fiscal e garantia de fábrica" : "nota fiscal e 90 dias de garantia")}</small></p>
        <div class="ap-botoes">
          <a class="btn btn-pri" href="${esc(linkWA(`Olá! Tenho interesse no ${a.marca} ${a.modelo}${a.ano ? ` (${a.ano})` : ""} que vi no site: ${EMPRESA.site || ""}${caminhoAparelho(a)}`))}" target="_blank" rel="noopener" data-tipo="interesse aparelho" aria-label="Tenho interesse no ${esc(a.marca)} ${esc(a.modelo)} (abre o WhatsApp)">Tenho interesse</a>
          <a class="btn btn-sec" href="${href}" aria-label="Ver detalhes do ${esc(a.marca)} ${esc(a.modelo)}">Ver detalhes</a>
        </div>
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
      (!f.uso || normal(a.especialidades.join(" ")).includes("veterin")) &&   // "Veterinário", "Veterinária"…
      (!busca || normal([a.marca, a.modelo, ...a.especialidades].join(" ")).includes(busca))
    );
    lista.innerHTML = itens.length ? itens.map(cartaoAparelho).join("") :
      `<li class="vazio">${erroBanco ? "Não foi possível carregar a vitrine agora. " : f.uso ? "Nenhum aparelho veterinário com esses filtros agora. " : aparelhos.length ? "Nenhum aparelho com esses filtros. " : "Novos aparelhos em breve. "}<a href="${linkWA(`Olá! Procuro um aparelho de ultrassom${f.uso ? " veterinário" : ""} que não encontrei no site.`)}" data-tipo="procura aparelho" target="_blank" rel="noopener">Diga o que procura</a> e buscamos para você.</li>`;
    $("#contagem").textContent = `${itens.length} ${itens.length === 1 ? "aparelho encontrado" : "aparelhos encontrados"}`;
  }
  filtros.addEventListener("input", render);
  filtros.addEventListener("submit", (e) => e.preventDefault());

  if (temBanco) {
    lista.innerHTML = `<li class="vazio">Carregando aparelhos…</li>`;
    try {
      ({ caminhoAparelho } = await import("./aparelho-modelo.js"));
      aparelhos = (await api("vitrine?select=*&order=origem.asc,criado_em.desc")).map(doBanco);
    } catch { erroBanco = true; }
  }
  [...new Set(aparelhos.map((a) => a.marca))].sort().forEach((m) => selMarca.add(new Option(m, m)));
  render();
  // página inicial: três aparelhos da própria P&B (anúncios de clínicas só entram se faltar)
  const destaque = [...aparelhos].sort((a, b) => (a.origem === "cliente") - (b.origem === "cliente")).slice(0, 3);
  $("#listaInicio").innerHTML = destaque.map(cartaoAparelho).join("");
  $("#listaInicio").closest(".bloco").hidden = !destaque.length;
}

/* ============ Tela da capa: com defeito × depois do reparo ============ */
function iniciarTela() {
  const tela = $("#tela"), pos = $("#telaPos");
  const aplicar = (v) => {
    tela.style.setProperty("--pos", `${v}%`);
    pos.setAttribute("aria-valuetext", `${Math.round(v)}% com defeito, ${Math.round(100 - v)}% depois do reparo`);
  };
  let mexeu = false;
  pos.addEventListener("input", () => { mexeu = true; aplicar(+pos.value); });
  aplicar(50);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // uma passada ao abrir, para mostrar que a imagem se compara
  let t0;
  const passo = (t) => {
    t0 ??= t;
    const p = Math.min(1, (t - t0) / 1400);
    if (mexeu) return;
    aplicar(92 - 42 * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

/* ============ Anunciar aparelho ============ */
function iniciarAnuncio() {
  // anunciar é pela área restrita: conta de clínica, fotos e aprovação da P&B
  $$("#abrirAnunciar, [data-anunciar]").forEach((b) => b.addEventListener("click", () => {
    rastrear("interesse", { item: "Anunciar aparelho" });
    location.href = "painel.html?anunciar=1";
  }));
}

/* ============ Peças e planos ============ */
function iniciarPecas() {
  $("#listaPecas").innerHTML = PECAS.map((p) => `<li class="pc">${svgPeca(p.icone)}<div class="pc-txt"><h3>${esc(p.nome)}</h3><p>${esc(p.uso)}</p>
    <a class="pc-orc" data-tipo="orçamento de transdutor" target="_blank" rel="noopener" href="${esc(linkWA(`Olá! Gostaria de um orçamento de ${p.nome.toLowerCase()} . Marca e modelo do aparelho: `))}">Pedir orçamento</a></div></li>`).join("");
  $$("[data-plano]").forEach((btn) => btn.addEventListener("click", () =>
    abrirWA(`Olá! Tenho interesse no contrato de manutenção *${btn.dataset.plano}*. Quantos aparelhos: `,
      "contrato de manutenção", `Plano ${btn.dataset.plano}`)));
}

/* ============ Defeitos (lista em dados.js) ============ */
function iniciarDefeitos() {
  $("#listaDefeitos").innerHTML = DEFEITOS.map((g) => `<section class="def-grupo"><h3>${esc(g.grupo)}</h3>
    ${g.itens.map((d) => `<details class="def"><summary>${esc(d.nome)}</summary>
      <dl><dt>Causa mais comum</dt><dd>${esc(d.causa)}</dd><dt>Antes de chamar</dt><dd>${esc(d.conferir)}</dd></dl>
      <a class="btn btn-sec" href="#agendar" data-agendar="${esc(d.servico)}" data-desc="${esc(d.nome)}.">Informar este defeito</a></details>`).join("")}</section>`).join("");
}

/* ============ Fotos e vídeos do problema ============
   Sobem assim que são escolhidos, para uma área privada do banco ("chamados"):
   o visitante só consegue enviar; quem vê é a equipe, pelo painel (aba Pedidos). */
const ANX_MAX = 5, ANX_MB = 25;
const ESPERE = "Espere os arquivos terminarem de subir e envie de novo.";
const ANX_TIPOS = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", "3gp": "video/3gpp",
};
const anexos = [];   // { nome, video, estado: "enviando" | "ok" | "erro", pct, caminho, xhr }
const avisoAnexos = (t = "") => { $("#anxAviso").textContent = t; };

// foto de celular tem vários MB: reduz antes de enviar (se o navegador não abrir o formato, vai a original)
async function reduzirFoto(arq) {
  try {
    const img = await createImageBitmap(arq);
    const escala = Math.min(1, 1920 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    img.close?.();
    return await new Promise((ok) => c.toBlob(ok, "image/jpeg", .85));
  } catch { return null; }
}

function desenharAnexos() {
  const estado = { enviando: (a) => `Enviando… ${a.pct}%`, ok: () => "Enviado", erro: () => "Não foi enviado" };
  $("#anxLista").innerHTML = anexos.map((a, i) => `<li data-estado="${a.estado}">
    <span class="anx-nome">${esc(a.nome)}</span><span class="anx-estado">${estado[a.estado](a)}</span>
    <button type="button" data-tirar="${i}" aria-label="Tirar ${esc(a.nome)}">×</button>
    ${a.estado === "enviando" ? `<progress max="100" value="${a.pct}" aria-label="Envio de ${esc(a.nome)}"></progress>` : ""}</li>`).join("");
}

function enviarAnexo(a, corpo, tipo, ext) {
  a.caminho = `${crypto.randomUUID()}.${ext}`;
  const x = a.xhr = new XMLHttpRequest();
  const falhou = () => {
    a.estado = "erro"; desenharAnexos();
    avisoAnexos("Um arquivo não foi enviado. Envie o pedido normalmente e mande esse arquivo na conversa do WhatsApp.");
  };
  x.open("POST", `${SUPABASE.url}/storage/v1/object/chamados/${a.caminho}`);
  x.setRequestHeader("apikey", SUPABASE.chave);
  x.setRequestHeader("Content-Type", tipo);
  x.upload.onprogress = (e) => { if (e.lengthComputable) { a.pct = Math.min(99, Math.round(e.loaded / e.total * 100)); desenharAnexos(); } };
  x.onload = () => {
    if (x.status < 200 || x.status > 299) return falhou();
    a.estado = "ok"; desenharAnexos();
    // só troca o aviso de espera; um aviso de arquivo recusado continua na tela
    if (!anexos.some((o) => o.estado === "enviando") && $("#anxAviso").textContent === ESPERE) avisoAnexos("Arquivos enviados. Agora pode enviar o pedido.");
  };
  x.onerror = falhou;
  x.send(corpo);
}

function iniciarAnexos() {
  if (!temBanco) { $("#anexos").hidden = true; return; }
  $("#ag-anexos").addEventListener("change", async (e) => {
    const escolhidos = [...e.target.files];
    e.target.value = "";
    avisoAnexos();
    const recusas = [];
    for (const arq of escolhidos) {
      let ext = arq.name.split(".").pop().toLowerCase();
      let tipo = ANX_TIPOS[ext];
      if (!tipo) { ext = Object.keys(ANX_TIPOS).find((k) => ANX_TIPOS[k] === arq.type); tipo = ext && arq.type; }
      if (!tipo) { recusas.push(`${arq.name}: só foto ou vídeo.`); continue; }
      if (anexos.length >= ANX_MAX) { recusas.push(`Limite de ${ANX_MAX} arquivos.`); break; }
      const a = { nome: arq.name, video: tipo.startsWith("video/"), estado: "enviando", pct: 0 };
      anexos.push(a); desenharAnexos();
      const menor = a.video ? null : await reduzirFoto(arq);
      if (!anexos.includes(a)) continue;               // tiraram enquanto preparava
      const corpo = menor || arq;
      if (corpo.size > ANX_MB * 1024 * 1024) {
        anexos.splice(anexos.indexOf(a), 1); desenharAnexos();
        recusas.push(`${arq.name}: passa de ${ANX_MB} MB. Grave um vídeo mais curto ou mande pelo WhatsApp.`);
        continue;
      }
      enviarAnexo(a, corpo, menor ? "image/jpeg" : tipo, menor ? "jpg" : ext);
    }
    if (recusas.length) avisoAnexos(recusas.join(" "));
  });
  $("#anxLista").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tirar]");
    if (!b) return;
    const [a] = anexos.splice(+b.dataset.tirar, 1);
    if (a.estado === "enviando") a.xhr?.abort();
    desenharAnexos(); avisoAnexos();
    $("#ag-anexos").focus();
  });
}

/* ============ Ordem de serviço ============ */
const ETAPAS = ["Recebido", "Em análise", "Orçamento enviado", "Em reparo", "Pronto para entrega"];
function iniciarOS() {
  const form = $("#formOS");
  const res = $("#osResultado");
  const fim = $("#os-fim");
  fim.addEventListener("input", () => { fim.value = fim.value.replace(/\D/g, "").slice(0, 4); });
  if (temBanco) $("#osDemo").hidden = true;
  $("#osWA").href = linkWA("Olá! Quero saber o andamento do meu reparo. Não tenho o número da OS. Nome/clínica: ");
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
iniciarTela();
iniciarDefeitos();
iniciarAnexos();
iniciarAgenda();
iniciarVitrine();
iniciarAnuncio();
iniciarPecas();
iniciarOS();
iniciarAreas();
registrarVisita();
