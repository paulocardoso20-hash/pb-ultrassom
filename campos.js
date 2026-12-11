/* Rótulos flutuantes: o nome do campo fica dentro da caixa e sobe para a borda
   quando o campo recebe foco, tem valor ou está "Carregando…".
   Vale para todo .campo cujo primeiro filho é o <label for> do controle.
   Também cuida de campos criados depois (painel), via MutationObserver.      */
(() => {
  const CONTROLE = "input:not([type=radio],[type=checkbox],[type=file],[type=hidden]), select, textarea";

  function preparar(raiz = document) {
    raiz.querySelectorAll?.(".campo:not(.flut)").forEach((campo) => {
      const rot = campo.firstElementChild;
      if (!rot || rot.tagName !== "LABEL" || !rot.htmlFor) return;
      const ctrl = document.getElementById(rot.htmlFor);
      if (!ctrl || !campo.contains(ctrl) || !ctrl.matches(CONTROLE)) return;
      // :placeholder-shown só funciona se houver placeholder; um espaço basta
      if (ctrl.tagName !== "SELECT" && !ctrl.getAttribute("placeholder")) ctrl.setAttribute("placeholder", " ");
      campo.classList.add("flut");
    });
  }

  /* Liga/desliga o estado "Carregando…" (ex.: enquanto busca o CEP) */
  function carregando(lista, ligado) {
    lista.filter(Boolean).forEach((el) => {
      const campo = el.closest(".campo");
      if (ligado) {
        if (el.tagName === "SELECT") {
          const vazia = [...el.options].find((o) => o.value === "");
          if (vazia) { vazia.dataset.txt ??= vazia.textContent; vazia.textContent = "Carregando…"; }
        } else {
          el.dataset.ph ??= el.getAttribute("placeholder") || " ";
          el.setAttribute("placeholder", "Carregando…");
        }
        el.value = "";
        el.setAttribute("aria-busy", "true");
        campo?.classList.add("carregando");
      } else {
        if (el.tagName === "SELECT") {
          const vazia = [...el.options].find((o) => o.dataset.txt !== undefined);
          if (vazia) { vazia.textContent = vazia.dataset.txt; delete vazia.dataset.txt; }
        } else if (el.dataset.ph !== undefined) {
          el.setAttribute("placeholder", el.dataset.ph); delete el.dataset.ph;
        }
        el.removeAttribute("aria-busy");
        campo?.classList.remove("carregando");
      }
    });
  }

  window.Campos = { preparar, carregando };

  const iniciar = () => {
    preparar();
    let agendado = false;
    new MutationObserver(() => {
      if (agendado) return;
      agendado = true;
      queueMicrotask(() => { agendado = false; preparar(); });
    }).observe(document.body, { childList: true, subtree: true });
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", iniciar) : iniciar();
})();
