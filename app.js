(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;


  /* ── Abertura: o vídeo toca sozinho, em vai e volta contínuo ─────────── */
  // Se o navegador bloquear o vídeo (iPhone em pouca energia, economia de dados), toca os quadros num <canvas>.
  const cine = document.querySelector(".cine");
  const video = cine && cine.querySelector(".cine-video");
  if (cine && video) {
    const canvas = cine.querySelector(".cine-canvas");
    const botao = cine.querySelector(".cine-pausa");
    const mostrarTexto = () => cine.classList.add("pronto");
    let pausadoPeloUsuario = false, planoB = null;

    video.muted = true; video.defaultMuted = true; video.setAttribute("muted", ""); video.loop = true;
    video.poster = celular ? video.dataset.posterCelular : video.dataset.posterDesktop;
    video.src = celular ? video.dataset.celular : video.dataset.desktop;

    const marcar = () => {
      const parado = planoB ? planoB.parado : video.paused;
      cine.classList.toggle("video-parado", parado);
      if (botao) botao.setAttribute("aria-label", parado ? "Tocar vídeo" : "Pausar vídeo");
    };

    // Plano B: quadros em vai e volta, ~12 por segundo
    const iniciarPlanoB = () => {
      if (planoB || !canvas || !S.quadros) return;
      const Q = S.quadros, total = Q.total, padrao = celular ? Q.celular : Q.desktop;
      const imgs = [];
      for (let k = 0; k < total; k++) { const im = new Image(); im.decoding = "async"; im.src = padrao.replace("{n}", String(k + 1).padStart(3, "0")); imgs.push(im); }
      const ctx = canvas.getContext("2d");
      const ajustar = () => { const d = Math.min(devicePixelRatio || 1, 2); canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d; };
      ajustar(); addEventListener("resize", ajustar);
      planoB = { parado: false };
      let i = 0, dir = 1, ultimo = 0;
      const passo = (t) => {
        requestAnimationFrame(passo);
        if (planoB.parado || t - ultimo < 80) return;
        const im = imgs[i];
        if (!im.complete || !im.naturalWidth) return; // espera o quadro carregar
        ultimo = t;
        const cw = canvas.width, ch = canvas.height, e = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
        const w = im.naturalWidth * e, h = im.naturalHeight * e;
        ctx.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
        cine.classList.add("plano-b");
        i += dir; if (i >= total - 1 || i <= 0) dir = -dir;
      };
      requestAnimationFrame(passo);
      mostrarTexto(); marcar();
    };

    const tocar = () => {
      if (pausadoPeloUsuario || planoB) return;
      video.playbackRate = 0.85;
      const t = video.play();
      if (t) t.catch(() => { if (!pausadoPeloUsuario) iniciarPlanoB(); });
    };

    video.addEventListener("playing", () => { marcar(); setTimeout(mostrarTexto, 1400); });
    video.addEventListener("pause", marcar);
    video.addEventListener("loadeddata", tocar, { once: true });
    video.addEventListener("error", iniciarPlanoB);
    tocar();
    // Garantia: se em 4s o vídeo não andou, entra o plano B
    setTimeout(() => { mostrarTexto(); if (video.paused && !pausadoPeloUsuario) iniciarPlanoB(); }, 4000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !planoB && video.paused) tocar(); });

    if (botao) botao.addEventListener("click", () => {
      if (planoB) { planoB.parado = !planoB.parado; }
      else if (video.paused) { pausadoPeloUsuario = false; tocar(); }
      else { pausadoPeloUsuario = true; video.pause(); }
      marcar();
    });
  }

  /* ── Parallax leve nas artes ──────────────────────────────────────────── */
  const artes = reduzir ? [] : [...document.querySelectorAll(".arte")];
  if (artes.length) {
    const mover = () => {
      for (const a of artes) {
        const r = a.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        a.style.transform = `translate3d(0, ${(c * -60).toFixed(1)}px, 0) scale(1.08)`;
      }
    };
    addEventListener("scroll", () => requestAnimationFrame(mover), { passive: true });
    mover();
  }

  /* ── Topo, revelar e ano ──────────────────────────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  let formNaTela = false; // o botão flutuante se recolhe para não cobrir o "Enviar"
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  const formEl = document.querySelector(".form");
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── WhatsApp ─────────────────────────────────────────────────────────── */
  if (whats && S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const link = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    document.querySelectorAll(".js-whats").forEach((el) => (el.href = link));
  }

  /* ── Formulário → e-mail ──────────────────────────────────────────────── */
  const form = document.querySelector(".form");
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return; // robô
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados.", "falha");

      if (!S.contato.web3formsChave && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(S.contato.email || ""))
        return avisar("Por enquanto, chame a Malu direto no WhatsApp pelo botão verde.", "falha");
      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      const assunto = S.contato.assunto || `Novo contato pelo site ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Recebemos seu contato. Em breve falamos com você.", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar("Não foi possível enviar agora. Chame a gente no WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
