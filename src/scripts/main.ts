/**
 * theme-vcard-portfolio v2.2 — Darkroom Harmonic UI & Spring Motion Runtime
 */

const MODE_KEY = "zyyo-halo-mode";

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function safeSet(key: string, val: string): void {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function initNavbarScroll(): void {
  const nav = document.querySelector<HTMLElement>("[data-navbar]");
  if (!nav) return;
  const sync = (): void => {
    nav.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  window.addEventListener("scroll", sync, { passive: true });
  sync();
}

function initThemeControls(): void {
  const root = document.documentElement;
  const modeBtns = document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]");

  const syncModeUI = (mode: string): void => {
    const isDark = mode === "dark";
    modeBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(!isDark));
    });
  };

  syncModeUI(root.getAttribute("data-theme") || "dark");

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const active = root.getAttribute("data-theme") === "light" ? "light" : "dark";
      const next = active === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      safeSet(MODE_KEY, next);
      syncModeUI(next);
    });
  });
}

function initGreetingAndClock(): void {
  const greetingEls = document.querySelectorAll<HTMLElement>("[data-greeting-text]");
  const clockEls = document.querySelectorAll<HTMLElement>("[data-live-clock]");

  const update = (): void => {
    const now = new Date();
    const h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    if (greetingEls.length > 0) {
      let msg = "欢迎来到我的个人主页";
      if (h >= 5 && h < 12) msg = "早上好，保持专注与创造";
      else if (h >= 12 && h < 18) msg = "下午好，探索产品与工程细节";
      else if (h >= 18 && h < 23) msg = "晚上好，欢迎浏览作品与导航";
      else msg = "夜深了，注意休息";
      greetingEls.forEach((el) => {
        el.textContent = msg;
      });
    }
    clockEls.forEach((el) => {
      el.textContent = `${String(h).padStart(2, "0")}:${m}`;
      el.hidden = false;
    });
  };

  update();
  window.setInterval(update, 30000);
}

function initSiteCategoryTabs(): void {
  const tabsWrap = document.querySelector<HTMLElement>("[data-site-cat-tabs]");
  const grid = document.querySelector<HTMLElement>("[data-sites-grid]");
  const indicator = tabsWrap?.querySelector<HTMLElement>("[data-tab-indicator]");
  if (!tabsWrap || !grid) {
    return;
  }

  const tabs = Array.from(tabsWrap.querySelectorAll<HTMLButtonElement>("[data-site-cat]"));
  const cards = Array.from(grid.querySelectorAll<HTMLElement>("[data-site-card]"));
  if (tabs.length < 2 || cards.length === 0) {
    return;
  }

  const moveIndicator = (activeTab: HTMLButtonElement): void => {
    if (!indicator) return;
    const wrapRect = tabsWrap.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    const x = tabRect.left - wrapRect.left + tabsWrap.scrollLeft;
    indicator.style.width = `${tabRect.width}px`;
    indicator.style.transform = `translateX(${x}px)`;
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const targetCat = tab.getAttribute("data-site-cat") || "__all__";
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      moveIndicator(tab);

      cards.forEach((card) => {
        const cat = card.getAttribute("data-site-category") || "";
        card.hidden = targetCat !== "__all__" && cat !== targetCat;
      });
    });
  });

  tabsWrap.hidden = false;
  requestAnimationFrame(() => moveIndicator(tabs[0]));
  window.addEventListener("resize", () => {
    const active = tabs.find((t) => t.getAttribute("aria-selected") === "true");
    if (active) moveIndicator(active);
  });
}

function initProjectStackFilter(): void {
  const filterContainer = document.querySelector<HTMLElement>("[data-stack-filter]");
  const buttonList = document.querySelector<HTMLElement>("[data-stack-filter-list]");
  const emptyNotice = document.querySelector<HTMLElement>("[data-stack-filter-empty]");
  const grid = document.querySelector<HTMLElement>("[data-project-grid]");

  if (!filterContainer || !buttonList || !grid) {
    return;
  }

  const cards = Array.from(grid.querySelectorAll<HTMLElement>("[data-project-card]"));
  if (cards.length < 2) {
    return;
  }

  const tagCounts = new Map<string, number>();
  const cardTagsMap = new WeakMap<HTMLElement, Set<string>>();

  cards.forEach((card) => {
    const raw = card.getAttribute("data-project-stack") || "";
    const tags = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const set = new Set<string>(tags);
    cardTagsMap.set(card, set);
    set.forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1));
  });

  if (tagCounts.size < 2) {
    return;
  }

  const buttons: HTMLButtonElement[] = [];
  const apply = (val: string): void => {
    let visible = 0;
    cards.forEach((c) => {
      const set = cardTagsMap.get(c);
      const match = val === "__all__" || (set !== undefined && set.has(val));
      c.hidden = !match;
      if (match) visible += 1;
    });
    buttons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filterValue === val))
    );
    if (emptyNotice) emptyNotice.hidden = visible > 0;
  };

  const makeBtn = (label: string, val: string, active: boolean): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "filter-chip";
    b.dataset.filterValue = val;
    b.setAttribute("aria-pressed", String(active));
    b.textContent = label;
    b.addEventListener("click", () => apply(val));
    return b;
  };

  buttons.push(makeBtn(`全部 (${cards.length})`, "__all__", true));
  Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
    .forEach(([tag, count]) => buttons.push(makeBtn(`${tag} (${count})`, tag, false)));

  buttons.forEach((b) => buttonList.appendChild(b));
  filterContainer.hidden = false;
}

function appendInlineFormatted(parent: HTMLElement, text: string): void {
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > last) {
      parent.appendChild(document.createTextNode(text.slice(last, m.index)));
    }
    const raw = m[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = raw.slice(2, -2);
      parent.appendChild(strong);
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      const code = document.createElement("code");
      code.textContent = raw.slice(1, -1);
      parent.appendChild(code);
    }
    last = m.index + raw.length;
  }
  if (last < text.length) {
    parent.appendChild(document.createTextNode(text.slice(last)));
  }
}

function renderRichTextInto(container: HTMLElement, rawText: string): void {
  container.replaceChildren();
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  let listEl: HTMLUListElement | null = null;
  let paraLines: string[] = [];
  let inCodeFence = false;
  let codeLines: string[] = [];

  const flushPara = (): void => {
    if (paraLines.length === 0) return;
    const p = document.createElement("p");
    paraLines.forEach((line, i) => {
      if (i > 0) p.appendChild(document.createElement("br"));
      appendInlineFormatted(p, line);
    });
    container.appendChild(p);
    paraLines = [];
  };

  const flushList = (): void => {
    if (!listEl) return;
    container.appendChild(listEl);
    listEl = null;
  };

  const flushCode = (): void => {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = codeLines.join("\n");
    pre.appendChild(code);
    container.appendChild(pre);
    codeLines = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```")) {
      flushPara();
      flushList();
      if (inCodeFence) {
        flushCode();
        inCodeFence = false;
      } else {
        inCodeFence = true;
      }
      continue;
    }
    if (inCodeFence) {
      codeLines.push(rawLine);
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const listMatch = trimmed.match(/^[-*]\s+(.+)$/);
    const quoteMatch = trimmed.match(/^>\s*(.+)$/);

    if (!trimmed) {
      flushPara();
      flushList();
    } else if (/^[-*_]{3,}$/.test(trimmed)) {
      flushPara();
      flushList();
      container.appendChild(document.createElement("hr"));
    } else if (quoteMatch) {
      flushPara();
      flushList();
      const bq = document.createElement("blockquote");
      appendInlineFormatted(bq, quoteMatch[1]);
      container.appendChild(bq);
    } else if (headingMatch) {
      flushPara();
      flushList();
      const level = Math.min(headingMatch[1].length + 2, 5);
      const h = document.createElement(`h${level}`);
      appendInlineFormatted(h, headingMatch[2]);
      container.appendChild(h);
    } else if (listMatch) {
      flushPara();
      if (!listEl) listEl = document.createElement("ul");
      const li = document.createElement("li");
      appendInlineFormatted(li, listMatch[1]);
      listEl.appendChild(li);
    } else {
      flushList();
      paraLines.push(rawLine);
    }
  }
  if (inCodeFence) flushCode();
  flushPara();
  flushList();
}

function initProjectDetailModal(): void {
  const triggers = document.querySelectorAll<HTMLElement>("[data-project-modal-trigger]");
  if (triggers.length === 0 || typeof HTMLDialogElement === "undefined") {
    return;
  }

  let modal: HTMLDialogElement | null = null;
  let badgesBox: HTMLElement | null = null;
  let titleEl: HTMLElement | null = null;
  let metaEl: HTMLElement | null = null;
  let coverWrap: HTMLElement | null = null;
  let coverImg: HTMLImageElement | null = null;
  let summaryEl: HTMLElement | null = null;
  let descEl: HTMLElement | null = null;
  let blocksHost: HTMLElement | null = null;
  let stackList: HTMLElement | null = null;
  let footerEl: HTMLElement | null = null;
  let activeOrigin: { dx: number; dy: number } | null = null;
  let isClosing = false;

  const updateQuerySlug = (slug: string | null): void => {
    try {
      const url = new URL(window.location.href);
      if (slug) {
        url.searchParams.set("project", slug);
      } else {
        url.searchParams.delete("project");
      }
      window.history.replaceState(null, "", url.toString());
    } catch {
      // Ignore history restrictions
    }
  };

  const createLink = (
    href: string,
    label: string,
    primary: boolean,
    isDownload = false
  ): HTMLAnchorElement => {
    const a = document.createElement("a");
    a.className = primary ? "btn btn--primary btn--sm" : "btn btn--secondary btn--sm";
    a.href = href;
    if (isDownload) {
      a.setAttribute("download", "");
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("width", "14");
      svg.setAttribute("height", "14");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      const p1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p1.setAttribute("d", "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4");
      const pl = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      pl.setAttribute("points", "7 10 12 15 17 10");
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ln.setAttribute("x1", "12");
      ln.setAttribute("x2", "12");
      ln.setAttribute("y1", "15");
      ln.setAttribute("y2", "3");
      svg.append(p1, pl, ln);
      const span = document.createElement("span");
      span.textContent = label;
      a.append(svg, span);
    } else {
      a.textContent = label;
    }
    if (href.startsWith("http://") || href.startsWith("https://")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    return a;
  };

  const closeModalSmoothly = (): void => {
    if (!modal || !modal.open || isClosing) return;
    updateQuerySlug(null);
    if (prefersReducedMotion() || typeof modal.animate !== "function") {
      modal.close();
      return;
    }
    isClosing = true;
    const dx = activeOrigin?.dx ?? 0;
    const dy = activeOrigin?.dy ?? 12;
    const anim = modal.animate(
      [
        { opacity: 1, transform: "translate(0, 0) scale(1)" },
        {
          opacity: 0,
          transform: `translate(${dx * 0.14}px, ${dy * 0.14}px) scale(0.95)`,
        },
      ],
      {
        duration: 210,
        easing: "cubic-bezier(0.55, 0, 1, 0.45)",
        fill: "forwards",
      }
    );
    anim.onfinish = () => {
      anim.cancel();
      isClosing = false;
      modal?.close();
    };
  };

  const ensureModal = (): HTMLDialogElement => {
    if (modal) return modal;
    modal = document.createElement("dialog");
    modal.className = "project-modal";
    modal.setAttribute("aria-labelledby", "project-modal-title");

    const shell = document.createElement("div");
    shell.className = "project-modal__shell";

    const header = document.createElement("div");
    header.className = "project-modal__header";

    const headInfo = document.createElement("div");
    badgesBox = document.createElement("div");
    badgesBox.className = "project-card__badges";
    titleEl = document.createElement("h2");
    titleEl.id = "project-modal-title";
    titleEl.className = "project-modal__title";
    metaEl = document.createElement("p");
    metaEl.className = "project-modal__meta";
    headInfo.append(badgesBox, titleEl, metaEl);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "project-modal__close";
    closeBtn.setAttribute("aria-label", "关闭项目详情");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", closeModalSmoothly);
    header.append(headInfo, closeBtn);

    const body = document.createElement("div");
    body.className = "project-modal__body";
    coverWrap = document.createElement("figure");
    coverWrap.className = "project-modal__cover";
    coverImg = document.createElement("img");
    coverImg.alt = "";
    coverWrap.appendChild(coverImg);
    summaryEl = document.createElement("p");
    summaryEl.className = "project-modal__summary";
    descEl = document.createElement("div");
    descEl.className = "project-modal__desc prose";
    blocksHost = document.createElement("div");
    blocksHost.className = "project-modal__blocks";
    stackList = document.createElement("ul");
    stackList.className = "tech-chip-list";
    body.append(coverWrap, summaryEl, descEl, blocksHost, stackList);

    footerEl = document.createElement("div");
    footerEl.className = "project-modal__footer";

    shell.append(header, body, footerEl);
    modal.appendChild(shell);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModalSmoothly();
    });
    modal.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeModalSmoothly();
    });
    document.body.appendChild(modal);
    return modal;
  };

  const openCardModal = (card: HTMLElement, syncUrl = true): void => {
    const dlg = ensureModal();
    const attr = (k: string): string => (card.getAttribute(k) || "").trim();

    const slug = attr("data-project-slug");
    const pageUrl = attr("data-project-page-url");
    const title = attr("data-project-title");
    const type = attr("data-project-type");
    const ownership = attr("data-project-ownership");
    const status = attr("data-project-status");
    const version = attr("data-project-version");
    const role = attr("data-project-role");
    const period = attr("data-project-period");
    const cover = attr("data-project-cover");
    const summary = attr("data-project-summary");
    const desc = attr("data-project-description");
    const stack = attr("data-project-stack");
    const demo = attr("data-project-demo");
    const repo = attr("data-project-repo");
    const docs = attr("data-project-docs");
    const download = attr("data-project-download");

    if (titleEl) titleEl.textContent = title;
    if (badgesBox) {
      badgesBox.replaceChildren();
      if (type) {
        const s = document.createElement("span");
        s.className = "badge badge--type";
        s.textContent = type;
        badgesBox.appendChild(s);
      }
      if (ownership) {
        const s = document.createElement("span");
        s.className = `badge badge--ownership ${ownership === "原创项目" ? "badge--ownership-original" : "badge--ownership-fork"}`;
        s.textContent = ownership;
        badgesBox.appendChild(s);
      }
      if (status) {
        const s = document.createElement("span");
        const statusModifier =
          status === "已发布"
            ? "badge--status-released"
            : status === "维护中"
              ? "badge--status-active"
              : status === "开发中"
                ? "badge--status-wip"
                : "badge--status-archived";
        s.className = `badge badge--status ${statusModifier}`;
        const dot = document.createElement("span");
        dot.className = "badge__dot";
        dot.setAttribute("aria-hidden", "true");
        const txt = document.createElement("span");
        txt.textContent = status;
        s.append(dot, txt);
        badgesBox.appendChild(s);
      }
      if (version) {
        const s = document.createElement("span");
        s.className = "badge badge--version";
        s.textContent = version;
        badgesBox.appendChild(s);
      }
      badgesBox.hidden = badgesBox.childElementCount === 0;
    }
    if (metaEl) {
      const parts = [role, period].filter(Boolean);
      metaEl.textContent = parts.join(" · ");
      metaEl.hidden = parts.length === 0;
    }
    if (coverWrap && coverImg) {
      coverWrap.hidden = !cover;
      if (cover) {
        coverImg.src = cover;
        coverImg.alt = `${title} 预览图`;
      }
    }
    if (summaryEl) {
      summaryEl.textContent = summary;
      summaryEl.hidden = !summary;
    }
    if (descEl) {
      if (desc) {
        renderRichTextInto(descEl, desc);
      } else {
        descEl.replaceChildren();
      }
      descEl.hidden = !desc;
    }
    if (blocksHost) {
      blocksHost.replaceChildren();
      const tpl = card.querySelector<HTMLTemplateElement>("template[data-project-blocks]");
      if (tpl) {
        const frag = tpl.content.cloneNode(true) as DocumentFragment;
        frag.querySelectorAll<HTMLElement>(".modal-block__text").forEach((el) => {
          const text = (el.textContent || "").trim();
          if (text) renderRichTextInto(el, text);
        });
        blocksHost.appendChild(frag);
      }
      blocksHost.hidden = blocksHost.childElementCount === 0;
    }
    if (stackList) {
      stackList.replaceChildren();
      stack
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((tech) => {
          const li = document.createElement("li");
          li.className = "tech-chip";
          li.textContent = tech;
          stackList?.appendChild(li);
        });
      stackList.hidden = stackList.childElementCount === 0;
    }
    if (footerEl) {
      footerEl.replaceChildren();
      if (download) footerEl.appendChild(createLink(download, "立即下载", true, true));
      if (demo) footerEl.appendChild(createLink(demo, "在线演示", !download));
      if (repo) footerEl.appendChild(createLink(repo, "源码仓库", false));
      if (docs) footerEl.appendChild(createLink(docs, "项目文档", false));
      if (pageUrl) footerEl.appendChild(createLink(pageUrl, "独立二级页 ↗", false));
      footerEl.hidden = footerEl.childElementCount === 0;
    }

    const rect = card.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - window.innerWidth / 2;
    const dy = rect.top + rect.height / 2 - window.innerHeight / 2;
    activeOrigin = { dx, dy };

    if (syncUrl && slug) {
      updateQuerySlug(slug);
    }

    if (!dlg.open) {
      dlg.showModal();
    }

    if (!prefersReducedMotion() && typeof dlg.animate === "function") {
      dlg.animate(
        [
          {
            opacity: 0,
            transform: `translate(${dx * 0.14}px, ${dy * 0.14}px) scale(0.95)`,
          },
          {
            opacity: 1,
            transform: "translate(0, 0) scale(1)",
          },
        ],
        {
          duration: 380,
          easing: "cubic-bezier(0.23, 1, 0.32, 1)",
        }
      );
    }
  };

  triggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest<HTMLElement>("[data-project-card]");
      if (card) openCardModal(card, true);
    });
  });

  // Support opening directly via ?project=<slug> (secondary URL view)
  try {
    const initialSlug = new URLSearchParams(window.location.search).get("project");
    if (initialSlug) {
      const matchingCard = Array.from(
        document.querySelectorAll<HTMLElement>("[data-project-card]")
      ).find((c) => c.getAttribute("data-project-slug") === initialSlug);
      if (matchingCard) {
        requestAnimationFrame(() => openCardModal(matchingCard, false));
      }
    }
  } catch {
    // Ignore URL errors
  }
}

function initPointerCraft(): void {
  if (prefersReducedMotion()) return;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!finePointer) return;

  document.querySelectorAll<HTMLElement>(".project-card, .site-row").forEach((el) => {
    el.addEventListener("pointermove", (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      el.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  });

  const heroStage = document.querySelector<HTMLElement>(".hero-stage");
  const parallaxLayer = document.querySelector<HTMLElement>("[data-hero-parallax]");
  if (!heroStage || !parallaxLayer) return;

  let targetX = 0;
  let targetY = 0;
  let curX = 0;
  let curY = 0;
  let rafId = 0;

  const tick = (): void => {
    curX += (targetX - curX) * 0.08;
    curY += (targetY - curY) * 0.08;
    parallaxLayer.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;
    if (Math.abs(targetX - curX) > 0.05 || Math.abs(targetY - curY) > 0.05) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };

  heroStage.addEventListener("pointermove", (e: PointerEvent) => {
    const rect = heroStage.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    targetX = -nx * 14;
    targetY = -ny * 10;
    if (!rafId) rafId = requestAnimationFrame(tick);
  });

  heroStage.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
    if (!rafId) rafId = requestAnimationFrame(tick);
  });
}

function initClickEffect(): void {
  if (
    document.documentElement.getAttribute("data-click-effect") === "false" ||
    prefersReducedMotion()
  ) {
    return;
  }

  document.addEventListener("pointerdown", (e: PointerEvent) => {
    if (e.button !== 0) return;
    const ripple = document.createElement("span");
    ripple.className = "click-ripple";
    ripple.style.left = `${e.clientX}px`;
    ripple.style.top = `${e.clientY}px`;
    document.body.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 480);
  });
}

function initBackToTop(): void {
  const btn = document.querySelector<HTMLButtonElement>("[data-back-to-top]");
  if (!btn) return;
  const sync = (): void => {
    btn.hidden = window.scrollY < 420;
  };
  window.addEventListener("scroll", sync, { passive: true });
  sync();
  btn.addEventListener("click", () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  });
}

function fallbackCopyText(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

function initContactInteractions(): void {
  const copyBtns = document.querySelectorAll<HTMLButtonElement>("[data-copy-text]");
  copyBtns.forEach((btn) => {
    const defaultLabel = (btn.textContent || "复制").trim();
    let resetTimer = 0;
    btn.addEventListener("click", async () => {
      const value = btn.getAttribute("data-copy-text") || "";
      if (!value) return;
      let copied = false;
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(value);
          copied = true;
        } catch {
          copied = fallbackCopyText(value);
        }
      } else {
        copied = fallbackCopyText(value);
      }
      if (!copied) return;
      btn.textContent = "已复制 ✓";
      btn.classList.add("is-copied");
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        btn.textContent = defaultLabel;
        btn.classList.remove("is-copied");
      }, 1800);
    });
  });

  const qrButtons = document.querySelectorAll<HTMLButtonElement>("[data-qr-zoom-src]");
  if (qrButtons.length === 0 || typeof HTMLDialogElement === "undefined") {
    return;
  }

  let qrModal: HTMLDialogElement | null = null;
  let qrImg: HTMLImageElement | null = null;
  let qrCaption: HTMLElement | null = null;
  let qrOrigin: { dx: number; dy: number } | null = null;
  let isQrClosing = false;

  const closeQrModalSmoothly = (): void => {
    if (!qrModal || !qrModal.open || isQrClosing) return;
    if (prefersReducedMotion() || typeof qrModal.animate !== "function") {
      qrModal.close();
      return;
    }
    isQrClosing = true;
    const dx = qrOrigin?.dx ?? 0;
    const dy = qrOrigin?.dy ?? 10;
    const anim = qrModal.animate(
      [
        { opacity: 1, transform: "translate(0, 0) scale(1)" },
        {
          opacity: 0,
          transform: `translate(${dx * 0.12}px, ${dy * 0.12}px) scale(0.95)`,
        },
      ],
      {
        duration: 180,
        easing: "cubic-bezier(0.55, 0, 1, 0.45)",
        fill: "forwards",
      }
    );
    anim.onfinish = () => {
      anim.cancel();
      isQrClosing = false;
      qrModal?.close();
    };
  };

  const ensureQrModal = (): HTMLDialogElement => {
    if (qrModal) return qrModal;
    qrModal = document.createElement("dialog");
    qrModal.className = "project-modal contact-qr-modal";
    qrModal.setAttribute("aria-labelledby", "contact-qr-modal-title");

    const shell = document.createElement("div");
    shell.className = "contact-qr-modal__shell";

    const header = document.createElement("div");
    header.className = "project-modal__header";

    qrCaption = document.createElement("h2");
    qrCaption.id = "contact-qr-modal-title";
    qrCaption.className = "project-modal__title";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "project-modal__close";
    closeBtn.setAttribute("aria-label", "关闭二维码放大弹窗");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", closeQrModalSmoothly);

    header.append(qrCaption, closeBtn);

    const body = document.createElement("div");
    body.className = "contact-qr-modal__body";

    const frame = document.createElement("div");
    frame.className = "contact-qr-modal__frame";

    qrImg = document.createElement("img");
    qrImg.alt = "";
    frame.appendChild(qrImg);

    const hint = document.createElement("p");
    hint.className = "contact-qr-modal__hint";
    hint.textContent = "请使用微信 / QQ 扫描上方二维码";

    body.append(frame, hint);
    shell.append(header, body);
    qrModal.appendChild(shell);

    qrModal.addEventListener("click", (e) => {
      if (e.target === qrModal) closeQrModalSmoothly();
    });
    qrModal.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeQrModalSmoothly();
    });
    document.body.appendChild(qrModal);
    return qrModal;
  };

  qrButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const src = btn.getAttribute("data-qr-zoom-src") || "";
      const title = btn.getAttribute("data-qr-zoom-title") || "扫码联系";
      if (!src) return;
      const dlg = ensureQrModal();
      if (qrImg) {
        qrImg.src = src;
        qrImg.alt = title;
      }
      if (qrCaption) qrCaption.textContent = title;
      const rect = btn.getBoundingClientRect();
      const dx = rect.left + rect.width / 2 - window.innerWidth / 2;
      const dy = rect.top + rect.height / 2 - window.innerHeight / 2;
      qrOrigin = { dx, dy };
      if (!dlg.open) dlg.showModal();
      if (!prefersReducedMotion() && typeof dlg.animate === "function") {
        dlg.animate(
          [
            {
              opacity: 0,
              transform: `translate(${dx * 0.12}px, ${dy * 0.12}px) scale(0.95)`,
            },
            {
              opacity: 1,
              transform: "translate(0, 0) scale(1)",
            },
          ],
          {
            duration: 300,
            easing: "cubic-bezier(0.23, 1, 0.32, 1)",
          }
        );
      }
    });
  });
}

document.documentElement.classList.add("js-ready");
initNavbarScroll();
initThemeControls();
initGreetingAndClock();
initSiteCategoryTabs();
initProjectStackFilter();
initProjectDetailModal();
initContactInteractions();
initPointerCraft();
initClickEffect();
initBackToTop();
