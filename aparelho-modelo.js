/* =========================================================
   PÁGINA DE CADA APARELHO — modelo compartilhado
   Usado em dois lugares, para a página sair sempre igual:
   - no navegador (aparelho.js), que mostra os dados atualizados;
   - no gerador (scripts/gerar-aparelhos.js), que grava uma página
     pronta por aparelho em aparelhos/ para o Google e o WhatsApp lerem.
   ========================================================= */

export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const separar = (t) => (Array.isArray(t) ? t : String(t || "").split(",")).map((x) => String(x).trim()).filter(Boolean);

// "GE Logiq F8" → "ge-logiq-f8"
export const slugTexto = (t) => String(t).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
export const nomeArquivo = (a) => `${a.id}-${slugTexto(`${a.marca} ${a.modelo}`) || "aparelho"}.html`;
// endereço da página, relativo à raiz do site
export const caminhoAparelho = (a) => `aparelhos/${nomeArquivo(a)}`;

// fotos de exemplo ficam no próprio site (img/...); as enviadas pelo painel ficam no Storage
export const urlFoto = (caminho, supabaseUrl) => /^(https?:|img[/])/.test(caminho) ? caminho
  : `${supabaseUrl}/storage/v1/object/public/anuncios/${caminho.split("/").map(encodeURIComponent).join("/")}`;

// linha da vitrine (banco) ou exemplo de dados.js → formato único
export function normalizar(a, supabaseUrl) {
  const fotos = a.fotos?.length ? a.fotos.map((f) => urlFoto(f, supabaseUrl)) : a.foto ? [`img/${a.foto}`] : [];
  return {
    id: a.id, marca: a.marca, modelo: a.modelo, tipo: a.tipo, condicao: a.condicao, origem: a.origem,
    ano: a.ano, cidade: a.cidade || "", descricao: a.descricao || "", exemplo: !!a.exemplo,
    especialidades: separar(a.especialidades), transdutores: separar(a.transdutores),
    quer_vistoria: !!a.quer_vistoria, credito: a.credito || "", criado_em: a.criado_em || "",
    fotos,
  };
}

const condicaoTxt = (a) => (a.condicao === "novo" ? "Novo" : "Usado");
const tipoTxt = (a) => (a.tipo === "portatil" ? "Portátil" : "Fixo (carrinho)");
export const nomeCompleto = (a) => `${a.marca} ${a.modelo}`;
const referencia = (a) => `${nomeCompleto(a)}${a.ano ? ` (${a.ano})` : ""} — cód. ${a.id}`;
const linkWA = (empresa, msg) => `https://wa.me/${empresa.whatsapp}?text=${encodeURIComponent(msg)}`;

/* ---------- Textos para o Google e para a prévia do WhatsApp ---------- */
export function metaAparelho(a, site) {
  const titulo = `Ultrassom ${nomeCompleto(a)}${a.ano ? ` (${a.ano})` : ""} ${a.condicao === "novo" ? "novo" : "usado"} à venda — P&B Ultrassom`;
  const partes = [
    `${condicaoTxt(a)}, ${a.tipo === "portatil" ? "portátil" : "fixo"}${a.ano ? `, ano ${a.ano}` : ""}${a.cidade ? `, em ${a.cidade}` : ""}.`,
    a.especialidades.length ? `Indicado para ${a.especialidades.join(", ")}.` : "",
    a.transdutores.length ? `Transdutores: ${a.transdutores.join(", ")}.` : "",
    a.origem === "cliente" ? "Vistoria técnica P&B disponível." : "Revisado pela P&B Ultrassom, com nota fiscal e 90 dias de garantia.",
  ].filter(Boolean).join(" ");
  const descricao = partes.length > 158 ? `${partes.slice(0, 155).replace(/\s+\S*$/, "")}…` : partes;
  const url = `${site}${caminhoAparelho(a)}`;
  const imagens = a.fotos.map((f) => (/^https?:/.test(f) ? f : `${site}${f}`));
  const jsonld = [
    {
      "@context": "https://schema.org", "@type": "Product",
      name: `Ultrassom ${nomeCompleto(a)}`, model: a.modelo, sku: String(a.id),
      brand: { "@type": "Brand", name: a.marca }, category: "Aparelho de ultrassom",
      description: a.descricao || partes, url, ...(imagens.length ? { image: imagens } : {}),
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: site },
        { "@type": "ListItem", position: 2, name: "Aparelhos", item: `${site}#aparelhos` },
        { "@type": "ListItem", position: 3, name: nomeCompleto(a), item: url },
      ],
    },
  ];
  return { titulo, descricao, url, imagem: imagens[0] || `${site}img/logo.png`, jsonld };
}

/* ---------- Conteúdo da página ---------- */
const svgPadrao = `<svg viewBox="0 0 200 200" aria-hidden="true"><rect x="40" y="20" width="120" height="80" rx="8" fill="#1d2b3a"/><path d="M100 34 L72 86 A40 40 0 0 0 128 86 Z" fill="#2a3a48"/><rect x="50" y="110" width="100" height="40" rx="8" fill="#e7edf3" stroke="#b8c5d2"/><rect x="92" y="150" width="16" height="30" fill="#b8c5d2"/><rect x="60" y="178" width="80" height="10" rx="5" fill="#b8c5d2"/></svg>`;

export function fichaAparelho(a, empresa) {
  const nome = nomeCompleto(a);
  const ref = referencia(a);
  const cliente = a.origem === "cliente";
  const foto0 = a.fotos[0];
  const principal = foto0
    ? `<img id="apgFoto" src="${esc(foto0)}" alt="${esc(nome)}, foto 1 de ${a.fotos.length}" width="800" height="600" fetchpriority="high" decoding="async">`
    : svgPadrao;
  const galeria = a.fotos.length > 1
    ? `<div class="galeria" role="group" aria-label="Fotos do aparelho">${a.fotos.map((u, i) =>
        `<button type="button" data-foto="${esc(u)}" data-n="${i + 1}" aria-label="Ver foto ${i + 1}"${i === 0 ? ' aria-current="true"' : ""}><img src="${esc(u)}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>` : "";
  const tags = [
    `<span class="tag ${a.condicao === "novo" ? "tag-novo" : ""}">${condicaoTxt(a)}</span>`,
    cliente ? `<span class="tag tag-cli">Anúncio de clínica</span>` : `<span class="tag tag-pb">Vendido pela P&amp;B</span>`,
    `<span class="tag">${a.tipo === "portatil" ? "Portátil" : "Fixo"}</span>`,
  ].join("");
  const linha = (rot, val) => (val ? `<dt>${rot}</dt><dd>${val}</dd>` : "");
  const garantia = cliente
    ? (a.quer_vistoria ? "Vistoria técnica P&B já solicitada pelo anunciante" : "Vistoria técnica P&B disponível antes da compra")
    : (a.condicao === "novo" ? "Garantia de fábrica e nota fiscal" : "90 dias, com nota fiscal (revisado em bancada)");
  const confianca = cliente
    ? `<li>Anúncio feito por uma clínica e aprovado pela P&amp;B.</li>
       <li>Antes de fechar, nossa equipe pode fazer a <b>vistoria técnica</b> do aparelho.</li>
       <li>Depois da compra, fazemos instalação, manutenção e conserto de transdutores.</li>`
    : `<li>Aparelho <b>testado e revisado em nossa bancada</b>.</li>
       <li>Venda com <b>nota fiscal e ${a.condicao === "novo" ? "garantia de fábrica" : "90 dias de garantia"}</b>.</li>
       <li>Entrega, instalação e suporte técnico em todo o RS e SC.</li>`;

  return `
    <nav class="migalhas" aria-label="Você está em">
      <ol><li><a href="./">Início</a></li><li><a href="./#aparelhos">Aparelhos</a></li><li aria-current="page">${esc(nome)}</li></ol>
    </nav>
    ${a.exemplo ? `<p class="apg-aviso">Este é um <b>anúncio de exemplo</b>, só para mostrar como a vitrine funciona.</p>` : ""}
    <div class="apg-topo">
      <div class="apg-fotos">
        <div class="apg-foto${foto0 ? "" : " sem-foto"}">${principal}</div>
        ${galeria}
        ${a.credito ? `<p class="mini">Foto ilustrativa: ${esc(a.credito)}</p>` : ""}
      </div>
      <div class="apg-resumo">
        <p class="ap-marca">${[esc(a.marca), a.ano, a.cidade && esc(a.cidade)].filter(Boolean).join(" · ")}</p>
        <h1 id="apgTitulo">${esc(nome)}</h1>
        <div class="apg-tags">${tags}</div>
        ${a.especialidades.length ? `<p class="apg-esp">${a.especialidades.map(esc).join(" · ")}</p>` : ""}
        <p class="preco apg-preco">Sob consulta<small>Chame no WhatsApp para saber o valor e as condições de pagamento</small></p>
        <div class="apg-acoes">
          <a class="btn btn-pri btn-lg" data-tipo="compra de aparelho" data-item="${esc(nome)}" target="_blank" rel="noopener" href="${esc(linkWA(empresa, `Olá! Tenho interesse no ${ref}. Ainda está disponível? Qual o valor?`))}">Tenho interesse</a>
          ${cliente ? `<a class="btn btn-claro btn-lg" data-tipo="vistoria" data-item="${esc(nome)}" target="_blank" rel="noopener" href="${esc(linkWA(empresa, `Olá! Quero agendar uma vistoria técnica do ${ref} antes de comprar.`))}">Pedir vistoria técnica</a>` : ""}
          <button class="btn btn-sec" type="button" id="apgCompartilhar">Compartilhar</button>
        </div>
        <p class="mini" id="apgAviso" role="status" aria-live="polite"></p>
        <ul class="apg-confianca">${confianca}</ul>
      </div>
    </div>

    <div class="apg-detalhes">
      ${a.descricao ? `<section aria-labelledby="tDesc"><h2 id="tDesc">Sobre este aparelho</h2><p>${esc(a.descricao)}</p></section>` : ""}
      <section aria-labelledby="tFicha">
        <h2 id="tFicha">Ficha técnica</h2>
        <dl class="ficha">
          ${linha("Marca", esc(a.marca))}
          ${linha("Modelo", esc(a.modelo))}
          ${linha("Condição", condicaoTxt(a))}
          ${linha("Ano", a.ano)}
          ${linha("Tipo", tipoTxt(a))}
          ${linha("Especialidades", a.especialidades.map(esc).join(", "))}
          ${linha("Transdutores", a.transdutores.map(esc).join(", "))}
          ${linha("Cidade", a.cidade && esc(a.cidade))}
          ${linha("Garantia", garantia)}
          ${linha("Código", a.id)}
        </dl>
      </section>
    </div>`;
}

// cartão pequeno para "Veja também"
export function cartaoMini(a) {
  const foto = a.fotos[0];
  return `<li><a class="apg-mini" href="${esc(caminhoAparelho(a))}">
    <span class="apg-mini-img">${foto ? `<img src="${esc(foto)}" alt="" width="320" height="240" loading="lazy" decoding="async">` : svgPadrao}</span>
    <span class="ap-marca">${esc(a.marca)} · ${condicaoTxt(a)}</span>
    <b>${esc(a.modelo)}</b>
  </a></li>`;
}

export function indisponivel(empresa) {
  return `
    <nav class="migalhas" aria-label="Você está em">
      <ol><li><a href="./">Início</a></li><li><a href="./#aparelhos">Aparelhos</a></li></ol>
    </nav>
    <div class="apg-vazio">
      <h1 id="apgTitulo">Este aparelho não está mais na vitrine</h1>
      <p class="lead">Ele pode ter sido vendido ou o anúncio foi retirado. Temos outros aparelhos novos e usados, e também buscamos o modelo que você precisa.</p>
      <div class="apg-acoes">
        <a class="btn btn-pri btn-lg" href="./#aparelhos">Ver aparelhos disponíveis</a>
        <a class="btn btn-claro btn-lg" data-tipo="procura aparelho" target="_blank" rel="noopener" href="${esc(linkWA(empresa, "Olá! Procuro um aparelho de ultrassom. Podem me ajudar?"))}">Diga o que procura</a>
      </div>
    </div>`;
}
