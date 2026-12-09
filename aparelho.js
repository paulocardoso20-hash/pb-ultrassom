/* Página de um aparelho (aparelho.html?id=12 ou aparelhos/12-marca-modelo.html).
   A página gerada já chega pronta; aqui os dados são conferidos no banco,
   para mostrar a versão atual ou avisar que o aparelho saiu da vitrine. */
import { normalizar, fichaAparelho, cartaoMini, indisponivel, metaAparelho, nomeCompleto } from "./aparelho-modelo.js";

const $ = (s) => document.querySelector(s);
const main = $("#conteudo");
const id = main.dataset.id || new URLSearchParams(location.search).get("id") || "";
const temBanco = !!(SUPABASE.url && SUPABASE.chave);
const site = EMPRESA.site || location.href.replace(/[^/]*([?#].*)?$/, "");

async function api(caminho) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/${caminho}`, { headers: { apikey: SUPABASE.chave } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function buscar() {
  if (!/^\d+$/.test(id)) return { aparelho: null, outros: [] };
  if (!temBanco) {
    const todos = APARELHOS.map((a) => normalizar(a));
    return { aparelho: todos.find((a) => String(a.id) === id) || null, outros: todos.filter((a) => String(a.id) !== id) };
  }
  const [um, varios] = await Promise.all([
    api(`vitrine?select=*&id=eq.${id}`),
    api(`vitrine?select=*&id=neq.${id}&order=origem.asc,criado_em.desc&limit=12`),
  ]);
  const norm = (a) => normalizar(a, SUPABASE.url);
  return { aparelho: um[0] ? norm(um[0]) : null, outros: varios.map(norm) };
}

// mesmo tipo e marca primeiro, depois os mais recentes
function parecidos(a, outros) {
  const pontos = (x) => (a && x.tipo === a.tipo ? 2 : 0) + (a && x.marca === a.marca ? 1 : 0);
  return [...outros].sort((x, y) => pontos(y) - pontos(x)).slice(0, 4);
}

function atualizarCabecalho(a) {
  const m = metaAparelho(a, site);
  document.title = m.titulo;
  $('meta[name="description"]')?.setAttribute("content", m.descricao);
}

function contar(a) {
  if (!EMPRESA.goatcounter || !location.hostname.endsWith("github.io")) return;
  window.goatcounter = { no_onload: true };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = `https://${EMPRESA.goatcounter}.goatcounter.com/count`;
  s.onload = () => {
    const gc = window.goatcounter;
    gc.count?.({ path: `/aparelho/${id}`, title: a ? nomeCompleto(a) : "Aparelho indisponível" });
    if (a) gc.count?.({ path: `interesse: ${nomeCompleto(a)}`, title: "Mostrou interesse", event: true });
    document.addEventListener("click", (e) => {
      const l = e.target.closest('a[href^="https://wa.me"]');
      if (l) gc.count?.({ path: `whatsapp: ${[l.dataset.tipo || "whatsapp", l.dataset.item].filter(Boolean).join(" – ")}`, title: "Chamou no WhatsApp", event: true });
    });
  };
  document.head.append(s);
}

function ligarGaleria() {
  $("#ficha").addEventListener("click", (e) => {
    const b = e.target.closest("[data-foto]");
    if (!b) return;
    const img = $("#apgFoto");
    img.src = b.dataset.foto;
    img.alt = img.alt.replace(/foto \d+/, `foto ${b.dataset.n}`);
    document.querySelectorAll("[data-foto]").forEach((x) => x.toggleAttribute("aria-current", x === b));
  });
}

function ligarCompartilhar(a) {
  const btn = $("#apgCompartilhar");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    const url = metaAparelho(a, site).url;
    const dados = { title: `Ultrassom ${nomeCompleto(a)}`, text: `Veja este ultrassom ${nomeCompleto(a)} na P&B Ultrassom:`, url };
    const aviso = $("#apgAviso");
    try {
      if (navigator.share && (!navigator.canShare || navigator.canShare(dados))) {
        await navigator.share(dados);
      } else {
        await navigator.clipboard.writeText(url);
        aviso.textContent = "Link copiado! Agora é só colar no WhatsApp ou no e-mail.";
      }
    } catch (err) {
      if (err?.name !== "AbortError") aviso.textContent = `Copie o link: ${url}`;
    }
  });
}

async function iniciar() {
  let aparelho = null, outros = [];
  try {
    ({ aparelho, outros } = await buscar());
  } catch {
    // sem conexão com o banco: a página gerada continua valendo; a página dinâmica avisa
    if (!main.dataset.id) $("#ficha").innerHTML = `<p class="apg-carregando">Não foi possível carregar este aparelho agora. <a href="./#aparelhos">Ver a vitrine</a></p>`;
    ligarGaleria();
    return;
  }
  if (aparelho) {
    // só redesenha se o anúncio mudou desde que a página foi gerada (evita a foto "piscar")
    const novo = document.createElement("template");
    novo.innerHTML = fichaAparelho(aparelho, EMPRESA);
    if (novo.innerHTML !== $("#ficha").innerHTML) $("#ficha").replaceChildren(novo.content);
    atualizarCabecalho(aparelho);
    ligarCompartilhar(aparelho);
  } else {
    $("#ficha").innerHTML = indisponivel(EMPRESA);
    document.title = "Aparelho indisponível — P&B Ultrassom";
    let robots = $('meta[name="robots"]');
    if (!robots) document.head.append(robots = Object.assign(document.createElement("meta"), { name: "robots" }));
    robots.content = "noindex";
  }
  const sugestoes = parecidos(aparelho, outros);
  $("#apgOutros").innerHTML = sugestoes.map(cartaoMini).join("");
  $(".apg-outros").hidden = !sugestoes.length;
  ligarGaleria();
  contar(aparelho);
}

iniciar();
