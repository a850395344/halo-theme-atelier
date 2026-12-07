import type {
  HaloAttachmentSummary,
  HaloSinglePageOption,
  ProjectDetailBlock,
  ProjectItem,
  ThemeJsonConfig,
} from "../types";

export const THEME_NAME = "theme-vcard-portfolio";

function readXsrfToken(): string {
  if (typeof document === "undefined") {
    return "";
  }
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

async function haloRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const method = (options.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const xsrf = readXsrfToken();
    if (xsrf) {
      headers.set("X-XSRF-TOKEN", xsrf);
    }
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`;
    try {
      const errBody = await response.json();
      detail = errBody?.detail || errBody?.message || errBody?.title || detail;
    } catch {
      // Ignore non-JSON error responses
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return {} as T;
  }
  const text = await response.text();
  if (!text) {
    return {} as T;
  }
  return JSON.parse(text) as T;
}

export function createDefaultConfig(): ThemeJsonConfig {
  return {
    profile: {
      avatar: "",
      display_name: "",
      role_title: "软件开发者",
      bio: "",
      location: "",
      since_year: "",
      tags: [],
      welcome_prefix: "Hello, I'm",
      welcome_highlight: "",
      welcome_suffix: "",
      welcome_subtitle: "专注于构建简洁实用的软件工具、开源工程与个人服务。",
      show_greeting_badge: true,
    },
    social: {
      links: [],
    },
    sites: {
      categories: [
        {
          name: "常用站点",
          description: "日常维护的服务、主页与工具入口",
        },
      ],
      items: [],
    },
    projects: {
      items: [],
    },
    skills: {
      items: [],
    },
    timeline: {
      intro: "",
      items: [],
    },
    contact: {
      headline: "欢迎咨询软件试用、技术交流与定制合作",
      status_text: "工作日在线 · 欢迎交流",
      description: "",
      services: "",
      email: "",
      wechat_id: "",
      qq_number: "",
      qr_image: "",
      qr_caption: "微信扫码联系 / 技术支持",
      qr_secondary_image: "",
      qr_secondary_caption: "更新通知与交流群",
    },
    appearance: {
      theme_preset: "dark",
      default_color_mode: "dark",
      bg_type: "gradient",
      bg_image: "",
      bg_blur: "12",
      hero_bg: "",
      portal_bg: "",
      footer_bg: "",
      show_portal_art: false,
      card_blur: true,
      click_effect: true,
      show_sites: true,
      show_projects: true,
      show_skills: true,
      show_timeline: true,
      show_contact: true,
      sites_title: "常用站点与引导",
      projects_title: "软件作品与项目",
      skills_title: "技术栈与工具",
      timeline_title: "开发历程与里程碑",
      contact_title: "联系与技术支持",
      icp: "",
      police_icp: "",
      footer_note: "",
    },
  };
}

export function normalizeConfig(
  raw: Partial<ThemeJsonConfig> | null | undefined
): ThemeJsonConfig {
  const defaults = createDefaultConfig();
  const source = raw && typeof raw === "object" ? raw : {};

  return {
    ...source,
    profile: {
      ...defaults.profile,
      ...(source.profile ?? {}),
      tags: Array.isArray(source.profile?.tags)
        ? source.profile!.tags.map((item) => ({
            label: typeof item?.label === "string" ? item.label : "",
          }))
        : [],
      show_greeting_badge: source.profile?.show_greeting_badge !== false,
    },
    social: {
      ...defaults.social,
      ...(source.social ?? {}),
      links: Array.isArray(source.social?.links)
        ? source.social!.links.map((item) => ({
            label: item?.label ?? "",
            url: item?.url ?? "",
            icon: item?.icon ?? "link",
          }))
        : [],
    },
    sites: {
      ...defaults.sites,
      ...(source.sites ?? {}),
      categories:
        Array.isArray(source.sites?.categories) &&
        source.sites!.categories.length > 0
          ? source.sites!.categories.map((cat) => ({
              name: cat?.name ?? "",
              description: cat?.description ?? "",
            }))
          : defaults.sites.categories,
      items: Array.isArray(source.sites?.items)
        ? source.sites!.items.map((site) => ({
            title: site?.title ?? "",
            category: site?.category ?? "常用站点",
            description: site?.description ?? "",
            url: site?.url ?? "",
            icon: site?.icon ?? "globe",
            icon_url: site?.icon_url ?? "",
            new_tab: site?.new_tab !== false,
          }))
        : [],
    },
    projects: {
      ...defaults.projects,
      ...(source.projects ?? {}),
          items: Array.isArray(source.projects?.items)
        ? source.projects!.items.map((proj) => ({
            title: proj?.title ?? "",
            slug: proj?.slug ?? "",
            visible: proj?.visible !== false,
            cover: proj?.cover ?? "",
            summary: proj?.summary ?? "",
            type: proj?.type ?? "开源软件",
            ownership: typeof proj?.ownership === "string" ? proj.ownership : "",
            status: proj?.status ?? "维护中",
            version: proj?.version ?? "",
            stack: proj?.stack ?? "",
            role: proj?.role ?? "",
            period: proj?.period ?? "",
            repo_url: proj?.repo_url ?? "",
            demo_url: proj?.demo_url ?? "",
            docs_url: proj?.docs_url ?? "",
            download_url: proj?.download_url ?? "",
            description: proj?.description ?? "",
            blocks: Array.isArray(proj?.blocks)
              ? proj!.blocks.map((blk: Partial<ProjectDetailBlock>) => ({
                  text: typeof blk?.text === "string" ? blk.text : "",
                  image: typeof blk?.image === "string" ? blk.image : "",
                  caption: typeof blk?.caption === "string" ? blk.caption : "",
                }))
              : [],
            page_name: proj?.page_name ?? "",
          }))
        : [],
    },
    skills: {
      ...defaults.skills,
      ...(source.skills ?? {}),
      items: Array.isArray(source.skills?.items)
        ? source.skills!.items.map((group) => ({
            category: group?.category ?? "",
            tags: group?.tags ?? "",
          }))
        : [],
    },
    timeline: {
      ...defaults.timeline,
      ...(source.timeline ?? {}),
      intro: typeof source.timeline?.intro === "string" ? source.timeline.intro : "",
      items: Array.isArray(source.timeline?.items)
        ? source.timeline!.items.map((node) => ({
            period: typeof node?.period === "string" ? node.period : "",
            title: typeof node?.title === "string" ? node.title : "",
            org: typeof node?.org === "string" ? node.org : "",
            description:
              typeof node?.description === "string" ? node.description : "",
            tags: typeof node?.tags === "string" ? node.tags : "",
            highlight: node?.highlight === true,
          }))
        : [],
    },
    contact: {
      ...defaults.contact,
      ...(source.contact ?? {}),
      headline:
        typeof source.contact?.headline === "string"
          ? source.contact.headline
          : defaults.contact.headline,
      status_text:
        typeof source.contact?.status_text === "string"
          ? source.contact.status_text
          : defaults.contact.status_text,
      description:
        typeof source.contact?.description === "string"
          ? source.contact.description
          : "",
      services:
        typeof source.contact?.services === "string"
          ? source.contact.services
          : "",
      email:
        typeof source.contact?.email === "string" ? source.contact.email : "",
      wechat_id:
        typeof source.contact?.wechat_id === "string"
          ? source.contact.wechat_id
          : "",
      qq_number:
        typeof source.contact?.qq_number === "string"
          ? source.contact.qq_number
          : "",
      qr_image:
        typeof source.contact?.qr_image === "string"
          ? source.contact.qr_image
          : "",
      qr_caption:
        typeof source.contact?.qr_caption === "string"
          ? source.contact.qr_caption
          : defaults.contact.qr_caption,
      qr_secondary_image:
        typeof source.contact?.qr_secondary_image === "string"
          ? source.contact.qr_secondary_image
          : "",
      qr_secondary_caption:
        typeof source.contact?.qr_secondary_caption === "string"
          ? source.contact.qr_secondary_caption
          : defaults.contact.qr_secondary_caption,
    },
    appearance: {
      ...defaults.appearance,
      ...(source.appearance ?? {}),
      bg_blur: String(source.appearance?.bg_blur ?? defaults.appearance.bg_blur),
      hero_bg: source.appearance?.hero_bg ?? "",
      portal_bg: source.appearance?.portal_bg ?? "",
      footer_bg: source.appearance?.footer_bg ?? "",
      show_portal_art: source.appearance?.show_portal_art === true,
      card_blur: source.appearance?.card_blur !== false,
      click_effect: source.appearance?.click_effect !== false,
      show_sites: source.appearance?.show_sites !== false,
      show_projects: source.appearance?.show_projects !== false,
      show_skills: source.appearance?.show_skills !== false,
      show_timeline: source.appearance?.show_timeline !== false,
      show_contact: source.appearance?.show_contact !== false,
    },
  };
}

export async function fetchThemeJsonConfig(): Promise<ThemeJsonConfig> {
  const data = await haloRequest<Partial<ThemeJsonConfig>>(
    `/apis/api.console.halo.run/v1alpha1/themes/${THEME_NAME}/json-config`
  );
  return normalizeConfig(data);
}

export async function saveThemeJsonConfig(
  config: ThemeJsonConfig
): Promise<ThemeJsonConfig> {
  const updated = await haloRequest<Partial<ThemeJsonConfig>>(
    `/apis/api.console.halo.run/v1alpha1/themes/${THEME_NAME}/json-config`,
    {
      method: "PUT",
      body: JSON.stringify(config),
    }
  );
  return normalizeConfig(
    updated && Object.keys(updated).length ? updated : config
  );
}

export async function fetchThemeActivationState(): Promise<{
  installed: boolean;
  activated: boolean;
  version: string;
}> {
  const [activated, theme] = await Promise.all([
    haloRequest<{ metadata?: { name?: string }; spec?: { version?: string } }>(
      `/apis/api.console.halo.run/v1alpha1/themes/-/activation`
    ).catch(() => null),
    haloRequest<{ spec?: { version?: string } }>(
      `/apis/theme.halo.run/v1alpha1/themes/${THEME_NAME}`
    ).catch(() => null),
  ]);

  const isActivated = activated?.metadata?.name === THEME_NAME;
  return {
    installed: Boolean(theme || isActivated),
    activated: isActivated,
    version:
      theme?.spec?.version ??
      (isActivated ? activated?.spec?.version : "") ??
      "",
  };
}

export async function fetchImageAttachments(
  keyword = ""
): Promise<HaloAttachmentSummary[]> {
  const params = new URLSearchParams({
    page: "1",
    size: "40",
    accepts: "image/*",
  });
  if (keyword.trim()) {
    params.set("keyword", keyword.trim());
  }
  const result = await haloRequest<{ items?: HaloAttachmentSummary[] }>(
    `/apis/api.console.halo.run/v1alpha1/attachments?${params.toString()}`
  );
  return Array.isArray(result?.items) ? result.items : [];
}

async function resolveDefaultPolicyName(): Promise<string> {
  try {
    const res = await haloRequest<{
      items?: Array<{ metadata?: { name?: string } }>;
    }>(`/apis/storage.halo.run/v1alpha1/policies?page=1&size=10`);
    const first = res?.items?.[0]?.metadata?.name;
    return first || "default-policy";
  } catch {
    return "default-policy";
  }
}

export async function uploadAttachmentFile(file: File): Promise<string> {
  const policyName = await resolveDefaultPolicyName();
  const body = new FormData();
  body.append("file", file);
  body.append("policyName", policyName);

  const uploaded = await haloRequest<HaloAttachmentSummary>(
    `/apis/api.console.halo.run/v1alpha1/attachments/upload`,
    {
      method: "POST",
      body,
    }
  );

  if (uploaded?.status?.permalink) {
    return uploaded.status.permalink;
  }

  const name = uploaded?.metadata?.name;
  if (name) {
    for (let i = 0; i < 6; i += 1) {
      await new Promise((r) => window.setTimeout(r, 250));
      const detail = await haloRequest<HaloAttachmentSummary>(
        `/apis/storage.halo.run/v1alpha1/attachments/${name}`
      ).catch(() => null);
      if (detail?.status?.permalink) {
        return detail.status.permalink;
      }
    }
  }
  throw new Error("文件已上传，但尚未生成访问地址，请刷新附件列表选择。");
}

export async function uploadImageAttachment(file: File): Promise<string> {
  return uploadAttachmentFile(file);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineMarkdownHtml(raw: string): string {
  return escapeHtml(raw)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function renderMarkdownBlockHtml(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  let codeLines: string[] = [];
  let para: string[] = [];

  const flushPara = () => {
    if (!para.length) return;
    out.push(`<p>${para.map(formatInlineMarkdownHtml).join("<br/>")}</p>`);
    para = [];
  };
  const flushList = () => {
    if (!inList) return;
    out.push("</ul>");
    inList = false;
  };
  const flushCode = () => {
    out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    codeLines = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```")) {
      flushPara();
      flushList();
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const lMatch = trimmed.match(/^[-*]\s+(.+)$/);
    const qMatch = trimmed.match(/^>\s*(.+)$/);
    if (!trimmed) {
      flushPara();
      flushList();
    } else if (/^[-*_]{3,}$/.test(trimmed)) {
      flushPara();
      flushList();
      out.push("<hr/>");
    } else if (qMatch) {
      flushPara();
      flushList();
      out.push(`<blockquote>${formatInlineMarkdownHtml(qMatch[1])}</blockquote>`);
    } else if (hMatch) {
      flushPara();
      flushList();
      const lvl = Math.min(hMatch[1].length + 1, 4);
      out.push(`<h${lvl}>${formatInlineMarkdownHtml(hMatch[2])}</h${lvl}>`);
    } else if (lMatch) {
      flushPara();
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${formatInlineMarkdownHtml(lMatch[1])}</li>`);
    } else {
      flushList();
      para.push(rawLine);
    }
  }
  if (inCode) flushCode();
  flushPara();
  flushList();
  return out.join("\n");
}

function compileProjectDetailHtml(proj: ProjectItem): string {
  const parts: string[] = [];
  if (proj.summary.trim()) {
    parts.push(`<p><strong>${escapeHtml(proj.summary.trim())}</strong></p>`);
  }
  if (proj.description.trim()) {
    parts.push(renderMarkdownBlockHtml(proj.description.trim()));
  }
  for (const blk of proj.blocks) {
    if (blk.image.trim()) {
      const alt = escapeHtml(blk.caption.trim() || proj.title || "项目截图");
      const cap = blk.caption.trim()
        ? `<figcaption>${escapeHtml(blk.caption.trim())}</figcaption>`
        : "";
      parts.push(
        `<figure><img src="${escapeHtml(blk.image.trim())}" alt="${alt}" />${cap}</figure>`
      );
    }
    if (blk.text.trim()) {
      parts.push(renderMarkdownBlockHtml(blk.text.trim()));
    }
  }
  if (parts.length === 0) {
    parts.push(`<p>${escapeHtml(proj.title || "软件项目详情")}</p>`);
  }
  return parts.join("\n");
}

function makeSlug(rawTitle: string, fallbackIdx = 1): string {
  const ascii = rawTitle
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii
    ? `project-${ascii}`
    : `project-${fallbackIdx}-${Date.now().toString(36).slice(-4)}`;
}

export async function syncProjectSinglePage(
  proj: ProjectItem,
  indexHint = 0
): Promise<{ pageName: string; slug: string; permalink: string }> {
  const htmlBody = compileProjectDetailHtml(proj);
  const slug = proj.slug.trim() || makeSlug(proj.title, indexHint + 1);
  const title = proj.title.trim() || "软件项目";
  const annotations: Record<string, string> = {
    vcard_project_type: proj.type || "",
    vcard_project_ownership: proj.ownership || "",
    vcard_project_status: proj.status || "",
    vcard_project_version: proj.version || "",
    vcard_project_stack: proj.stack || "",
    vcard_project_role: proj.role || "",
    vcard_project_period: proj.period || "",
    vcard_project_repo: proj.repo_url || "",
    vcard_project_demo: proj.demo_url || "",
    vcard_project_docs: proj.docs_url || "",
    vcard_project_download: proj.download_url || "",
  };

  if (proj.page_name.trim()) {
    try {
      const existing = await haloRequest<{
        metadata: { name: string; annotations?: Record<string, string>; [k: string]: unknown };
        spec: { [k: string]: unknown };
        status?: { permalink?: string };
        [k: string]: unknown;
      }>(`/apis/content.halo.run/v1alpha1/singlepages/${proj.page_name.trim()}`);

      existing.metadata.annotations = {
        ...(existing.metadata.annotations ?? {}),
        ...annotations,
      };
      existing.spec = {
        ...existing.spec,
        title,
        cover: proj.cover || "",
        template: "page_project",
      };

      await haloRequest(
        `/apis/content.halo.run/v1alpha1/singlepages/${existing.metadata.name}`,
        {
          method: "PUT",
          body: JSON.stringify(existing),
        }
      );

      await haloRequest(
        `/apis/api.console.halo.run/v1alpha1/singlepages/${existing.metadata.name}/content`,
        {
          method: "PUT",
          body: JSON.stringify({
            raw: htmlBody,
            content: htmlBody,
            rawType: "HTML",
          }),
        }
      );

      const published = await haloRequest<{
        metadata: { name: string };
        spec?: { slug?: string };
        status?: { permalink?: string };
      }>(
        `/apis/api.console.halo.run/v1alpha1/singlepages/${existing.metadata.name}/publish`,
        { method: "PUT" }
      );

      return {
        pageName: existing.metadata.name,
        slug: published?.spec?.slug || String(existing.spec.slug || slug),
        permalink:
          published?.status?.permalink ||
          existing.status?.permalink ||
          `/${slug}`,
      };
    } catch {
      // Fallback to creating a fresh SinglePage if the linked page no longer exists
    }
  }

  const created = await haloRequest<{
    metadata: { name: string };
    spec?: { slug?: string };
    status?: { permalink?: string };
  }>(`/apis/api.console.halo.run/v1alpha1/singlepages`, {
    method: "POST",
    body: JSON.stringify({
      page: {
        apiVersion: "content.halo.run/v1alpha1",
        kind: "SinglePage",
        metadata: {
          generateName: "project-",
          annotations,
        },
        spec: {
          title,
          slug,
          template: "page_project",
          cover: proj.cover || "",
          deleted: false,
          publish: false,
          pinned: false,
          allowComment: true,
          visible: "PUBLIC",
          priority: 0,
          excerpt: {
            autoGenerate: !proj.summary.trim(),
            raw: proj.summary.trim(),
          },
        },
      },
      content: {
        raw: htmlBody,
        content: htmlBody,
        rawType: "HTML",
      },
    }),
  });

  const published = await haloRequest<{
    metadata: { name: string };
    spec?: { slug?: string };
    status?: { permalink?: string };
  }>(
    `/apis/api.console.halo.run/v1alpha1/singlepages/${created.metadata.name}/publish`,
    { method: "PUT" }
  );

  return {
    pageName: created.metadata.name,
    slug: published?.spec?.slug || created?.spec?.slug || slug,
    permalink:
      published?.status?.permalink ||
      created?.status?.permalink ||
      `/${slug}`,
  };
}

export async function fetchSinglePages(): Promise<HaloSinglePageOption[]> {
  const params = new URLSearchParams({
    page: "1",
    size: "100",
  });
  const result = await haloRequest<{ items?: Array<Record<string, unknown>> }>(
    `/apis/api.console.halo.run/v1alpha1/singlepages?${params.toString()}`
  );
  const rawItems = Array.isArray(result?.items) ? result.items : [];
  const normalized: HaloSinglePageOption[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") continue;
    const wrapped =
      (entry.singlePage as Record<string, unknown> | undefined) ??
      (entry.page as Record<string, unknown> | undefined) ??
      entry;
    const meta = wrapped?.metadata as Record<string, unknown> | undefined;
    const spec = wrapped?.spec as Record<string, unknown> | undefined;
    const status = wrapped?.status as Record<string, unknown> | undefined;
    const name = typeof meta?.name === "string" ? meta.name : "";
    if (!name) continue;
    const title = typeof spec?.title === "string" ? spec.title : name;
    const slug = typeof spec?.slug === "string" ? spec.slug : "";
    const permalink =
      typeof status?.permalink === "string"
        ? status.permalink
        : slug
          ? `/${slug}`
          : "";
    normalized.push({ name, title, slug, permalink });
  }
  return normalized;
}
