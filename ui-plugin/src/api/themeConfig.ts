import type {
  AiUsageDataset,
  AiUsageDayEntry,
  AiUsageModelSummary,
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
      brand_logo: "",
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
    ai_usage: {
      subtitle: "记录日常 AI 工程协作节奏、Token 吞吐与主力模型分布。",
      data_url: "",
      default_range: "180",
      default_metric: "tokens",
      hide_cost: true,
      currency: "USD",
      demo_preview: false,
      snapshot_json: "",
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
      click_effect: false,
      show_sites: true,
      show_projects: true,
      show_skills: true,
      show_ai_usage: true,
      show_timeline: true,
      show_contact: true,
      sites_title: "常用站点与引导",
      projects_title: "软件作品与项目",
      skills_title: "技术栈与工具",
      ai_usage_title: "AI 协作用量",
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
      brand_logo:
        typeof source.profile?.brand_logo === "string"
          ? source.profile.brand_logo
          : "",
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
            featured: proj?.featured === true,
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
            platform: typeof proj?.platform === "string" ? proj.platform : "",
            package_size: typeof proj?.package_size === "string" ? proj.package_size : "",
            mirror_url: typeof proj?.mirror_url === "string" ? proj.mirror_url : "",
            mirror_code: typeof proj?.mirror_code === "string" ? proj.mirror_code : "",
            changelog: typeof proj?.changelog === "string" ? proj.changelog : "",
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
    ai_usage: {
      ...defaults.ai_usage,
      ...(source.ai_usage ?? {}),
      subtitle:
        typeof source.ai_usage?.subtitle === "string"
          ? source.ai_usage.subtitle
          : defaults.ai_usage.subtitle,
      data_url:
        typeof source.ai_usage?.data_url === "string"
          ? source.ai_usage.data_url
          : "",
      default_range: source.ai_usage?.default_range === "365" ? "365" : "180",
      default_metric:
        source.ai_usage?.default_metric === "requests" ? "requests" : "tokens",
      hide_cost: source.ai_usage?.hide_cost !== false,
      currency:
        typeof source.ai_usage?.currency === "string" &&
        source.ai_usage.currency.trim()
          ? source.ai_usage.currency.trim()
          : "USD",
      demo_preview: source.ai_usage?.demo_preview === true,
      snapshot_json:
        typeof source.ai_usage?.snapshot_json === "string"
          ? source.ai_usage.snapshot_json
          : "",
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
      click_effect: source.appearance?.click_effect === true,
      show_sites: source.appearance?.show_sites !== false,
      show_projects: source.appearance?.show_projects !== false,
      show_skills: source.appearance?.show_skills !== false,
      show_ai_usage: source.appearance?.show_ai_usage !== false,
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

function formatInlineMarkdownHtml(raw: string): string {
  const tokenRe =
    /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g;
  let out = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(raw)) !== null) {
    if (match.index > last) {
      out += escapeHtml(raw.slice(last, match.index));
    }
    const token = match[0];
    if (token.startsWith("![")) {
      const m = token.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      const safe = m ? sanitizeHref(m[2]) : "";
      if (m && safe) {
        out += `<img src="${escapeHtml(safe)}" alt="${escapeHtml(m[1])}" loading="lazy" />`;
      } else {
        out += escapeHtml(token);
      }
    } else if (token.startsWith("[")) {
      const m = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const safe = m ? sanitizeHref(m[2]) : "";
      if (m && safe) {
        const external =
          safe.startsWith("http://") || safe.startsWith("https://")
            ? ' target="_blank" rel="noopener noreferrer"'
            : "";
        out += `<a href="${escapeHtml(safe)}"${external}>${escapeHtml(m[1])}</a>`;
      } else {
        out += escapeHtml(token);
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
      out += `<strong>${escapeHtml(token.slice(2, -2))}</strong>`;
    } else if (token.startsWith("*") && token.endsWith("*")) {
      out += `<em>${escapeHtml(token.slice(1, -1))}</em>`;
    } else if (token.startsWith("`") && token.endsWith("`")) {
      out += `<code>${escapeHtml(token.slice(1, -1))}</code>`;
    } else {
      out += escapeHtml(token);
    }
    last = match.index + token.length;
  }
  if (last < raw.length) {
    out += escapeHtml(raw.slice(last));
  }
  return out;
}

function splitTableRow(line: string): string[] {
  const cleaned = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return cleaned.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") && !trimmed.includes("-")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function renderMarkdownBlockHtml(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let listTag: "ul" | "ol" | null = null;
  let inCode = false;
  let codeLines: string[] = [];
  let para: string[] = [];

  const flushPara = () => {
    if (!para.length) return;
    out.push(`<p>${para.map(formatInlineMarkdownHtml).join("<br/>")}</p>`);
    para = [];
  };
  const flushList = () => {
    if (!listTag) return;
    out.push(`</${listTag}>`);
    listTag = null;
  };
  const flushCode = () => {
    out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    codeLines = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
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

    // Markdown table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      flushPara();
      flushList();
      const headers = splitTableRow(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      i -= 1;
      const thead = `<thead><tr>${headers
        .map((h) => `<th>${formatInlineMarkdownHtml(h)}</th>`)
        .join("")}</tr></thead>`;
      const tbody = rows.length
        ? `<tbody>${rows
            .map(
              (r) =>
                `<tr>${headers
                  .map((_, ci) => `<td>${formatInlineMarkdownHtml(r[ci] ?? "")}</td>`)
                  .join("")}</tr>`
            )
            .join("")}</tbody>`
        : "";
      out.push(`<div class="prose-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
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
    } else if (ulMatch) {
      flushPara();
      if (listTag !== "ul") {
        flushList();
        out.push("<ul>");
        listTag = "ul";
      }
      out.push(`<li>${formatInlineMarkdownHtml(ulMatch[1])}</li>`);
    } else if (olMatch) {
      flushPara();
      if (listTag !== "ol") {
        flushList();
        out.push("<ol>");
        listTag = "ol";
      }
      out.push(`<li>${formatInlineMarkdownHtml(olMatch[1])}</li>`);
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

export function computeProjectSyncSignature(proj: ProjectItem): string {
  return JSON.stringify({
    title: proj.title,
    cover: proj.cover,
    summary: proj.summary,
    type: proj.type,
    ownership: proj.ownership,
    status: proj.status,
    version: proj.version,
    stack: proj.stack,
    role: proj.role,
    period: proj.period,
    repo_url: proj.repo_url,
    demo_url: proj.demo_url,
    docs_url: proj.docs_url,
    download_url: proj.download_url,
    platform: proj.platform,
    package_size: proj.package_size,
    mirror_url: proj.mirror_url,
    mirror_code: proj.mirror_code,
    changelog: proj.changelog,
    description: proj.description,
    blocks: proj.blocks,
  });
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
    vcard_project_platform: proj.platform || "",
    vcard_project_package_size: proj.package_size || "",
    vcard_project_mirror_url: proj.mirror_url || "",
    vcard_project_mirror_code: proj.mirror_code || "",
    vcard_project_changelog: proj.changelog || "",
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

export type AiUsageAdapterType =
  | "standard"
  | "openai"
  | "oneapi"
  | "openrouter"
  | "csv";

function normalizeDateString(raw: unknown): string {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return "";
}

function normalizeModelFamily(raw: string): string {
  const s = raw.trim();
  if (!s) return "Other";
  const lower = s.toLowerCase();
  if (lower.includes("gemini") || lower.includes("google")) return "Gemini";
  if (lower.includes("claude") || lower.includes("anthropic")) return "Claude";
  if (lower.includes("反重力") || lower.includes("antigravity")) return "反重力";
  if (lower.includes("opencode")) return "OpenCode";
  if (lower.includes("cursor")) return "Cursor";
  if (lower.includes("copilot")) return "Copilot";
  if (lower.includes("grok") || lower.includes("xai")) return "Grok";
  if (lower.includes("openrouter")) return "OpenRouter";
  if (
    lower.includes("codex") ||
    lower.includes("gpt") ||
    lower.includes("openai") ||
    /\bo[134](?:-|$|\b)/.test(lower)
  ) {
    return "OpenAI / GPT";
  }
  if (lower.includes("deepseek") || lower.includes("深度求索")) return "DeepSeek";
  if (lower.includes("qwen") || lower.includes("通义")) return "通义千问";
  if (lower.includes("kimi") || lower.includes("moonshot")) return "Kimi";
  if (lower.includes("glm") || lower.includes("zhipu") || lower.includes("智谱")) return "智谱 GLM";
  if (lower.includes("doubao") || lower.includes("豆包") || lower.includes("火山")) return "豆包";
  if (lower.includes("minimax")) return "MiniMax";
  if (lower.includes("mistral")) return "Mistral";
  if (lower.includes("llama")) return "Llama";
  if (lower.includes("perplexity")) return "Perplexity";
  if (lower.includes("siliconflow") || lower.includes("硅基")) return "硅基流动";
  return s.length > 24 ? s.slice(0, 24) : s;
}

export function finalizeAiUsageDataset(
  daysMap: Map<string, AiUsageDayEntry>,
  currency = "USD"
): AiUsageDataset {
  const days = Array.from(daysMap.values())
    .filter((d) => d.date && (d.tokens > 0 || d.requests > 0))
    .sort((a, b) => a.date.localeCompare(b.date));

  const modelTotals = new Map<string, { tokens: number; requests: number }>();
  let totalTokens = 0;
  let totalRequests = 0;
  let totalCost = 0;

  for (const day of days) {
    totalTokens += day.tokens;
    totalRequests += day.requests;
    totalCost += day.cost;

    if (day.models && Object.keys(day.models).length > 0) {
      let bestName = day.top_model || "Other";
      let bestVal = -1;
      for (const [mName, mTokens] of Object.entries(day.models)) {
        const cur = modelTotals.get(mName) ?? { tokens: 0, requests: 0 };
        cur.tokens += mTokens;
        modelTotals.set(mName, cur);
        if (mTokens > bestVal) {
          bestVal = mTokens;
          bestName = mName;
        }
      }
      day.top_model = bestName;
    } else if (day.top_model) {
      const fam = normalizeModelFamily(day.top_model);
      day.top_model = fam;
      const cur = modelTotals.get(fam) ?? { tokens: 0, requests: 0 };
      cur.tokens += day.tokens || day.requests;
      cur.requests += day.requests;
      modelTotals.set(fam, cur);
    }
  }

  const models: AiUsageModelSummary[] = Array.from(modelTotals.entries())
    .map(([name, val]) => ({
      name,
      tokens: Math.round(val.tokens),
      requests: Math.round(val.requests),
    }))
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 6);

  // Compute active streak up to today or yesterday
  const daySet = new Set(days.map((d) => d.date));
  let streak = 0;
  const cursor = new Date();
  const todayStr = cursor.toISOString().slice(0, 10);
  if (!daySet.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (daySet.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    updated_at: new Date().toISOString(),
    currency,
    summary: {
      total_tokens: Math.round(totalTokens),
      total_requests: Math.round(totalRequests),
      total_cost: Number(totalCost.toFixed(2)),
      active_days: days.length,
      current_streak: streak,
    },
    models,
    days: days.map((d) => ({
      date: d.date,
      tokens: Math.round(d.tokens),
      requests: Math.round(d.requests),
      cost: Number(d.cost.toFixed(4)),
      top_model: d.top_model || "Gemini",
      ...(d.models && Object.keys(d.models).length > 0 ? { models: d.models } : {}),
    })),
  };
}

function accumulateDay(
  daysMap: Map<string, AiUsageDayEntry>,
  date: string,
  tokens: number,
  requests: number,
  cost: number,
  modelRaw: string
): void {
  if (!date) return;
  const model = normalizeModelFamily(modelRaw || "Gemini");
  const existing = daysMap.get(date) ?? {
    date,
    tokens: 0,
    requests: 0,
    cost: 0,
    top_model: model,
    models: {},
  };
  existing.tokens += Math.max(0, Number.isFinite(tokens) ? tokens : 0);
  existing.requests += Math.max(0, Number.isFinite(requests) ? requests : 0);
  existing.cost += Math.max(0, Number.isFinite(cost) ? cost : 0);
  existing.models = existing.models ?? {};
  existing.models[model] =
    (existing.models[model] ?? 0) + Math.max(1, Number.isFinite(tokens) ? tokens : requests);
  daysMap.set(date, existing);
}

export function parseAiUsageInput(
  rawText: string,
  adapter: AiUsageAdapterType = "standard",
  currency = "USD"
): AiUsageDataset {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return finalizeAiUsageDataset(new Map(), currency);
  }

  const daysMap = new Map<string, AiUsageDayEntry>();

  if (adapter === "csv" || (!trimmed.startsWith("{") && !trimmed.startsWith("["))) {
    const lines = trimmed.replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim());
    if (lines.length < 2) {
      throw new Error("CSV 内容至少需要包含表头与一行数据（例如：date,tokens,requests,cost,model）。");
    }
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ""));
    const findIdx = (patterns: RegExp[]) =>
      headers.findIndex((h) => patterns.some((re) => re.test(h)));
    const dateIdx = findIdx([/date/, /day/, /time/, /日期/]);
    const tokIdx = findIdx([/total.?token/, /token/, /用量/]);
    const inTokIdx = findIdx([/input.?token|prompt.?token/]);
    const outTokIdx = findIdx([/output.?token|completion.?token/]);
    const reqIdx = findIdx([/request|count|calls|次数/]);
    const costIdx = findIdx([/cost|usd|amount|spend|费用/]);
    const modelIdx = findIdx([/model|provider|模型/]);

    if (dateIdx < 0) {
      throw new Error("CSV 表头未识别到日期列（需要 date / day / 日期 列）。");
    }

    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const date = normalizeDateString(cols[dateIdx]);
      if (!date) continue;
      let tokens = tokIdx >= 0 ? Number(cols[tokIdx]) || 0 : 0;
      if (tokens === 0 && (inTokIdx >= 0 || outTokIdx >= 0)) {
        tokens =
          (inTokIdx >= 0 ? Number(cols[inTokIdx]) || 0 : 0) +
          (outTokIdx >= 0 ? Number(cols[outTokIdx]) || 0 : 0);
      }
      const requests = reqIdx >= 0 ? Number(cols[reqIdx]) || 1 : 1;
      const cost = costIdx >= 0 ? Number(cols[costIdx]) || 0 : 0;
      const model = modelIdx >= 0 ? cols[modelIdx] : "Gemini";
      accumulateDay(daysMap, date, tokens, requests, cost, model);
    }
    return finalizeAiUsageDataset(daysMap, currency);
  }

  const parsed = JSON.parse(trimmed) as unknown;

  // Standard format { days: [...] }
  if (
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    Array.isArray((parsed as Record<string, unknown>).days)
  ) {
    const obj = parsed as Record<string, unknown>;
    const rawDays = obj.days as Array<Record<string, unknown>>;
    for (const d of rawDays) {
      const date = normalizeDateString(d?.date);
      if (!date) continue;
      const tokens = Number(d?.tokens ?? 0) || 0;
      const requests = Number(d?.requests ?? 0) || 0;
      const cost = Number(d?.cost ?? 0) || 0;
      const topModel = String(d?.top_model ?? d?.model ?? "Gemini");
      if (d?.models && typeof d.models === "object") {
        for (const [mKey, mVal] of Object.entries(d.models as Record<string, unknown>)) {
          const mt = Number(mVal) || 0;
          if (mt > 0) {
            accumulateDay(daysMap, date, 0, 0, 0, mKey);
            const target = daysMap.get(date);
            if (target && target.models) {
              target.models[normalizeModelFamily(mKey)] = mt;
            }
          }
        }
        const existing = daysMap.get(date) ?? {
          date,
          tokens: 0,
          requests: 0,
          cost: 0,
          top_model: topModel,
          models: {},
        };
        existing.tokens += tokens;
        existing.requests += requests;
        existing.cost += cost;
        daysMap.set(date, existing);
      } else {
        accumulateDay(daysMap, date, tokens, requests, cost, topModel);
      }
    }
    return finalizeAiUsageDataset(
      daysMap,
      typeof obj.currency === "string" ? obj.currency : currency
    );
  }

  // Extract array payload from One-API / New-API / OpenRouter / generic list
  let rows: Array<Record<string, unknown>> = [];
  if (Array.isArray(parsed)) {
    rows = parsed as Array<Record<string, unknown>>;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const data = obj.data;
    if (Array.isArray(data)) {
      rows = data as Array<Record<string, unknown>>;
    } else if (data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).items)) {
      rows = (data as Record<string, unknown>).items as Array<Record<string, unknown>>;
    } else if (Array.isArray(obj.items)) {
      rows = obj.items as Array<Record<string, unknown>>;
    }
  }

  if (rows.length === 0) {
    throw new Error("未在返回数据中识别到可用的日期记录数组（支持标准 JSON、One-API/New-API、OpenRouter 或 CSV）。");
  }

  for (const row of rows) {
    const date = normalizeDateString(
      row.date ?? row.start_time ?? row.created_at ?? row.timestamp ?? row.day ?? row.time
    );
    if (!date) continue;

    // OpenAI /v1/organization/usage/completions bucket shape: { start_time, results: [...] }
    if (Array.isArray(row.results)) {
      for (const sub of row.results as Array<Record<string, unknown>>) {
        const tokens =
          (Number(sub.input_tokens ?? 0) || 0) +
          (Number(sub.output_tokens ?? 0) || 0) +
          (Number(sub.input_cached_tokens ?? 0) || 0);
        const requests = Number(sub.num_model_requests ?? sub.requests ?? 0) || 0;
        if (tokens <= 0 && requests <= 0) continue;
        const model = String(sub.model ?? "OpenAI / GPT");
        accumulateDay(daysMap, date, tokens, requests, 0, model);
      }
      continue;
    }

    if (adapter === "openai") {
      const tokens =
        (Number(row.input_tokens ?? 0) || 0) +
        (Number(row.output_tokens ?? 0) || 0) +
        (Number(row.input_cached_tokens ?? 0) || 0);
      const requests = Number(row.num_model_requests ?? row.requests ?? 1) || 1;
      const model = String(row.model ?? "OpenAI / GPT");
      accumulateDay(daysMap, date, tokens, requests, 0, model);
    } else if (adapter === "openrouter" || "usage" in row || "prompt_tokens" in row) {
      const tokens =
        Number(row.tokens ?? row.total_tokens ?? 0) ||
        (Number(row.prompt_tokens ?? 0) + Number(row.completion_tokens ?? 0));
      const requests = Number(row.requests ?? row.count ?? 1) || 1;
      const cost =
        Number(row.usage ?? row.cost ?? 0) ||
        (typeof row.quota === "number" ? row.quota / 500000 : 0);
      const model = String(row.model ?? row.model_name ?? row.provider_name ?? "Gemini");
      accumulateDay(daysMap, date, tokens, requests, cost, model);
    } else {
      const tokens =
        Number(row.tokens ?? row.total_tokens ?? row.token_used ?? 0) ||
        (Number(row.prompt_tokens ?? 0) + Number(row.completion_tokens ?? 0));
      const requests = Number(row.requests ?? row.count ?? row.call_count ?? 1) || 1;
      const cost =
        Number(row.cost ?? 0) ||
        (typeof row.quota === "number" ? row.quota / 500000 : 0);
      const model = String(row.model_name ?? row.model ?? row.top_model ?? "Gemini");
      accumulateDay(daysMap, date, tokens, requests, cost, model);
    }
  }

  return finalizeAiUsageDataset(daysMap, currency);
}

export function mergeAiUsageDatasets(
  base: AiUsageDataset | null,
  incoming: AiUsageDataset
): AiUsageDataset {
  const daysMap = new Map<string, AiUsageDayEntry>();
  const ingest = (ds: AiUsageDataset | null) => {
    if (!ds || !Array.isArray(ds.days)) return;
    for (const d of ds.days) {
      if (d.models && Object.keys(d.models).length > 0) {
        const cur = daysMap.get(d.date) ?? {
          date: d.date,
          tokens: 0,
          requests: 0,
          cost: 0,
          top_model: d.top_model || "Gemini",
          models: {},
        };
        cur.tokens += d.tokens || 0;
        cur.requests += d.requests || 0;
        cur.cost += d.cost || 0;
        cur.models = cur.models ?? {};
        for (const [m, v] of Object.entries(d.models)) {
          cur.models[m] = (cur.models[m] ?? 0) + (Number(v) || 0);
        }
        daysMap.set(d.date, cur);
      } else {
        accumulateDay(daysMap, d.date, d.tokens, d.requests, d.cost, d.top_model);
      }
    }
  };
  ingest(base);
  ingest(incoming);
  return finalizeAiUsageDataset(daysMap, incoming.currency || base?.currency || "USD");
}

export async function fetchExternalAiUsage(
  endpointUrl: string,
  token: string,
  adapter: AiUsageAdapterType,
  currency = "USD"
): Promise<AiUsageDataset> {
  let url = endpointUrl.trim();
  if (adapter === "openai" && !url) {
    const startSec = Math.floor(Date.now() / 1000) - 90 * 86400;
    url = `https://api.openai.com/v1/organization/usage/completions?start_time=${startSec}&bucket_width=1d&group_by=model&limit=31`;
  } else if (adapter === "openai" && url && !url.includes("start_time=")) {
    const startSec = Math.floor(Date.now() / 1000) - 90 * 86400;
    const sep = url.includes("?") ? "&" : "?";
    url = `${url}${sep}start_time=${startSec}&bucket_width=1d&group_by=model&limit=31`;
  } else if (adapter === "openrouter" && !url) {
    url = "https://openrouter.ai/api/v1/activity";
  } else if (adapter === "oneapi" && url && !url.includes("/api/")) {
    url = `${url.replace(/\/+$/, "")}/api/data/self`;
  }

  if (!url) throw new Error("请先填写接口或站点地址");
  const headers: Record<string, string> = {
    Accept: "application/json, text/csv, text/plain;q=0.9",
  };
  if (token.trim()) {
    headers.Authorization = token.trim().startsWith("Bearer ")
      ? token.trim()
      : `Bearer ${token.trim()}`;
  }
  const resp = await fetch(url, {
    method: "GET",
    headers,
    mode: "cors",
  });
  if (!resp.ok) {
    throw new Error(`接口返回 HTTP ${resp.status} ${resp.statusText}`);
  }
  const text = await resp.text();
  return parseAiUsageInput(text, adapter, currency);
}
