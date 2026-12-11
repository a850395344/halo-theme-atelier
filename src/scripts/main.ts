/**
 * theme-vcard-portfolio v2.2 — Darkroom Harmonic UI & Spring Motion Runtime
 */

const MODE_KEY = "zyyo-halo-mode";
const PRESET_KEY = "zyyo-halo-preset";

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

function sanitizeHref(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  return "";
}

async function copyTextToClipboard(value: string): Promise<boolean> {
  if (!value) return false;
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return fallbackCopyText(value);
    }
  }
  return fallbackCopyText(value);
}

function bindCopyButton(btn: HTMLButtonElement, getValue: () => string): void {
  const defaultLabel = (btn.textContent || "复制").trim();
  let resetTimer = 0;
  btn.addEventListener("click", async () => {
    const value = getValue();
    const copied = await copyTextToClipboard(value);
    if (!copied) return;
    btn.textContent = "已复制 ✓";
    btn.classList.add("is-copied");
    if (resetTimer) window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      btn.textContent = defaultLabel;
      btn.classList.remove("is-copied");
    }, 1800);
  });
}

function initBrandAdminEntry(): void {
  const brand = document.querySelector<HTMLAnchorElement>("[data-brand-home]");
  if (!brand) return;
  const adminUrl = brand.getAttribute("data-admin-url") || "/console/zyyo-homepage";
  let singleClickTimer = 0;

  brand.addEventListener("click", (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    if (e.detail >= 2) {
      if (singleClickTimer) {
        window.clearTimeout(singleClickTimer);
        singleClickTimer = 0;
      }
      window.location.href = adminUrl;
      return;
    }
    if (singleClickTimer) window.clearTimeout(singleClickTimer);
    singleClickTimer = window.setTimeout(() => {
      singleClickTimer = 0;
      const targetHref = brand.getAttribute("href") || "/";
      try {
        const targetUrl = new URL(targetHref, window.location.origin);
        if (
          targetUrl.pathname === window.location.pathname &&
          !targetUrl.search &&
          !window.location.search
        ) {
          window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion() ? "auto" : "smooth",
          });
          return;
        }
      } catch {
        // Fallback to normal navigation
      }
      window.location.href = targetHref;
    }, 260);
  });

  brand.addEventListener("dblclick", (e: MouseEvent) => {
    e.preventDefault();
    if (singleClickTimer) {
      window.clearTimeout(singleClickTimer);
      singleClickTimer = 0;
    }
    window.location.href = adminUrl;
  });
}

function initNavbarScroll(): void {
  const nav = document.querySelector<HTMLElement>("[data-navbar]");
  const progress = document.querySelector<HTMLElement>("[data-scroll-progress]");
  const navLinksWrap = document.querySelector<HTMLElement>("[data-nav-links]");
  const indicator = document.querySelector<HTMLElement>("[data-nav-indicator]");
  if (!nav) return;

  const links = navLinksWrap
    ? Array.from(navLinksWrap.querySelectorAll<HTMLAnchorElement>("[data-nav-section]"))
    : [];
  const sectionPairs = links
    .map((link) => {
      const id = link.getAttribute("data-nav-section") || "";
      const sec = id ? document.getElementById(id) : null;
      return sec ? { link, sec } : null;
    })
    .filter((p): p is { link: HTMLAnchorElement; sec: HTMLElement } => p !== null);

  let activeLink: HTMLAnchorElement | null = null;

  const moveIndicatorTo = (target: HTMLAnchorElement | null): void => {
    if (!indicator || !navLinksWrap) return;
    if (!target) {
      indicator.classList.remove("is-visible");
      return;
    }
    const wrapRect = navLinksWrap.getBoundingClientRect();
    const linkRect = target.getBoundingClientRect();
    indicator.style.width = `${linkRect.width}px`;
    indicator.style.transform = `translateX(${linkRect.left - wrapRect.left}px)`;
    indicator.classList.add("is-visible");
  };

  links.forEach((link) => {
    link.addEventListener("mouseenter", () => moveIndicatorTo(link));
  });
  navLinksWrap?.addEventListener("mouseleave", () => moveIndicatorTo(activeLink));

  const sync = (): void => {
    const y = window.scrollY;
    nav.classList.toggle("is-scrolled", y > 32);

    if (progress) {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      progress.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    if (sectionPairs.length > 0) {
      const anchorY = y + Math.min(220, window.innerHeight * 0.32);
      let current: HTMLAnchorElement | null = null;
      for (const pair of sectionPairs) {
        const top = pair.sec.getBoundingClientRect().top + y;
        if (anchorY >= top) {
          current = pair.link;
        }
      }
      if (current !== activeLink) {
        activeLink = current;
        links.forEach((l) => l.classList.toggle("is-active", l === activeLink));
        moveIndicatorTo(activeLink);
      }
    }
  };

  window.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", () => moveIndicatorTo(activeLink), { passive: true });
  sync();
}

function initMobileNav(): void {
  const navbar = document.querySelector<HTMLElement>("[data-navbar]");
  const toggle = document.querySelector<HTMLButtonElement>("[data-mobile-nav-toggle]");
  const drawer = document.querySelector<HTMLElement>("[data-mobile-nav-drawer]");
  if (!toggle || !drawer) return;

  let closingAnim: Animation | null = null;

  const setOpen = (open: boolean): void => {
    if (closingAnim) {
      closingAnim.cancel();
      closingAnim = null;
    }
    toggle.setAttribute("aria-expanded", String(open));
    toggle.classList.toggle("is-open", open);
    if (open) {
      navbar?.classList.add("is-menu-open");
      drawer.hidden = false;
      if (!prefersReducedMotion() && typeof drawer.animate === "function") {
        drawer.animate(
          [
            { opacity: 0, transform: "translateY(-8px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
    } else if (!drawer.hidden) {
      if (!prefersReducedMotion() && typeof drawer.animate === "function") {
        closingAnim = drawer.animate(
          [
            { opacity: 1, transform: "translateY(0)" },
            { opacity: 0, transform: "translateY(-6px)" },
          ],
          { duration: 150, easing: "cubic-bezier(0.55, 0, 1, 0.45)", fill: "forwards" }
        );
        closingAnim.onfinish = () => {
          closingAnim?.cancel();
          closingAnim = null;
          drawer.hidden = true;
          navbar?.classList.remove("is-menu-open");
        };
      } else {
        drawer.hidden = true;
        navbar?.classList.remove("is-menu-open");
      }
    } else {
      navbar?.classList.remove("is-menu-open");
    }
  };

  toggle.addEventListener("click", (e) => {
    e.stopPropagation();
    setOpen(drawer.hidden);
  });

  drawer.querySelectorAll<HTMLAnchorElement>("[data-mobile-nav-link]").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("click", (e) => {
    if (drawer.hidden) return;
    const target = e.target as Node | null;
    if (target && !drawer.contains(target) && !toggle.contains(target)) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !drawer.hidden) setOpen(false);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 780 && !drawer.hidden) setOpen(false);
  });
}

function initThemeControls(): void {
  const root = document.documentElement;
  const modeBtns = document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]");
  const presetTrigger = document.querySelector<HTMLButtonElement>("[data-preset-trigger]");
  const presetPopover = document.querySelector<HTMLElement>("[data-preset-popover]");
  const presetOptions = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-preset-option]")
  );

  const syncModeUI = (mode: string): void => {
    const isDark = mode === "dark";
    modeBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(!isDark));
    });
  };

  const syncPresetUI = (preset: string): void => {
    presetOptions.forEach((opt) => {
      const active = opt.getAttribute("data-preset-option") === preset;
      opt.setAttribute("aria-checked", String(active));
      opt.classList.toggle("is-active", active);
    });
  };

  syncModeUI(root.getAttribute("data-theme") || "dark");
  syncPresetUI(root.getAttribute("data-preset") || "dark");

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const active = root.getAttribute("data-theme") === "light" ? "light" : "dark";
      const next = active === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      safeSet(MODE_KEY, next);
      syncModeUI(next);
    });
  });

  if (presetTrigger && presetPopover) {
    let popCloseAnim: Animation | null = null;
    const setPopoverOpen = (open: boolean): void => {
      if (popCloseAnim) {
        popCloseAnim.cancel();
        popCloseAnim = null;
      }
      presetTrigger.setAttribute("aria-expanded", String(open));
      if (open) {
        presetPopover.hidden = false;
        if (!prefersReducedMotion() && typeof presetPopover.animate === "function") {
          presetPopover.animate(
            [
              { opacity: 0, transform: "translateY(-4px) scale(0.96)" },
              { opacity: 1, transform: "translateY(0) scale(1)" },
            ],
            { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
          );
        }
      } else if (!presetPopover.hidden) {
        if (!prefersReducedMotion() && typeof presetPopover.animate === "function") {
          popCloseAnim = presetPopover.animate(
            [
              { opacity: 1, transform: "translateY(0) scale(1)" },
              { opacity: 0, transform: "translateY(-4px) scale(0.96)" },
            ],
            { duration: 130, easing: "cubic-bezier(0.55, 0, 1, 0.45)", fill: "forwards" }
          );
          popCloseAnim.onfinish = () => {
            popCloseAnim?.cancel();
            popCloseAnim = null;
            presetPopover.hidden = true;
          };
        } else {
          presetPopover.hidden = true;
        }
      }
    };

    presetTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      setPopoverOpen(presetPopover.hidden);
    });

    presetOptions.forEach((opt) => {
      opt.addEventListener("click", () => {
        const nextPreset = opt.getAttribute("data-preset-option") || "dark";
        const nextMode =
          nextPreset === "light" || nextPreset === "mint" ? "light" : "dark";
        root.setAttribute("data-preset", nextPreset);
        root.setAttribute("data-theme", nextMode);
        safeSet(PRESET_KEY, nextPreset);
        safeSet(MODE_KEY, nextMode);
        syncPresetUI(nextPreset);
        syncModeUI(nextMode);
        setPopoverOpen(false);
      });
    });

    document.addEventListener("click", (e) => {
      if (presetPopover.hidden) return;
      const target = e.target as Node | null;
      if (target && !presetPopover.contains(target) && !presetTrigger.contains(target)) {
        setPopoverOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !presetPopover.hidden) setPopoverOpen(false);
    });
  }
}

function initPoliceIcpLink(): void {
  document.querySelectorAll<HTMLAnchorElement>("[data-police-icp]").forEach((a) => {
    const raw = a.getAttribute("data-police-icp") || "";
    const digits = raw.replace(/\D+/g, "");
    if (digits) {
      a.href = `https://beian.mps.gov.cn/#/query/webSearch?code=${digits}`;
    }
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

let lightboxModal: HTMLDialogElement | null = null;
let lightboxImg: HTMLImageElement | null = null;
let lightboxCaption: HTMLElement | null = null;
let lightboxOriginRect: DOMRect | null = null;
let isLightboxClosing = false;

function closeImageLightbox(): void {
  if (!lightboxModal || !lightboxModal.open || isLightboxClosing) return;
  if (prefersReducedMotion() || !lightboxImg || typeof lightboxImg.animate !== "function") {
    lightboxModal.close();
    return;
  }
  isLightboxClosing = true;
  let exitTransform = "scale(0.95)";
  if (lightboxOriginRect) {
    const cur = lightboxImg.getBoundingClientRect();
    if (cur.width > 0 && cur.height > 0) {
      const dx =
        lightboxOriginRect.left + lightboxOriginRect.width / 2 - (cur.left + cur.width / 2);
      const dy =
        lightboxOriginRect.top + lightboxOriginRect.height / 2 - (cur.top + cur.height / 2);
      const sx = Math.max(0.25, Math.min(1, lightboxOriginRect.width / cur.width));
      exitTransform = `translate(${dx * 0.45}px, ${dy * 0.45}px) scale(${Math.max(0.7, sx)})`;
    }
  }
  const anim = lightboxImg.animate(
    [
      { opacity: 1, transform: "translate(0, 0) scale(1)" },
      { opacity: 0, transform: exitTransform },
    ],
    { duration: 185, easing: "cubic-bezier(0.55, 0, 1, 0.45)", fill: "forwards" }
  );
  anim.onfinish = () => {
    anim.cancel();
    isLightboxClosing = false;
    lightboxOriginRect = null;
    lightboxModal?.close();
  };
}

function openImageLightbox(src: string, caption = "", sourceEl?: HTMLElement | null): void {
  if (!src || typeof HTMLDialogElement === "undefined") return;
  lightboxOriginRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
  if (!lightboxModal) {
    lightboxModal = document.createElement("dialog");
    lightboxModal.className = "image-lightbox";
    lightboxModal.setAttribute("aria-label", "图片放大预览");

    const shell = document.createElement("div");
    shell.className = "image-lightbox__shell";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "image-lightbox__close";
    closeBtn.setAttribute("aria-label", "关闭大图预览");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", closeImageLightbox);

    lightboxImg = document.createElement("img");
    lightboxImg.className = "image-lightbox__img";
    lightboxImg.alt = "";

    lightboxCaption = document.createElement("p");
    lightboxCaption.className = "image-lightbox__caption";

    shell.append(closeBtn, lightboxImg, lightboxCaption);
    lightboxModal.appendChild(shell);
    lightboxModal.addEventListener("click", (e) => {
      if (e.target === lightboxModal || e.target === shell) {
        closeImageLightbox();
      }
    });
    lightboxModal.addEventListener("cancel", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeImageLightbox();
    });
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && lightboxModal?.open) {
          e.preventDefault();
          e.stopPropagation();
          closeImageLightbox();
        }
      },
      true
    );
    document.body.appendChild(lightboxModal);
  }

  if (lightboxImg) {
    lightboxImg.src = src;
    lightboxImg.alt = caption || "放大预览图";
  }
  if (lightboxCaption) {
    lightboxCaption.textContent = caption;
    lightboxCaption.hidden = !caption;
  }
  if (!lightboxModal.open) {
    lightboxModal.showModal();
    lightboxModal.querySelector<HTMLButtonElement>(".image-lightbox__close")?.focus({
      preventScroll: true,
    });
  }
  if (!prefersReducedMotion() && lightboxImg && typeof lightboxImg.animate === "function") {
    requestAnimationFrame(() => {
      if (!lightboxImg) return;
      let startTransform = "scale(0.95)";
      if (lightboxOriginRect) {
        const cur = lightboxImg.getBoundingClientRect();
        if (cur.width > 0 && cur.height > 0) {
          const dx =
            lightboxOriginRect.left + lightboxOriginRect.width / 2 - (cur.left + cur.width / 2);
          const dy =
            lightboxOriginRect.top + lightboxOriginRect.height / 2 - (cur.top + cur.height / 2);
          const sx = Math.max(0.45, Math.min(0.96, lightboxOriginRect.width / cur.width));
          startTransform = `translate(${dx * 0.45}px, ${dy * 0.45}px) scale(${sx})`;
        }
      }
      lightboxImg.animate(
        [
          { opacity: 0, transform: startTransform },
          { opacity: 1, transform: "translate(0, 0) scale(1)" },
        ],
        { duration: 300, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    });
  }
}

function bindLightboxOnImages(root: ParentNode): void {
  root
    .querySelectorAll<HTMLImageElement>("img[data-lightbox-img], [data-prose-lightbox] img")
    .forEach((img) => {
      if (img.dataset.lightboxBound === "true") return;
      img.dataset.lightboxBound = "true";
      img.classList.add("is-zoomable");
      if (!img.title) img.title = "点击放大查看原图";
      img.addEventListener("click", (e) => {
        e.stopPropagation();
        const caption =
          img.closest("figure")?.querySelector("figcaption")?.textContent?.trim() ||
          img.alt ||
          "";
        openImageLightbox(img.currentSrc || img.src, caption, img);
      });
    });
}

function initImageLightbox(): void {
  bindLightboxOnImages(document);
}

function initProjectFilters(): void {
  const filterContainer = document.querySelector<HTMLElement>("[data-stack-filter]");
  const facetList = document.querySelector<HTMLElement>("[data-project-facet-list]");
  const facetIndicator = document.querySelector<HTMLElement>("[data-facet-indicator]");
  const stackToggle = document.querySelector<HTMLButtonElement>("[data-stack-drawer-toggle]");
  const stackToggleLabel = document.querySelector<HTMLElement>("[data-stack-toggle-label]");
  const stackDrawer = document.querySelector<HTMLElement>("[data-stack-drawer]");
  const buttonList = document.querySelector<HTMLElement>("[data-stack-filter-list]");
  const searchWrap = document.querySelector<HTMLElement>("[data-project-search-wrap]");
  const searchInput = document.querySelector<HTMLInputElement>("[data-project-search]");
  const emptyNotice = document.querySelector<HTMLElement>("[data-stack-filter-empty]");
  const grid = document.querySelector<HTMLElement>("[data-project-grid]");

  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll<HTMLElement>("[data-project-card]"));
  if (cards.length < 2) return;

  if (searchWrap) searchWrap.hidden = false;

  const tagCounts = new Map<string, number>();
  const statusCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();
  const cardTagsMap = new WeakMap<HTMLElement, Set<string>>();
  const cardSearchText = new WeakMap<HTMLElement, string>();

  cards.forEach((card) => {
    const raw = card.getAttribute("data-project-stack") || "";
    const tags = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const set = new Set<string>(tags);
    cardTagsMap.set(card, set);
    set.forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1));

    const st = (card.getAttribute("data-project-status") || "").trim();
    if (st) statusCounts.set(st, (statusCounts.get(st) || 0) + 1);
    const tp = (card.getAttribute("data-project-type") || "").trim();
    if (tp) typeCounts.set(tp, (typeCounts.get(tp) || 0) + 1);

    const hay = [
      card.getAttribute("data-project-title") || "",
      card.getAttribute("data-project-summary") || "",
      card.getAttribute("data-project-description") || "",
      raw,
      st,
      tp,
      card.getAttribute("data-project-platform") || "",
    ]
      .join(" ")
      .toLowerCase();
    cardSearchText.set(card, hay);
  });

  let activeFacet = "__all__";
  let activeStack = "__all__";
  let query = "";

  const facetButtons: HTMLButtonElement[] = [];
  const stackButtons: HTMLButtonElement[] = [];

  const moveFacetIndicator = (): void => {
    if (!facetIndicator || !facetList) return;
    const active = facetButtons.find((b) => b.dataset.filterValue === activeFacet);
    if (!active) return;
    facetIndicator.style.width = `${active.offsetWidth}px`;
    facetIndicator.style.transform = `translateX(${active.offsetLeft}px)`;
  };

  const applyAllFilters = (): void => {
    const reduce = prefersReducedMotion();
    const prevRects = new Map<HTMLElement, DOMRect>();
    const wasVisible = new Set<HTMLElement>();
    if (!reduce) {
      cards.forEach((c) => {
        if (!c.hidden) {
          wasVisible.add(c);
          prevRects.set(c, c.getBoundingClientRect());
        }
      });
    }

    let visible = 0;
    const kw = query.trim().toLowerCase();
    cards.forEach((c) => {
      const set = cardTagsMap.get(c);
      const stackOk =
        activeStack === "__all__" || (set !== undefined && set.has(activeStack));

      let facetOk = true;
      if (activeFacet.startsWith("status:")) {
        facetOk = (c.getAttribute("data-project-status") || "").trim() === activeFacet.slice(7);
      } else if (activeFacet.startsWith("type:")) {
        facetOk = (c.getAttribute("data-project-type") || "").trim() === activeFacet.slice(5);
      }

      const kwOk = !kw || (cardSearchText.get(c) || "").includes(kw);
      const match = stackOk && facetOk && kwOk;
      c.hidden = !match;
      if (match) visible += 1;
    });

    if (!reduce) {
      cards.forEach((c) => {
        if (c.hidden || typeof c.animate !== "function") return;
        const nextRect = c.getBoundingClientRect();
        const oldRect = prevRects.get(c);
        if (oldRect && wasVisible.has(c)) {
          const dx = oldRect.left - nextRect.left;
          const dy = oldRect.top - nextRect.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
            c.animate(
              [
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: "translate(0, 0)" },
              ],
              { duration: 300, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
            );
          }
        } else {
          c.animate(
            [
              { opacity: 0, transform: "scale(0.97) translateY(6px)" },
              { opacity: 1, transform: "scale(1) translateY(0)" },
            ],
            { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
          );
        }
      });
    }

    facetButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filterValue === activeFacet))
    );
    stackButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filterValue === activeStack))
    );
    if (stackToggle && stackToggleLabel) {
      const hasStack = activeStack !== "__all__";
      stackToggle.classList.toggle("has-active", hasStack);
      stackToggleLabel.textContent = hasStack ? `技术栈：${activeStack}` : "技术栈筛选";
    }
    if (emptyNotice) emptyNotice.hidden = visible > 0;
    requestAnimationFrame(moveFacetIndicator);
  };

  const makeBtn = (
    label: string,
    val: string,
    active: boolean,
    onClick: () => void,
    extraClass = ""
  ): HTMLButtonElement => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = extraClass ? `filter-chip ${extraClass}` : "filter-chip";
    b.dataset.filterValue = val;
    b.setAttribute("aria-pressed", String(active));
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  };

  let hasAnyFilterUI = false;

  // Facets: Status & Type (single clean segmented rail with sliding pill)
  if (facetList && (statusCounts.size >= 2 || typeCounts.size >= 2)) {
    facetButtons.push(
      makeBtn(
        `全部 (${cards.length})`,
        "__all__",
        true,
        () => {
          activeFacet = "__all__";
          applyAllFilters();
        },
        "filter-chip--facet"
      )
    );
    if (statusCounts.size >= 2) {
      const statusOrder = ["已发布", "维护中", "开发中", "暂停中", "已归档"];
      Array.from(statusCounts.entries())
        .sort((a, b) => {
          const ia = statusOrder.indexOf(a[0]);
          const ib = statusOrder.indexOf(b[0]);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        })
        .forEach(([st, count]) => {
          facetButtons.push(
            makeBtn(
              `${st} (${count})`,
              `status:${st}`,
              false,
              () => {
                activeFacet = activeFacet === `status:${st}` ? "__all__" : `status:${st}`;
                applyAllFilters();
              },
              "filter-chip--facet"
            )
          );
        });
    }
    if (typeCounts.size >= 2) {
      Array.from(typeCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
        .forEach(([tp, count]) => {
          facetButtons.push(
            makeBtn(
              `${tp} (${count})`,
              `type:${tp}`,
              false,
              () => {
                activeFacet = activeFacet === `type:${tp}` ? "__all__" : `type:${tp}`;
                applyAllFilters();
              },
              "filter-chip--facet"
            )
          );
        });
    }
    facetButtons.forEach((b) => facetList.appendChild(b));
    facetList.hidden = false;
    hasAnyFilterUI = true;
    requestAnimationFrame(moveFacetIndicator);
    window.addEventListener("resize", moveFacetIndicator, { passive: true });
  }

  // Collapsible Tech Stack Drawer (tucked away cleanly until toggled)
  if (buttonList && stackDrawer && stackToggle && tagCounts.size >= 2) {
    const sortedTags = Array.from(tagCounts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN")
    );

    const allStackBtn = makeBtn("全部技术栈", "__all__", true, () => {
      activeStack = "__all__";
      applyAllFilters();
    });
    stackButtons.push(allStackBtn);
    buttonList.appendChild(allStackBtn);

    sortedTags.forEach(([tag, count]) => {
      const btn = makeBtn(`${tag} (${count})`, tag, false, () => {
        activeStack = activeStack === tag ? "__all__" : tag;
        applyAllFilters();
      });
      stackButtons.push(btn);
      buttonList.appendChild(btn);
    });

    stackToggle.hidden = false;
    stackToggle.addEventListener("click", () => {
      const willOpen = stackDrawer.hidden;
      stackDrawer.hidden = !willOpen;
      stackToggle.setAttribute("aria-expanded", String(willOpen));
      if (willOpen && !prefersReducedMotion() && typeof stackDrawer.animate === "function") {
        stackDrawer.animate(
          [
            { opacity: 0, transform: "translateY(-6px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
    });
    hasAnyFilterUI = true;
  }

  if (filterContainer && hasAnyFilterUI) {
    filterContainer.hidden = false;
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      query = searchInput.value;
      applyAllFilters();
    });
  }
}

function appendInlineFormatted(parent: HTMLElement, text: string): void {
  const tokenRe =
    /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > last) {
      parent.appendChild(document.createTextNode(text.slice(last, m.index)));
    }
    const raw = m[0];
    if (raw.startsWith("![")) {
      const im = raw.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      const safe = im ? sanitizeHref(im[2]) : "";
      if (im && safe) {
        const img = document.createElement("img");
        img.src = safe;
        img.alt = im[1];
        img.loading = "lazy";
        img.setAttribute("data-lightbox-img", "");
        parent.appendChild(img);
      } else {
        parent.appendChild(document.createTextNode(raw));
      }
    } else if (raw.startsWith("[")) {
      const lm = raw.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const safe = lm ? sanitizeHref(lm[2]) : "";
      if (lm && safe) {
        const a = document.createElement("a");
        a.href = safe;
        a.textContent = lm[1];
        if (safe.startsWith("http://") || safe.startsWith("https://")) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(raw));
      }
    } else if (raw.startsWith("**") && raw.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = raw.slice(2, -2);
      parent.appendChild(strong);
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      const em = document.createElement("em");
      em.textContent = raw.slice(1, -1);
      parent.appendChild(em);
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

function splitMarkdownTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isMarkdownTableSep(line: string): boolean {
  const t = line.trim();
  if (!t.includes("|") && !t.includes("-")) return false;
  const cells = splitMarkdownTableRow(t);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function renderRichTextInto(container: HTMLElement, rawText: string): void {
  container.replaceChildren();
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  let listEl: HTMLUListElement | HTMLOListElement | null = null;
  let listType: "ul" | "ol" | null = null;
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
    listType = null;
  };

  const flushCode = (): void => {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = codeLines.join("\n");
    pre.appendChild(code);
    container.appendChild(pre);
    codeLines = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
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

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isMarkdownTableSep(lines[i + 1])
    ) {
      flushPara();
      flushList();
      const headers = splitMarkdownTableRow(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitMarkdownTableRow(lines[i]));
        i += 1;
      }
      i -= 1;

      const wrap = document.createElement("div");
      wrap.className = "prose-table-wrap";
      const table = document.createElement("table");
      const thead = document.createElement("thead");
      const htr = document.createElement("tr");
      headers.forEach((hText) => {
        const th = document.createElement("th");
        appendInlineFormatted(th, hText);
        htr.appendChild(th);
      });
      thead.appendChild(htr);
      table.appendChild(thead);

      if (rows.length > 0) {
        const tbody = document.createElement("tbody");
        rows.forEach((r) => {
          const tr = document.createElement("tr");
          headers.forEach((_, ci) => {
            const td = document.createElement("td");
            appendInlineFormatted(td, r[ci] ?? "");
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
      }
      wrap.appendChild(table);
      container.appendChild(wrap);
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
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
    } else if (ulMatch) {
      flushPara();
      if (listType !== "ul") {
        flushList();
        listEl = document.createElement("ul");
        listType = "ul";
      }
      const li = document.createElement("li");
      appendInlineFormatted(li, ulMatch[1]);
      listEl!.appendChild(li);
    } else if (olMatch) {
      flushPara();
      if (listType !== "ol") {
        flushList();
        listEl = document.createElement("ol");
        listType = "ol";
      }
      const li = document.createElement("li");
      appendInlineFormatted(li, olMatch[1]);
      listEl!.appendChild(li);
    } else {
      flushList();
      paraLines.push(rawLine);
    }
  }
  if (inCodeFence) flushCode();
  flushPara();
  flushList();
  bindLightboxOnImages(container);
}

function initMarkdownBlocks(): void {
  document.querySelectorAll<HTMLElement>("[data-markdown-source]").forEach((el) => {
    const raw = (el.textContent || "").trim();
    if (raw) {
      renderRichTextInto(el, raw);
    }
  });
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
  let shareBtn: HTMLButtonElement | null = null;
  let coverWrap: HTMLElement | null = null;
  let coverImg: HTMLImageElement | null = null;
  let summaryEl: HTMLElement | null = null;
  let distPanel: HTMLElement | null = null;
  let descEl: HTMLElement | null = null;
  let blocksHost: HTMLElement | null = null;
  let changelogDetails: HTMLDetailsElement | null = null;
  let changelogBody: HTMLElement | null = null;
  let stackList: HTMLElement | null = null;
  let footerEl: HTMLElement | null = null;
  let activeShareUrl = "";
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
      if (href.startsWith("/")) {
        a.setAttribute("download", "");
      }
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
    const isCompact = window.innerWidth <= 639;
    const dx = activeOrigin?.dx ?? 0;
    const dy = activeOrigin?.dy ?? 12;
    const endTransform = isCompact
      ? "translateY(12px) scale(0.96)"
      : `translate(${dx * 0.14}px, ${dy * 0.14}px) scale(0.95)`;
    const anim = modal.animate(
      [
        { opacity: 1, transform: "translate(0, 0) scale(1)" },
        { opacity: 0, transform: endTransform },
      ],
      {
        duration: 190,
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

    const headActions = document.createElement("div");
    headActions.className = "project-modal__head-actions";

    shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "btn btn--ghost btn--sm project-modal__share";
    shareBtn.textContent = "复制分享链接";
    bindCopyButton(shareBtn, () => activeShareUrl || window.location.href);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "project-modal__close";
    closeBtn.setAttribute("aria-label", "关闭项目详情");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", closeModalSmoothly);

    headActions.append(shareBtn, closeBtn);
    header.append(headInfo, headActions);

    const body = document.createElement("div");
    body.className = "project-modal__body";
    coverWrap = document.createElement("figure");
    coverWrap.className = "project-modal__cover";
    coverImg = document.createElement("img");
    coverImg.alt = "";
    coverImg.setAttribute("data-lightbox-img", "");
    coverWrap.appendChild(coverImg);
    bindLightboxOnImages(coverWrap);

    summaryEl = document.createElement("p");
    summaryEl.className = "project-modal__summary";
    distPanel = document.createElement("div");
    distPanel.className = "project-modal__dist";
    descEl = document.createElement("div");
    descEl.className = "project-modal__desc prose";
    blocksHost = document.createElement("div");
    blocksHost.className = "project-modal__blocks";

    changelogDetails = document.createElement("details");
    changelogDetails.className = "changelog-panel";
    const clSummary = document.createElement("summary");
    clSummary.className = "changelog-panel__summary";
    const clTitle = document.createElement("span");
    clTitle.textContent = "版本更新日志（Changelog）";
    const clHint = document.createElement("span");
    clHint.className = "changelog-panel__hint";
    clHint.textContent = "点击展开";
    clSummary.append(clTitle, clHint);
    changelogBody = document.createElement("div");
    changelogBody.className = "changelog-panel__body prose";
    changelogDetails.append(clSummary, changelogBody);

    stackList = document.createElement("ul");
    stackList.className = "tech-chip-list";
    body.append(
      coverWrap,
      summaryEl,
      distPanel,
      descEl,
      blocksHost,
      changelogDetails,
      stackList
    );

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
    const platform = attr("data-project-platform");
    const packageSize = attr("data-project-package-size");
    const mirrorUrl = attr("data-project-mirror-url");
    const mirrorCode = attr("data-project-mirror-code");
    const changelog = attr("data-project-changelog");

    try {
      const shareUrl = new URL(window.location.href);
      if (slug) {
        shareUrl.searchParams.set("project", slug);
      }
      activeShareUrl = shareUrl.toString();
    } catch {
      activeShareUrl = window.location.href;
    }
    if (shareBtn) {
      shareBtn.textContent = "复制分享链接";
      shareBtn.classList.remove("is-copied");
    }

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
                : status === "暂停中"
                  ? "badge--status-paused"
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
    if (distPanel) {
      distPanel.replaceChildren();
      const metaParts = [
        platform ? `适用平台：${platform}` : "",
        packageSize ? `安装包体积：${packageSize}` : "",
      ].filter(Boolean);
      if (metaParts.length > 0) {
        const info = document.createElement("div");
        info.className = "project-modal__dist-meta";
        metaParts.forEach((txt) => {
          const sp = document.createElement("span");
          sp.className = "project-modal__dist-pill";
          sp.textContent = txt;
          info.appendChild(sp);
        });
        distPanel.appendChild(info);
      }
      if (mirrorUrl || mirrorCode) {
        const mirrorRow = document.createElement("div");
        mirrorRow.className = "project-mirror-bar";
        if (mirrorUrl) {
          const safeMirror = sanitizeHref(mirrorUrl);
          if (safeMirror) {
            mirrorRow.appendChild(createLink(safeMirror, "备用 / 网盘下载 ↗", false));
          }
        }
        if (mirrorCode) {
          const codeBox = document.createElement("div");
          codeBox.className = "project-mirror-code";
          const lbl = document.createElement("span");
          lbl.textContent = "提取码：";
          const strong = document.createElement("strong");
          strong.textContent = mirrorCode;
          lbl.appendChild(strong);
          const cpBtn = document.createElement("button");
          cpBtn.type = "button";
          cpBtn.className = "btn btn--ghost btn--sm";
          cpBtn.textContent = "复制提取码";
          bindCopyButton(cpBtn, () => mirrorCode);
          codeBox.append(lbl, cpBtn);
          mirrorRow.appendChild(codeBox);
        }
        distPanel.appendChild(mirrorRow);
      }
      distPanel.hidden = distPanel.childElementCount === 0;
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
        frag.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
          img.setAttribute("data-lightbox-img", "");
        });
        blocksHost.appendChild(frag);
        bindLightboxOnImages(blocksHost);
      }
      blocksHost.hidden = blocksHost.childElementCount === 0;
    }
    if (changelogDetails && changelogBody) {
      changelogDetails.open = false;
      if (changelog) {
        renderRichTextInto(changelogBody, changelog);
        changelogDetails.hidden = false;
      } else {
        changelogBody.replaceChildren();
        changelogDetails.hidden = true;
      }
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
      const isCompact = window.innerWidth <= 639;
      const startTransform = isCompact
        ? "translateY(16px) scale(0.96)"
        : `translate(${dx * 0.14}px, ${dy * 0.14}px) scale(0.95)`;
      dlg.animate(
        [
          { opacity: 0, transform: startTransform },
          { opacity: 1, transform: "translate(0, 0) scale(1)" },
        ],
        {
          duration: isCompact ? 260 : 340,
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

  document.querySelectorAll<HTMLElement>(".project-card, .site-row, .ai-telemetry-card").forEach((el) => {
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
  let heroVisible = true;

  const stopParallax = (): void => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  if (typeof IntersectionObserver !== "undefined") {
    const io = new IntersectionObserver(
      (entries) => {
        heroVisible = entries[0]?.isIntersecting ?? true;
        if (!heroVisible) stopParallax();
      },
      { threshold: 0.01 }
    );
    io.observe(heroStage);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopParallax();
  });

  const tick = (): void => {
    if (!heroVisible || document.hidden) {
      rafId = 0;
      return;
    }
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
    if (!heroVisible || document.hidden) return;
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
    if (!rafId && heroVisible && !document.hidden) rafId = requestAnimationFrame(tick);
  });
}

function initClickEffect(): void {
  if (
    document.documentElement.getAttribute("data-click-effect") !== "true" ||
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
    bindCopyButton(btn, () => btn.getAttribute("data-copy-text") || "");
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

interface AiDayPoint {
  date: string;
  tokens: number;
  requests: number;
  cost: number;
  top_model: string;
  models?: Record<string, number>;
}

interface AiModelPoint {
  name: string;
  tokens: number;
}

interface AiTelemetryData {
  updated_at?: string;
  currency?: string;
  models?: AiModelPoint[];
  days: AiDayPoint[];
}

function formatCompactNumber(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return "0";
  if (val >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
  return String(Math.round(val));
}

function formatDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface AiProviderVisual {
  id: string;
  color: string;
  aliases: string[];
  svgInner: string;
}

const AI_PROVIDER_VISUALS: AiProviderVisual[] = [
  {
    id: "gemini",
    color: "#4285f4",
    aliases: ["gemini", "google", "vertex"],
    svgInner:
      '<path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z"/>',
  },
  {
    id: "openai",
    color: "#10a37f",
    aliases: ["openai", "gpt", "chatgpt", "codex", "o1", "o3", "o4"],
    svgInner:
      '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5a4.5 4.5 0 0 1 4.3 3.2A4.5 4.5 0 0 1 20 11a4.5 4.5 0 0 1-1.7 3.5 4.5 4.5 0 0 1-4.1 6 4.5 4.5 0 0 1-4.3-1.4A4.5 4.5 0 0 1 4 14a4.5 4.5 0 0 1 1.7-3.5A4.5 4.5 0 0 1 9.8 4.5 4.5 4.5 0 0 1 12 3.5Z"/>',
  },
  {
    id: "claude",
    color: "#d97757",
    aliases: ["claude", "anthropic"],
    svgInner:
      '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M7.5 4.2l9 15.6M16.5 4.2l-9 15.6"/>',
  },
  {
    id: "antigravity",
    color: "#f59e0b",
    aliases: ["antigravity", "反重力"],
    svgInner:
      '<path d="M7.5 16C4.4 16 2 13.8 2 11s2.4-5 5.5-5c3.8 0 6.2 10 9 10 3.1 0 5.5-2.2 5.5-5s-2.4-5-5.5-5c-3.8 0-6.2 10-9 10Z"/>',
  },
  {
    id: "opencode",
    color: "#22d3ee",
    aliases: ["opencode"],
    svgInner:
      '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/><line x1="14" y1="5" x2="10" y2="19"/>',
  },
  {
    id: "openrouter",
    color: "#6366f1",
    aliases: ["openrouter"],
    svgInner:
      '<circle cx="5" cy="12" r="2.2"/><circle cx="19" cy="6" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M7.2 12h4.2c1.6 0 2.4-6 5.4-6M11.4 12c1.6 0 2.4 6 5.4 6"/>',
  },
  {
    id: "grok",
    color: "#cbd5e1",
    aliases: ["grok", "xai"],
    svgInner: '<circle cx="12" cy="12" r="8"/><path d="M5.5 18.5 18.5 5.5"/>',
  },
  {
    id: "deepseek",
    color: "#4f46e5",
    aliases: ["deepseek", "深度求索"],
    svgInner:
      '<path d="M3 14c2.5-5 6.5-7 11-7 3.2 0 5.5 1.8 7 4.2-2.2 0-3.5.8-4.5 2 1.2 1.8.4 4.8-3.5 4.8-4.2 0-7.5-1.5-10-4Z"/><circle cx="14.5" cy="11" r="1" fill="currentColor" stroke="none"/>',
  },
  {
    id: "qwen",
    color: "#8b5cf6",
    aliases: ["qwen", "通义", "通义千问"],
    svgInner:
      '<polygon points="12 2.5 20.2 7.25 20.2 16.75 12 21.5 3.8 16.75 3.8 7.25"/><circle cx="12" cy="12" r="3"/>',
  },
  {
    id: "kimi",
    color: "#06b6d4",
    aliases: ["kimi", "moonshot", "月之暗面"],
    svgInner: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>',
  },
  {
    id: "zhipu",
    color: "#3b82f6",
    aliases: ["zhipu", "glm", "智谱"],
    svgInner: '<path d="M5 6h14L5 18h14"/>',
  },
  {
    id: "doubao",
    color: "#ec4899",
    aliases: ["doubao", "豆包", "火山"],
    svgInner:
      '<path d="M12 3c2.5 3 6 5.5 6 10a6 6 0 0 1-12 0c0-4.5 3.5-7 6-10Z"/><circle cx="12" cy="14" r="2"/>',
  },
  {
    id: "minimax",
    color: "#f43f5e",
    aliases: ["minimax"],
    svgInner: '<path d="M3 17V7l4.5 6L12 7l4.5 6L21 7v10"/>',
  },
  {
    id: "cursor",
    color: "#38bdf8",
    aliases: ["cursor"],
    svgInner:
      '<polygon points="12 2.5 20.5 7.2 12 12 3.5 7.2"/><path d="M3.5 7.2v9.6L12 21.5l8.5-4.7V7.2"/><line x1="12" y1="12" x2="12" y2="21.5"/>',
  },
  {
    id: "copilot",
    color: "#a78bfa",
    aliases: ["copilot"],
    svgInner:
      '<rect x="3" y="8" width="18" height="10" rx="4"/><circle cx="9" cy="13" r="1.5"/><circle cx="15" cy="13" r="1.5"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  },
  {
    id: "mistral",
    color: "#fb923c",
    aliases: ["mistral"],
    svgInner: '<path d="M4 5h4v4h8V5h4v14h-4v-6h-2v3h-4v-3H8v6H4V5Z"/>',
  },
  {
    id: "llama",
    color: "#0ea5e9",
    aliases: ["llama", "meta"],
    svgInner:
      '<path d="M4 15c0-3.5 2.2-6 4.6-6 2.1 0 3.4 2.2 3.4 3 0-.8 1.3-3 3.4-3 2.4 0 4.6 2.5 4.6 6s-2.2 4-4.2 4c-1.8 0-3-1.4-3.8-2.8-.8 1.4-2 2.8-3.8 2.8-2 0-4.2-1.2-4.2-4Z"/>',
  },
  {
    id: "perplexity",
    color: "#14b8a6",
    aliases: ["perplexity", "sonar"],
    svgInner:
      '<path d="M12 3v18M5 7l7 5 7-5M5 17l7-5 7 5M5 7v10M19 7v10"/>',
  },
  {
    id: "siliconflow",
    color: "#a855f7",
    aliases: ["siliconflow", "硅基"],
    svgInner:
      '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  },
  {
    id: "oneapi",
    color: "#eab308",
    aliases: ["oneapi", "newapi", "one-api"],
    svgInner:
      '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="4" r="1.8"/><circle cx="19" cy="16" r="1.8"/><circle cx="5" cy="16" r="1.8"/><path d="M12 6v3M14.6 13.5l2.8 1.6M9.4 13.5l-2.8 1.6"/>',
  },
];

function resolveAiProviderVisual(rawName: string, fallbackColor: string): AiProviderVisual {
  const lower = (rawName || "").trim().toLowerCase();
  for (const p of AI_PROVIDER_VISUALS) {
    if (p.id === lower || p.aliases.some((a) => lower.includes(a))) {
      return p;
    }
  }
  return {
    id: "custom",
    color: fallbackColor,
    aliases: [],
    svgInner: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  };
}

function createProviderSvgElement(visual: AiProviderVisual, size = 13): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("ai-provider-icon");
  svg.style.color = visual.color;
  svg.innerHTML = visual.svgInner;
  return svg;
}

function generateDemoAiTelemetry(): AiTelemetryData {
  const days: AiDayPoint[] = [];
  const models = ["Gemini", "OpenAI / GPT", "反重力", "OpenCode"];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const modelTotals: Record<string, number> = {
    Gemini: 0,
    "OpenAI / GPT": 0,
    反重力: 0,
    OpenCode: 0,
  };

  for (let offset = 364; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const seed = (d.getFullYear() * 37 + (d.getMonth() + 1) * 101 + d.getDate() * 17) % 97;
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    if (offset > 12 && (isWeekend ? seed % 3 === 0 : seed % 7 === 0)) {
      continue;
    }
    const wave = 0.55 + 0.45 * Math.sin(offset / 13);
    const baseTokens = Math.round((320000 + seed * 36000) * wave * (isWeekend ? 0.65 : 1.15));
    const requests = Math.max(8, Math.round(baseTokens / 16500));
    const cost = Number(((baseTokens / 1e6) * 0.95).toFixed(2));
    const topModel =
      offset < 35
        ? seed % 4 === 0
          ? models[2]
          : seed % 3 === 0
            ? models[3]
            : models[0]
        : offset < 120
          ? seed % 3 === 0
            ? models[0]
            : models[1]
          : models[seed % 4];
    modelTotals[topModel] += baseTokens;
    days.push({
      date: formatDateIso(d),
      tokens: baseTokens,
      requests,
      cost,
      top_model: topModel,
    });
  }

  return {
    updated_at: new Date().toISOString(),
    currency: "USD",
    models: Object.entries(modelTotals)
      .map(([name, tokens]) => ({ name, tokens }))
      .sort((a, b) => b.tokens - a.tokens),
    days,
  };
}

function animateCounterText(
  el: HTMLElement,
  target: number,
  formatter: (v: number) => string
): void {
  if (prefersReducedMotion()) {
    el.textContent = formatter(target);
    return;
  }
  const duration = 450;
  const start = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = formatter(target * eased);
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = formatter(target);
    }
  };
  requestAnimationFrame(step);
}

function initAiUsageHeatmap(): void {
  const rootCard = document.querySelector<HTMLElement>("[data-ai-telemetry]");
  if (!rootCard) return;

  const dataUrl = (rootCard.getAttribute("data-ai-url") || "").trim();
  const defaultRange = rootCard.getAttribute("data-ai-default-range") === "365" ? 365 : 180;
  const defaultMetric =
    rootCard.getAttribute("data-ai-default-metric") === "requests" ? "requests" : "tokens";
  const hideCost = rootCard.getAttribute("data-ai-hide-cost") !== "false";
  const currency = (rootCard.getAttribute("data-ai-currency") || "USD").trim();
  const allowDemo = rootCard.getAttribute("data-ai-demo") === "true";

  const snapshotEl = rootCard.querySelector<HTMLElement>("[data-ai-snapshot]");
  const stageEl = rootCard.querySelector<HTMLElement>("[data-ai-heatmap-stage]");
  const scrollEl = rootCard.querySelector<HTMLElement>("[data-ai-heatmap-scroll]");
  const monthsEl = rootCard.querySelector<HTMLElement>("[data-ai-months]");
  const gridEl = rootCard.querySelector<HTMLElement>("[data-ai-grid]");
  const tooltipEl = rootCard.querySelector<HTMLElement>("[data-ai-tooltip]");
  const tipDateEl = rootCard.querySelector<HTMLElement>("[data-ai-tip-date]");
  const tipMetricsEl = rootCard.querySelector<HTMLElement>("[data-ai-tip-metrics]");
  const tipModelEl = rootCard.querySelector<HTMLElement>("[data-ai-tip-model]");
  const modelsPanel = rootCard.querySelector<HTMLElement>("[data-ai-models-panel]");
  const modelsBar = rootCard.querySelector<HTMLElement>("[data-ai-models-bar]");
  const modelsLegend = rootCard.querySelector<HTMLElement>("[data-ai-models-legend]");
  const syncTextEl = rootCard.querySelector<HTMLElement>("[data-ai-sync-text]");

  const kpiTokens = rootCard.querySelector<HTMLElement>('[data-ai-kpi="tokens"]');
  const kpiRequests = rootCard.querySelector<HTMLElement>('[data-ai-kpi="requests"]');
  const kpiActiveDays = rootCard.querySelector<HTMLElement>('[data-ai-kpi="active_days"]');
  const kpiStreak = rootCard.querySelector<HTMLElement>('[data-ai-kpi="streak"]');
  const kpiCost = rootCard.querySelector<HTMLElement>('[data-ai-kpi="cost"]');

  const sectionEl = rootCard.closest<HTMLElement>("#section-ai-usage");
  const metricWrap = sectionEl?.querySelector<HTMLElement>("[data-ai-metric-tabs]") ?? null;
  const rangeWrap = sectionEl?.querySelector<HTMLElement>("[data-ai-range-tabs]") ?? null;

  if (!gridEl || !monthsEl || !stageEl || !scrollEl) return;

  let currentRange: 180 | 365 = defaultRange;
  let currentMetric: "tokens" | "requests" = defaultMetric;
  let dataset: AiTelemetryData | null = null;
  let sourceTag = "";
  let hasRevealed = false;
  let pinnedModel: string | null = null;
  let hoveredModel: string | null = null;
  let activeCell: HTMLButtonElement | null = null;

  const modelPalette = [
    "var(--accent)",
    "#38bdf8",
    "#34d399",
    "#fb7185",
    "#a78bfa",
    "#94a3b8",
  ];

  const syncSegIndicator = (wrap: HTMLElement | null): void => {
    if (!wrap) return;
    const ind = wrap.querySelector<HTMLElement>("[data-ai-seg-indicator]");
    const active = wrap.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    if (!ind || !active) return;
    ind.style.width = `${active.offsetWidth}px`;
    ind.style.transform = `translateX(${active.offsetLeft}px)`;
  };

  const applyModelHighlight = (): void => {
    const focus = hoveredModel || pinnedModel;
    gridEl.classList.toggle("has-model-focus", Boolean(focus));
    gridEl.querySelectorAll<HTMLElement>(".ai-cell[data-day-model]").forEach((cell) => {
      const m = cell.getAttribute("data-day-model") || "";
      cell.classList.toggle("is-model-match", Boolean(focus && m === focus));
    });
    if (modelsBar) {
      modelsBar.classList.toggle("has-focus", Boolean(focus));
      modelsBar.querySelectorAll<HTMLElement>(".ai-models-bar__seg").forEach((seg) => {
        seg.classList.toggle("is-active", Boolean(focus && seg.dataset.modelName === focus));
      });
    }
    if (modelsLegend) {
      modelsLegend.querySelectorAll<HTMLButtonElement>(".ai-model-pill").forEach((btn) => {
        btn.classList.toggle("is-active", Boolean(focus && btn.dataset.modelName === focus));
      });
    }
  };

  const positionTooltip = (cell: HTMLButtonElement): void => {
    if (!tooltipEl || !tipDateEl || !tipMetricsEl || !tipModelEl) return;
    const date = cell.dataset.date || "";
    const tokens = Number(cell.dataset.tokens || "0");
    const requests = Number(cell.dataset.requests || "0");
    const cost = Number(cell.dataset.cost || "0");
    const model = cell.dataset.dayModel || "";

    tipDateEl.textContent = date;
    if (tokens === 0 && requests === 0) {
      tipMetricsEl.textContent = "当日无 AI 调用记录";
      tipModelEl.textContent = "";
      tipModelEl.hidden = true;
    } else {
      const parts = [
        `${formatCompactNumber(tokens)} Tokens`,
        `${requests} 次调用`,
      ];
      if (!hideCost && cost > 0) {
        parts.push(`${currency} ${cost.toFixed(2)}`);
      }
      tipMetricsEl.textContent = parts.join(" · ");
      tipModelEl.replaceChildren();
      if (model) {
        const vis = resolveAiProviderVisual(model, "var(--accent)");
        tipModelEl.appendChild(createProviderSvgElement(vis, 12));
        const span = document.createElement("span");
        span.textContent = `主力：${model}`;
        tipModelEl.appendChild(span);
        tipModelEl.hidden = false;
      } else {
        tipModelEl.hidden = true;
      }
    }

    tooltipEl.hidden = false;
    const stageRect = stageEl.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();
    const tipRect = tooltipEl.getBoundingClientRect();

    let left = cellRect.left - stageRect.left + cellRect.width / 2 - tipRect.width / 2;
    left = Math.max(4, Math.min(left, stageRect.width - tipRect.width - 4));

    let top = cellRect.top - stageRect.top - tipRect.height - 10;
    if (top < -6) {
      top = cellRect.bottom - stageRect.top + 10;
    }

    tooltipEl.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    tooltipEl.classList.add("is-visible");
  };

  const hideTooltip = (): void => {
    if (!tooltipEl) return;
    tooltipEl.classList.remove("is-visible");
    if (activeCell) {
      activeCell.classList.remove("is-focused");
      activeCell = null;
    }
  };

  const renderHeatmap = (animateNumbers = false): void => {
    if (!dataset) return;
    const dayMap = new Map<string, AiDayPoint>();
    for (const d of dataset.days) {
      if (d && d.date) dayMap.set(d.date, d);
    }

    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const start = new Date(today);
    start.setDate(today.getDate() - (currentRange - 1));
    const startWeekday = start.getDay(); // 0=Sun..6=Sat

    const cellsData: Array<{
      pad?: boolean;
      date: string;
      col: number;
      point?: AiDayPoint;
    }> = [];

    for (let p = 0; p < startWeekday; p += 1) {
      cellsData.push({ pad: true, date: "", col: 0 });
    }

    const cursor = new Date(start);
    let idx = startWeekday;
    const valuesForQuantile: number[] = [];
    let rangeTokens = 0;
    let rangeRequests = 0;
    let rangeCost = 0;
    let activeDays = 0;
    const rangeModelMap = new Map<string, number>();

    while (cursor <= today) {
      const iso = formatDateIso(cursor);
      const col = Math.floor(idx / 7);
      const pt = dayMap.get(iso);
      if (pt && (pt.tokens > 0 || pt.requests > 0)) {
        const val = currentMetric === "requests" ? pt.requests : pt.tokens;
        if (val > 0) valuesForQuantile.push(val);
        rangeTokens += pt.tokens || 0;
        rangeRequests += pt.requests || 0;
        rangeCost += pt.cost || 0;
        activeDays += 1;
        if (pt.top_model) {
          rangeModelMap.set(
            pt.top_model,
            (rangeModelMap.get(pt.top_model) || 0) + (pt.tokens || pt.requests || 1)
          );
        }
      }
      cellsData.push({ date: iso, col, point: pt });
      cursor.setDate(cursor.getDate() + 1);
      idx += 1;
    }

    const totalWeeks = Math.ceil(cellsData.length / 7);
    rootCard.style.setProperty("--ai-weeks", String(totalWeeks));

    // Quantile thresholds (P25 / P50 / P75 / P90)
    valuesForQuantile.sort((a, b) => a - b);
    const qAt = (p: number): number => {
      if (valuesForQuantile.length === 0) return 0;
      const i = Math.min(
        valuesForQuantile.length - 1,
        Math.floor(valuesForQuantile.length * p)
      );
      return valuesForQuantile[i];
    };
    const t1 = qAt(0.25);
    const t2 = qAt(0.5);
    const t3 = qAt(0.75);
    const t4 = qAt(0.9);

    const levelFor = (val: number): number => {
      if (val <= 0) return 0;
      if (val >= t4 && t4 > 0) return 4;
      if (val >= t3 && t3 > 0) return 3;
      if (val >= t2 && t2 > 0) return 2;
      if (val >= t1 || val > 0) return 1;
      return 0;
    };

    // Streak calculation (across full dataset up to today or yesterday)
    let streak = 0;
    const sCur = new Date(today);
    if (!dayMap.has(formatDateIso(sCur))) {
      sCur.setDate(sCur.getDate() - 1);
    }
    while (dayMap.has(formatDateIso(sCur))) {
      streak += 1;
      sCur.setDate(sCur.getDate() - 1);
    }

    // Update KPIs
    const setKpi = (
      el: HTMLElement | null,
      val: number,
      fmt: (v: number) => string
    ): void => {
      if (!el) return;
      if (animateNumbers) {
        animateCounterText(el, val, fmt);
      } else {
        el.textContent = fmt(val);
      }
    };
    setKpi(kpiTokens, rangeTokens, formatCompactNumber);
    setKpi(kpiRequests, rangeRequests, (v) => Math.round(v).toLocaleString("en-US"));
    setKpi(kpiActiveDays, activeDays, (v) => String(Math.round(v)));
    setKpi(kpiStreak, streak, (v) => `${Math.round(v)}d`);
    if (!hideCost && kpiCost) {
      setKpi(kpiCost, rangeCost, (v) => v.toFixed(2));
    }

    // Render month labels
    monthsEl.replaceChildren();
    let lastMonth = -1;
    const monthNames = [
      "1月",
      "2月",
      "3月",
      "4月",
      "5月",
      "6月",
      "7月",
      "8月",
      "9月",
      "10月",
      "11月",
      "12月",
    ];
    for (let col = 0; col < totalWeeks; col += 1) {
      const span = document.createElement("span");
      const firstReal = cellsData.find((c) => c.col === col && !c.pad);
      if (firstReal) {
        const m = Number(firstReal.date.slice(5, 7)) - 1;
        if (m !== lastMonth && (col === 0 || col > 1)) {
          span.textContent = monthNames[m] || "";
          lastMonth = m;
        }
      }
      monthsEl.appendChild(span);
    }

    // Render heatmap cells
    const frag = document.createDocumentFragment();
    for (const item of cellsData) {
      if (item.pad) {
        const pad = document.createElement("span");
        pad.className = "ai-cell ai-cell--pad";
        pad.setAttribute("aria-hidden", "true");
        frag.appendChild(pad);
        continue;
      }
      const val = item.point
        ? currentMetric === "requests"
          ? item.point.requests
          : item.point.tokens
        : 0;
      const lvl = levelFor(val);
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `ai-cell ai-cell--l${lvl}`;
      cell.style.setProperty("--col", String(item.col));
      cell.dataset.date = item.date;
      cell.dataset.tokens = String(item.point?.tokens ?? 0);
      cell.dataset.requests = String(item.point?.requests ?? 0);
      cell.dataset.cost = String(item.point?.cost ?? 0);
      cell.dataset.dayModel = item.point?.top_model ?? "";
      cell.setAttribute(
        "aria-label",
        `${item.date}: ${formatCompactNumber(item.point?.tokens ?? 0)} Tokens, ${item.point?.requests ?? 0} 次调用`
      );

      cell.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        if (activeCell) activeCell.classList.remove("is-focused");
        activeCell = cell;
        cell.classList.add("is-focused");
        positionTooltip(cell);
      });

      cell.addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeCell === cell && tooltipEl?.classList.contains("is-visible")) {
          hideTooltip();
          return;
        }
        if (activeCell) activeCell.classList.remove("is-focused");
        activeCell = cell;
        cell.classList.add("is-focused");
        positionTooltip(cell);
      });

      frag.appendChild(cell);
    }

    gridEl.replaceChildren(frag);
    applyModelHighlight();

    // Render model distribution bar & interactive legend
    if (modelsPanel && modelsBar && modelsLegend) {
      const modelEntries: AiModelPoint[] =
        rangeModelMap.size > 0
          ? Array.from(rangeModelMap.entries())
              .map(([name, tokens]) => ({ name, tokens }))
              .sort((a, b) => b.tokens - a.tokens)
              .slice(0, 6)
          : (dataset.models ?? []).slice(0, 6);

      const modelSum = modelEntries.reduce((acc, m) => acc + (m.tokens || 0), 0);
      modelsBar.replaceChildren();
      modelsLegend.replaceChildren();

      if (modelEntries.length > 0 && modelSum > 0) {
        modelEntries.forEach((m, i) => {
          const pct = (m.tokens / modelSum) * 100;
          const visual = resolveAiProviderVisual(m.name, modelPalette[i % modelPalette.length]);
          const color = visual.color;

          const seg = document.createElement("span");
          seg.className = "ai-models-bar__seg";
          seg.style.flexGrow = String(Math.max(pct, 2));
          seg.style.background = color;
          seg.dataset.modelName = m.name;
          modelsBar.appendChild(seg);

          const pill = document.createElement("button");
          pill.type = "button";
          pill.className = "ai-model-pill";
          pill.dataset.modelName = m.name;
          pill.appendChild(createProviderSvgElement(visual, 13));
          const txt = document.createElement("span");
          txt.textContent = `${m.name} ${pct.toFixed(pct >= 10 ? 0 : 1)}%`;
          pill.appendChild(txt);

          pill.addEventListener("pointerenter", () => {
            hoveredModel = m.name;
            applyModelHighlight();
          });
          pill.addEventListener("pointerleave", () => {
            hoveredModel = null;
            applyModelHighlight();
          });
          pill.addEventListener("click", () => {
            pinnedModel = pinnedModel === m.name ? null : m.name;
            applyModelHighlight();
          });
          modelsLegend.appendChild(pill);
        });
        modelsPanel.hidden = false;
      } else {
        modelsPanel.hidden = true;
      }
    }

    // Update sync status text
    if (syncTextEl) {
      const updated = dataset.updated_at
        ? new Date(dataset.updated_at)
        : null;
      const timeText =
        updated && !Number.isNaN(updated.getTime())
          ? `${updated.getFullYear()}-${String(updated.getMonth() + 1).padStart(2, "0")}-${String(updated.getDate()).padStart(2, "0")} ${String(updated.getHours()).padStart(2, "0")}:${String(updated.getMinutes()).padStart(2, "0")}`
          : "实时汇总";
      syncTextEl.textContent = sourceTag
        ? `${sourceTag} · ${timeText}`
        : `已同步 · ${timeText}`;
    }

    // Mobile: auto-scroll to rightmost latest week
    requestAnimationFrame(() => {
      if (scrollEl.scrollWidth > scrollEl.clientWidth) {
        scrollEl.scrollLeft = scrollEl.scrollWidth;
      }
    });
  };

  stageEl.addEventListener("pointerleave", () => {
    hideTooltip();
  });
  document.addEventListener("click", (e) => {
    const t = e.target as Node | null;
    if (t && !stageEl.contains(t)) {
      hideTooltip();
    }
  });

  // Wire segmented switches
  metricWrap?.querySelectorAll<HTMLButtonElement>("[data-ai-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-ai-metric") === "requests" ? "requests" : "tokens";
      if (next === currentMetric) return;
      currentMetric = next;
      metricWrap.querySelectorAll<HTMLButtonElement>("[data-ai-metric]").forEach((b) => {
        b.setAttribute("aria-selected", String(b === btn));
      });
      syncSegIndicator(metricWrap);
      renderHeatmap(false);
    });
  });

  rangeWrap?.querySelectorAll<HTMLButtonElement>("[data-ai-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-ai-range") === "365" ? 365 : 180;
      if (next === currentRange) return;
      currentRange = next;
      rangeWrap.querySelectorAll<HTMLButtonElement>("[data-ai-range]").forEach((b) => {
        b.setAttribute("aria-selected", String(b === btn));
      });
      syncSegIndicator(rangeWrap);
      renderHeatmap(false);
    });
  });

  requestAnimationFrame(() => {
    syncSegIndicator(metricWrap);
    syncSegIndicator(rangeWrap);
  });
  window.addEventListener(
    "resize",
    () => {
      syncSegIndicator(metricWrap);
      syncSegIndicator(rangeWrap);
    },
    { passive: true }
  );

  const loadSnapshot = (): AiTelemetryData | null => {
    if (!snapshotEl) return null;
    const raw = (snapshotEl.textContent || "").trim();
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as AiTelemetryData;
      if (parsed && Array.isArray(parsed.days)) {
        return parsed;
      }
    } catch {
      // Ignore malformed snapshot JSON
    }
    return null;
  };

  const triggerRevealOnce = (): void => {
    if (hasRevealed || !dataset) return;
    hasRevealed = true;
    renderHeatmap(true);
    if (!prefersReducedMotion()) {
      gridEl.classList.add("is-animating");
      window.setTimeout(() => gridEl.classList.remove("is-animating"), 700);
    }
  };

  const mountWithReveal = (): void => {
    if (typeof IntersectionObserver !== "undefined" && !prefersReducedMotion()) {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            io.disconnect();
            triggerRevealOnce();
          }
        },
        { threshold: 0.15 }
      );
      io.observe(rootCard);
    } else {
      triggerRevealOnce();
    }
  };

  const hydrateData = async (): Promise<void> => {
    const localSnap = loadSnapshot();
    if (dataUrl) {
      const cacheKey = `zyyo-ai-cache:${dataUrl}`;
      try {
        const cachedRaw = window.sessionStorage.getItem(cacheKey);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as { ts: number; data: AiTelemetryData };
          if (cached && Date.now() - cached.ts < 5 * 60 * 1000 && Array.isArray(cached.data?.days)) {
            dataset = cached.data;
            sourceTag = "远程同步（缓存）";
            mountWithReveal();
            return;
          }
        }
      } catch {
        // Ignore sessionStorage errors
      }
      try {
        const resp = await fetch(dataUrl, { headers: { Accept: "application/json" } });
        if (resp.ok) {
          const remote = (await resp.json()) as AiTelemetryData;
          if (remote && Array.isArray(remote.days)) {
            dataset = remote;
            sourceTag = "远程实时同步";
            try {
              window.sessionStorage.setItem(
                cacheKey,
                JSON.stringify({ ts: Date.now(), data: remote })
              );
            } catch {
              // Ignore quota errors
            }
            mountWithReveal();
            return;
          }
        }
      } catch {
        // Fallback silently to local snapshot or demo
      }
    }

    if (localSnap) {
      dataset = localSnap;
      sourceTag = "快照同步";
      mountWithReveal();
      return;
    }

    if (allowDemo) {
      dataset = generateDemoAiTelemetry();
      sourceTag = "演示模式";
      mountWithReveal();
      return;
    }

    if (sectionEl) sectionEl.hidden = true;
  };

  void hydrateData();
}

document.documentElement.classList.add("js-ready");
initBrandAdminEntry();
initNavbarScroll();
initMobileNav();
initThemeControls();
initPoliceIcpLink();
initGreetingAndClock();
initSiteCategoryTabs();
initProjectFilters();
initAiUsageHeatmap();
initMarkdownBlocks();
initImageLightbox();
initProjectDetailModal();
initContactInteractions();
initPointerCraft();
initClickEffect();
initBackToTop();
