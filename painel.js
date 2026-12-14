/* =========================================================
   Área restrita — login (Supabase): ADM, Técnico e Clínica
   admin   → todas as OS e laudos, anúncios (aprovar), usuários
   tecnico → OS e laudos, anunciar aparelhos (passa pela aprovação)
   clinica → minhas OS e laudos, pedir laudo, anunciar, meu cadastro
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const ETAPAS = ["Recebido", "Em análise", "Orçamento enviado", "Em reparo", "Pronto para entrega"];
const PAPEIS = { admin: "Administrador", tecnico: "Técnico", clinica: "Clínica" };
const STATUS = { pendente: "Aguardando aprovação", aprovado: "Na vitrine", recusado: "Recusado", vendido: "Vendido" };
const SERVICO_LAUDO = "Calibração e laudo";
const TIPOS_LAUDO = ["Manutenção preventiva", "Calibração", "Segurança elétrica", "Vigilância sanitária"];
const UFS = ["RS", "SC", "PR", "SP", "RJ", "MG", "ES", "MS", "MT", "GO", "DF", "BA", "SE", "AL", "PE", "PB", "RN", "CE", "PI", "MA", "PA", "AP", "AM", "RR", "AC", "RO", "TO"];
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
const waPara = (tel, msg) => {
  let n = soDigitos(tel);
  if (n.length <= 11) n = "55" + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
};

let sb = null;          // cliente Supabase
let eu = null;          // usuário logado (auth)
let perfil = null;      // linha de public.perfis
let minhaClinica = null; // linha de public.clinicas (clínica logada)
let cadastroOk = false;
let equipe = [];        // técnicos e admins (para o select)
let clinicas = [];      // lista_clinicas() (para o select da OS)
let ordens = [];
let minhasOrdens = [];
let anuncios = [];
let fotosForm = [];     // [{ caminho } | { blob, url }]
let fotosRemovidas = [];
let pdfNovo = null;     // PDF do laudo escolhido no formulário da OS

const ehAdmin = () => perfil?.papel === "admin";
const ehEquipe = () => ["admin", "tecnico"].includes(perfil?.papel);
const ehClinica = () => perfil?.papel === "clinica";
const aguardandoTecnico = () => ehClinica() && perfil?.quer_ser_tecnico;
// fotos: as de exemplo ficam no próprio site (img/...), as enviadas ficam no Storage
const fotoDoSite = (c) => /^(https?:|img\/)/.test(c);
const urlFoto = (c) => fotoDoSite(c) ? c : `${SUPABASE.url}/storage/v1/object/public/anuncios/${c}`;

/* ============ Mensagens ============ */
function avisar(txt) { $("#avisos").textContent = txt; }
// aviso visível que some sozinho (ex.: "OS 12 salva.")
let toastTimer;
function toast(txt) {
  const t = $("#toast");
  t.textContent = txt;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}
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
  if (/CPF ou CNPJ inv/i.test(m)) return "CPF ou CNPJ inválido. Confira os números.";
  if (/Complete o cadastro/i.test(m)) return m.replace(/^.*?(Complete)/, "$1") + ".";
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
  const campos = $$("input, select, textarea", form).filter((el) => !el.disabled);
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

/* ============ Máscaras ============ */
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
function formatarDocumento(t) {
  const d = soDigitos(t).slice(0, 14);
  if (d.length <= 11) return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
  return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}
const formatarCEP = (t) => soDigitos(t).slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");

// CPF (11) ou CNPJ (14) com dígitos verificadores
function documentoValido(doc) {
  const d = soDigitos(doc);
  const n = (i) => +d[i];
  if (d.length === 11) {
    if (/^(\d)\1{10}$/.test(d)) return false;
    for (const t of [9, 10]) {
      let s = 0;
      for (let i = 0; i < t; i++) s += n(i) * (t + 1 - i);
      const r = (s * 10) % 11 % 10;
      if (r !== n(t)) return false;
    }
    return true;
  }
  if (d.length === 14) {
    if (/^(\d)\1{13}$/.test(d)) return false;
    const pesos = [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]];
    for (const [k, p] of pesos.entries()) {
      const s = p.reduce((acc, w, i) => acc + n(i) * w, 0);
      const r = s % 11 < 2 ? 0 : 11 - (s % 11);
      if (r !== n(12 + k)) return false;
    }
    return true;
  }
  return false;
}
// cadastro completo (o mesmo critério do banco, para mostrar no painel)
const cadastroCompleto = (c) => !!c && !!c.nome_clinica && documentoValido(c.documento) && /.@./.test(c.email_clinica || "") &&
  [10, 11].includes(soDigitos(c.celular).length) && [10, 11].includes(soDigitos(c.tel_comercial).length) &&
  soDigitos(c.cep).length === 8 && !!c.rua && !!c.numero && !!c.cidade && (c.uf || "").length === 2;

function iniciarDialogo(dlg) {
  dlg.addEventListener("click", (ev) => { if (ev.target.closest("[data-fechar]")) dlg.close(); });
}
function ocupado(botao, sim, texto) {
  if (!botao) return;
  if (sim) { botao.dataset.txt = botao.textContent; botao.textContent = texto || "Aguarde…"; botao.disabled = true; }
  else { botao.textContent = botao.dataset.txt || botao.textContent; botao.disabled = false; }
}

/* ============ Campos da clínica (cadastro e "Meu cadastro") ============ */
function camposClinica(p, { comCelular }) {
  const c = (id, rot, attrs, erro) =>
    `<div class="campo"><label for="${p}-${id}">${rot}</label><input id="${p}-${id}" ${attrs}>${erro ? `<p class="erro">${erro}</p>` : ""}</div>`;
  return `
  <fieldset class="pn-fs-clinica">
    <legend>Dados da clínica</legend>
    ${c("nome-clinica", "Nome da clínica", `name="nome_clinica" required autocomplete="organization"`, "Informe o nome da clínica.")}
    <div class="duas">
      ${c("documento", "CPF ou CNPJ", `name="documento" required inputmode="numeric" placeholder="Só números" data-doc`, "CPF ou CNPJ inválido. Confira os números.")}
      ${c("email-clinica", "E-mail da clínica", `name="email_clinica" type="email" required autocomplete="off"`, "Informe um e-mail válido.")}
    </div>
    <div class="duas">
      ${comCelular ? c("celular", "Celular (WhatsApp)", `name="celular" type="tel" inputmode="tel" required placeholder="(51) 99999-9999" pattern="\\(\\d{2}\\) \\d{5}-\\d{4}" data-tel`, "Celular com DDD, ex.: (51) 99999-9999.") : ""}
      ${c("tel-comercial", "Telefone comercial", `name="tel_comercial" type="tel" inputmode="tel" required placeholder="(51) 3333-3333" pattern="\\(\\d{2}\\) \\d{4,5}-\\d{4}" data-tel`, "Telefone com DDD, ex.: (51) 3333-3333.")}
    </div>
  </fieldset>
  <fieldset class="pn-fs-clinica">
    <legend>Endereço da clínica</legend>
    <div class="duas">
      <div class="campo"><label for="${p}-cep">CEP</label><input id="${p}-cep" name="cep" required inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" pattern="\\d{5}-\\d{3}" data-cep><p class="erro">CEP com 8 números.</p><p class="mini" data-cep-info aria-live="polite">O endereço é preenchido sozinho pelo CEP.</p></div>
      <div></div>
    </div>
    <div class="pn-rua">
      ${c("rua", "Rua / Avenida", `name="rua" required autocomplete="address-line1"`, "Informe a rua.")}
      ${c("numero", "Número", `name="numero" required`, "Informe o nº (ou S/N).")}
    </div>
    <div class="duas">
      ${c("complemento", "Complemento", `name="complemento" autocomplete="address-line2" placeholder="Sala, andar…"`, "")}
      ${c("bairro", "Bairro", `name="bairro" required`, "Informe o bairro.")}
    </div>
    <div class="pn-rua">
      ${c("cidade", "Cidade", `name="cidade" required autocomplete="address-level2"`, "Informe a cidade.")}
      <div class="campo"><label for="${p}-uf">UF</label><select id="${p}-uf" name="uf" required autocomplete="address-level1"><option value="">—</option>${UFS.map((u) => `<option>${u}</option>`).join("")}</select><p class="erro">Escolha.</p></div>
    </div>
  </fieldset>`;
}

function ligarCamposClinica(raiz) {
  $$("[data-tel]", raiz).forEach(mascaraTelefone);
  $$("[data-doc]", raiz).forEach((el) => {
    const conferir = () => {
      const d = soDigitos(el.value);
      el.setCustomValidity(d && !documentoValido(d) ? "CPF ou CNPJ inválido." : "");
      sincronizar(el);
    };
    el.addEventListener("input", () => { el.value = formatarDocumento(el.value); conferir(); });
    el.addEventListener("blur", conferir);
    el._conferir = conferir;
  });
  $$("[data-cep]", raiz).forEach((el) => {
    const info = $("[data-cep-info]", el.closest(".campo"));
    let ultimo = "";
    el.addEventListener("input", async () => {
      el.value = formatarCEP(el.value);
      const cep = soDigitos(el.value);
      if (cep.length !== 8 || cep === ultimo) return;
      ultimo = cep;
      info.textContent = "Buscando endereço…";
      const pre = el.id.replace(/-cep$/, "");
      const alvo = ["rua", "bairro", "cidade", "uf"].map((id) => $(`#${pre}-${id}`));
      window.Campos?.carregando(alvo, true);
      try {
        const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const d = await r.json();
        window.Campos?.carregando(alvo, false);
        if (d.erro) { info.textContent = "CEP não encontrado. Preencha o endereço à mão."; return; }
        const por = (id, v) => { const f = $(`#${pre}-${id}`); if (f && v) { f.value = v; sincronizar(f); } };
        por("rua", d.logradouro); por("bairro", d.bairro); por("cidade", d.localidade); por("uf", d.uf);
        info.textContent = "Endereço encontrado. Confira e informe o número.";
        $(`#${pre}-numero`)?.focus();
      } catch {
        window.Campos?.carregando(alvo, false);
        info.textContent = "Não foi possível buscar o CEP agora. Preencha o endereço à mão.";
      }
    });
  });
}

function dadosClinicaDoForm(form) {
  const f = Object.fromEntries(new FormData(form));
  const t = (k) => String(f[k] ?? "").trim();
  return {
    nome_clinica: t("nome_clinica"), documento: soDigitos(f.documento), email_clinica: t("email_clinica").toLowerCase(),
    tel_comercial: t("tel_comercial"), cep: t("cep"), rua: t("rua"), numero: t("numero"),
    complemento: t("complemento"), bairro: t("bairro"), cidade: t("cidade"), uf: t("uf"),
  };
}

/* ============ Telas ============ */
// veio do botão "Anunciar meu aparelho" do site
const veioAnunciar = new URLSearchParams(location.search).has("anunciar");
const formInicial = () => (veioAnunciar ? "criar" : "entrar");
function prepararAvisoAnunciar() {
  if (!veioAnunciar) return;
  $("#avisoAnunciar").hidden = false;
  const msg = [
    "Olá! Quero anunciar meu aparelho no site da P&B Ultrassom.",
    "", "Marca e modelo: ", "Ano: ", "Transdutores que acompanham: ", "Cidade: ", "Preço pretendido: ",
    "", "Vou enviar as fotos a seguir.",
  ].join("\n");
  $("#anunciarWA").href = `https://wa.me/${EMPRESA.whatsapp}?text=${encodeURIComponent(msg)}`;
}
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

/* ============ Login e criação de conta ============ */
const OLHO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="risco" d="M4 4l16 16"/></svg>`;

function iniciarLogin() {
  prepararAvisoAnunciar();
  // monta o cadastro da clínica dentro do "Criar conta"
  $("#crClinica").innerHTML = camposClinica("cr", { comCelular: false });
  ligarCamposClinica($("#crClinica"));
  [$("#formEntrar"), $("#formCriar"), $("#formNovaSenha")].forEach(iniciarValidacao);
  mascaraTelefone($("#cr-cel"));

  // botão de olho em cada campo de senha
  $$(".senha-box").forEach((box) => {
    const campo = $("input", box);
    box.insertAdjacentHTML("beforeend", `<button class="olho" type="button" data-olho="${campo.id}" aria-label="Mostrar senha" aria-pressed="false">${OLHO}</button>`);
  });
  $("#telaEntrar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-olho]");
    if (!b) return;
    const campo = $("#" + b.dataset.olho);
    const mostrar = campo.type === "password";
    campo.type = mostrar ? "text" : "password";
    b.setAttribute("aria-pressed", String(mostrar));
    b.setAttribute("aria-label", mostrar ? "Esconder senha" : "Mostrar senha");
  });

  // Clínica × Técnico: técnico não preenche os dados da clínica
  const trocarTipo = () => {
    const tecnico = $("#formCriar").elements.tipo.value === "tecnico";
    $$("#crClinica fieldset").forEach((fs) => { fs.disabled = tecnico; fs.hidden = tecnico; });
  };
  $$("#formCriar [name=tipo]").forEach((r) => r.addEventListener("change", trocarTipo));

  // "Confirmar senha" precisa ser igual à senha
  const conferir = (a, b) => {
    const igual = () => { $(b).setCustomValidity($(b).value && $(b).value !== $(a).value ? "As senhas não são iguais." : ""); sincronizar($(b)); };
    $(a).addEventListener("input", igual);
    $(b).addEventListener("input", igual);
    return igual;
  };
  const conferirCriar = conferir("#cr-senha", "#cr-senha2");
  const conferirNova = conferir("#ns-senha", "#ns-senha2");
  $("#formCriar").addEventListener("submit", () => { conferirCriar(); $("#cr-documento")._conferir(); }, true);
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
    const tecnico = form.elements.tipo.value === "tecnico";
    const celular = $("#cr-cel").value.trim();
    const meta = { nome: $("#cr-nome").value.trim(), celular, quer_ser_tecnico: tecnico };
    if (!tecnico) Object.assign(meta, dadosClinicaDoForm(form), { celular });
    const b = $("[type=submit]", form);
    ocupado(b, true, "Criando conta…");
    const { data, error } = await sb.auth.signUp({
      email: $("#cr-email").value.trim(),
      password: $("#cr-senha").value,
      options: { data: meta, emailRedirectTo: location.href.split(/[?#]/)[0] },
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
  if (!user) { sistemaPronto = false; mostrarFormLogin(formInicial()); return mostrarTela("telaEntrar"); }
  eu = user;
  let { data, error } = await sb.from("perfis").select("*").eq("id", user.id).maybeSingle();
  if (error || !data) {
    // perfil ainda não criado — mostra como clínica
    data = { id: user.id, nome: user.user_metadata?.nome || user.email, telefone: user.user_metadata?.celular || "", email: user.email, papel: "clinica" };
  }
  perfil = data;
  $("#quemNome").textContent = perfil.nome || perfil.email;
  $("#quemPapel").textContent = aguardandoTecnico() ? "Técnico (aguardando liberação)" : (PAPEIS[perfil.papel] || perfil.papel);
  if (ehClinica()) await conferirCadastro();

  const vis = {
    os: ehEquipe(), pedidos: ehEquipe(), minhasos: ehClinica() && !aguardandoTecnico(), anuncios: ehAdmin(),
    meus: !ehAdmin() && !aguardandoTecnico(), cadastro: ehClinica() && !aguardandoTecnico(), usuarios: ehAdmin(), excluir: ehAdmin(),
  };
  $$(".pn-abas [data-aba]").forEach((b) => { b.hidden = !vis[b.dataset.aba]; });
  mostrarTela("telaApp");
  sistemaPronto = true;

  if (aguardandoTecnico()) {
    $$(".pn-aba").forEach((d) => { d.hidden = true; });
    const av = $("#avisoCadastro");
    av.innerHTML = `Seu acesso de técnico está aguardando liberação da administração. <a href="${waPara(EMPRESA.whatsapp, `Olá! Criei minha conta de técnico no painel da ${EMPRESA.nome} (${eu.email}). Pode liberar meu acesso?`)}" target="_blank" rel="noopener">Avisar pelo WhatsApp</a>`;
    av.hidden = false;
    return;
  }

  const params = new URLSearchParams(location.search);
  const querAnunciar = params.get("anunciar");
  // link que vai na mensagem do WhatsApp: abre direto o pedido com os anexos
  const pedido = ehEquipe() && params.get("pedido");
  if (pedido) { pedidoAberto = pedido; history.replaceState(null, "", location.pathname); }
  if (querAnunciar) history.replaceState(null, "", location.pathname);
  let inicial = ehEquipe() ? "os" : (cadastroOk ? "minhasos" : "cadastro");
  if (querAnunciar) inicial = ehAdmin() ? "anuncios" : (ehClinica() && !cadastroOk ? "cadastro" : "meus");
  if (pedido) inicial = "pedidos";
  await abrirAba(inicial);
  if (querAnunciar && inicial !== "cadastro") abrirAnuncio(null);
}

// clínica: confere se o cadastro está completo (precisa para anunciar e pedir laudo)
async function conferirCadastro() {
  const { data } = await sb.from("clinicas").select("*").eq("id", eu.id).maybeSingle();
  minhaClinica = data;
  cadastroOk = cadastroCompleto(data);
  $("#avisoCadastro").textContent = "Complete o cadastro da clínica (aba “Meu cadastro”) para anunciar aparelhos e pedir laudos.";
  $("#avisoCadastro").hidden = cadastroOk || !ehClinica();
}
function exigirCadastro() {
  if (!ehClinica() || cadastroOk) return true;
  abrirAba("cadastro").then(() => msg($("#formCadastro"), "Complete o cadastro da clínica para anunciar e pedir laudos."));
  avisar("Complete o cadastro da clínica primeiro.");
  return false;
}

/* ============ Abas ============ */
async function abrirAba(aba) {
  $$(".pn-abas [data-aba]").forEach((b) => b.toggleAttribute("aria-current", false));
  $(`.pn-abas [data-aba="${aba}"]`)?.setAttribute("aria-current", "page");
  $$(".pn-aba").forEach((d) => { d.hidden = d.id !== "aba-" + aba; });
  if (aba === "os") await carregarOS();
  if (aba === "pedidos") await carregarPedidos();
  if (aba === "minhasos") await carregarMinhasOS();
  if (aba === "anuncios" || aba === "meus") await carregarAnuncios(aba);
  if (aba === "cadastro") await carregarCadastro();
  if (aba === "usuarios") await carregarUsuarios();
  if (aba === "excluir") await carregarExcluir();
}

/* ============ Pedidos de visita feitos no site (ADM e técnicos) ============ */
let pedidos = [];
let pedidoAberto = null;   // id vindo do link do WhatsApp
const SITUACOES = { novo: "Novo", confirmado: "Confirmado", atendido: "Atendido", cancelado: "Cancelado" };
const ehVideo = (c) => /\.(mp4|m4v|mov|webm|3gp)$/i.test(c);

async function carregarPedidos() {
  $("#listaPedidos").innerHTML = `<li class="pn-vazio">Carregando…</li>`;
  const { data, error } = await sb.from("agendamentos").select("*").order("criado_em", { ascending: false }).limit(300);
  if (error) { $("#listaPedidos").innerHTML = `<li class="pn-vazio">${esc(traduzErro(error))}</li>`; return; }
  pedidos = data || [];
  if (pedidoAberto) $("#pdFiltro").value = "";
  renderPedidos();
  const li = pedidoAberto && $(`#listaPedidos [data-pedido="${CSS.escape(pedidoAberto)}"]`);
  pedidoAberto = null;
  if (li) { li.scrollIntoView({ block: "start" }); const b = $("[data-anexos]", li); if (b) await mostrarAnexos(b); }
}

function renderPedidos() {
  const filtro = $("#pdFiltro").value;
  const itens = pedidos.filter((p) => !filtro || p.situacao === filtro);
  $("#listaPedidos").innerHTML = itens.length ? itens.map((p) => {
    const n = p.anexos?.length || 0;
    const ola = `Olá, ${p.nome}! Aqui é da ${EMPRESA.nome}, sobre o seu pedido de visita técnica (${p.marca} ${p.modelo || ""}).`;
    return `<li class="pn-ped" data-pedido="${esc(p.id)}">
      <div class="pn-ped-cab"><h2>${esc(p.marca)} ${esc(p.modelo || "")}</h2>
        ${p.urgente ? `<span class="pn-tag pn-tag-novo">Urgente</span>` : ""}
        <span class="pn-ped-data">Pedido em ${new Date(p.criado_em).toLocaleDateString("pt-BR")}</span></div>
      <p><b>${esc(p.servico)}</b>${p.descricao ? `: ${esc(p.descricao)}` : ""}</p>
      <p>${esc(p.nome)}${p.local ? ` (${esc(p.local)})` : ""} · ${esc(p.telefone)}<br>
        ${esc([p.rua + ", " + p.numero, p.complemento, p.bairro, `${p.cidade}/${p.uf}`].filter(Boolean).join(" · "))}<br>
        Prefere ${dataBR(p.data_preferida)}, ${esc(p.periodo.toLowerCase())}</p>
      <div class="pn-ped-acoes">
        <label>Situação <select data-situacao>${Object.entries(SITUACOES).map(([v, t]) => `<option value="${v}"${v === p.situacao ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <a class="btn btn-sec" target="_blank" rel="noopener" href="${esc(waPara(p.telefone, ola))}">Responder no WhatsApp</a>
        ${n ? `<button class="btn btn-pri" type="button" data-anexos>Ver ${n} anexo${n > 1 ? "s" : ""}</button>` : ""}
      </div>
      <div class="pn-ped-anexos" hidden></div></li>`;
  }).join("") : `<li class="pn-vazio">${pedidos.length ? "Nenhum pedido nesta situação." : "Nenhum pedido feito pelo site ainda."}</li>`;
}

async function mostrarAnexos(botao) {
  const li = botao.closest("[data-pedido]");
  const p = pedidos.find((x) => x.id === li.dataset.pedido);
  ocupado(botao, true, "Abrindo…");
  const { data, error } = await sb.storage.from("chamados").createSignedUrls(p.anexos, 3600);
  ocupado(botao, false);
  if (error) return toast(traduzErro(error));
  const area = $(".pn-ped-anexos", li);
  area.innerHTML = data.map((a, i) => !a.signedUrl ? `<p>Anexo ${i + 1}: arquivo não encontrado.</p>`
    : ehVideo(p.anexos[i]) ? `<figure><video controls preload="metadata" src="${esc(a.signedUrl)}"></video><figcaption><a href="${esc(a.signedUrl)}" target="_blank" rel="noopener">Abrir vídeo ${i + 1}</a></figcaption></figure>`
    : `<figure><a href="${esc(a.signedUrl)}" target="_blank" rel="noopener"><img src="${esc(a.signedUrl)}" alt="Foto ${i + 1} enviada pelo cliente"></a></figure>`).join("")
    + `<button class="btn pn-perigo" type="button" data-apagar-anexos>Apagar anexos</button>`;
  area.hidden = false;
  botao.hidden = true;
}

function iniciarPedidos() {
  $("#pdFiltro").addEventListener("change", renderPedidos);
  const lista = $("#listaPedidos");
  lista.addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-situacao]");
    if (!sel) return;
    const p = pedidos.find((x) => x.id === sel.closest("[data-pedido]").dataset.pedido);
    sel.disabled = true;
    const { error } = await sb.from("agendamentos").update({ situacao: sel.value }).eq("id", p.id);
    sel.disabled = false;
    if (error) { sel.value = p.situacao; return toast(traduzErro(error)); }
    p.situacao = sel.value;
    toast(`Pedido de ${p.nome}: ${SITUACOES[p.situacao].toLowerCase()}.`);
    renderPedidos();
  });
  lista.addEventListener("click", async (e) => {
    const ver = e.target.closest("[data-anexos]");
    if (ver) return mostrarAnexos(ver);
    const ap = e.target.closest("[data-apagar-anexos]");
    if (!ap) return;
    const p = pedidos.find((x) => x.id === ap.closest("[data-pedido]").dataset.pedido);
    if (!confirm(`Apagar ${p.anexos.length} anexo(s) do pedido de ${p.nome}? Isso não pode ser desfeito.`)) return;
    ocupado(ap, true, "Apagando…");
    const { error } = await sb.storage.from("chamados").remove(p.anexos);
    const r = error ? { error } : await sb.from("agendamentos").update({ anexos: [] }).eq("id", p.id);
    if (r.error) { ocupado(ap, false); return toast(traduzErro(r.error)); }
    p.anexos = [];
    toast("Anexos apagados.");
    renderPedidos();
  });
}

/* ============ Ordens de serviço (ADM e técnicos) ============ */
async function carregarEquipe() {
  const [{ data: eq }, { data: cl }] = await Promise.all([
    sb.from("perfis").select("id, nome, email, papel").in("papel", ["admin", "tecnico"]).order("nome"),
    sb.rpc("lista_clinicas"),
  ]);
  equipe = eq || [];
  clinicas = cl || [];
  const sel = $("#os-tecnico");
  sel.length = 1;
  equipe.forEach((p) => sel.add(new Option(p.nome || p.email, p.id)));
  const selC = $("#os-clinica-id");
  selC.length = 1;
  clinicas.forEach((c) => selC.add(new Option(`${c.nome}${c.cidade ? " — " + c.cidade : ""}`, c.id)));
}
const nomeEquipe = (id) => { const p = equipe.find((x) => x.id === id); return p ? (p.nome || p.email) : ""; };
const atrasada = (o) => o.etapa < 4 && o.previsao_conclusao && o.previsao_conclusao < hoje();
const ehLaudo = (o) => o.servico === SERVICO_LAUDO;

async function carregarOS() {
  $("#listaOS").innerHTML = `<li class="pn-vazio">Carregando…</li>`;
  await carregarEquipe();
  const { data, error } = await sb.from("ordens").select("*").order("data_abertura", { ascending: false }).order("numero", { ascending: false });
  if (error) { $("#listaOS").innerHTML = `<li class="pn-vazio">${esc(traduzErro(error))}</li>`; return; }
  ordens = data || [];
  renderOS();
}

function itemOS(o, { daEquipe }) {
  const etiquetas = [
    ehLaudo(o) ? `<span class="pn-tag">Laudo${o.tipo_laudo ? ": " + esc(o.tipo_laudo) : ""}</span>` : "",
    o.solicitado_pela_clinica && o.etapa === 0 ? `<span class="pn-tag pn-tag-novo">Pedido novo</span>` : "",
    o.laudo_pdf ? `<span class="pn-tag pn-tag-ok">PDF disponível</span>` : "",
  ].join(" ");
  const sub = daEquipe
    ? `${esc(o.cliente_nome)}${o.clinica ? " · " + esc(o.clinica) : ""}${o.tecnico_id ? " · Téc.: " + esc(nomeEquipe(o.tecnico_id)) : ""}`
    : `${esc(o.servico || "")}${o.numero_serie ? " · Série " + esc(o.numero_serie) : ""}`;
  return `<li><button type="button" class="pn-os" data-os="${o.numero}">
      <span class="pn-os-num">${o.numero}<small>OS</small></span>
      <span class="pn-os-info"><b>${esc(o.marca)} ${esc(o.modelo || "")}</b>
        <span>${sub}</span><br>
        <span class="pn-etapa" data-e="${o.etapa}">${ETAPAS[o.etapa]}</span> ${etiquetas}</span>
      <span class="pn-os-datas"><span>Abertura: ${dataBR(o.data_abertura)}</span>
        ${o.data_desejada && o.etapa < 4 ? `<span>Data desejada: ${dataBR(o.data_desejada)}</span>` : ""}
        ${o.etapa === 4
          ? `<span>Concluída: ${dataBR(o.data_conclusao)}</span>`
          : `<span class="${atrasada(o) ? "atrasada" : ""}">Previsão: ${o.previsao_conclusao ? dataBR(o.previsao_conclusao) : "a definir"}${atrasada(o) ? " (atrasada)" : ""}</span>`}</span>
    </button></li>`;
}

function renderOS() {
  const filtro = $("#osFiltro").value;
  const normal = (t) => String(t || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const busca = normal($("#osBusca").value.trim());
  const passa = {
    abertas: (o) => o.etapa < 4,
    atrasadas: atrasada,
    laudos: (o) => ehLaudo(o) && o.etapa < 4,
    prontas: (o) => o.etapa === 4,
    todas: () => true,
  };
  const rotulos = { abertas: "Em aberto", atrasadas: "Atrasadas", laudos: "Laudos a fazer", prontas: "Prontas", todas: "Total" };
  $("#osResumo").innerHTML = Object.keys(passa).map((k) => {
    const n = ordens.filter(passa[k]).length;
    return `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}" class="${k === "atrasadas" && n ? "atraso" : ""}"><b>${n}</b><span>${rotulos[k]}</span></button>`;
  }).join("");

  const itens = ordens.filter((o) => passa[filtro](o) &&
    (!busca || normal([o.numero, o.cliente_nome, o.clinica, o.marca, o.modelo, o.numero_serie, o.tipo_laudo, nomeEquipe(o.tecnico_id)].join(" ")).includes(busca)));

  $("#listaOS").innerHTML = itens.length ? itens.map((o) => itemOS(o, { daEquipe: true })).join("")
    : `<li class="pn-vazio">${ordens.length ? "Nenhuma OS com esse filtro." : "Nenhuma ordem de serviço ainda. Clique em “+ Nova OS”."}</li>`;
}

function mostrarPdfAtual(o) {
  const el = $("#osPdfAtual");
  if (pdfNovo) el.innerHTML = `Novo PDF: <b>${esc(pdfNovo.name)}</b> (é enviado ao salvar)`;
  else if (o?.laudo_pdf) el.innerHTML = `Laudo anexado. <button type="button" class="pn-link-inline" data-baixar="${esc(o.laudo_pdf)}">Abrir PDF</button>`;
  else el.textContent = "Nenhum PDF anexado ainda.";
}

async function baixarLaudo(caminho, botao) {
  // abre a aba antes de pedir o link (senão o navegador bloqueia o pop-up)
  const aba = window.open("", "_blank");
  ocupado(botao, true, "Abrindo…");
  const { data, error } = await sb.storage.from("laudos").createSignedUrl(caminho, 300);
  ocupado(botao, false);
  if (error) { aba?.close(); return alert(traduzErro(error)); }
  if (aba) aba.location.href = data.signedUrl; else location.href = data.signedUrl;
}

function iniciarOS() {
  const dlg = $("#dlgOS"), form = $("#formOS");
  iniciarDialogo(dlg);
  iniciarValidacao(form);
  mascaraTelefone($("#os-tel"));
  ETAPAS.forEach((t, i) => $("#os-etapa").add(new Option(t, i)));
  $("#os-tipo-laudo").add(new Option("—", ""));
  TIPOS_LAUDO.forEach((t) => $("#os-tipo-laudo").add(new Option(t)));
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

  // escolher a clínica preenche nome e WhatsApp
  $("#os-clinica-id").addEventListener("change", (e) => {
    const c = clinicas.find((x) => x.id === e.target.value);
    if (!c) return;
    $("#os-cliente").value = c.nome; $("#os-clinica").value = c.nome; $("#os-tel").value = formatarTelefone(c.celular);
    ["#os-cliente", "#os-tel"].forEach((s) => sincronizar($(s)));
  });
  // bloco do laudo só para "Calibração e laudo"
  $("#os-servico").addEventListener("change", () => { $("#osLaudo").hidden = $("#os-servico").value !== SERVICO_LAUDO; });
  $("#osPdf").addEventListener("change", (e) => {
    const arq = e.target.files[0];
    e.target.value = "";
    if (!arq) return;
    if (arq.type !== "application/pdf") return msg(form, "Escolha um arquivo PDF.");
    if (arq.size > 10 * 1024 * 1024) return msg(form, "O PDF passa de 10 MB. Reduza o arquivo e tente de novo.");
    pdfNovo = arq;
    mostrarPdfAtual(null);
  });
  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-baixar]");
    if (b) baixarLaudo(b.dataset.baixar, b);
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
    const laudo = f.servico === SERVICO_LAUDO;
    const dados = {
      clinica_id: f.clinica_id || null,
      cliente_nome: f.cliente_nome.trim(),
      cliente_telefone: f.cliente_telefone.trim(),
      clinica: f.clinica.trim() || null,
      marca: f.marca.trim(),
      modelo: f.modelo.trim() || null,
      numero_serie: f.numero_serie.trim() || null,
      servico: f.servico,
      defeito: f.defeito.trim() || null,
      tipo_laudo: laudo ? (f.tipo_laudo || null) : null,
      data_desejada: laudo ? (f.data_desejada || null) : null,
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
    try {
      const q = num ? sb.from("ordens").update(dados).eq("numero", num) : sb.from("ordens").insert(dados);
      const { data, error } = await q.select().single();
      if (error) throw error;
      // PDF do laudo: vai para a pasta da clínica (ela baixa pelo painel)
      if (pdfNovo) {
        b.textContent = "Enviando PDF…";
        const caminho = `${data.clinica_id || "sem-clinica"}/${data.numero}-${Date.now()}.pdf`;
        const up = await sb.storage.from("laudos").upload(caminho, pdfNovo, { contentType: "application/pdf" });
        if (up.error) throw up.error;
        const { error: e2 } = await sb.from("ordens").update({ laudo_pdf: caminho }).eq("numero", data.numero);
        if (e2) throw e2;
        if (data.laudo_pdf) await sb.storage.from("laudos").remove([data.laudo_pdf]);
        pdfNovo = null;
      }
      // salvou: fecha a janela e avisa na tela
      dlg.close();
      const txt = num ? `OS ${num} salva.` : `OS ${data.numero} criada. Para mandar o número ao cliente, abra a OS e toque em “Enviar ao cliente pelo WhatsApp”.`;
      avisar(txt);
      toast(txt);
      await carregarOS();
    } catch (err) {
      msg(form, traduzErro(err));
    } finally {
      ocupado(b, false);
    }
  });
}

/* ============ Excluir OS (ADM) — fica numa aba separada para não apagar sem querer ============ */
function renderExcluir() {
  const normal = (t) => String(t || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const busca = normal($("#exBusca").value.trim());
  const itens = ordens.filter((o) => !busca ||
    normal([o.numero, o.cliente_nome, o.clinica, o.marca, o.modelo, o.numero_serie].join(" ")).includes(busca));
  $("#listaExcluir").innerHTML = itens.length ? itens.map((o) => `<tr>
      <td><b>${o.numero}</b><br><small>${dataBR(o.data_abertura)}</small></td>
      <td>${esc(o.cliente_nome)}${o.clinica ? `<br><small>${esc(o.clinica)}</small>` : ""}</td>
      <td>${esc(o.marca)} ${esc(o.modelo || "")}${o.numero_serie ? `<br><small>Série ${esc(o.numero_serie)}</small>` : ""}</td>
      <td><span class="pn-etapa" data-e="${o.etapa}">${ETAPAS[o.etapa]}</span></td>
      <td><button class="btn pn-perigo" type="button" data-excluir="${o.numero}">Excluir</button></td>
    </tr>`).join("")
    : `<tr><td colspan="5" class="pn-vazio">${ordens.length ? "Nenhuma OS encontrada." : "Nenhuma ordem de serviço."}</td></tr>`;
}
async function carregarExcluir() {
  $("#listaExcluir").innerHTML = `<tr><td colspan="5" class="pn-vazio">Carregando…</td></tr>`;
  const { data, error } = await sb.from("ordens").select("*").order("numero", { ascending: false });
  if (error) { $("#listaExcluir").innerHTML = `<tr><td colspan="5" class="pn-vazio">${esc(traduzErro(error))}</td></tr>`; return; }
  ordens = data || [];
  renderExcluir();
}
function iniciarExcluir() {
  $("#exBusca").addEventListener("input", renderExcluir);
  $("#listaExcluir").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-excluir]");
    if (!b) return;
    const num = +b.dataset.excluir;
    const o = ordens.find((x) => x.numero === num);
    if (!confirm(`Excluir a OS ${num} (${o?.cliente_nome || ""} – ${o?.marca || ""} ${o?.modelo || ""}) e todo o histórico dela?

Isso não pode ser desfeito.`)) return;
    ocupado(b, true, "Excluindo…");
    const { error } = await sb.from("ordens").delete().eq("numero", num);
    if (error) { ocupado(b, false); return toast(traduzErro(error)); }
    if (o?.laudo_pdf) await sb.storage.from("laudos").remove([o.laudo_pdf]);
    avisar(`OS ${num} excluída.`);
    toast(`OS ${num} excluída.`);
    await carregarExcluir();
  });
}

async function abrirOS(o, aviso = "") {
  const dlg = $("#dlgOS"), form = $("#formOS");
  form.reset();
  limparValidacao(form);
  pdfNovo = null;
  form.dataset.numero = o ? o.numero : "";
  $("#osTitulo").textContent = o ? `OS ${o.numero}` : "Nova ordem de serviço";
  const v = (id, val) => { $(id).value = val ?? ""; };
  if (o) {
    v("#os-clinica-id", o.clinica_id);
    v("#os-cliente", o.cliente_nome); v("#os-tel", formatarTelefone(o.cliente_telefone)); v("#os-clinica", o.clinica);
    v("#os-marca", o.marca); v("#os-modelo", o.modelo); v("#os-serie", o.numero_serie);
    if (o.servico) v("#os-servico", o.servico);
    v("#os-defeito", o.defeito); v("#os-tipo-laudo", o.tipo_laudo); v("#os-data-desejada", o.data_desejada);
    v("#os-etapa", o.etapa); v("#os-tecnico", o.tecnico_id);
    v("#os-abertura", o.data_abertura); v("#os-previsao", o.previsao_conclusao);
    v("#os-valor", valorParaCampo(o.valor_orcamento)); v("#os-obs", o.observacao);
  } else {
    v("#os-abertura", hoje()); v("#os-etapa", 0);
    if (perfil.papel === "tecnico") v("#os-tecnico", perfil.id);
  }
  $("#osLaudo").hidden = $("#os-servico").value !== SERVICO_LAUDO;
  mostrarPdfAtual(o);
  const pedido = $("#osPedido");
  pedido.hidden = !o?.solicitado_pela_clinica;
  if (o?.solicitado_pela_clinica) pedido.textContent = `Pedido feito pela clínica pelo painel em ${dataBR(o.data_abertura)}${o.data_desejada ? ` · data desejada: ${dataBR(o.data_desejada)}` : ""}.`;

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
      o.laudo_pdf ? `O laudo em PDF já está no seu painel: ${siteURL}painel.html` : null,
      o.observacao ? `\n${o.observacao}` : null,
      ``,
      `Acompanhe em ${siteURL}#os com o nº ${o.numero} e os 4 últimos dígitos do seu telefone.`,
    ].filter((l) => l !== null);
    avisarBtn.href = waPara(o.cliente_telefone, linhas.join("\n"));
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

/* ============ Minhas OS e laudos (clínica) ============ */
async function carregarMinhasOS() {
  const lista = $("#listaMinhasOS");
  lista.innerHTML = `<li class="pn-vazio">Carregando…</li>`;
  const { data, error } = await sb.from("ordens").select("*").eq("clinica_id", eu.id).order("numero", { ascending: false });
  if (error) { lista.innerHTML = `<li class="pn-vazio">${esc(traduzErro(error))}</li>`; return; }
  minhasOrdens = data || [];
  lista.innerHTML = minhasOrdens.length ? minhasOrdens.map((o) => itemOS(o, { daEquipe: false })).join("")
    : `<li class="pn-vazio">Nenhuma ordem de serviço ainda. Para pedir um laudo, clique em “+ Solicitar laudo”.</li>`;
}

async function verOS(o) {
  const dlg = $("#dlgVerOS");
  const linha = (rot, val) => (val ? `<div><dt>${rot}</dt><dd>${val}</dd></div>` : "");
  const { data: hist } = await sb.from("os_historico").select("*").eq("numero", o.numero).order("criado_em");
  $("#verOSConteudo").innerHTML = `
    <header class="dlg-cab"><h2 id="verOSTitulo">OS ${o.numero} — ${esc(o.marca)} ${esc(o.modelo || "")}</h2>
      <button class="fechar" type="button" data-fechar aria-label="Fechar">×</button></header>
    <p><span class="pn-etapa" data-e="${o.etapa}">${ETAPAS[o.etapa]}</span></p>
    <dl class="pn-ficha">
      ${linha("Serviço", esc(o.servico))}
      ${linha("Tipo de laudo", esc(o.tipo_laudo || ""))}
      ${linha("Nº de série", esc(o.numero_serie || ""))}
      ${linha("Abertura", dataBR(o.data_abertura))}
      ${linha("Data desejada", o.data_desejada ? dataBR(o.data_desejada) : "")}
      ${o.etapa === 4 ? linha("Concluída", dataBR(o.data_conclusao)) : linha("Previsão", o.previsao_conclusao ? dataBR(o.previsao_conclusao) : "a definir")}
      ${linha("Orçamento", o.valor_orcamento != null ? brl(o.valor_orcamento) : "")}
      ${linha("Seu pedido", esc(o.defeito || ""))}
      ${linha("Recado da P&amp;B", esc(o.observacao || ""))}
    </dl>
    ${o.laudo_pdf ? `<p><button class="btn btn-pri" type="button" data-baixar="${esc(o.laudo_pdf)}">Baixar laudo (PDF)</button></p>` : ""}
    ${hist?.length ? `<details class="pn-historico"><summary>Histórico (${hist.length})</summary><ol>${hist.map((h) => `<li><b>${ETAPAS[h.etapa]}</b> <small>${dataHoraBR(h.criado_em)}</small>${h.comentario ? `<br>${esc(h.comentario)}` : ""}</li>`).join("")}</ol></details>` : ""}
    <div class="dlg-acoes"><a class="btn btn-sec" target="_blank" rel="noopener" href="${waPara(EMPRESA.whatsapp, `Olá! Sou da ${minhaClinica?.nome_clinica || perfil.nome}. Quero falar sobre a OS ${o.numero} (${o.marca} ${o.modelo || ""}).`)}">Falar com a P&amp;B pelo WhatsApp</a></div>`;
  if (!dlg.open) dlg.showModal();
}

function iniciarMinhasOS() {
  const dlgVer = $("#dlgVerOS");
  iniciarDialogo(dlgVer);
  dlgVer.addEventListener("click", (e) => {
    if (e.target === dlgVer) return dlgVer.close();   // clique fora fecha
    const b = e.target.closest("[data-baixar]");
    if (b) baixarLaudo(b.dataset.baixar, b);
  });
  $("#listaMinhasOS").addEventListener("click", (e) => {
    const b = e.target.closest("[data-os]");
    if (b) verOS(minhasOrdens.find((o) => o.numero === +b.dataset.os));
  });

  // pedido de laudo
  const dlg = $("#dlgLaudo"), form = $("#formLaudo");
  iniciarDialogo(dlg);
  iniciarValidacao(form);
  TIPOS_LAUDO.forEach((t) => $("#ld-tipo").add(new Option(t)));
  $("#pedirLaudo").addEventListener("click", () => {
    if (!exigirCadastro()) return;
    form.reset();
    limparValidacao(form);
    $("#ld-data").min = hoje();
    dlg.showModal();
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validar(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const b = $("[type=submit]", form);
    ocupado(b, true, "Enviando…");
    const { data: numero, error } = await sb.rpc("solicitar_laudo", {
      p_marca: f.marca.trim(), p_modelo: f.modelo.trim(), p_serie: f.serie.trim(),
      p_tipo: f.tipo, p_data: f.data, p_obs: f.obs.trim(),
    });
    ocupado(b, false);
    if (error) return msg(form, traduzErro(error));
    dlg.close();
    avisar(`Pedido de laudo enviado: OS ${numero}.`);
    await carregarMinhasOS();
    const o = minhasOrdens.find((x) => x.numero === numero);
    if (o) verOS(o);
  });
}

/* ============ Meu cadastro (clínica) ============ */
async function carregarCadastro() {
  const form = $("#formCadastro");
  limparValidacao(form);
  await conferirCadastro();
  const c = minhaClinica || {};
  const v = (id, val) => { const el = $(id); if (el) el.value = val ?? ""; };
  v("#cd-nome", perfil.nome); v("#cd-login", eu.email);
  v("#cd-nome-clinica", c.nome_clinica); v("#cd-documento", c.documento ? formatarDocumento(c.documento) : "");
  v("#cd-email-clinica", c.email_clinica); v("#cd-celular", formatarTelefone(c.celular || perfil.telefone));
  v("#cd-tel-comercial", formatarTelefone(c.tel_comercial)); v("#cd-cep", c.cep ? formatarCEP(c.cep) : "");
  v("#cd-rua", c.rua); v("#cd-numero", c.numero); v("#cd-complemento", c.complemento);
  v("#cd-bairro", c.bairro); v("#cd-cidade", c.cidade); v("#cd-uf", c.uf);
  if (!cadastroOk) msg(form, "Preencha todos os campos para liberar anúncios e pedidos de laudo.");
  renderVerificacao();
}

function renderVerificacao() {
  const c = minhaClinica;
  const box = $("#verifWhats");
  box.hidden = !c;
  if (!c) return;
  const cel = formatarTelefone(c.celular);
  box.innerHTML = c.whatsapp_verificado
    ? `<h2>WhatsApp confirmado ✓</h2><p>O número <b>${esc(cel)}</b> foi confirmado pela P&amp;B.</p>`
    : `<h2>Confirme seu WhatsApp</h2>
       <p>Para sua segurança, confirme que o celular <b>${esc(cel || "informado")}</b> é seu: envie o código abaixo para a P&amp;B <b>a partir desse número</b>.</p>
       <p class="pn-codigo">${esc(c.codigo_whatsapp)}</p>
       <a class="btn btn-pri btn-cheio" target="_blank" rel="noopener" href="${waPara(EMPRESA.whatsapp, `Olá! Quero confirmar o WhatsApp da ${c.nome_clinica || "minha clínica"} no painel da ${EMPRESA.nome}. Código: ${c.codigo_whatsapp}`)}">Confirmar pelo WhatsApp</a>
       <p class="mini">A confirmação aparece aqui assim que a P&amp;B conferir a mensagem.</p>`;
}

function iniciarCadastro() {
  const form = $("#formCadastro");
  $("#cdClinica").innerHTML = camposClinica("cd", { comCelular: true });
  ligarCamposClinica($("#cdClinica"));
  iniciarValidacao(form);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#cd-documento")._conferir();
    if (!validar(form)) return;
    const dados = { ...dadosClinicaDoForm(form), celular: $("#cd-celular").value.trim() };
    const b = $("[type=submit]", form);
    ocupado(b, true, "Salvando…");
    try {
      const q = minhaClinica ? sb.from("clinicas").update(dados).eq("id", eu.id) : sb.from("clinicas").insert({ id: eu.id, ...dados });
      const { error } = await q;
      if (error) throw error;
      const nome = $("#cd-nome").value.trim();
      const { error: e2 } = await sb.from("perfis").update({ nome, telefone: dados.celular }).eq("id", eu.id);
      if (e2) throw e2;
      perfil.nome = nome; perfil.telefone = dados.celular;
      $("#quemNome").textContent = nome;
      await carregarCadastro();
      msg(form, cadastroOk ? "Cadastro salvo. Você já pode anunciar e pedir laudos." : "Cadastro salvo, mas ainda falta informação.", cadastroOk ? "ok" : "erro");
    } catch (err) {
      msg(form, traduzErro(err));
    } finally {
      ocupado(b, false);
    }
  });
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
      <span class="pn-status" data-s="${a.status}">${STATUS[a.status]}</span>${a.exemplo ? ` <span class="pn-tag">Exemplo</span>` : ""}
      <h3>${esc(a.marca)} ${esc(a.modelo)}</h3>
      <p>${a.condicao === "novo" ? "Novo" : "Usado"}${a.ano ? " · " + a.ano : ""} · <b>${a.preco ? brl(a.preco) : "Sem valor"}</b> <small>(no site: Sob consulta)</small></p>
      <p>${esc(a.cidade || "")}${aba === "anuncios" ? ` · ${a.origem === "loja" ? "Da loja" : "De clínica"}` : ""}</p>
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
const doStorage = (lista) => lista.filter((c) => !fotoDoSite(c));

function iniciarAnuncios() {
  const dlg = $("#dlgAnuncio"), form = $("#formAnuncio");
  iniciarDialogo(dlg);
  iniciarValidacao(form);
  dlg.addEventListener("close", () => { fotosForm.forEach((f) => f.url && URL.revokeObjectURL(f.url)); });
  $$("[data-novo-anuncio]").forEach((b) => b.addEventListener("click", () => { if (exigirCadastro()) abrirAnuncio(null); }));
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
      // 2) grava o anúncio (o valor é obrigatório, mas no site aparece "Sob consulta")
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
      const apagar = doStorage(fotosRemovidas);
      if (apagar.length) await sb.storage.from("anuncios").remove(apagar);
      dlg.close();
      avisar(ehAdmin() ? "Anúncio salvo." : "Anúncio enviado! Ele aparece na vitrine depois da aprovação da administração.");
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
    const apagar = doStorage(a.fotos || []);
    if (apagar.length) await sb.storage.from("anuncios").remove(apagar);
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
    v("#an-ano", a.ano); v("#an-preco", a.preco ? valorParaCampo(a.preco) : ""); v("#an-cidade", a.cidade);
    v("#an-esp", a.especialidades); v("#an-trans", a.transdutores); v("#an-desc", a.descricao);
    form.elements.quer_vistoria.checked = a.quer_vistoria;
    v("#an-origem", a.origem); v("#an-status", a.status); v("#an-motivo", a.motivo_recusa);
  } else {
    v("#an-origem", "loja"); v("#an-status", "aprovado");
    if (ehClinica() && minhaClinica?.cidade) v("#an-cidade", minhaClinica.cidade);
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
let usuarios = [], cadastros = {};
async function carregarUsuarios() {
  const tb = $("#listaUsuarios");
  tb.innerHTML = `<tr><td colspan="4">Carregando…</td></tr>`;
  const [{ data, error }, { data: cl }] = await Promise.all([
    sb.from("perfis").select("*").order("criado_em", { ascending: false }),
    sb.from("clinicas").select("*"),
  ]);
  if (error) { tb.innerHTML = `<tr><td colspan="4">${esc(traduzErro(error))}</td></tr>`; return; }
  usuarios = data || [];
  cadastros = Object.fromEntries((cl || []).map((c) => [c.id, c]));
  tb.innerHTML = usuarios.map((p) => {
    const c = cadastros[p.id];
    const tags = [];
    if (p.papel === "clinica" && p.quer_ser_tecnico) tags.push(`<span class="pn-tag pn-tag-novo">Pediu acesso de técnico</span>`);
    if (p.papel === "clinica" && !p.quer_ser_tecnico) {
      tags.push(cadastroCompleto(c) ? `<span class="pn-tag pn-tag-ok">Cadastro completo</span>` : `<span class="pn-tag">Cadastro incompleto</span>`);
      if (c?.whatsapp_verificado) tags.push(`<span class="pn-tag pn-tag-ok">WhatsApp ✓</span>`);
    }
    return `<tr>
    <td><b>${esc(c?.nome_clinica || p.nome || "—")}</b>${c?.nome_clinica && p.nome ? `<br><small>${esc(p.nome)}</small>` : ""}</td>
    <td>${esc(p.email || "")}<br><small>${esc(formatarTelefone(p.telefone))}</small></td>
    <td><small>Desde ${dataBR(p.criado_em)}</small><br>${tags.join(" ")}${c ? `<br><button type="button" class="pn-link-inline" data-ver="${p.id}">Ver cadastro</button>` : ""}</td>
    <td>${p.id === eu.id ? `<b>${PAPEIS[p.papel]}</b> <small>(você)</small>` :
      `<select data-papel="${p.id}" aria-label="Papel de ${esc(p.nome || p.email)}">${Object.entries(PAPEIS).map(([k, t]) => `<option value="${k}"${k === p.papel ? " selected" : ""}>${t}</option>`).join("")}</select>`}</td>
  </tr>`;
  }).join("");
}

function verCadastro(id) {
  const p = usuarios.find((x) => x.id === id), c = cadastros[id];
  if (!c) return;
  const doc = soDigitos(c.documento);
  const linha = (rot, val) => `<div><dt>${rot}</dt><dd>${val || "—"}</dd></div>`;
  $("#usuConteudo").innerHTML = `
    <header class="dlg-cab"><h2 id="usuTitulo">${esc(c.nome_clinica || p.nome || p.email)}</h2>
      <button class="fechar" type="button" data-fechar aria-label="Fechar">×</button></header>
    <p>${cadastroCompleto(c) ? `<span class="pn-tag pn-tag-ok">Cadastro completo</span>` : `<span class="pn-tag">Cadastro incompleto</span>`}</p>
    <dl class="pn-ficha">
      ${linha("Responsável", esc(p.nome))}
      ${linha(doc.length === 14 ? "CNPJ" : "CPF", doc ? esc(formatarDocumento(doc)) + (documentoValido(doc) ? "" : " (inválido)") : "")}
      ${linha("E-mail pessoal (login)", esc(p.email))}
      ${linha("E-mail da clínica", esc(c.email_clinica))}
      ${linha("Celular (WhatsApp)", esc(formatarTelefone(c.celular)))}
      ${linha("Telefone comercial", esc(formatarTelefone(c.tel_comercial)))}
      ${linha("Endereço", c.rua ? esc(`${c.rua}, ${c.numero}${c.complemento ? " — " + c.complemento : ""} · ${c.bairro} · ${c.cidade}/${c.uf} · CEP ${formatarCEP(c.cep)}`) : "")}
    </dl>
    <div class="pn-verif-adm">
      <p>Código de confirmação: <b class="pn-codigo">${esc(c.codigo_whatsapp)}</b></p>
      <p class="mini">Marque quando receber, do celular ${esc(formatarTelefone(c.celular))}, a mensagem com este código.</p>
      <label class="check"><input type="checkbox" data-verificar="${id}"${c.whatsapp_verificado ? " checked" : ""}> WhatsApp confirmado</label>
    </div>
    <div class="dlg-acoes">${c.celular ? `<a class="btn btn-sec" target="_blank" rel="noopener" href="${waPara(c.celular, `Olá, ${p.nome?.split(" ")[0] || ""}! Aqui é da ${EMPRESA.nome}.`)}">Chamar no WhatsApp</a>` : ""}</div>`;
  $("#dlgUsuario").showModal();
}

function iniciarUsuarios() {
  const dlg = $("#dlgUsuario");
  iniciarDialogo(dlg);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("change", async (e) => {
    const cb = e.target.closest("[data-verificar]");
    if (!cb) return;
    const { error } = await sb.from("clinicas").update({ whatsapp_verificado: cb.checked }).eq("id", cb.dataset.verificar);
    if (error) { cb.checked = !cb.checked; return alert(traduzErro(error)); }
    avisar(cb.checked ? "WhatsApp marcado como confirmado." : "Confirmação do WhatsApp removida.");
    await carregarUsuarios();
  });
  $("#listaUsuarios").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ver]");
    if (b) verCadastro(b.dataset.ver);
  });
  $("#listaUsuarios").addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-papel]");
    if (!sel) return;
    const mudanca = { papel: sel.value };
    if (sel.value !== "clinica") mudanca.quer_ser_tecnico = false;
    const { error } = await sb.from("perfis").update(mudanca).eq("id", sel.dataset.papel);
    if (error) { alert(traduzErro(error)); return carregarUsuarios(); }
    avisar(`Papel alterado para ${PAPEIS[sel.value]}.`);
    await carregarUsuarios();
  });
}

/* ============ Início ============ */
async function iniciar() {
  if (!SUPABASE.url || !SUPABASE.chave || !window.supabase) return mostrarTela("telaConfig");
  sb = window.supabase.createClient(SUPABASE.url, SUPABASE.chave);
  iniciarLogin();
  iniciarOS();
  iniciarPedidos();
  iniciarExcluir();
  iniciarMinhasOS();
  iniciarCadastro();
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
        eu = perfil = minhaClinica = null; sistemaPronto = false; cadastroOk = false;
        $("#avisoCadastro").hidden = true;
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
  else { mostrarFormLogin(formInicial()); mostrarTela("telaEntrar"); }
}
iniciar();
