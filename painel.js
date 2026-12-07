/* =========================================================
   Área restrita — login (Supabase) para admin, técnico e cliente
   admin   → ordens de serviço, anúncios (aprovar), usuários
   tecnico → ordens de serviço
   cliente → meus anúncios
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ETAPAS = ["Recebido", "Em análise", "Orçamento enviado", "Em reparo", "Pronto para entrega"];
const PAPEIS = { admin: "Administrador", tecnico: "Técnico", cliente: "Cliente" };
const STATUS = { pendente: "Aguardando aprovação", aprovado: "Na vitrine", recusado: "Recusado", vendido: "Vendido" };
const MAX_FOTOS = 6;

const hoje = () => new Date().toLocaleDateString("sv-SE");           // AAAA-MM-DD no fuso local
const dataBR = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const dataHoraBR = (ts) => new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const siteURL = new URL("./", location.href).href;

// "1.250,50" → 1250.5 ; vazio → null
function lerValor(txt) {
  const t = String(txt || "").trim();
  if (!t) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
const valorParaCampo = (v) => (v == null ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const soDigitos = (t) => String(t || "").replace(/\D/g, "");
const waDoCliente = (tel, msg) => {
  let n = soDigitos(tel);
  if (n.length <= 11) n = "55" + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
};

let sb = null;          // cliente Supabase
let eu = null;          // usuário logado (auth)
let perfil = null;      // linha de public.perfis
let equipe = [];        // técnicos e admins (para o select)
let ordens = [];
let anuncios = [];
let fotosForm = [];     // [{ caminho } | { blob, url }]
let fotosRemovidas = [];

const ehAdmin = () => perfil?.papel === "admin";
const ehEquipe = () => ["admin", "tecnico"].includes(perfil?.papel);
const urlFoto = (caminho) => /^https?:/.test(caminho) ? caminho : `${SUPABASE.url}/storage/v1/object/public/anuncios/${caminho}`;

/* ============ Mensagens ============ */
function avisar(txt) { $("#avisos").textContent = txt; }
function msg(form, txt, tipo = "erro") {
  const p = $(".pn-msg", form);
  p.textContent = txt;
  p.className = `pn-msg ${tipo === "ok" ? "ok-msg" : "erro-msg"}`;
}
function traduzErro(e) {
  const m = e?.message || String(e);
  if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered|already exists/i.test(m)) return "Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci minha senha”.";
  if (/rate limit|too many/i.test(m)) return "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.";
  if (/Password should be at least/i.test(m)) return "A senha precisa de pelo menos 8 caracteres.";
  if (/different from the old/i.test(m)) return "A nova senha precisa ser diferente da anterior.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Sem conexão com o servidor. Verifique sua internet.";
  if (/row-level security|permission denied/i.test(m)) return "Você não tem permissão para isso.";
  return "Não foi possível concluir: " + m;
}

/* ============ Validação (mesmo padrão do site) ============ */
const suportaUserInvalid = CSS.supports("selector(:user-invalid)");
function sincronizar(el) {
  if (!el.matches?.("input, select, textarea")) return;
  if (!suportaUserInvalid) el.classList.toggle("user-invalid-fallback", el.dataset.tocado === "1" && !el.checkValidity());
  const inv = suportaUserInvalid ? el.matches(":user-invalid") : el.classList.contains("user-invalid-fallback");
  el.setAttribute("aria-invalid", inv ? "true" : "false");
  const erro = (el.closest(".campo") || el.parentElement).querySelector(".erro");
  if (erro) {
    if (!erro.id) erro.id = `erro-${el.id}`;
    inv ? el.setAttribute("aria-describedby", erro.id) : el.removeAttribute("aria-describedby");
  }
}
function iniciarValidacao(form) {
  form.addEventListener("blur", (e) => { if (e.target.dataset) e.target.dataset.tocado = "1"; sincronizar(e.target); }, true);
  form.addEventListener("input", (e) => sincronizar(e.target));
  form.addEventListener("change", (e) => { if (e.target.dataset) e.target.dataset.tocado = "1"; sincronizar(e.target); }, true);
}
function validar(form) {
  const campos = $$("input, select, textarea", form);
  campos.forEach((el) => { el.dataset.tocado = "1"; });
  const ok = form.checkValidity();
  campos.forEach(sincronizar);
  if (!ok) { campos.find((el) => !el.checkValidity())?.focus(); avisar("Há campos a corrigir no formulário."); }
  return ok;
}
function limparValidacao(form) {
  $$("input, select, textarea", form).forEach((el) => {
    delete el.dataset.tocado; el.classList.remove("user-invalid-fallback");
    el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); el.setCustomValidity("");
  });
  const p = $(".pn-msg", form); if (p) p.textContent = "";
}
function mascaraTelefone(el) {
  el.addEventListener("input", () => {
    let n = soDigitos(el.value).replace(/^0+/, "");
    if (n.length > 11 && n.startsWith("55")) n = n.slice(2);
    n = n.slice(0, 11);
    let v = n;
    if (n.length > 2) v = `(${n.slice(0, 2)}) ${n.slice(2)}`;
    if (n.length > 6) { const meio = n.length === 11 ? 7 : 6; v = `(${n.slice(0, 2)}) ${n.slice(2, meio)}-${n.slice(meio)}`; }
    el.value = v;
  });
}
function formatarTelefone(t) {
  const n = soDigitos(t);
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return t || "";
}
function iniciarDialogo(dlg) {
  dlg.addEventListener("click", (ev) => { if (ev.target.closest("[data-fechar]")) dlg.close(); });
}
function ocupado(botao, sim, texto) {
  if (!botao) return;
  if (sim) { botao.dataset.txt = botao.textContent; botao.textContent = texto || "Aguarde…"; botao.disabled = true; }
  else { botao.textContent = botao.dataset.txt || botao.textContent; botao.disabled = false; }
}

/* ============ Telas ============ */
function mostrarTela(id) {
  ["carregando", "telaConfig", "telaEntrar", "telaApp"].forEach((t) => { $("#" + t).hidden = t !== id; });
  $("#quem").hidden = id !== "telaApp";
}
function mostrarFormLogin(qual) {
  const entrar = qual === "entrar", criar = qual === "criar", nova = qual === "nova";
  $("#formEntrar").hidden = !entrar;
  $("#formCriar").hidden = !criar;
  $("#formNovaSenha").hidden = !nova;
  $(".pn-abas-login").hidden = nova;
  $("#tabEntrar").setAttribute("aria-selected", String(entrar));
  $("#tabCriar").setAttribute("aria-selected", String(criar));
}

/* ============ Login ============ */
function iniciarLogin() {
  [$("#formEntrar"), $("#formCriar"), $("#formNovaSenha")].forEach(iniciarValidacao);
  mascaraTelefone($("#cr-tel"));

  // botão de olho: mostra/esconde a senha
  $("#telaEntrar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-olho]");
    if (!b) return;
    const campo = $("#" + b.dataset.olho);
    const mostrar = campo.type === "password";
    campo.type = mostrar ? "text" : "password";
    b.setAttribute("aria-pressed", String(mostrar));
    b.setAttribute("aria-label", mostrar ? "Esconder senha" : "Mostrar senha");
  });

  // "Confirmar senha" precisa ser igual à senha
  const conferir = (a, b) => {
    const igual = () => { $(b).setCustomValidity($(b).value && $(b).value !== $(a).value ? "As senhas não são iguais." : ""); sincronizar($(b)); };
    $(a).addEventListener("input", igual);
    $(b).addEventListener("input", igual);
    return igual;
  };
  const conferirCriar = conferir("#cr-senha", "#cr-senha2");
  const conferirNova = conferir("#ns-senha", "#ns-senha2");
  $("#formCriar").addEventListener("submit", conferirCriar, true);
  $("#formNovaSenha").addEventListener("submit", conferirNova, true);
  $("#tabEntrar").addEventListener("click", () => mostrarFormLogin("entrar"));
  $("#tabCriar").addEventListener("click", () => mostrarFormLogin("criar"));

  $("#formEntrar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validar(form)) return;
    const b = $("[type=submit]", form);
    ocupado(b, true, "Entrando…");
    const { error } = await sb.auth.signInWithPassword({ email: $("#en-email").value.trim(), password: $("#en-senha").value });
    ocupado(b, false);
    if (error) msg(form, traduzErro(error));
  });

  $("#formCriar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validar(form)) return;
    const b = $("[type=submit]", form);
    ocupado(b, true, "Criando conta…");
    const { data, error } = await sb.auth.signUp({
      email: $("#cr-email").value.trim(),
      password: $("#cr-senha").value,
      options: { data: { nome: $("#cr-nome").value.trim(), telefone: $("#cr-tel").value.trim() }, emailRedirectTo: location.href.split(/[?#]/)[0] },
    });
    ocupado(b, false);
    if (error) return msg(form, traduzErro(error));
    if (!data.session) msg(form, "Conta criada! Enviamos um link de confirmação para o seu e-mail. Abra-o e depois entre aqui.", "ok");
  });

  $("#esqueci").addEventListener("click", async () => {
    const form = $("#formEntrar");
    const email = $("#en-email").value.trim();
    if (!email || !$("#en-email").checkValidity()) { msg(form, "Digite seu e-mail acima e clique de novo em “Esqueci minha senha”."); $("#en-email").focus(); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split(/[?#]/)[0] });
    msg(form, error ? traduzErro(error) : "Se houver uma conta com este e-mail, você vai receber um link para criar uma nova senha.", error ? "erro" : "ok");
  });

  $("#formNovaSenha").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validar(form)) return;
    const b = $("[type=submit]", form);
    ocupado(b, true, "Salvando…");
    const { error } = await sb.auth.updateUser({ password: $("#ns-senha").value });
    ocupado(b, false);
    if (error) return msg(form, traduzErro(error));
    form.reset();
    recuperandoSenha = false;
    await entrarNoSistema();
    avisar("Senha alterada.");
  });

  $("#sair").addEventListener("click", async () => { await sb.auth.signOut(); });
}

let recuperandoSenha = false;
let sistemaPronto = false;

let entrando = null;
function entrarNoSistema() {
  entrando ??= entrarAgora().finally(() => { entrando = null; });
  return entrando;
}
async function entrarAgora() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { sistemaPronto = false; mostrarFormLogin("entrar"); return mostrarTela("telaEntrar"); }
  eu = user;
  let { data, error } = await sb.from("perfis").select("*").eq("id", user.id).maybeSingle();
  if (error || !data) {
    // perfil ainda não criado (ex.: conta anterior ao banco) — mostra como cliente
    data = { id: user.id, nome: user.user_metadata?.nome || user.email, telefone: user.user_metadata?.telefone || "", email: user.email, papel: "cliente" };
  }
  perfil = data;
  $("#quemNome").textContent = perfil.nome || perfil.email;
  $("#quemPapel").textContent = PAPEIS[perfil.papel] || perfil.papel;

  const vis = { os: ehEquipe(), anuncios: ehAdmin(), meus: !ehAdmin(), usuarios: ehAdmin() };
  $$(".pn-abas [data-aba]").forEach((b) => { b.hidden = !vis[b.dataset.aba]; });
  mostrarTela("telaApp");
  sistemaPronto = true;

  const params = new URLSearchParams(location.search);
  const inicial = params.get("anunciar") ? (ehAdmin() ? "anuncios" : "meus") : (ehEquipe() ? "os" : "meus");
  await abrirAba(inicial);
  if (params.get("anunciar")) {
    history.replaceState(null, "", location.pathname);
    abrirAnuncio(null);
  }
}

/* ============ Abas ============ */
async function abrirAba(aba) {
  $$(".pn-abas [data-aba]").forEach((b) => b.toggleAttribute("aria-current", false));
  const btn = $(`.pn-abas [data-aba="${aba}"]`);
  btn?.setAttribute("aria-current", "page");
  $$(".pn-aba").forEach((d) => { d.hidden = d.id !== "aba-" + aba; });
  if (aba === "os") await carregarOS();
  if (aba === "anuncios" || aba === "meus") await carregarAnuncios(aba);
  if (aba === "usuarios") await carregarUsuarios();
}

/* ============ Ordens de serviço ============ */
async function carregarEquipe() {
  const { data } = await sb.from("perfis").select("id, nome, email, papel").in("papel", ["admin", "tecnico"]).order("nome");
  equipe = data || [];
  const sel = $("#os-tecnico");
  sel.length = 1;
  equipe.forEach((p) => sel.add(new Option(p.nome || p.email, p.id)));
}
const nomeEquipe = (id) => { const p = equipe.find((x) => x.id === id); return p ? (p.nome || p.email) : ""; };
const atrasada = (o) => o.etapa < 4 && o.previsao_conclusao && o.previsao_conclusao < hoje();

async function carregarOS() {
  $("#listaOS").innerHTML = `<li class="pn-vazio">Carregando…</li>`;
  await carregarEquipe();
  const { data, error } = await sb.from("ordens").select("*").order("data_abertura", { ascending: false }).order("numero", { ascending: false });
  if (error) { $("#listaOS").innerHTML = `<li class="pn-vazio">${esc(traduzErro(error))}</li>`; return; }
  ordens = data || [];
  renderOS();
}

function renderOS() {
  const filtro = $("#osFiltro").value;
  const normal = (t) => String(t || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const busca = normal($("#osBusca").value.trim());
  const cont = {
    abertas: ordens.filter((o) => o.etapa < 4).length,
    atrasadas: ordens.filter(atrasada).length,
    prontas: ordens.filter((o) => o.etapa === 4).length,
    todas: ordens.length,
  };
  const rotulos = { abertas: "Em aberto", atrasadas: "Atrasadas", prontas: "Prontas", todas: "Total" };
  $("#osResumo").innerHTML = Object.keys(cont).map((k) =>
    `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}" class="${k === "atrasadas" && cont[k] ? "atraso" : ""}"><b>${cont[k]}</b><span>${rotulos[k]}</span></button>`).join("");

  const itens = ordens.filter((o) =>
    (filtro === "todas" || (filtro === "abertas" && o.etapa < 4) || (filtro === "prontas" && o.etapa === 4) || (filtro === "atrasadas" && atrasada(o))) &&
    (!busca || normal([o.numero, o.cliente_nome, o.clinica, o.marca, o.modelo, o.numero_serie, nomeEquipe(o.tecnico_id)].join(" ")).includes(busca)));

  $("#listaOS").innerHTML = itens.length ? itens.map((o) => `<li><button type="button" class="pn-os" data-os="${o.numero}">
      <span class="pn-os-num">${o.numero}<small>OS</small></span>
      <span class="pn-os-info"><b>${esc(o.marca)} ${esc(o.modelo || "")}</b>
        <span>${esc(o.cliente_nome)}${o.clinica ? " · " + esc(o.clinica) : ""}${o.tecnico_id ? " · Téc.: " + esc(nomeEquipe(o.tecnico_id)) : ""}</span><br>
        <span class="pn-etapa" data-e="${o.etapa}">${ETAPAS[o.etapa]}</span></span>
      <span class="pn-os-datas"><span>Abertura: ${dataBR(o.data_abertura)}</span>
        ${o.etapa === 4
          ? `<span>Concluída: ${dataBR(o.data_conclusao)}</span>`
          : `<span class="${atrasada(o) ? "atrasada" : ""}">Previsão: ${dataBR(o.previsao_conclusao)}${atrasada(o) ? " (atrasada)" : ""}</span>`}</span>
    </button></li>`).join("")
    : `<li class="pn-vazio">${ordens.length ? "Nenhuma OS com esse filtro." : "Nenhuma ordem de serviço ainda. Clique em “+ Nova OS”."}</li>`;
}

function iniciarOS() {
  const dlg = $("#dlgOS"), form = $("#formOS");
  iniciarDialogo(dlg);
  iniciarValidacao(form);
  mascaraTelefone($("#os-tel"));
  ETAPAS.forEach((t, i) => $("#os-etapa").add(new Option(t, i)));
  $("#osFiltro").addEventListener("change", renderOS);
  $("#osBusca").addEventListener("input", renderOS);
  $("#osResumo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filtro]");
    if (!b) return;
    $("#osFiltro").value = b.dataset.filtro;
    renderOS();
  });
  $("#novaOS").addEventListener("click", () => abrirOS(null));
  $("#listaOS").addEventListener("click", (e) => {
    const b = e.target.closest("[data-os]");
    if (b) abrirOS(ordens.find((o) => o.numero === +b.dataset.os));
  });

  // previsão não pode ser antes da abertura
  const conferirDatas = () => {
    const ab = $("#os-abertura").value, pv = $("#os-previsao").value;
    $("#os-previsao").setCustomValidity(ab && pv && pv < ab ? "Não pode ser antes da abertura." : "");
    sincronizar($("#os-previsao"));
  };
  $("#os-abertura").addEventListener("change", conferirDatas);
  $("#os-previsao").addEventListener("change", conferirDatas);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    conferirDatas();
    if (!validar(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const dados = {
      cliente_nome: f.cliente_nome.trim(),
      cliente_telefone: f.cliente_telefone.trim(),
      clinica: f.clinica.trim() || null,
      marca: f.marca.trim(),
      modelo: f.modelo.trim() || null,
      numero_serie: f.numero_serie.trim() || null,
      servico: f.servico,
      defeito: f.defeito.trim() || null,
      etapa: +f.etapa,
      tecnico_id: f.tecnico_id || null,
      data_abertura: f.data_abertura,
      previsao_conclusao: f.previsao_conclusao || null,
      valor_orcamento: lerValor(f.valor_orcamento),
      observacao: f.observacao.trim() || null,
    };
    const num = form.dataset.numero;
    const b = $("[type=submit]", form);
    ocupado(b, true, "Salvando…");
    const q = num ? sb.from("ordens").update(dados).eq("numero", num) : sb.from("ordens").insert(dados);
    const { data, error } = await q.select().single();
    ocupado(b, false);
    if (error) return msg(form, traduzErro(error));
    avisar(num ? `OS ${num} atualizada.` : `OS ${data.numero} criada.`);
    await carregarOS();
    abrirOS(ordens.find((o) => o.numero === data.numero), num ? "Alterações salvas." : `OS ${data.numero} criada. Envie o número ao cliente pelo WhatsApp.`);
  });

  $("#osExcluir").addEventListener("click", async () => {
    const num = form.dataset.numero;
    if (!num || !confirm(`Excluir a OS ${num} e todo o histórico dela? Isso não pode ser desfeito.`)) return;
    const { error } = await sb.from("ordens").delete().eq("numero", num);
    if (error) return msg(form, traduzErro(error));
    dlg.close();
    avisar(`OS ${num} excluída.`);
    await carregarOS();
  });
}

async function abrirOS(o, aviso = "") {
  const dlg = $("#dlgOS"), form = $("#formOS");
  form.reset();
  limparValidacao(form);
  form.dataset.numero = o ? o.numero : "";
  $("#osTitulo").textContent = o ? `OS ${o.numero}` : "Nova ordem de serviço";
  const v = (id, val) => { $(id).value = val ?? ""; };
  if (o) {
    v("#os-cliente", o.cliente_nome); v("#os-tel", formatarTelefone(o.cliente_telefone)); v("#os-clinica", o.clinica);
    v("#os-marca", o.marca); v("#os-modelo", o.modelo); v("#os-serie", o.numero_serie);
    if (o.servico) v("#os-servico", o.servico);
    v("#os-defeito", o.defeito); v("#os-etapa", o.etapa); v("#os-tecnico", o.tecnico_id);
    v("#os-abertura", o.data_abertura); v("#os-previsao", o.previsao_conclusao);
    v("#os-valor", valorParaCampo(o.valor_orcamento)); v("#os-obs", o.observacao);
  } else {
    v("#os-abertura", hoje()); v("#os-etapa", 0);
    if (perfil.papel === "tecnico") v("#os-tecnico", perfil.id);
  }
  $("#osExcluir").hidden = !(o && ehAdmin());

  const avisarBtn = $("#osAvisar");
  avisarBtn.hidden = !o;
  if (o) {
    const linhas = [
      `Olá, ${o.cliente_nome.split(" ")[0]}! Aqui é da ${EMPRESA.nome}.`,
      ``,
      `*OS ${o.numero}* — ${o.marca} ${o.modelo || ""}`.trim(),
      `Situação: *${ETAPAS[o.etapa]}*`,
      o.etapa < 4 && o.previsao_conclusao ? `Previsão de conclusão: ${dataBR(o.previsao_conclusao)}` : null,
      o.valor_orcamento != null ? `Orçamento: ${brl(o.valor_orcamento)}` : null,
      o.observacao ? `\n${o.observacao}` : null,
      ``,
      `Acompanhe em ${siteURL}#os com o nº ${o.numero} e os 4 últimos dígitos do seu telefone.`,
    ].filter((l) => l !== null);
    avisarBtn.href = waDoCliente(o.cliente_telefone, linhas.join("\n"));
  }

  const hist = $("#osHistorico");
  hist.hidden = true;
  if (o) {
    const { data } = await sb.from("os_historico").select("*").eq("numero", o.numero).order("criado_em");
    if (data?.length) {
      hist.innerHTML = `<h3>Histórico</h3><ol>${data.map((h) => `<li><b>${ETAPAS[h.etapa]}</b> <small>${dataHoraBR(h.criado_em)}${h.autor_id && nomeEquipe(h.autor_id) ? " · " + esc(nomeEquipe(h.autor_id)) : ""}</small>${h.comentario ? `<br>${esc(h.comentario)}` : ""}</li>`).join("")}</ol>`;
      hist.hidden = false;
    }
  }
  if (aviso) msg(form, aviso, "ok");
  if (!dlg.open) dlg.showModal();
}

/* ============ Anúncios ============ */
async function carregarAnuncios(aba) {
  const lista = aba === "anuncios" ? $("#listaAnuncios") : $("#listaMeus");
  lista.innerHTML = `<li class="pn-vazio">Carregando…</li>`;
  let q = sb.from("anuncios").select("*").order("criado_em", { ascending: false });
  if (aba === "meus") q = q.eq("dono_id", eu.id);
  else if ($("#anFiltro").value) q = q.eq("status", $("#anFiltro").value);
  const { data, error } = await q;
  if (error) { lista.innerHTML = `<li class="pn-vazio">${esc(traduzErro(error))}</li>`; return; }
  anuncios = data || [];
  lista.innerHTML = anuncios.length ? anuncios.map((a) => cartaoAnuncio(a, aba)).join("")
    : `<li class="pn-vazio">${aba === "meus" ? "Você ainda não anunciou nenhum aparelho." : "Nenhum anúncio aqui."}</li>`;
}

function cartaoAnuncio(a, aba) {
  const meu = a.dono_id === eu.id;
  const acoes = [`<button class="btn btn-sec" type="button" data-acao="editar" data-id="${a.id}">Editar</button>`];
  if (ehAdmin() && a.status !== "aprovado" && a.status !== "vendido") acoes.push(`<button class="btn btn-pri" type="button" data-acao="aprovar" data-id="${a.id}">Aprovar</button>`);
  if (ehAdmin() && a.status === "pendente") acoes.push(`<button class="btn pn-perigo" type="button" data-acao="recusar" data-id="${a.id}">Recusar</button>`);
  if ((meu || ehAdmin()) && a.status === "aprovado") acoes.push(`<button class="btn btn-sec" type="button" data-acao="vendido" data-id="${a.id}">Marcar vendido</button>`);
  return `<li class="pn-an">
    <div class="pn-an-img">${a.fotos?.length ? `<img src="${esc(urlFoto(a.fotos[0]))}" alt="" loading="lazy">` : "Sem foto"}</div>
    <div class="pn-an-corpo">
      <span class="pn-status" data-s="${a.status}">${STATUS[a.status]}</span>
      <h3>${esc(a.marca)} ${esc(a.modelo)}</h3>
      <p>${a.condicao === "novo" ? "Novo" : "Usado"}${a.ano ? " · " + a.ano : ""} · ${a.preco ? brl(a.preco) : "Sob consulta"}</p>
      <p>${esc(a.cidade || "")}${aba === "anuncios" ? ` · ${a.origem === "loja" ? "Da loja" : "De cliente"}` : ""}</p>
      ${a.status === "recusado" && a.motivo_recusa ? `<p><b>Motivo:</b> ${esc(a.motivo_recusa)}</p>` : ""}
    </div>
    <div class="pn-an-acoes">${acoes.join("")}</div>
  </li>`;
}

function renderFotos() {
  $("#anFotos").innerHTML = fotosForm.map((f, i) =>
    `<div class="pn-foto"><img src="${esc(f.url || urlFoto(f.caminho))}" alt="Foto ${i + 1}"><button type="button" data-tirar="${i}" aria-label="Remover foto ${i + 1}">×</button></div>`).join("");
  $(".pn-add-foto").hidden = fotosForm.length >= MAX_FOTOS;
}

// reduz a foto para no máx. 1600 px e JPEG ~82% (cabe folgado no limite de 5 MB)
async function reduzirFoto(arquivo) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  img.close?.();
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
}

function iniciarAnuncios() {
  const dlg = $("#dlgAnuncio"), form = $("#formAnuncio");
  iniciarDialogo(dlg);
  iniciarValidacao(form);
  dlg.addEventListener("close", () => { fotosForm.forEach((f) => f.url && URL.revokeObjectURL(f.url)); });
  $$("[data-novo-anuncio]").forEach((b) => b.addEventListener("click", () => abrirAnuncio(null)));
  $("#anFiltro").addEventListener("change", () => carregarAnuncios("anuncios"));

  $("#anArquivo").addEventListener("change", async (e) => {
    const arquivos = [...e.target.files].filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    const vagas = MAX_FOTOS - fotosForm.length;
    if (arquivos.length > vagas) avisar(`Só cabem mais ${vagas} foto(s).`);
    for (const arq of arquivos.slice(0, vagas)) {
      try {
        const blob = await reduzirFoto(arq);
        fotosForm.push({ blob, url: URL.createObjectURL(blob) });
      } catch { msg(form, `Não foi possível ler a imagem “${arq.name}”.`); }
    }
    renderFotos();
  });
  $("#anFotos").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tirar]");
    if (!b) return;
    const [f] = fotosForm.splice(+b.dataset.tirar, 1);
    if (f.caminho) fotosRemovidas.push(f.caminho);
    if (f.url) URL.revokeObjectURL(f.url);
    renderFotos();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validar(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const id = form.dataset.id;
    const b = $("[type=submit]", form);
    ocupado(b, true, "Enviando fotos…");
    try {
      // 1) envia as fotos novas para a pasta do usuário
      const caminhos = [];
      for (const [i, foto] of fotosForm.entries()) {
        if (foto.caminho) { caminhos.push(foto.caminho); continue; }
        const caminho = `${eu.id}/${Date.now()}-${i}.jpg`;
        const { error } = await sb.storage.from("anuncios").upload(caminho, foto.blob, { contentType: "image/jpeg" });
        if (error) throw error;
        foto.caminho = caminho;
        caminhos.push(caminho);
      }
      b.textContent = "Salvando…";
      // 2) grava o anúncio
      const dados = {
        marca: f.marca.trim(), modelo: f.modelo.trim(), tipo: f.tipo, condicao: f.condicao,
        ano: f.ano ? +f.ano : null, preco: lerValor(f.preco), cidade: f.cidade.trim(),
        especialidades: f.especialidades.trim() || null, transdutores: f.transdutores.trim() || null,
        descricao: f.descricao.trim() || null, quer_vistoria: !!f.quer_vistoria, fotos: caminhos,
      };
      if (ehAdmin()) Object.assign(dados, { origem: f.origem, status: f.status, motivo_recusa: f.status === "recusado" ? (f.motivo_recusa.trim() || null) : null });
      const q = id ? sb.from("anuncios").update(dados).eq("id", id) : sb.from("anuncios").insert(dados);
      const { error } = await q;
      if (error) throw error;
      // 3) apaga do armazenamento as fotos que foram removidas
      if (fotosRemovidas.length) await sb.storage.from("anuncios").remove(fotosRemovidas);
      dlg.close();
      avisar(ehAdmin() ? "Anúncio salvo." : "Anúncio enviado! Ele aparece na vitrine depois da nossa aprovação.");
      await abrirAba(ehAdmin() ? "anuncios" : "meus");
    } catch (err) {
      msg(form, traduzErro(err));
    } finally {
      ocupado(b, false);
    }
  });

  $("#anExcluir").addEventListener("click", async () => {
    const id = form.dataset.id;
    const a = anuncios.find((x) => x.id === +id);
    if (!a || !confirm(`Excluir o anúncio ${a.marca} ${a.modelo}? Isso não pode ser desfeito.`)) return;
    const { error } = await sb.from("anuncios").delete().eq("id", id);
    if (error) return msg(form, traduzErro(error));
    if (a.fotos?.length) await sb.storage.from("anuncios").remove(a.fotos);
    dlg.close();
    avisar("Anúncio excluído.");
    await abrirAba(ehAdmin() ? "anuncios" : "meus");
  });

  // ações rápidas nos cartões
  $$("#listaAnuncios, #listaMeus").forEach((lista) => lista.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-acao]");
    if (!b) return;
    const a = anuncios.find((x) => x.id === +b.dataset.id);
    if (!a) return;
    const aba = lista.id === "listaAnuncios" ? "anuncios" : "meus";
    if (b.dataset.acao === "editar") return abrirAnuncio(a);
    let mudanca = null;
    if (b.dataset.acao === "aprovar") mudanca = { status: "aprovado", motivo_recusa: null };
    if (b.dataset.acao === "vendido") {
      if (!confirm(`Marcar ${a.marca} ${a.modelo} como vendido? Ele sai da vitrine.`)) return;
      mudanca = { status: "vendido" };
    }
    if (b.dataset.acao === "recusar") {
      const motivo = prompt("Motivo da recusa (o anunciante vai ver):", "");
      if (motivo === null) return;
      mudanca = { status: "recusado", motivo_recusa: motivo.trim() || null };
    }
    ocupado(b, true, "…");
    const { error } = await sb.from("anuncios").update(mudanca).eq("id", a.id);
    ocupado(b, false);
    if (error) return alert(traduzErro(error));
    avisar(`Anúncio ${STATUS[mudanca.status].toLowerCase()}.`);
    await carregarAnuncios(aba);
  }));
}

function abrirAnuncio(a) {
  const dlg = $("#dlgAnuncio"), form = $("#formAnuncio");
  form.reset();
  limparValidacao(form);
  form.dataset.id = a ? a.id : "";
  fotosForm = (a?.fotos || []).map((caminho) => ({ caminho }));
  fotosRemovidas = [];
  $("#anTitulo").textContent = a ? `${a.marca} ${a.modelo}` : (ehAdmin() ? "Novo anúncio" : "Anunciar aparelho");
  const v = (id, val) => { $(id).value = val ?? ""; };
  if (a) {
    v("#an-marca", a.marca); v("#an-modelo", a.modelo); v("#an-tipo", a.tipo); v("#an-cond", a.condicao);
    v("#an-ano", a.ano); v("#an-preco", valorParaCampo(a.preco)); v("#an-cidade", a.cidade);
    v("#an-esp", a.especialidades); v("#an-trans", a.transdutores); v("#an-desc", a.descricao);
    form.elements.quer_vistoria.checked = a.quer_vistoria;
    v("#an-origem", a.origem); v("#an-status", a.status); v("#an-motivo", a.motivo_recusa);
  } else {
    v("#an-origem", "loja"); v("#an-status", "aprovado");
  }
  $("#anAdmin").hidden = !ehAdmin();
  $("#anExcluir").hidden = !a;
  const aviso = $("#anAviso");
  aviso.hidden = true;
  if (a && !ehAdmin() && a.status !== "pendente") {
    aviso.textContent = a.status === "recusado" && a.motivo_recusa
      ? `Recusado: ${a.motivo_recusa}. Corrija e salve para enviar de novo à análise.`
      : "Ao salvar alterações, o anúncio volta para análise antes de reaparecer na vitrine.";
    aviso.hidden = false;
  }
  renderFotos();
  dlg.showModal();
}

/* ============ Usuários (admin) ============ */
async function carregarUsuarios() {
  const tb = $("#listaUsuarios");
  tb.innerHTML = `<tr><td colspan="4">Carregando…</td></tr>`;
  const { data, error } = await sb.from("perfis").select("*").order("criado_em", { ascending: false });
  if (error) { tb.innerHTML = `<tr><td colspan="4">${esc(traduzErro(error))}</td></tr>`; return; }
  tb.innerHTML = data.map((p) => `<tr>
    <td><b>${esc(p.nome || "—")}</b></td>
    <td>${esc(p.email || "")}<br><small>${esc(formatarTelefone(p.telefone))}</small></td>
    <td>${dataBR(p.criado_em)}</td>
    <td>${p.id === eu.id ? `<b>${PAPEIS[p.papel]}</b> <small>(você)</small>` :
      `<select data-papel="${p.id}" aria-label="Papel de ${esc(p.nome || p.email)}">${Object.entries(PAPEIS).map(([k, t]) => `<option value="${k}"${k === p.papel ? " selected" : ""}>${t}</option>`).join("")}</select>`}</td>
  </tr>`).join("");
}
function iniciarUsuarios() {
  $("#listaUsuarios").addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-papel]");
    if (!sel) return;
    const { error } = await sb.from("perfis").update({ papel: sel.value }).eq("id", sel.dataset.papel);
    if (error) { alert(traduzErro(error)); return carregarUsuarios(); }
    avisar(`Papel alterado para ${PAPEIS[sel.value]}.`);
  });
}

/* ============ Início ============ */
async function iniciar() {
  if (!SUPABASE.url || !SUPABASE.chave || !window.supabase) return mostrarTela("telaConfig");
  sb = window.supabase.createClient(SUPABASE.url, SUPABASE.chave);
  iniciarLogin();
  iniciarOS();
  iniciarAnuncios();
  iniciarUsuarios();
  $(".pn-abas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-aba]");
    if (b) abrirAba(b.dataset.aba);
  });

  sb.auth.onAuthStateChange((evento) => {
    // o callback não pode aguardar chamadas ao Supabase diretamente
    setTimeout(async () => {
      if (evento === "PASSWORD_RECOVERY") {
        recuperandoSenha = true;
        mostrarFormLogin("nova");
        mostrarTela("telaEntrar");
        $("#ns-senha").focus();
      } else if (evento === "SIGNED_OUT") {
        eu = perfil = null; sistemaPronto = false;
        mostrarFormLogin("entrar");
        mostrarTela("telaEntrar");
      } else if (evento === "SIGNED_IN" && !recuperandoSenha && !sistemaPronto) {
        await entrarNoSistema();
      }
    }, 0);
  });

  const { data: { session } } = await sb.auth.getSession();
  if (recuperandoSenha) return;
  if (session) await entrarNoSistema();
  else { mostrarFormLogin("entrar"); mostrarTela("telaEntrar"); }
}
iniciar();
