(() => {
  const header = document.querySelector("[data-header]");
  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-nav]");
  const year = document.querySelector("[data-year]");
  const toast = document.getElementById("toast");
  const toastMessage = document.getElementById("toast-message");
  const copyBtn = document.getElementById("copy-address-btn");
  const quoteForm = document.getElementById("quote-form");
  const categoriaSelect = document.getElementById("aluno-categoria");
  const nomeInput = document.getElementById("aluno-nome");
  const address =
    "Av. Prof. Manoel Martins, 120 - Centro, Conselheiro Lafaiete - MG, 36400-000";

  if (year) year.textContent = String(new Date().getFullYear());

  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-solid", window.scrollY > 20);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  if (toggle && nav) {
    const closeNav = () => {
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    };

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeNav);
    });
  }

  let toastTimer;
  const showToast = (message) => {
    if (!toast || !toastMessage) return;
    toastMessage.textContent = message;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
      setTimeout(() => {
        toast.hidden = true;
      }, 300);
    }, 3200);
  };

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(address);
        } else {
          const area = document.createElement("textarea");
          area.value = address;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          document.body.removeChild(area);
        }
        showToast("Endereço copiado para a área de transferência.");
      } catch (err) {
        showToast("Não foi possível copiar automaticamente.");
      }
    });
  }

  document.querySelectorAll("[data-select-service]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.getAttribute("data-select-service");
      if (categoriaSelect && value) categoriaSelect.value = value;
      const target = document.getElementById("orcamento");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => {
          if (nomeInput) nomeInput.focus();
        }, 450);
      }
    });
  });

  if (quoteForm) {
    quoteForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const nome = (nomeInput && nomeInput.value.trim()) || "";
      const categoria = (categoriaSelect && categoriaSelect.value) || "";
      const turnoEl = document.getElementById("aluno-turno");
      const turno = (turnoEl && turnoEl.value) || "";

      if (!nome) {
        showToast("Por favor, informe seu nome completo.");
        if (nomeInput) nomeInput.focus();
        return;
      }

      const mensagem =
        "Olá, equipe do *CFC Santos*! Gostaria de solicitar um orçamento:\n\n" +
        "• *Nome:* " + nome + "\n" +
        "• *Categoria/Serviço:* " + categoria + "\n" +
        "• *Turno preferido:* " + turno + "\n\n" +
        "Aguardo o retorno com os valores e condições.";

      window.open(
        "https://wa.me/553137631888?text=" + encodeURIComponent(mensagem),
        "_blank",
        "noopener,noreferrer"
      );
    });
  }

  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }
})();
