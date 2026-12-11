<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onErrorCaptured,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import AttachmentPickerModal from "../components/AttachmentPickerModal.vue";
import {
  GLOBAL_AI_PROVIDERS,
  parseHumanTokenCount,
  resolveAiProviderPreset,
  type AiProviderPreset,
} from "../api/aiProviders";
import {
  computeProjectSyncSignature,
  createDefaultConfig,
  fetchExternalAiUsage,
  fetchSinglePages,
  fetchThemeActivationState,
  fetchThemeJsonConfig,
  finalizeAiUsageDataset,
  mergeAiUsageDatasets,
  normalizeConfig,
  parseAiUsageInput,
  saveThemeJsonConfig,
  syncProjectSinglePage,
  THEME_NAME,
  uploadAttachmentFile,
  type AiUsageAdapterType,
} from "../api/themeConfig";
import type {
  AiUsageDataset,
  AppearanceConfig,
  HaloSinglePageOption,
  ProjectItem,
  SiteIconType,
  SiteItem,
  SocialIconType,
  ThemeJsonConfig,
  ThemePreset,
} from "../types";

const props = withDefaults(
  defineProps<{
    embedded?: boolean;
  }>(),
  {
    embedded: false,
  }
);

type TabKey =
  | "profile"
  | "social"
  | "sites"
  | "projects"
  | "skills"
  | "ai_usage"
  | "timeline"
  | "contact"
  | "appearance";

const activeTab = ref<TabKey>("profile");
const loading = ref(true);
const saving = ref(false);
const dirty = ref(false);
const hydrated = ref(false);
const autoSaveState = ref<"idle" | "pending" | "saving" | "saved" | "error">("idle");
const lastSavedAt = ref("");
const errorBanner = ref("");
const toastMessage = ref("");
const toastKind = ref<"success" | "error">("success");
let toastTimer: number | undefined;
let autoSaveTimer: number | undefined;

const themeState = reactive({
  installed: true,
  activated: false,
  version: "2.0.0",
});

const form = ref<ThemeJsonConfig>(createDefaultConfig());
const singlePages = ref<HaloSinglePageOption[]>([]);
const siteCategoryFilter = ref<string>("__all__");
const siteSearch = ref("");
const expandedProjects = ref<Record<number, boolean>>({ 0: true });
const syncingPageIdx = ref<number | null>(null);
const syncedProjectSignatures = ref<Record<string, string>>({});
const uploadingPkgIdx = ref<number | null>(null);
const packageUploadIdx = ref<number | null>(null);
const packageInputRef = ref<HTMLInputElement | null>(null);

type DragGroupKey = "sites" | "projects" | "skills" | "timeline";
const dragState = reactive<{
  group: DragGroupKey | null;
  fromIndex: number | null;
  overIndex: number | null;
}>({
  group: null,
  fromIndex: null,
  overIndex: null,
});

function captureProjectSignatures(items: ProjectItem[]) {
  const next: Record<string, string> = {};
  for (const proj of items) {
    const key = proj.page_name.trim();
    if (key) {
      next[key] = computeProjectSyncSignature(proj);
    }
  }
  syncedProjectSignatures.value = next;
}

function isLinkedPageOutOfSync(proj: ProjectItem): boolean {
  const key = proj.page_name.trim();
  if (!key) return false;
  return syncedProjectSignatures.value[key] !== computeProjectSyncSignature(proj);
}

function onDragStart(group: DragGroupKey, index: number, event: DragEvent) {
  dragState.group = group;
  dragState.fromIndex = index;
  dragState.overIndex = index;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }
}

function onDragOver(group: DragGroupKey, index: number, event: DragEvent) {
  if (dragState.group !== group || dragState.fromIndex === null) return;
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "move";
  }
  dragState.overIndex = index;
}

function onDrop<T>(group: DragGroupKey, list: T[], toIndex: number, event: DragEvent) {
  event.preventDefault();
  if (
    dragState.group !== group ||
    dragState.fromIndex === null ||
    dragState.fromIndex === toIndex
  ) {
    onDragEnd();
    return;
  }
  const from = dragState.fromIndex;
  const [moved] = list.splice(from, 1);
  list.splice(toIndex, 0, moved);
  if (group === "projects") {
    const wasExpanded = Boolean(expandedProjects.value[from]);
    const nextExpanded: Record<number, boolean> = {};
    nextExpanded[toIndex] = wasExpanded;
    expandedProjects.value = nextExpanded;
  }
  markDirty();
  onDragEnd();
}

function onDragEnd() {
  dragState.group = null;
  dragState.fromIndex = null;
  dragState.overIndex = null;
}

const pickerState = reactive<{
  open: boolean;
  title: string;
  value: string;
  apply: (url: string) => void;
}>({
  open: false,
  title: "",
  value: "",
  apply: () => {},
});

const importInputRef = ref<HTMLInputElement | null>(null);
const aiFileInputRef = ref<HTMLInputElement | null>(null);
const aiFileImportMode = ref<"merge" | "replace">("merge");
const aiTestingPublicUrl = ref(false);

const AI_LOCAL_SYNC_KEY = "zyyo-admin-ai-token-sync-v1";
const aiTokenSync = reactive<{
  adapter: AiUsageAdapterType;
  endpoint: string;
  token: string;
  rememberInBrowser: boolean;
  syncing: boolean;
}>({
  adapter: "oneapi",
  endpoint: "",
  token: "",
  rememberInBrowser: true,
  syncing: false,
});

const todayIsoString = new Date().toISOString().slice(0, 10);
const aiQuickEntry = reactive({
  date: todayIsoString,
  tokens: "",
  requests: "",
  cost: "",
  model: "Gemini",
});

const aiSelectedProviderId = ref<string>("gemini");
const aiSelectedProvider = computed<AiProviderPreset>(
  () =>
    GLOBAL_AI_PROVIDERS.find((p) => p.id === aiSelectedProviderId.value) ??
    GLOBAL_AI_PROVIDERS[0]
);

function selectAiProvider(provider: AiProviderPreset) {
  aiSelectedProviderId.value = provider.id;
  aiQuickEntry.model = provider.shortName;
  if (provider.supportsKeySync && provider.adapter) {
    aiTokenSync.adapter = provider.adapter;
    if (provider.defaultEndpoint) {
      aiTokenSync.endpoint = provider.defaultEndpoint;
    } else if (provider.adapter === "oneapi" && aiTokenSync.endpoint.includes("openai.com")) {
      aiTokenSync.endpoint = "";
    }
  }
}

const aiRecentDays = computed(() => {
  const snap = parseCurrentAiSnapshot();
  if (!snap || !Array.isArray(snap.days)) return [];
  return [...snap.days]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12);
});

function removeAiDayRecord(dateStr: string) {
  const snap = parseCurrentAiSnapshot();
  if (!snap) return;
  const daysMap = new Map(
    snap.days
      .filter((d) => d.date !== dateStr)
      .map((d) => [d.date, d] as const)
  );
  const next = finalizeAiUsageDataset(daysMap, snap.currency || form.value.ai_usage.currency || "USD");
  form.value.ai_usage.snapshot_json =
    next.days.length > 0 ? JSON.stringify(next, null, 2) : "";
  markDirty();
  notify(`已删除 ${dateStr} 的用量记录`);
}

function loadLocalAiSyncPrefs() {
  try {
    const raw = window.localStorage.getItem(AI_LOCAL_SYNC_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<typeof aiTokenSync>;
    if (parsed.adapter) aiTokenSync.adapter = parsed.adapter;
    if (typeof parsed.endpoint === "string") aiTokenSync.endpoint = parsed.endpoint;
    if (typeof parsed.token === "string") aiTokenSync.token = parsed.token;
    aiTokenSync.rememberInBrowser = parsed.rememberInBrowser !== false;
  } catch {
    // Ignore storage errors
  }
}

function saveLocalAiSyncPrefs() {
  try {
    if (!aiTokenSync.rememberInBrowser) {
      window.localStorage.removeItem(AI_LOCAL_SYNC_KEY);
      return;
    }
    window.localStorage.setItem(
      AI_LOCAL_SYNC_KEY,
      JSON.stringify({
        adapter: aiTokenSync.adapter,
        endpoint: aiTokenSync.endpoint,
        token: aiTokenSync.token,
        rememberInBrowser: true,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function parseCurrentAiSnapshot(): AiUsageDataset | null {
  const raw = form.value.ai_usage.snapshot_json.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AiUsageDataset;
    if (parsed && Array.isArray(parsed.days)) return parsed;
  } catch {
    return null;
  }
  return null;
}

const aiSnapshotStats = computed(() => {
  const snap = parseCurrentAiSnapshot();
  if (!snap) return null;
  const totalTokens = snap.days.reduce((sum, d) => sum + (d.tokens || 0), 0);
  const totalRequests = snap.days.reduce((sum, d) => sum + (d.requests || 0), 0);
  const models = (snap.models ?? []).map((m) => m.name).slice(0, 4);
  return {
    daysCount: snap.days.length,
    totalTokens,
    totalRequests,
    models,
    updatedAt: snap.updated_at ? snap.updated_at.slice(0, 16).replace("T", " ") : "",
  };
});

function formatCompactTokensAdmin(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return "0";
  if (val >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
  return String(Math.round(val));
}

async function handleAiTokenSync(mode: "replace" | "merge") {
  if (!aiTokenSync.endpoint.trim()) {
    notify("请先填写 AI 统计接口 URL", "error");
    return;
  }
  saveLocalAiSyncPrefs();
  aiTokenSync.syncing = true;
  try {
    const incoming = await fetchExternalAiUsage(
      aiTokenSync.endpoint,
      aiTokenSync.token,
      aiTokenSync.adapter,
      form.value.ai_usage.currency || "USD"
    );
    const next =
      mode === "merge"
        ? mergeAiUsageDatasets(parseCurrentAiSnapshot(), incoming)
        : incoming;
    form.value.ai_usage.snapshot_json = JSON.stringify(next, null, 2);
    markDirty();
    notify(
      `同步成功：${mode === "merge" ? "合并后" : ""}共 ${next.days.length} 天记录（Token 仅存本地浏览器，未泄露到公开配置）`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "同步失败";
    notify(
      `拉取失败：${msg}（若目标站点未允许跨域 CORS，可通过 Nginx/Cloudflare Worker 转发或导出 CSV/JSON 导入）`,
      "error"
    );
  } finally {
    aiTokenSync.syncing = false;
  }
}

async function handleTestPublicDataUrl() {
  const url = form.value.ai_usage.data_url.trim();
  if (!url) {
    notify("请先填写只读远程统计 JSON 地址", "error");
    return;
  }
  aiTestingPublicUrl.value = true;
  try {
    const ds = await fetchExternalAiUsage(
      url,
      "",
      "standard",
      form.value.ai_usage.currency || "USD"
    );
    notify(
      `连接成功：识别到 ${ds.days.length} 天数据，累计 ${formatCompactTokensAdmin(ds.summary?.total_tokens ?? 0)} Tokens`
    );
  } catch (err) {
    notify(
      err instanceof Error ? `远程 JSON 测试失败：${err.message}` : "远程 JSON 测试失败",
      "error"
    );
  } finally {
    aiTestingPublicUrl.value = false;
  }
}

function handleAiQuickAdd() {
  const date = aiQuickEntry.date.trim();
  const tokens = parseHumanTokenCount(aiQuickEntry.tokens);
  const requests = Math.max(0, Number(aiQuickEntry.requests) || 0);
  const cost = Math.max(0, Number(aiQuickEntry.cost) || 0);
  const model = aiQuickEntry.model.trim() || aiSelectedProvider.value.shortName || "Gemini";
  if (!date || (tokens <= 0 && requests <= 0)) {
    notify("请填写日期，且 Token（支持 1.5M / 500K）或调用次数至少填一项大于 0", "error");
    return;
  }
  const incoming = finalizeAiUsageDataset(
    new Map([
      [
        date,
        {
          date,
          tokens,
          requests: requests || 1,
          cost,
          top_model: model,
          models: { [model]: tokens || requests || 1 },
        },
      ],
    ]),
    form.value.ai_usage.currency || "USD"
  );
  const merged = mergeAiUsageDatasets(parseCurrentAiSnapshot(), incoming);
  form.value.ai_usage.snapshot_json = JSON.stringify(merged, null, 2);
  aiQuickEntry.tokens = "";
  aiQuickEntry.requests = "";
  aiQuickEntry.cost = "";
  markDirty();
  notify(`已累加 ${date}（${model} · ${formatCompactTokensAdmin(tokens)} Tokens）到热力图`);
}

function triggerAiFileImport(mode: "merge" | "replace") {
  aiFileImportMode.value = mode;
  aiFileInputRef.value?.click();
}

async function handleAiImportFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const isCsv = file.name.toLowerCase().endsWith(".csv");
    const incoming = parseAiUsageInput(
      text,
      isCsv ? "csv" : "standard",
      form.value.ai_usage.currency || "USD"
    );
    const next =
      aiFileImportMode.value === "merge"
        ? mergeAiUsageDatasets(parseCurrentAiSnapshot(), incoming)
        : incoming;
    form.value.ai_usage.snapshot_json = JSON.stringify(next, null, 2);
    markDirty();
    notify(
      `已导入「${file.name}」：共 ${next.days.length} 天记录（${aiFileImportMode.value === "merge" ? "已按日期合并累加" : "已覆盖快照"}）`
    );
  } catch (err) {
    notify(
      err instanceof Error ? `导入失败：${err.message}` : "导入失败，请检查 JSON/CSV 格式",
      "error"
    );
  } finally {
    input.value = "";
  }
}

function clearAiSnapshot() {
  form.value.ai_usage.snapshot_json = "";
  markDirty();
  notify("已清空本地 AI 用量快照");
}

const presetOptions: Array<{
  id: ThemePreset;
  name: string;
  desc: string;
  bg: string;
  accent: string;
  card: string;
}> = [
  {
    id: "dark",
    name: "暗夜深邃",
    desc: "深邃炭灰 + 暖橙高亮",
    bg: "#101216",
    accent: "#f59e0b",
    card: "rgba(255,255,255,0.08)",
  },
  {
    id: "light",
    name: "极简留白",
    desc: "清透灰白 + 琥珀点缀",
    bg: "#f4f6fa",
    accent: "#d97706",
    card: "rgba(255,255,255,0.85)",
  },
  {
    id: "nebula",
    name: "深空星云",
    desc: "深海靛蓝 + 青蓝光晕",
    bg: "#0b1120",
    accent: "#38bdf8",
    card: "rgba(30,41,59,0.68)",
  },
  {
    id: "mint",
    name: "薄荷清透",
    desc: "素雅青白 + 翡翠绿",
    bg: "#ecfdf5",
    accent: "#10b981",
    card: "rgba(255,255,255,0.82)",
  },
  {
    id: "dusk",
    name: "暖暮琥珀",
    desc: "夜幕褐紫 + 珊瑚橙",
    bg: "#1b141a",
    accent: "#fb7185",
    card: "rgba(46,32,42,0.7)",
  },
];

const socialIconOptions: Array<{ value: SocialIconType; label: string }> = [
  { value: "github", label: "GitHub" },
  { value: "gitee", label: "Gitee" },
  { value: "email", label: "邮箱 Email" },
  { value: "globe", label: "个人站点" },
  { value: "chat", label: "即时通讯" },
  { value: "code", label: "代码开源" },
  { value: "link", label: "通用链接" },
];

const siteIconOptions: Array<{ value: SiteIconType; label: string }> = [
  { value: "globe", label: "网站地球" },
  { value: "terminal", label: "代码终端" },
  { value: "book", label: "文档笔记" },
  { value: "cloud", label: "云盘服务" },
  { value: "wrench", label: "工具箱" },
  { value: "grid", label: "应用网格" },
  { value: "code", label: "开源代码" },
  { value: "download", label: "下载资源" },
];

const projectTypeOptions = [
  "开源软件",
  "桌面应用",
  "网站",
  "插件",
  "工具库",
  "其他",
  "",
];

const projectOwnershipOptions = ["原创项目", "二开项目", ""];

const projectStatusOptions = ["已发布", "维护中", "开发中", "暂停中", "已归档", ""];

const tabs = computed(() => [
  { key: "profile" as const, label: "个人与欢迎区", count: form.value.profile.tags.length, hiddenFlag: false },
  { key: "social" as const, label: "社交入口", count: form.value.social.links.length, hiddenFlag: false },
  { key: "sites" as const, label: "站点导航", count: form.value.sites.items.length, hiddenFlag: !form.value.appearance.show_sites },
  { key: "projects" as const, label: "软件作品集", count: form.value.projects.items.length, hiddenFlag: !form.value.appearance.show_projects },
  { key: "skills" as const, label: "技能栈", count: form.value.skills.items.length, hiddenFlag: !form.value.appearance.show_skills },
  {
    key: "ai_usage" as const,
    label: "AI 用量",
    count: aiSnapshotStats.value ? aiSnapshotStats.value.daysCount : null,
    hiddenFlag: !form.value.appearance.show_ai_usage,
  },
  { key: "timeline" as const, label: "履历时间线", count: form.value.timeline.items.length, hiddenFlag: !form.value.appearance.show_timeline },
  { key: "contact" as const, label: "联系与支持", count: null, hiddenFlag: !form.value.appearance.show_contact },
  { key: "appearance" as const, label: "外观与壁纸", count: null, hiddenFlag: false },
]);

const filteredSiteEntries = computed(() => {
  const kw = siteSearch.value.trim().toLowerCase();
  return form.value.sites.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      const catOk =
        siteCategoryFilter.value === "__all__" ||
        (item.category || "常用站点") === siteCategoryFilter.value;
      const kwOk =
        !kw ||
        item.title.toLowerCase().includes(kw) ||
        item.description.toLowerCase().includes(kw) ||
        item.url.toLowerCase().includes(kw);
      return catOk && kwOk;
    });
});

function notify(message: string, kind: "success" | "error" = "success") {
  toastMessage.value = message;
  toastKind.value = kind;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMessage.value = "";
  }, 3600);
}

function markDirty() {
  dirty.value = true;
}

function nowHHMMSS(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function performSave(silent = false) {
  if (saving.value) {
    if (silent) scheduleAutoSave();
    return;
  }
  saving.value = true;
  if (silent) {
    autoSaveState.value = "saving";
  }
  errorBanner.value = "";
  try {
    const saved = await saveThemeJsonConfig(form.value);

    // Auto-sync any linked Halo SinglePage whose project data changed
    let syncedPagesCount = 0;
    const projectItems = form.value.projects.items;
    for (let i = 0; i < projectItems.length; i += 1) {
      const proj = projectItems[i];
      const pageKey = proj.page_name.trim();
      if (!pageKey || !proj.title.trim()) continue;
      const sig = computeProjectSyncSignature(proj);
      if (syncedProjectSignatures.value[pageKey] !== sig) {
        try {
          const res = await syncProjectSinglePage(proj, i);
          syncedProjectSignatures.value[res.pageName] = sig;
          syncedPagesCount += 1;
        } catch {
          // Non-fatal: keep dirty signature so user sees pending badge
        }
      }
    }

    if (!silent) {
      hydrated.value = false;
      form.value = saved;
      await nextTick();
      hydrated.value = true;
      notify(
        syncedPagesCount > 0
          ? `主页配置已保存，并已自动同步 ${syncedPagesCount} 个关联二级页`
          : "主页配置已保存并立即生效"
      );
    }
    dirty.value = false;
    autoSaveState.value = "saved";
    lastSavedAt.value = nowHHMMSS();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "保存失败";
    errorBanner.value = msg;
    autoSaveState.value = "error";
    if (!silent) {
      notify(`保存失败：${msg}`, "error");
    }
  } finally {
    saving.value = false;
  }
}

function scheduleAutoSave() {
  if (!hydrated.value) return;
  dirty.value = true;
  autoSaveState.value = "pending";
  if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
  autoSaveTimer = window.setTimeout(() => {
    void performSave(true);
  }, 650);
}

watch(
  form,
  () => {
    if (!hydrated.value) return;
    scheduleAutoSave();
  },
  { deep: true }
);

onErrorCaptured((err) => {
  errorBanner.value =
    err instanceof Error ? `界面渲染异常：${err.message}` : "界面渲染出现异常，请刷新重试。";
  return false;
});

function openPicker(title: string, currentValue: string, apply: (url: string) => void) {
  pickerState.title = title;
  pickerState.value = currentValue;
  pickerState.apply = (url: string) => {
    apply(url);
    markDirty();
  };
  pickerState.open = true;
}

async function loadAll() {
  loading.value = true;
  hydrated.value = false;
  errorBanner.value = "";
  try {
    const [status, config, pages] = await Promise.all([
      fetchThemeActivationState(),
      fetchThemeJsonConfig(),
      fetchSinglePages().catch(() => []),
    ]);
    Object.assign(themeState, status);
    form.value = config;
    captureProjectSignatures(config.projects.items);
    singlePages.value = pages;
    dirty.value = false;
    autoSaveState.value = "idle";
    await nextTick();
    hydrated.value = true;
  } catch (err) {
    errorBanner.value =
      err instanceof Error
        ? err.message
        : `加载主题 ${THEME_NAME} 配置失败，请确认主题已安装且当前账号拥有主题管理权限。`;
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
  await performSave(false);
}

function moveItem<T>(list: T[], index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  const [removed] = list.splice(index, 1);
  list.splice(target, 0, removed);
  markDirty();
}

function addTag() {
  form.value.profile.tags.push({ label: "" });
  markDirty();
}

function removeTag(index: number) {
  form.value.profile.tags.splice(index, 1);
  markDirty();
}

function addSocialLink() {
  form.value.social.links.push({
    label: "",
    url: "",
    icon: "github",
  });
  markDirty();
}

function addSiteCategory() {
  form.value.sites.categories.push({
    name: `新分类 ${form.value.sites.categories.length + 1}`,
    description: "",
  });
  markDirty();
}

function removeSiteCategory(index: number) {
  if (form.value.sites.categories.length <= 1) {
    notify("至少保留一个导航分类", "error");
    return;
  }
  form.value.sites.categories.splice(index, 1);
  markDirty();
}

function addSiteItem() {
  const defaultCat =
    siteCategoryFilter.value !== "__all__"
      ? siteCategoryFilter.value
      : form.value.sites.categories[0]?.name || "常用站点";
  const next: SiteItem = {
    title: "",
    category: defaultCat,
    description: "",
    url: "",
    icon: "globe",
    icon_url: "",
    new_tab: true,
  };
  form.value.sites.items.push(next);
  markDirty();
}

function duplicateSiteItem(index: number) {
  const copy: SiteItem = { ...form.value.sites.items[index] };
  copy.title = copy.title ? `${copy.title} (副本)` : "";
  form.value.sites.items.splice(index + 1, 0, copy);
  markDirty();
}

function addProjectItem() {
  const newIndex = form.value.projects.items.length;
  const next: ProjectItem = {
    title: "",
    slug: `project-${newIndex + 1}-${Date.now().toString(36).slice(-3)}`,
    visible: true,
    featured: false,
    cover: "",
    summary: "",
    type: "开源软件",
    ownership: "原创项目",
    status: "维护中",
    version: "",
    stack: "",
    role: "",
    period: "",
    repo_url: "",
    demo_url: "",
    docs_url: "",
    download_url: "",
    platform: "",
    package_size: "",
    mirror_url: "",
    mirror_code: "",
    changelog: "",
    description: "",
    blocks: [],
    page_name: "",
  };
  form.value.projects.items.push(next);
  expandedProjects.value[newIndex] = true;
  markDirty();
}

function duplicateProjectItem(index: number) {
  const source = form.value.projects.items[index];
  const copy: ProjectItem = {
    ...source,
    slug: `project-${form.value.projects.items.length + 1}-${Date.now().toString(36).slice(-3)}`,
    blocks: source.blocks.map((b) => ({ ...b })),
    page_name: "",
  };
  copy.title = copy.title ? `${copy.title} (副本)` : "";
  form.value.projects.items.splice(index + 1, 0, copy);
  expandedProjects.value[index + 1] = true;
  markDirty();
}

function addProjectBlock(proj: ProjectItem) {
  proj.blocks.push({ text: "", image: "", caption: "" });
  markDirty();
}

function triggerPackageUpload(index: number) {
  packageUploadIdx.value = index;
  packageInputRef.value?.click();
}

async function handlePackageFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  const idx = packageUploadIdx.value;
  if (!file || idx === null) return;
  uploadingPkgIdx.value = idx;
  try {
    const url = await uploadAttachmentFile(file);
    form.value.projects.items[idx].download_url = url;
    markDirty();
    notify(`安装包「${file.name}」已上传并生成下载地址`);
  } catch (err) {
    notify(
      err instanceof Error ? `安装包上传失败：${err.message}` : "安装包上传失败",
      "error"
    );
  } finally {
    uploadingPkgIdx.value = null;
    packageUploadIdx.value = null;
    input.value = "";
  }
}

async function handleSyncSinglePage(proj: ProjectItem, idx: number) {
  if (!proj.title.trim()) {
    notify("请先填写项目名称后再生成二级页面", "error");
    return;
  }
  syncingPageIdx.value = idx;
  try {
    const res = await syncProjectSinglePage(proj, idx);
    proj.page_name = res.pageName;
    proj.slug = res.slug;
    syncedProjectSignatures.value[res.pageName] = computeProjectSyncSignature(proj);
    singlePages.value = await fetchSinglePages().catch(() => singlePages.value);
    markDirty();
    notify(`已生成并发布独立二级页面：${res.permalink}`);
  } catch (err) {
    notify(
      err instanceof Error ? `生成二级页面失败：${err.message}` : "生成二级页面失败",
      "error"
    );
  } finally {
    syncingPageIdx.value = null;
  }
}

function toggleProjectExpand(index: number) {
  expandedProjects.value[index] = !expandedProjects.value[index];
}

function addSkillGroup() {
  form.value.skills.items.push({
    category: "",
    tags: "",
  });
  markDirty();
}

function addTimelineNode() {
  form.value.timeline.items.push({
    period: "",
    title: "",
    org: "",
    description: "",
    tags: "",
    highlight: form.value.timeline.items.length === 0,
  });
  markDirty();
}

function parseTagsPreview(raw: string): string[] {
  return raw
    .replace(/，/g, ",")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function selectPreset(preset: ThemePreset) {
  form.value.appearance.theme_preset = preset;
  if (preset === "light" || preset === "mint") {
    form.value.appearance.default_color_mode = "light";
  } else {
    form.value.appearance.default_color_mode = "dark";
  }
  markDirty();
}

function exportConfigJson() {
  const blob = new Blob([JSON.stringify(form.value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${THEME_NAME}-config.json`;
  a.click();
  URL.revokeObjectURL(url);
  notify("已导出主题配置 JSON");
}

function triggerImportJson() {
  importInputRef.value?.click();
}

function handleImportFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      form.value = normalizeConfig(parsed);
      markDirty();
      notify("已导入配置，请点击「保存并应用」写入 Halo");
    } catch {
      notify("JSON 文件格式无效，请检查后重试", "error");
    } finally {
      input.value = "";
    }
  };
  reader.readAsText(file, "utf-8");
}

function resetToDefaults() {
  if (!window.confirm("确定要恢复默认空白配置吗？保存前不会覆盖线上数据。")) {
    return;
  }
  form.value = createDefaultConfig();
  markDirty();
  notify("已恢复默认模板结构，点击「保存并应用」后生效");
}

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    handleSave();
  }
}

onMounted(() => {
  loadLocalAiSyncPrefs();
  loadAll();
  window.addEventListener("keydown", onKeydown);
});

function applyQuickSitePage(item: SiteItem, pageName: string) {
  const found = singlePages.value.find((p) => p.name === pageName);
  if (!found) return;
  if (found.permalink) {
    item.url = found.permalink;
  }
  if (!item.title.trim()) {
    item.title = found.title;
  }
  markDirty();
}

function applySitePreset(
  item: SiteItem,
  preset: { title: string; url: string; icon: SiteIconType; desc: string }
) {
  if (!item.title.trim()) item.title = preset.title;
  if (!item.url.trim()) item.url = preset.url;
  if (!item.description.trim()) item.description = preset.desc;
  item.icon = preset.icon;
  markDirty();
}

function autoMatchSiteIcon(item: SiteItem) {
  const hay = `${item.title} ${item.url}`.toLowerCase();
  if (/github|gitlab|git|code/.test(hay)) item.icon = "code";
  else if (/pan|drive|cloud|oss|s3|alist/.test(hay)) item.icon = "cloud";
  else if (/doc|wiki|book|note|notion|yuque/.test(hay)) item.icon = "book";
  else if (/term|ssh|shell|console|admin|panel/.test(hay)) item.icon = "terminal";
  else if (/dl|download|release|pkg/.test(hay)) item.icon = "download";
  else if (/tool|util|dev|box/.test(hay)) item.icon = "wrench";
  else if (/app|grid|home|portal/.test(hay)) item.icon = "grid";
  else item.icon = "globe";
  markDirty();
}

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  if (toastTimer) window.clearTimeout(toastTimer);
  if (autoSaveTimer) window.clearTimeout(autoSaveTimer);
});

function statusTagClass(status: string): string {
  if (status === "已发布") return "is-st-released";
  if (status === "维护中") return "is-st-active";
  if (status === "开发中") return "is-st-wip";
  if (status === "暂停中") return "is-st-paused";
  if (status === "已归档") return "is-st-archived";
  return "";
}

function setAppearanceField<K extends keyof AppearanceConfig>(
  key: K,
  value: AppearanceConfig[K]
) {
  form.value.appearance[key] = value;
  markDirty();
}
</script>

<template>
  <div class="zyyo-admin" :class="{ 'is-embedded': props.embedded }">
    <div class="zyyo-sticky-dock">
      <header class="zyyo-topbar">
        <div class="zyyo-topbar__title">
          <div class="zyyo-topbar__badges">
            <span class="zyyo-brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 20" width="20" height="13" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M8.5 16C4.4 16 1.5 13.3 1.5 10C1.5 6.7 4.4 4 8.5 4C13.6 4 18.4 16 23.5 16C27.6 16 30.5 13.3 30.5 10C30.5 6.7 27.6 4 23.5 4C18.4 4 13.6 16 8.5 16Z"></path>
              </svg>
            </span>
            <h2>主页管理</h2>
            <span
              class="zyyo-status-pill"
              :class="themeState.activated ? 'is-active' : 'is-inactive'"
            >
              {{ themeState.activated ? "已启用" : "未激活" }}
            </span>
            <span v-if="themeState.version" class="zyyo-version-pill">
              v{{ themeState.version }}
            </span>
            <span
              v-if="autoSaveState === 'saving'"
              class="zyyo-autosave-pill is-saving"
            >
              自动保存中...
            </span>
            <span
              v-else-if="autoSaveState === 'saved'"
              class="zyyo-autosave-pill is-saved"
            >
              ✓ 已同步 {{ lastSavedAt }}
            </span>
            <span v-else-if="dirty" class="zyyo-dirty-pill">待保存</span>
          </div>
        </div>

        <div class="zyyo-topbar__actions">
          <input
            ref="importInputRef"
            type="file"
            accept="application/json"
            hidden
            @change="handleImportFile"
          />
          <button
            type="button"
            class="zyyo-btn zyyo-btn--ghost"
            :disabled="loading"
            @click="loadAll"
          >
            刷新
          </button>
          <button
            type="button"
            class="zyyo-btn zyyo-btn--ghost"
            @click="triggerImportJson"
          >
            导入
          </button>
          <button
            type="button"
            class="zyyo-btn zyyo-btn--ghost"
            @click="exportConfigJson"
          >
            导出
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            class="zyyo-btn zyyo-btn--ghost"
          >
            预览前台 ↗
          </a>
          <button
            type="button"
            class="zyyo-btn zyyo-btn--primary"
            :disabled="loading || saving"
            @click="handleSave"
          >
            {{ saving ? "保存中..." : "保存并应用" }}
          </button>
        </div>
      </header>

      <nav class="zyyo-tabs" aria-label="主页管理分区">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="zyyo-tab"
          :class="{ 'is-active': activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          <span>{{ tab.label }}</span>
          <span v-if="tab.count !== null" class="zyyo-tab__count">
            {{ tab.count }}
          </span>
          <span v-if="tab.hiddenFlag" class="zyyo-tab__hidden">隐藏</span>
        </button>
      </nav>
    </div>

    <div
      v-if="toastMessage"
      class="zyyo-toast"
      :class="toastKind === 'error' ? 'is-error' : 'is-success'"
      role="status"
    >
      {{ toastMessage }}
    </div>

    <div v-if="errorBanner" class="zyyo-error-banner">
      <strong>无法读取或保存配置：</strong>
      <span>{{ errorBanner }}</span>
      <button type="button" class="zyyo-btn zyyo-btn--ghost" @click="loadAll">
        重试
      </button>
    </div>

    <div v-if="loading" class="zyyo-loading-box">
      正在从 Halo 加载个人主页配置...
    </div>

    <main v-else class="zyyo-workspace" @input="markDirty" @change="markDirty">
      <!-- 1. Profile & Welcome -->
      <section v-if="activeTab === 'profile'" class="zyyo-panel-grid">
        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <h3>左侧身份名片</h3>
            <span class="zyyo-hint">留空展示名称/简介时将自动回退 Halo 站点标题与副标题</span>
          </div>

          <div class="zyyo-avatar-row">
            <div class="zyyo-avatar-preview">
              <img
                v-if="form.profile.avatar"
                :src="form.profile.avatar"
                alt="头像预览"
              />
              <span v-else>头像</span>
            </div>
            <div class="zyyo-field-grow">
              <label class="zyyo-label">个人头像 URL</label>
              <div class="zyyo-input-action">
                <input
                  v-model="form.profile.avatar"
                  type="text"
                  class="zyyo-input"
                  placeholder="https://... 或从 Halo 附件库选择"
                />
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="
                    openPicker('选择个人头像', form.profile.avatar, (url) => {
                      form.profile.avatar = url;
                    })
                  "
                >
                  选择图片
                </button>
              </div>
            </div>
          </div>

          <div class="zyyo-avatar-row">
            <div class="zyyo-avatar-preview zyyo-brand-logo-preview">
              <img
                v-if="form.profile.brand_logo"
                :src="form.profile.brand_logo"
                alt="顶栏品牌图标预览"
              />
              <svg
                v-else
                viewBox="0 0 32 20"
                width="26"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                aria-hidden="true"
              >
                <path d="M8.5 16C4.4 16 1.5 13.3 1.5 10C1.5 6.7 4.4 4 8.5 4C13.6 4 18.4 16 23.5 16C27.6 16 30.5 13.3 30.5 10C30.5 6.7 27.6 4 23.5 4C18.4 4 13.6 16 8.5 16Z"></path>
              </svg>
            </div>
            <div class="zyyo-field-grow">
              <label class="zyyo-label">顶栏品牌图标 URL（可选）</label>
              <div class="zyyo-input-action">
                <input
                  v-model="form.profile.brand_logo"
                  type="text"
                  class="zyyo-input"
                  placeholder="留空显示默认 ∞ 图标，或从附件库选择正方形 PNG / SVG"
                />
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="
                    openPicker('选择顶栏品牌图标', form.profile.brand_logo, (url) => {
                      form.profile.brand_logo = url;
                    })
                  "
                >
                  选择图片
                </button>
                <button
                  v-if="form.profile.brand_logo"
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="
                    form.profile.brand_logo = '';
                    markDirty();
                  "
                >
                  恢复默认 ∞
                </button>
              </div>
              <span class="zyyo-hint">显示在顶栏左上角与页脚品牌名前（建议 1:1 正方形 PNG / SVG）；留空即恢复默认 ∞ 图形</span>
            </div>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">展示名称</label>
              <input
                v-model="form.profile.display_name"
                type="text"
                class="zyyo-input"
                placeholder="留空读取 Halo 站点名称"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">职业头衔 / 副签名</label>
              <input
                v-model="form.profile.role_title"
                type="text"
                class="zyyo-input"
                placeholder="例如：独立开发者 / 全栈工程师"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">所在地 / 状态标签</label>
              <input
                v-model="form.profile.location"
                type="text"
                class="zyyo-input"
                placeholder="例如：杭州 · 在线中"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">建站起始年份（可选）</label>
              <input
                v-model="form.profile.since_year"
                type="text"
                class="zyyo-input"
                placeholder="例如：2024"
              />
            </div>
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">个人简介</label>
            <textarea
              v-model="form.profile.bio"
              rows="3"
              class="zyyo-textarea"
              placeholder="简短介绍你的方向、兴趣或专注领域..."
            ></textarea>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <h3>个性标签列表</h3>
            <button
              type="button"
              class="zyyo-btn zyyo-btn--ghost"
              @click="addTag"
            >
              + 添加标签
            </button>
          </div>

          <div v-if="form.profile.tags.length === 0" class="zyyo-empty-inline">
            暂无个性标签，点击右上角添加。
          </div>

          <div v-else class="zyyo-list-stack">
            <div
              v-for="(tag, idx) in form.profile.tags"
              :key="idx"
              class="zyyo-inline-row"
            >
              <span class="zyyo-index-badge">{{ idx + 1 }}</span>
              <input
                v-model="tag.label"
                type="text"
                class="zyyo-input"
                placeholder="例如：TypeScript / 开源爱好者"
              />
              <button
                type="button"
                class="zyyo-btn zyyo-btn--icon"
                :disabled="idx === 0"
                title="上移"
                @click="moveItem(form.profile.tags, idx, -1)"
              >
                ↑
              </button>
              <button
                type="button"
                class="zyyo-btn zyyo-btn--icon"
                :disabled="idx === form.profile.tags.length - 1"
                title="下移"
                @click="moveItem(form.profile.tags, idx, 1)"
              >
                ↓
              </button>
              <button
                type="button"
                class="zyyo-btn zyyo-btn--danger"
                @click="removeTag(idx)"
              >
                删除
              </button>
            </div>
          </div>
        </div>

        <div class="zyyo-card zyyo-span-full">
          <div class="zyyo-card__head">
            <h3>右侧首屏欢迎标语</h3>
            <label class="zyyo-switch">
              <input
                v-model="form.profile.show_greeting_badge"
                type="checkbox"
              />
              <span>显示分时段问候与实时时间徽章</span>
            </label>
          </div>

          <div class="zyyo-form-3col">
            <div class="zyyo-field">
              <label class="zyyo-label">主标题前缀</label>
              <input
                v-model="form.profile.welcome_prefix"
                type="text"
                class="zyyo-input"
                placeholder="Hello, I'm"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">高亮渐变词（留空用站点名）</label>
              <input
                v-model="form.profile.welcome_highlight"
                type="text"
                class="zyyo-input"
                placeholder="留空读取站点标题"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">主标题后缀（可选）</label>
              <input
                v-model="form.profile.welcome_suffix"
                type="text"
                class="zyyo-input"
                placeholder="例如：."
              />
            </div>
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">欢迎区个性签名 / 描述</label>
            <textarea
              v-model="form.profile.welcome_subtitle"
              rows="2"
              class="zyyo-textarea"
              placeholder="专注于构建简洁实用的软件工具、开源工程与个人服务。"
            ></textarea>
          </div>
        </div>
      </section>

      <!-- 2. Social Links -->
      <section v-else-if="activeTab === 'social'" class="zyyo-card">
        <div class="zyyo-card__head">
          <div>
            <h3>社交图标入口</h3>
            <p class="zyyo-hint">显示在左侧个人资料卡片底部与移动端抽屉菜单</p>
          </div>
          <button
            type="button"
            class="zyyo-btn zyyo-btn--primary"
            @click="addSocialLink"
          >
            + 新增社交链接
          </button>
        </div>

        <div v-if="form.social.links.length === 0" class="zyyo-empty-box">
          暂无社交入口，点击右上角「+ 新增社交链接」快速添加 GitHub、邮箱或个人频道。
        </div>

        <div v-else class="zyyo-list-stack">
          <div
            v-for="(link, idx) in form.social.links"
            :key="idx"
            class="zyyo-item-row"
          >
            <span class="zyyo-index-badge">#{{ idx + 1 }}</span>
            <select v-model="link.icon" class="zyyo-select zyyo-w-sm">
              <option
                v-for="opt in socialIconOptions"
                :key="opt.value"
                :value="opt.value"
              >
                {{ opt.label }}
              </option>
            </select>
            <input
              v-model="link.label"
              type="text"
              class="zyyo-input zyyo-w-md"
              placeholder="名称（如 GitHub / 邮箱）"
            />
            <input
              v-model="link.url"
              type="text"
              class="zyyo-input"
              placeholder="https://... 或 mailto:..."
            />
            <div class="zyyo-row-actions">
              <button
                type="button"
                class="zyyo-btn zyyo-btn--icon"
                :disabled="idx === 0"
                @click="moveItem(form.social.links, idx, -1)"
              >
                ↑
              </button>
              <button
                type="button"
                class="zyyo-btn zyyo-btn--icon"
                :disabled="idx === form.social.links.length - 1"
                @click="moveItem(form.social.links, idx, 1)"
              >
                ↓
              </button>
              <button
                type="button"
                class="zyyo-btn zyyo-btn--danger"
                @click="form.social.links.splice(idx, 1)"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. Sites & Categories -->
      <section v-else-if="activeTab === 'sites'" class="zyyo-panel-stack">
        <div class="zyyo-card zyyo-inline-art-card">
          <div class="zyyo-inline-art-row">
            <div class="zyyo-inline-art-info">
              <label class="zyyo-switch">
                <input v-model="form.appearance.show_sites" type="checkbox" />
                <span>在前台显示「{{ form.appearance.sites_title || '常用站点与引导' }}」区块</span>
              </label>
              <span class="zyyo-hint">
                {{
                  form.appearance.show_sites
                    ? '当前展示中：站点引导区与顶部“站点导览”入口正常显示'
                    : '已隐藏：前台完全不渲染此区块与对应导航链接，页面自动紧凑衔接'
                }}
              </span>
            </div>
            <div class="zyyo-inline-art-picker">
              <input
                v-model="form.appearance.sites_title"
                type="text"
                class="zyyo-input"
                placeholder="常用站点与引导"
              />
            </div>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div>
              <h3>导航分类管理</h3>
              <p class="zyyo-hint">首页将按此分类顺序显示站点过滤标签与分组</p>
            </div>
            <button
              type="button"
              class="zyyo-btn zyyo-btn--ghost"
              @click="addSiteCategory"
            >
              + 添加分类
            </button>
          </div>

          <div class="zyyo-list-stack">
            <div
              v-for="(cat, idx) in form.sites.categories"
              :key="idx"
              class="zyyo-item-row"
            >
              <span class="zyyo-index-badge">#{{ idx + 1 }}</span>
              <input
                v-model="cat.name"
                type="text"
                class="zyyo-input zyyo-w-md"
                placeholder="分类名称"
              />
              <input
                v-model="cat.description"
                type="text"
                class="zyyo-input"
                placeholder="分类简述（可选）"
              />
              <div class="zyyo-row-actions">
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--icon"
                  :disabled="idx === 0"
                  @click="moveItem(form.sites.categories, idx, -1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--icon"
                  :disabled="idx === form.sites.categories.length - 1"
                  @click="moveItem(form.sites.categories, idx, 1)"
                >
                  ↓
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--danger"
                  @click="removeSiteCategory(idx)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="zyyo-card zyyo-inline-art-card">
          <div class="zyyo-inline-art-row">
            <div class="zyyo-inline-art-info">
              <label class="zyyo-switch">
                <input v-model="form.appearance.show_portal_art" type="checkbox" />
                <span>展示站点导航右侧装饰配图</span>
              </label>
              <span class="zyyo-hint">
                {{
                  form.appearance.show_portal_art
                    ? '已开启：右侧将显示装饰配图，可在下方更换图片'
                    : '已隐藏：站点卡片将自动占满整行宽度展示，更清爽适配自定义壁纸'
                }}
              </span>
            </div>
            <div v-if="form.appearance.show_portal_art" class="zyyo-input-action zyyo-inline-art-picker">
              <input
                v-model="form.appearance.portal_bg"
                type="text"
                class="zyyo-input"
                placeholder="留空用内置长虹棱镜微距图"
              />
              <button
                type="button"
                class="zyyo-btn zyyo-btn--ghost"
                @click="
                  openPicker('更换站点分栏配图', form.appearance.portal_bg, (url) => {
                    form.appearance.portal_bg = url;
                  })
                "
              >
                上传 / 选图
              </button>
              <button
                v-if="form.appearance.portal_bg"
                type="button"
                class="zyyo-btn zyyo-btn--ghost"
                @click="form.appearance.portal_bg = ''"
              >
                恢复默认
              </button>
            </div>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div class="zyyo-filter-bar">
              <button
                type="button"
                class="zyyo-pill-btn"
                :class="{ 'is-active': siteCategoryFilter === '__all__' }"
                @click="siteCategoryFilter = '__all__'"
              >
                全部站点 ({{ form.sites.items.length }})
              </button>
              <button
                v-for="cat in form.sites.categories"
                :key="cat.name"
                type="button"
                class="zyyo-pill-btn"
                :class="{ 'is-active': siteCategoryFilter === cat.name }"
                @click="siteCategoryFilter = cat.name"
              >
                {{ cat.name || "未命名" }}
              </button>
            </div>
            <div class="zyyo-toolbar-right">
              <input
                v-model="siteSearch"
                type="text"
                class="zyyo-input zyyo-w-md"
                placeholder="筛选站点名称/网址..."
              />
              <button
                type="button"
                class="zyyo-btn zyyo-btn--primary"
                @click="addSiteItem"
              >
                + 新建站点卡片
              </button>
            </div>
          </div>

          <div v-if="filteredSiteEntries.length === 0" class="zyyo-empty-box">
            当前分类或筛选条件下暂无站点卡片，点击「+ 新建站点卡片」添加。
          </div>

          <div v-else class="zyyo-cards-2col">
            <div
              v-for="{ item, idx } in filteredSiteEntries"
              :key="idx"
              class="zyyo-subcard"
              :class="{
                'is-dragging': dragState.group === 'sites' && dragState.fromIndex === idx,
                'is-drag-over': dragState.group === 'sites' && dragState.overIndex === idx && dragState.fromIndex !== idx,
              }"
              @dragover="onDragOver('sites', idx, $event)"
              @drop="onDrop('sites', form.sites.items, idx, $event)"
            >
              <div class="zyyo-subcard__head">
                <div class="zyyo-subcard__title">
                  <span
                    class="zyyo-drag-handle"
                    draggable="true"
                    title="按住拖拽排序"
                    @dragstart="onDragStart('sites', idx, $event)"
                    @dragend="onDragEnd"
                  >
                    ⋮⋮
                  </span>
                  <span class="zyyo-index-badge">#{{ idx + 1 }}</span>
                  <img
                    v-if="item.icon_url"
                    :src="item.icon_url"
                    alt=""
                    class="zyyo-site-mini-icon"
                  />
                  <strong>{{ item.title || "未命名站点" }}</strong>
                </div>
                <div class="zyyo-row-actions">
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--icon"
                    :disabled="idx === 0"
                    title="上移"
                    @click="moveItem(form.sites.items, idx, -1)"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--icon"
                    :disabled="idx === form.sites.items.length - 1"
                    title="下移"
                    @click="moveItem(form.sites.items, idx, 1)"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    @click="duplicateSiteItem(idx)"
                  >
                    复制
                  </button>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--danger"
                    @click="form.sites.items.splice(idx, 1)"
                  >
                    删除
                  </button>
                </div>
              </div>

              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">站点名称</label>
                  <input
                    v-model="item.title"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：代码托管 / 在线网盘"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">所属分类</label>
                  <select v-model="item.category" class="zyyo-select">
                    <option
                      v-for="cat in form.sites.categories"
                      :key="cat.name"
                      :value="cat.name"
                    >
                      {{ cat.name }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="zyyo-quick-strip">
                <span class="zyyo-quick-label">快捷填充：</span>
                <button
                  type="button"
                  class="zyyo-mini-chip"
                  @click="
                    applySitePreset(item, {
                      title: 'GitHub 开源主页',
                      url: 'https://github.com/',
                      icon: 'code',
                      desc: '查看开源仓库与提交记录',
                    })
                  "
                >
                  GitHub
                </button>
                <button
                  type="button"
                  class="zyyo-mini-chip"
                  @click="
                    applySitePreset(item, {
                      title: '项目文档中心',
                      url: 'https://',
                      icon: 'book',
                      desc: '使用手册、API 与开发文档',
                    })
                  "
                >
                  文档库
                </button>
                <button
                  type="button"
                  class="zyyo-mini-chip"
                  @click="
                    applySitePreset(item, {
                      title: '个人云盘 / 资源站',
                      url: 'https://',
                      icon: 'cloud',
                      desc: '软件安装包与文件分享入口',
                    })
                  "
                >
                  云盘
                </button>
                <select
                  v-if="singlePages.length > 0"
                  class="zyyo-select zyyo-select--compact"
                  value=""
                  @change="
                    applyQuickSitePage(
                      item,
                      ($event.target as HTMLSelectElement).value
                    );
                    ($event.target as HTMLSelectElement).value = '';
                  "
                >
                  <option value="">或选 Halo 站内独立页面...</option>
                  <option
                    v-for="sp in singlePages"
                    :key="sp.name"
                    :value="sp.name"
                  >
                    {{ sp.title }} ({{ sp.permalink || '/' + sp.slug }})
                  </option>
                </select>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">跳转地址（外链 https:// 或站内路径 /xxx）</label>
                <div class="zyyo-input-action">
                  <input
                    v-model="item.url"
                    type="text"
                    class="zyyo-input"
                    placeholder="https://... 或站内页面如 /about"
                  />
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    title="根据名称和网址自动匹配内置图标"
                    @click="autoMatchSiteIcon(item)"
                  >
                    自动配图标
                  </button>
                </div>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">一句话描述</label>
                <input
                  v-model="item.description"
                  type="text"
                  class="zyyo-input"
                  placeholder="简明介绍该站点用途"
                />
              </div>

              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">内置图标</label>
                  <select v-model="item.icon" class="zyyo-select">
                    <option
                      v-for="opt in siteIconOptions"
                      :key="opt.value"
                      :value="opt.value"
                    >
                      {{ opt.label }}
                    </option>
                  </select>
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">自定义图片图标（优先）</label>
                  <div class="zyyo-input-action">
                    <input
                      v-model="item.icon_url"
                      type="text"
                      class="zyyo-input"
                      placeholder="留空用内置图标"
                    />
                    <button
                      type="button"
                      class="zyyo-btn zyyo-btn--ghost"
                      @click="
                        openPicker('选择站点图标', item.icon_url, (url) => {
                          item.icon_url = url;
                        })
                      "
                    >
                      选图
                    </button>
                  </div>
                </div>
              </div>

              <label class="zyyo-switch">
                <input v-model="item.new_tab" type="checkbox" />
                <span>点击时在新窗口打开</span>
              </label>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. Projects -->
      <section v-else-if="activeTab === 'projects'" class="zyyo-card">
        <div class="zyyo-card__head">
          <div>
            <h3>软件作品与项目展示</h3>
            <p class="zyyo-hint">
              支持快速录入项目参数与弹窗介绍，也支持绑定 Halo 独立页面作为长文详情页
            </p>
          </div>
          <div class="zyyo-head-actions">
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_projects" type="checkbox" />
              <span>前台显示此区块</span>
            </label>
            <button
              type="button"
              class="zyyo-btn zyyo-btn--primary"
              @click="addProjectItem"
            >
              + 新建软件项目
            </button>
          </div>
        </div>

        <div v-if="form.projects.items.length === 0" class="zyyo-empty-box">
          暂无软件项目，点击右上角「+ 新建软件项目」创建你的第一个开源工具或桌面应用。
        </div>

        <div v-else class="zyyo-list-stack">
          <article
            v-for="(proj, idx) in form.projects.items"
            :key="idx"
            class="zyyo-subcard"
            :class="{
              'is-dragging': dragState.group === 'projects' && dragState.fromIndex === idx,
              'is-drag-over': dragState.group === 'projects' && dragState.overIndex === idx && dragState.fromIndex !== idx,
            }"
            @dragover="onDragOver('projects', idx, $event)"
            @drop="onDrop('projects', form.projects.items, idx, $event)"
          >
            <div class="zyyo-subcard__head">
              <div class="zyyo-subcard__title-wrap">
                <span
                  class="zyyo-drag-handle"
                  draggable="true"
                  title="按住拖拽调整项目顺序"
                  @dragstart="onDragStart('projects', idx, $event)"
                  @dragend="onDragEnd"
                >
                  ⋮⋮
                </span>
                <button
                  type="button"
                  class="zyyo-collapse-trigger"
                  @click="toggleProjectExpand(idx)"
                >
                  <span class="zyyo-index-badge">#{{ idx + 1 }}</span>
                  <strong>{{ proj.title || "未命名软件项目" }}</strong>
                  <span v-if="proj.featured" class="zyyo-mini-tag is-featured">★ 精选</span>
                  <span v-if="proj.type" class="zyyo-mini-tag">{{ proj.type }}</span>
                  <span v-if="proj.ownership" class="zyyo-mini-tag">{{ proj.ownership }}</span>
                  <span
                    v-if="proj.status"
                    class="zyyo-mini-tag"
                    :class="statusTagClass(proj.status)"
                  >
                    {{ proj.status }}
                  </span>
                  <span v-if="proj.version" class="zyyo-mini-tag">{{ proj.version }}</span>
                  <span
                    class="zyyo-mini-tag"
                    :class="proj.visible ? 'is-on' : 'is-off'"
                  >
                    {{ proj.visible ? "主页展示" : "已隐藏" }}
                  </span>
                  <span v-if="isLinkedPageOutOfSync(proj)" class="zyyo-mini-tag is-warn">
                    二级页待同步
                  </span>
                </button>
              </div>

              <div class="zyyo-row-actions">
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="toggleProjectExpand(idx)"
                >
                  {{ expandedProjects[idx] ? "收起" : "展开编辑" }}
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--icon"
                  :disabled="idx === 0"
                  @click="moveItem(form.projects.items, idx, -1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--icon"
                  :disabled="idx === form.projects.items.length - 1"
                  @click="moveItem(form.projects.items, idx, 1)"
                >
                  ↓
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="duplicateProjectItem(idx)"
                >
                  复制
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--danger"
                  @click="form.projects.items.splice(idx, 1)"
                >
                  删除
                </button>
              </div>
            </div>

            <div v-if="expandedProjects[idx]" class="zyyo-proj-body">
              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">项目名称</label>
                  <input
                    v-model="proj.title"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：ZYYO Launcher"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">项目来源 / 性质</label>
                  <select v-model="proj.ownership" class="zyyo-select">
                    <option
                      v-for="own in projectOwnershipOptions"
                      :key="own || 'empty'"
                      :value="own"
                    >
                      {{ own || "不显示" }}
                    </option>
                  </select>
                </div>
              </div>

              <div class="zyyo-form-3col">
                <div class="zyyo-field">
                  <label class="zyyo-label">项目类型</label>
                  <select v-model="proj.type" class="zyyo-select">
                    <option
                      v-for="t in projectTypeOptions"
                      :key="t || 'empty'"
                      :value="t"
                    >
                      {{ t || "不显示" }}
                    </option>
                  </select>
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">项目状态</label>
                  <select v-model="proj.status" class="zyyo-select">
                    <option
                      v-for="st in projectStatusOptions"
                      :key="st || 'empty'"
                      :value="st"
                    >
                      {{ st || "不显示" }}
                    </option>
                  </select>
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">版本号（可选）</label>
                  <input
                    v-model="proj.version"
                    type="text"
                    class="zyyo-input"
                    placeholder="v1.0.0"
                  />
                </div>
              </div>

              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">职责角色（可选）</label>
                  <input
                    v-model="proj.role"
                    type="text"
                    class="zyyo-input"
                    placeholder="作者 / 全栈开发"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">开发周期（可选）</label>
                  <input
                    v-model="proj.period"
                    type="text"
                    class="zyyo-input"
                    placeholder="2025 - 至今"
                  />
                </div>
              </div>

              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">技术栈（逗号分隔）</label>
                  <input
                    v-model="proj.stack"
                    type="text"
                    class="zyyo-input"
                    placeholder="TypeScript, Vue 3, Rust"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">封面图或图标 URL</label>
                  <div class="zyyo-input-action">
                    <input
                      v-model="proj.cover"
                      type="text"
                      class="zyyo-input"
                      placeholder="https://... 或从附件库选择"
                    />
                    <button
                      type="button"
                      class="zyyo-btn zyyo-btn--ghost"
                      @click="
                        openPicker('选择项目封面图', proj.cover, (url) => {
                          proj.cover = url;
                        })
                      "
                    >
                      选图
                    </button>
                  </div>
                </div>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">一句话简介</label>
                <input
                  v-model="proj.summary"
                  type="text"
                  class="zyyo-input"
                  placeholder="显示在首页软件卡片上的核心功能简介"
                />
              </div>

              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">源码仓库地址</label>
                  <input
                    v-model="proj.repo_url"
                    type="text"
                    class="zyyo-input"
                    placeholder="https://github.com/..."
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">在线演示地址</label>
                  <input
                    v-model="proj.demo_url"
                    type="text"
                    class="zyyo-input"
                    placeholder="https://..."
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">项目文档地址</label>
                  <input
                    v-model="proj.docs_url"
                    type="text"
                    class="zyyo-input"
                    placeholder="https://..."
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">软件下载地址（支持直传安装包或粘贴链接）</label>
                  <div class="zyyo-input-action">
                    <input
                      v-model="proj.download_url"
                      type="text"
                      class="zyyo-input"
                      placeholder="https://... 或点击右侧上传安装包"
                    />
                    <button
                      type="button"
                      class="zyyo-btn zyyo-btn--ghost"
                      :disabled="uploadingPkgIdx === idx"
                      @click="triggerPackageUpload(idx)"
                    >
                      {{ uploadingPkgIdx === idx ? "上传中..." : "⬆ 上传文件" }}
                    </button>
                  </div>
                </div>
              </div>

              <div class="zyyo-form-2col">
                <div class="zyyo-field">
                  <label class="zyyo-label">适用系统 / 平台（可选）</label>
                  <input
                    v-model="proj.platform"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：Windows 10/11 x64"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">安装包体积（可选）</label>
                  <input
                    v-model="proj.package_size"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：42.5 MB"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">备用 / 网盘下载地址（可选）</label>
                  <input
                    v-model="proj.mirror_url"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：夸克 / 百度 / 蓝奏云分享链接"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">网盘提取码（可选，前台支持一键复制）</label>
                  <input
                    v-model="proj.mirror_code"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：a8k2"
                  />
                </div>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">基础简介说明（显示在详情顶部，支持 Markdown 标题/列表/表格/链接）</label>
                <textarea
                  v-model="proj.description"
                  rows="3"
                  class="zyyo-textarea"
                  placeholder="介绍项目亮点、架构或安装使用说明..."
                ></textarea>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">版本更新日志 Changelog（可选，支持 Markdown，前台折叠展示）</label>
                <textarea
                  v-model="proj.changelog"
                  rows="3"
                  class="zyyo-textarea"
                  placeholder="例如：&#10;### v1.6.2 (2026-12)&#10;- 新增通用模板自适应识别&#10;- 修复导出列宽偏移问题"
                ></textarea>
              </div>

              <!-- 详情图文混排区块 -->
              <div class="zyyo-subcard zyyo-blocks-card">
                <div class="zyyo-subcard__head">
                  <div>
                    <strong>详情页 / 弹窗图文内容（支持文字 + 多图混排）</strong>
                    <span class="zyyo-hint">首页弹窗与独立二级页面会按顺序展示以下图文段落</span>
                  </div>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    @click="addProjectBlock(proj)"
                  >
                    + 添加图文段落
                  </button>
                </div>

                <div v-if="proj.blocks.length === 0" class="zyyo-empty-inline">
                  暂未添加图文段落，点击右上角「+ 添加图文段落」可插入截图与详细文字。
                </div>

                <div v-else class="zyyo-list-stack">
                  <div
                    v-for="(blk, bIdx) in proj.blocks"
                    :key="bIdx"
                    class="zyyo-block-item"
                  >
                    <div class="zyyo-subcard__head">
                      <span class="zyyo-index-badge">段 #{{ bIdx + 1 }}</span>
                      <div class="zyyo-row-actions">
                        <button
                          type="button"
                          class="zyyo-btn zyyo-btn--icon"
                          :disabled="bIdx === 0"
                          @click="moveItem(proj.blocks, bIdx, -1)"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          class="zyyo-btn zyyo-btn--icon"
                          :disabled="bIdx === proj.blocks.length - 1"
                          @click="moveItem(proj.blocks, bIdx, 1)"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          class="zyyo-btn zyyo-btn--danger"
                          @click="proj.blocks.splice(bIdx, 1)"
                        >
                          删除
                        </button>
                      </div>
                    </div>

                    <div class="zyyo-form-2col">
                      <div class="zyyo-field">
                        <label class="zyyo-label">配图 / 截图（可选）</label>
                        <div class="zyyo-input-action">
                          <input
                            v-model="blk.image"
                            type="text"
                            class="zyyo-input"
                            placeholder="https://... 或点击上传/选图"
                          />
                          <button
                            type="button"
                            class="zyyo-btn zyyo-btn--ghost"
                            @click="
                              openPicker('上传或选择详情配图', blk.image, (url) => {
                                blk.image = url;
                              })
                            "
                          >
                            上传 / 选图
                          </button>
                        </div>
                      </div>
                      <div class="zyyo-field">
                        <label class="zyyo-label">图片注解（可选）</label>
                        <input
                          v-model="blk.caption"
                          type="text"
                          class="zyyo-input"
                          placeholder="例如：主界面控制台截图"
                        />
                      </div>
                    </div>

                    <div class="zyyo-field">
                      <label class="zyyo-label">段落文字（可选）</label>
                      <textarea
                        v-model="blk.text"
                        rows="2"
                        class="zyyo-textarea"
                        placeholder="输入此段落对应的功能说明或使用教程..."
                      ></textarea>
                    </div>
                  </div>
                </div>
              </div>

              <div class="zyyo-proj-footer">
                <div class="zyyo-field">
                  <label class="zyyo-label">二级路径标识 (URL Slug)</label>
                  <input
                    v-model="proj.slug"
                    type="text"
                    class="zyyo-input zyyo-w-md"
                    placeholder="my-software"
                  />
                </div>

                <div class="zyyo-field zyyo-field-grow">
                  <label class="zyyo-label">关联 Halo 独立二级页面（支持一键自动创建/同步）</label>
                  <div class="zyyo-input-action">
                    <select v-model="proj.page_name" class="zyyo-select">
                      <option value="">仅使用弹窗与 ?project= 链接</option>
                      <option
                        v-for="sp in singlePages"
                        :key="sp.name"
                        :value="sp.name"
                      >
                        {{ sp.title }} ({{ sp.permalink || sp.name }})
                      </option>
                    </select>
                    <button
                      type="button"
                      class="zyyo-btn zyyo-btn--primary"
                      :disabled="syncingPageIdx === idx"
                      @click="handleSyncSinglePage(proj, idx)"
                    >
                      {{
                        syncingPageIdx === idx
                          ? "生成中..."
                          : proj.page_name
                            ? "↻ 同步更新二级页"
                            : "✨ 自动生成二级页"
                      }}
                    </button>
                  </div>
                </div>

                <div class="zyyo-proj-switches">
                  <label class="zyyo-switch">
                    <input v-model="proj.featured" type="checkbox" />
                    <span>精选主打大卡</span>
                  </label>
                  <label class="zyyo-switch">
                    <input v-model="proj.visible" type="checkbox" />
                    <span>在主页展示</span>
                  </label>
                </div>
              </div>
            </div>
          </article>
        </div>
        <input
          ref="packageInputRef"
          type="file"
          hidden
          @change="handlePackageFile"
        />
      </section>

      <!-- 5. Skills -->
      <section v-else-if="activeTab === 'skills'" class="zyyo-card">
        <div class="zyyo-card__head">
          <div>
            <h3>技术栈与技能分组</h3>
            <p class="zyyo-hint">技能项支持中英文逗号分隔，会自动渲染为技术铭牌行</p>
          </div>
          <div class="zyyo-head-actions">
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_skills" type="checkbox" />
              <span>前台显示此区块</span>
            </label>
            <button
              type="button"
              class="zyyo-btn zyyo-btn--primary"
              @click="addSkillGroup"
            >
              + 添加技能组
            </button>
          </div>
        </div>

        <div v-if="form.skills.items.length === 0" class="zyyo-empty-box">
          暂无技能分组，点击右上角「+ 添加技能组」。
        </div>

        <div v-else class="zyyo-list-stack">
          <div
            v-for="(grp, idx) in form.skills.items"
            :key="idx"
            class="zyyo-subcard"
            :class="{
              'is-dragging': dragState.group === 'skills' && dragState.fromIndex === idx,
              'is-drag-over': dragState.group === 'skills' && dragState.overIndex === idx && dragState.fromIndex !== idx,
            }"
            @dragover="onDragOver('skills', idx, $event)"
            @drop="onDrop('skills', form.skills.items, idx, $event)"
          >
            <div class="zyyo-subcard__head">
              <div class="zyyo-subcard__title">
                <span
                  class="zyyo-drag-handle"
                  draggable="true"
                  title="按住拖拽排序"
                  @dragstart="onDragStart('skills', idx, $event)"
                  @dragend="onDragEnd"
                >
                  ⋮⋮
                </span>
                <span class="zyyo-index-badge">#{{ idx + 1 }}</span>
                <strong>{{ grp.category || "未命名技能组" }}</strong>
              </div>
              <div class="zyyo-row-actions">
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--icon"
                  :disabled="idx === 0"
                  @click="moveItem(form.skills.items, idx, -1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--icon"
                  :disabled="idx === form.skills.items.length - 1"
                  @click="moveItem(form.skills.items, idx, 1)"
                >
                  ↓
                </button>
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--danger"
                  @click="form.skills.items.splice(idx, 1)"
                >
                  删除
                </button>
              </div>
            </div>

            <div class="zyyo-form-2col">
              <div class="zyyo-field">
                <label class="zyyo-label">分组名称</label>
                <input
                  v-model="grp.category"
                  type="text"
                  class="zyyo-input"
                  placeholder="例如：前端与界面 / 后端与系统"
                />
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">技能项（逗号分隔）</label>
                <input
                  v-model="grp.tags"
                  type="text"
                  class="zyyo-input"
                  placeholder="例如：TypeScript, Vue 3, Rust, Docker"
                />
              </div>
            </div>

            <div
              v-if="parseTagsPreview(grp.tags).length"
              class="zyyo-tags-preview"
            >
              <span
                v-for="tagText in parseTagsPreview(grp.tags)"
                :key="tagText"
                class="zyyo-mini-tag"
              >
                {{ tagText }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <!-- 5a. AI Usage Telemetry -->
      <section v-else-if="activeTab === 'ai_usage'" class="zyyo-panel-stack">
        <!-- 1. 选择全球 AI 运营商（内置 20 家图标 · 支持密钥直拉 / 极速手记） -->
        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div>
              <h3>选择 AI 运营商与工具（内置全球 20 家图标）</h3>
              <span class="zyyo-hint">
                带 🔑 标记的运营商支持填密钥直接拉取；其他运营商点选图标后直接手工快记，所有数据自动合并到同一张热力图
              </span>
            </div>
            <div class="zyyo-head-actions">
              <label class="zyyo-switch">
                <input v-model="form.appearance.show_ai_usage" type="checkbox" />
                <span>前台显示此区块</span>
              </label>
            </div>
          </div>

          <div class="zyyo-ai-provider-grid" role="radiogroup" aria-label="选择 AI 运营商">
            <button
              v-for="p in GLOBAL_AI_PROVIDERS"
              :key="p.id"
              type="button"
              class="zyyo-ai-provider-btn"
              :class="{ 'is-active': aiSelectedProviderId === p.id }"
              @click="selectAiProvider(p)"
            >
              <svg
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                stroke-linecap="round"
                stroke-linejoin="round"
                :style="{ color: p.color }"
                aria-hidden="true"
                v-html="p.svgPath"
              ></svg>
              <span class="zyyo-ai-provider-btn__name">{{ p.shortName }}</span>
              <span
                v-if="p.supportsKeySync"
                class="zyyo-ai-provider-btn__key"
                title="支持直接填密钥拉取"
              >
                🔑
              </span>
            </button>
          </div>

          <!-- 支持密钥直拉的运营商：直接填密钥就能拉取 -->
          <div v-if="aiSelectedProvider.supportsKeySync" class="zyyo-ai-key-box">
            <div class="zyyo-ai-key-box__head">
              <strong>🔑 {{ aiSelectedProvider.name }} · 填写密钥一键拉取</strong>
              <span class="zyyo-hint">
                {{ aiSelectedProvider.keyHint }}（密钥仅保存在当前浏览器本地，绝不写入公开配置）
              </span>
            </div>
            <div class="zyyo-form-2col">
              <div v-if="aiSelectedProvider.adapter === 'oneapi'" class="zyyo-field">
                <label class="zyyo-label">站点地址（自动拼接 /api/data/self）</label>
                <input
                  v-model="aiTokenSync.endpoint"
                  type="text"
                  class="zyyo-input"
                  placeholder="https://你的中转站域名"
                />
              </div>
              <div class="zyyo-field" :class="{ 'zyyo-span-full': aiSelectedProvider.adapter !== 'oneapi' }">
                <label class="zyyo-label">API Key / Access Token（仅存本机浏览器）</label>
                <div class="zyyo-input-action">
                  <input
                    v-model="aiTokenSync.token"
                    type="password"
                    autocomplete="off"
                    class="zyyo-input"
                    :placeholder="aiSelectedProvider.keyPlaceholder || '输入密钥'"
                  />
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--primary"
                    :disabled="aiTokenSync.syncing"
                    @click="handleAiTokenSync('merge')"
                  >
                    {{ aiTokenSync.syncing ? "拉取中..." : "一键拉取并显示" }}
                  </button>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    :disabled="aiTokenSync.syncing"
                    @click="handleAiTokenSync('replace')"
                  >
                    覆盖拉取
                  </button>
                </div>
              </div>
            </div>
            <label class="zyyo-switch">
              <input v-model="aiTokenSync.rememberInBrowser" type="checkbox" @change="saveLocalAiSyncPrefs" />
              <span>仅在当前浏览器记住该密钥（不上传服务器）</span>
            </label>
          </div>

          <!-- 极速手工登记（全部 20 家运营商通用，支持 1.5M / 500K / 20万 简写） -->
          <div class="zyyo-ai-manual-box">
            <div class="zyyo-ai-key-box__head">
              <strong>✍️ {{ aiSelectedProvider.name }} · 快速登记用量</strong>
              <span class="zyyo-hint">
                支持简写如 <code>1.5M</code>、<code>500K</code>、<code>20万</code>；同一天多次登记会自动累加，前台自动渲染对应运营商图标
              </span>
            </div>

            <div class="zyyo-form-3col">
              <div class="zyyo-field">
                <label class="zyyo-label">日期</label>
                <input v-model="aiQuickEntry.date" type="date" class="zyyo-input" />
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">Token 用量（支持 1.5M / 500K）</label>
                <input
                  v-model="aiQuickEntry.tokens"
                  type="text"
                  class="zyyo-input"
                  placeholder="例如：1.5M 或 500K"
                />
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">调用次数（可选）</label>
                <input
                  v-model="aiQuickEntry.requests"
                  type="number"
                  min="0"
                  class="zyyo-input"
                  placeholder="例如：80"
                />
              </div>
            </div>

            <div class="zyyo-form-3col">
              <div class="zyyo-field">
                <label class="zyyo-label">展示名称（自动带入，可微调）</label>
                <input
                  v-model="aiQuickEntry.model"
                  type="text"
                  class="zyyo-input"
                  placeholder="Gemini / OpenAI / GPT / 反重力 / OpenCode"
                />
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">当日费用（可选，默认对外隐藏）</label>
                <input
                  v-model="aiQuickEntry.cost"
                  type="number"
                  min="0"
                  step="0.01"
                  class="zyyo-input"
                  placeholder="0.00"
                />
              </div>
              <div class="zyyo-field" style="justify-content: flex-end;">
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--primary"
                  @click="handleAiQuickAdd"
                >
                  + 记入热力图
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. 近期已记入记录（可视化查看与单条删除） -->
        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div>
              <h3>已记录数据概览</h3>
              <span v-if="aiSnapshotStats" class="zyyo-hint">
                共 {{ aiSnapshotStats.daysCount }} 个活跃日 · 累计 {{ formatCompactTokensAdmin(aiSnapshotStats.totalTokens) }} Tokens · {{ aiSnapshotStats.totalRequests }} 次调用
              </span>
              <span v-else class="zyyo-hint">
                暂无手工/拉取记录（开启「演示热力图」可先预览效果，登记第一条真实数据后会自动替换为真实热力图）
              </span>
            </div>
            <div class="zyyo-row-actions">
              <input
                ref="aiFileInputRef"
                type="file"
                accept=".json,.csv,application/json,text/csv"
                hidden
                @change="handleAiImportFile"
              />
              <button
                type="button"
                class="zyyo-btn zyyo-btn--ghost"
                @click="triggerAiFileImport('merge')"
              >
                导入 CSV/JSON
              </button>
              <button
                v-if="form.ai_usage.snapshot_json.trim()"
                type="button"
                class="zyyo-btn zyyo-btn--danger"
                @click="clearAiSnapshot"
              >
                清空全部
              </button>
            </div>
          </div>

          <div v-if="aiRecentDays.length > 0" class="zyyo-ai-log-list">
            <div v-for="row in aiRecentDays" :key="row.date" class="zyyo-ai-log-row">
              <span class="zyyo-ai-log-row__date">{{ row.date }}</span>
              <span class="zyyo-ai-log-row__provider">
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.9"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  :style="{ color: resolveAiProviderPreset(row.top_model).color }"
                  aria-hidden="true"
                  v-html="resolveAiProviderPreset(row.top_model).svgPath"
                ></svg>
                <span>{{ row.top_model }}</span>
              </span>
              <span class="zyyo-ai-log-row__val">
                {{ formatCompactTokensAdmin(row.tokens) }} Tokens
              </span>
              <span class="zyyo-ai-log-row__val">{{ row.requests }} 次</span>
              <button
                type="button"
                class="zyyo-btn zyyo-btn--danger"
                @click="removeAiDayRecord(row.date)"
              >
                删除
              </button>
            </div>
          </div>
        </div>

        <!-- 3. 显示偏好与高级设置 -->
        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div>
              <h3>展示设置与隐私</h3>
              <span class="zyyo-hint">控制前台标题、时间跨度、费用隐私及演示预览开关</span>
            </div>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">区块标题</label>
              <input
                v-model="form.appearance.ai_usage_title"
                type="text"
                class="zyyo-input"
                placeholder="AI 协作用量"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">副标题说明（可选）</label>
              <input
                v-model="form.ai_usage.subtitle"
                type="text"
                class="zyyo-input"
                placeholder="记录日常 AI 工程协作节奏、Token 吞吐与主力模型分布。"
              />
            </div>
          </div>

          <div class="zyyo-form-3col">
            <div class="zyyo-field">
              <label class="zyyo-label">默认时间跨度</label>
              <select v-model="form.ai_usage.default_range" class="zyyo-select">
                <option value="180">近 6 个月 (180 天)</option>
                <option value="365">近 1 年 (365 天)</option>
              </select>
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">默认热力维度</label>
              <select v-model="form.ai_usage.default_metric" class="zyyo-select">
                <option value="tokens">按 Token 用量</option>
                <option value="requests">按调用次数</option>
              </select>
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">货币单位（仅显示费用时）</label>
              <input v-model="form.ai_usage.currency" type="text" class="zyyo-input" placeholder="USD" />
            </div>
          </div>

          <div class="zyyo-switch-grid">
            <label class="zyyo-switch">
              <input v-model="form.ai_usage.hide_cost" type="checkbox" />
              <span>对外隐藏具体花费金额（推荐开启）</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.ai_usage.demo_preview" type="checkbox" />
              <span>无真实数据时展示演示热力图</span>
            </label>
          </div>

          <details class="zyyo-advanced-details">
            <summary>高级选项：只读远程 JSON 地址 & 原始快照编辑</summary>
            <div class="zyyo-advanced-details__body">
              <div class="zyyo-field">
                <label class="zyyo-label">可选：只读远程统计 JSON URL（留空则直接展示上方登记/拉取的数据）</label>
                <div class="zyyo-input-action">
                  <input
                    v-model="form.ai_usage.data_url"
                    type="text"
                    class="zyyo-input"
                    placeholder="https://.../ai-usage.json"
                  />
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    :disabled="aiTestingPublicUrl"
                    @click="handleTestPublicDataUrl"
                  >
                    {{ aiTestingPublicUrl ? "测试中..." : "测试拉取" }}
                  </button>
                </div>
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">原始脱敏 JSON 快照</label>
                <textarea
                  v-model="form.ai_usage.snapshot_json"
                  rows="5"
                  class="zyyo-textarea"
                  placeholder='{"updated_at":"...","days":[]}'
                ></textarea>
              </div>
            </div>
          </details>
        </div>
      </section>

      <!-- 5b. Timeline / Journey -->
      <section v-else-if="activeTab === 'timeline'" class="zyyo-panel-stack">
        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div>
              <h3>个人履历导语与展示开关</h3>
              <span class="zyyo-hint">介绍你的技术背景、研究或开发历程，可与下方节点时间线并列呈现</span>
            </div>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_timeline" type="checkbox" />
              <span>在前台显示此区块</span>
            </label>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">履历区块标题</label>
              <input
                v-model="form.appearance.timeline_title"
                type="text"
                class="zyyo-input"
                placeholder="开发历程与里程碑"
              />
            </div>
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">关于我 / 背景概述（可选）</label>
            <textarea
              v-model="form.timeline.intro"
              rows="3"
              class="zyyo-textarea"
              placeholder="简述你的工程方向、核心行业经验或持续打磨的产品思路..."
            ></textarea>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <div>
              <h3>里程碑节点时间线</h3>
              <span class="zyyo-hint">支持自由上下调序，勾选「关键节点」将在时间线左侧显示琥珀色高亮标记</span>
            </div>
            <button
              type="button"
              class="zyyo-btn zyyo-btn--primary"
              @click="addTimelineNode"
            >
              + 添加里程碑
            </button>
          </div>

          <div v-if="form.timeline.items.length === 0" class="zyyo-empty-box">
            暂无里程碑节点，点击右上角「+ 添加里程碑」开始记录。
          </div>

          <div v-else class="zyyo-list-stack">
            <div
              v-for="(node, idx) in form.timeline.items"
              :key="idx"
              class="zyyo-subcard"
              :class="{
                'is-dragging': dragState.group === 'timeline' && dragState.fromIndex === idx,
                'is-drag-over': dragState.group === 'timeline' && dragState.overIndex === idx && dragState.fromIndex !== idx,
              }"
              @dragover="onDragOver('timeline', idx, $event)"
              @drop="onDrop('timeline', form.timeline.items, idx, $event)"
            >
              <div class="zyyo-subcard__head">
                <div class="zyyo-subcard__title">
                  <span
                    class="zyyo-drag-handle"
                    draggable="true"
                    title="按住拖拽排序"
                    @dragstart="onDragStart('timeline', idx, $event)"
                    @dragend="onDragEnd"
                  >
                    ⋮⋮
                  </span>
                  <span class="zyyo-index-badge">#{{ idx + 1 }}</span>
                  <strong>{{ node.title || node.period || "未命名节点" }}</strong>
                </div>
                <div class="zyyo-row-actions">
                  <label class="zyyo-switch">
                    <input v-model="node.highlight" type="checkbox" />
                    <span>关键节点</span>
                  </label>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--icon"
                    :disabled="idx === 0"
                    title="上移"
                    @click="moveItem(form.timeline.items, idx, -1)"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--icon"
                    :disabled="idx === form.timeline.items.length - 1"
                    title="下移"
                    @click="moveItem(form.timeline.items, idx, 1)"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--danger"
                    @click="form.timeline.items.splice(idx, 1)"
                  >
                    删除
                  </button>
                </div>
              </div>

              <div class="zyyo-form-3col">
                <div class="zyyo-field">
                  <label class="zyyo-label">时间 / 阶段</label>
                  <input
                    v-model="node.period"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：2024 - 至今"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">节点标题</label>
                  <input
                    v-model="node.title"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：自研工程自动化效率工具套件"
                  />
                </div>
                <div class="zyyo-field">
                  <label class="zyyo-label">所属角色 / 团队（可选）</label>
                  <input
                    v-model="node.org"
                    type="text"
                    class="zyyo-input"
                    placeholder="例如：独立开发者 / 研发负责人"
                  />
                </div>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">工作内容与核心成果</label>
                <textarea
                  v-model="node.description"
                  rows="2"
                  class="zyyo-textarea"
                  placeholder="概述这个阶段完成的关键产品、解决的核心问题或指标提升..."
                ></textarea>
              </div>

              <div class="zyyo-field">
                <label class="zyyo-label">关键词标签（逗号分隔，可选）</label>
                <input
                  v-model="node.tags"
                  type="text"
                  class="zyyo-input"
                  placeholder="例如：MBOM, CAD 插件, 桌面应用"
                />
              </div>

              <div
                v-if="parseTagsPreview(node.tags).length"
                class="zyyo-tags-preview"
              >
                <span
                  v-for="tagText in parseTagsPreview(node.tags)"
                  :key="tagText"
                  class="zyyo-mini-tag"
                >
                  {{ tagText }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 5c. Contact & Technical Support -->
      <section v-else-if="activeTab === 'contact'" class="zyyo-panel-grid">
        <div class="zyyo-card zyyo-span-full">
          <div class="zyyo-card__head">
            <div>
              <h3>合作邀约与技术支持信息</h3>
              <span class="zyyo-hint">为访客提供清晰的联系邮箱、微信号一键复制与扫码直连卡片</span>
            </div>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_contact" type="checkbox" />
              <span>在前台显示联系支持区块</span>
            </label>
          </div>

          <div class="zyyo-form-3col">
            <div class="zyyo-field">
              <label class="zyyo-label">区块标题</label>
              <input
                v-model="form.appearance.contact_title"
                type="text"
                class="zyyo-input"
                placeholder="联系与技术支持"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">在线 / 接单状态徽章</label>
              <input
                v-model="form.contact.status_text"
                type="text"
                class="zyyo-input"
                placeholder="工作日在线 · 欢迎交流"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">支持 / 承接范围（逗号分隔）</label>
              <input
                v-model="form.contact.services"
                type="text"
                class="zyyo-input"
                placeholder="软件试用支持, 工具定制开发, 技术咨询"
              />
            </div>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">邀约主标语</label>
              <input
                v-model="form.contact.headline"
                type="text"
                class="zyyo-input"
                placeholder="欢迎咨询软件试用、技术交流与定制合作"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">补充说明 / 反馈指南（可选）</label>
              <input
                v-model="form.contact.description"
                type="text"
                class="zyyo-input"
                placeholder="例如：反馈问题建议附带软件版本号与截图，通常 2 小时内回复。"
              />
            </div>
          </div>

          <div
            v-if="parseTagsPreview(form.contact.services).length"
            class="zyyo-tags-preview"
          >
            <span
              v-for="svcText in parseTagsPreview(form.contact.services)"
              :key="svcText"
              class="zyyo-mini-tag"
            >
              {{ svcText }}
            </span>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <h3>直连渠道与一键复制号码</h3>
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">常用联系邮箱</label>
            <input
              v-model="form.contact.email"
              type="text"
              class="zyyo-input"
              placeholder="name@example.com"
            />
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">微信号（前台提供「复制微信号」按钮）</label>
            <input
              v-model="form.contact.wechat_id"
              type="text"
              class="zyyo-input"
              placeholder="输入个人或客服微信号"
            />
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">QQ 号 / 交流群号（可选）</label>
            <input
              v-model="form.contact.qq_number"
              type="text"
              class="zyyo-input"
              placeholder="输入 QQ 号或软件交流群号"
            />
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <h3>微信 / 交流群二维码卡片</h3>
            <span class="zyyo-hint">前台自动包裹高对比度白边相框并支持点击放大扫码</span>
          </div>

          <div class="zyyo-qr-admin-row">
            <div class="zyyo-qr-thumb">
              <img
                v-if="form.contact.qr_image"
                :src="form.contact.qr_image"
                alt="主二维码预览"
              />
              <span v-else>QR 1</span>
            </div>
            <div class="zyyo-field-grow">
              <div class="zyyo-field">
                <label class="zyyo-label">主二维码图片地址</label>
                <div class="zyyo-input-action">
                  <input
                    v-model="form.contact.qr_image"
                    type="text"
                    class="zyyo-input"
                    placeholder="上传或从 Halo 附件库选择二维码"
                  />
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    @click="
                      openPicker('选择微信联系二维码', form.contact.qr_image, (url) => {
                        form.contact.qr_image = url;
                      })
                    "
                  >
                    上传 / 选图
                  </button>
                  <button
                    v-if="form.contact.qr_image"
                    type="button"
                    class="zyyo-btn zyyo-btn--danger"
                    @click="form.contact.qr_image = ''"
                  >
                    清空
                  </button>
                </div>
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">主二维码说明文字</label>
                <input
                  v-model="form.contact.qr_caption"
                  type="text"
                  class="zyyo-input"
                  placeholder="微信扫码联系 / 技术支持"
                />
              </div>
            </div>
          </div>

          <div class="zyyo-qr-admin-row">
            <div class="zyyo-qr-thumb">
              <img
                v-if="form.contact.qr_secondary_image"
                :src="form.contact.qr_secondary_image"
                alt="第二个二维码预览"
              />
              <span v-else>QR 2</span>
            </div>
            <div class="zyyo-field-grow">
              <div class="zyyo-field">
                <label class="zyyo-label">第二个二维码图片（可选，如交流群）</label>
                <div class="zyyo-input-action">
                  <input
                    v-model="form.contact.qr_secondary_image"
                    type="text"
                    class="zyyo-input"
                    placeholder="留空则只显示上方主二维码"
                  />
                  <button
                    type="button"
                    class="zyyo-btn zyyo-btn--ghost"
                    @click="
                      openPicker('选择交流群 / 第二个二维码', form.contact.qr_secondary_image, (url) => {
                        form.contact.qr_secondary_image = url;
                      })
                    "
                  >
                    上传 / 选图
                  </button>
                  <button
                    v-if="form.contact.qr_secondary_image"
                    type="button"
                    class="zyyo-btn zyyo-btn--danger"
                    @click="form.contact.qr_secondary_image = ''"
                  >
                    清空
                  </button>
                </div>
              </div>
              <div class="zyyo-field">
                <label class="zyyo-label">第二个二维码说明文字</label>
                <input
                  v-model="form.contact.qr_secondary_caption"
                  type="text"
                  class="zyyo-input"
                  placeholder="更新通知与交流群"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 6. Appearance & Wallpaper -->
      <section v-else-if="activeTab === 'appearance'" class="zyyo-panel-grid">
        <div class="zyyo-card zyyo-span-full">
          <div class="zyyo-card__head">
            <h3>主题皮肤预设</h3>
            <span class="zyyo-hint">选择默认外观氛围，访客也可以在侧栏左下角实时切换</span>
          </div>

          <div class="zyyo-preset-grid">
            <button
              v-for="preset in presetOptions"
              :key="preset.id"
              type="button"
              class="zyyo-preset-card"
              :class="{ 'is-selected': form.appearance.theme_preset === preset.id }"
              @click="selectPreset(preset.id)"
            >
              <div class="zyyo-preset-swatch" :style="{ background: preset.bg }">
                <span
                  class="zyyo-swatch-card"
                  :style="{ background: preset.card }"
                ></span>
                <span
                  class="zyyo-swatch-dot"
                  :style="{ background: preset.accent }"
                ></span>
              </div>
              <div class="zyyo-preset-info">
                <strong>{{ preset.name }}</strong>
                <span>{{ preset.desc }}</span>
              </div>
            </button>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <h3>壁纸与毛玻璃特效</h3>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">默认日夜模式</label>
              <select
                :value="form.appearance.default_color_mode"
                class="zyyo-select"
                @change="
                  setAppearanceField(
                    'default_color_mode',
                    ($event.target as HTMLSelectElement)
                      .value as AppearanceConfig['default_color_mode']
                  )
                "
              >
                <option value="dark">深色模式</option>
                <option value="light">浅色模式</option>
                <option value="system">跟随系统</option>
              </select>
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">背景渲染类型</label>
              <select
                :value="form.appearance.bg_type"
                class="zyyo-select"
                @change="
                  setAppearanceField(
                    'bg_type',
                    ($event.target as HTMLSelectElement)
                      .value as AppearanceConfig['bg_type']
                  )
                "
              >
                <option value="gradient">纯色 / 氛围渐变</option>
                <option value="image">自定义全屏壁纸</option>
              </select>
            </div>
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">全屏背景壁纸图片地址（支持直接上传，选图后自动开启自定义壁纸模式）</label>
            <div class="zyyo-input-action">
              <input
                v-model="form.appearance.bg_image"
                type="text"
                class="zyyo-input"
                placeholder="https://... 或点击右侧上传/选图"
                @input="form.appearance.bg_type = form.appearance.bg_image.trim() ? 'image' : 'gradient'"
              />
              <button
                type="button"
                class="zyyo-btn zyyo-btn--ghost"
                @click="
                  openPicker('上传或选择全屏壁纸', form.appearance.bg_image, (url) => {
                    form.appearance.bg_image = url;
                    form.appearance.bg_type = url ? 'image' : 'gradient';
                  })
                "
              >
                上传 / 选图
              </button>
              <button
                v-if="form.appearance.bg_image"
                type="button"
                class="zyyo-btn zyyo-btn--ghost"
                @click="
                  form.appearance.bg_image = '';
                  form.appearance.bg_type = 'gradient';
                "
              >
                清除壁纸
              </button>
            </div>
          </div>

          <div
            v-if="form.appearance.bg_image"
            class="zyyo-wallpaper-preview"
          >
            <img :src="form.appearance.bg_image" alt="壁纸预览" />
          </div>

          <div class="zyyo-subcard">
            <div class="zyyo-subcard__head">
              <strong>模块专属艺术配图（替换默认暗房谐波 / 棱镜 / 页脚波纹图）</strong>
              <button
                v-if="form.appearance.hero_bg || form.appearance.portal_bg || form.appearance.footer_bg"
                type="button"
                class="zyyo-btn zyyo-btn--ghost"
                @click="
                  form.appearance.hero_bg = '';
                  form.appearance.portal_bg = '';
                  form.appearance.footer_bg = '';
                "
              >
                全部恢复默认艺术图
              </button>
            </div>

            <div class="zyyo-field">
              <label class="zyyo-label">首屏右侧背景图（留空使用内置暗房谐波图）</label>
              <div class="zyyo-input-action">
                <input
                  v-model="form.appearance.hero_bg"
                  type="text"
                  class="zyyo-input"
                  placeholder="留空用内置 W46 李萨如谐波图"
                />
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="
                    openPicker('更换首屏背景图', form.appearance.hero_bg, (url) => {
                      form.appearance.hero_bg = url;
                    })
                  "
                >
                  上传 / 选图
                </button>
                <button
                  v-if="form.appearance.hero_bg"
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="form.appearance.hero_bg = ''"
                >
                  恢复默认
                </button>
              </div>
            </div>

            <div class="zyyo-field">
              <div class="zyyo-label-row">
                <label class="zyyo-label">站点导航右侧配图（留空使用内置长虹棱镜图）</label>
                <label class="zyyo-switch">
                  <input v-model="form.appearance.show_portal_art" type="checkbox" />
                  <span>前台显示此配图</span>
                </label>
              </div>
              <div class="zyyo-input-action">
                <input
                  v-model="form.appearance.portal_bg"
                  type="text"
                  class="zyyo-input"
                  placeholder="留空用内置长虹棱镜微距图"
                />
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="
                    openPicker('更换站点分栏配图', form.appearance.portal_bg, (url) => {
                      form.appearance.portal_bg = url;
                    })
                  "
                >
                  上传 / 选图
                </button>
                <button
                  v-if="form.appearance.portal_bg"
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="form.appearance.portal_bg = ''"
                >
                  恢复默认
                </button>
              </div>
            </div>

            <div class="zyyo-field">
              <label class="zyyo-label">页脚氛围背景图（留空使用内置干涉波纹图）</label>
              <div class="zyyo-input-action">
                <input
                  v-model="form.appearance.footer_bg"
                  type="text"
                  class="zyyo-input"
                  placeholder="留空用内置暗石干涉波纹图"
                />
                <button
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="
                    openPicker('更换页脚氛围图', form.appearance.footer_bg, (url) => {
                      form.appearance.footer_bg = url;
                    })
                  "
                >
                  上传 / 选图
                </button>
                <button
                  v-if="form.appearance.footer_bg"
                  type="button"
                  class="zyyo-btn zyyo-btn--ghost"
                  @click="form.appearance.footer_bg = ''"
                >
                  恢复默认
                </button>
              </div>
            </div>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">背景模糊度</label>
              <select v-model="form.appearance.bg_blur" class="zyyo-select">
                <option value="0">无模糊 (0px)</option>
                <option value="6">轻度模糊 (6px)</option>
                <option value="12">标准模糊 (12px)</option>
                <option value="20">深度磨砂 (20px)</option>
              </select>
            </div>
            <div class="zyyo-switches-col">
              <label class="zyyo-switch">
                <input v-model="form.appearance.card_blur" type="checkbox" />
                <span>启用卡片毛玻璃半透明</span>
              </label>
              <label class="zyyo-switch">
                <input v-model="form.appearance.click_effect" type="checkbox" />
                <span>启用点击柔和波纹交互</span>
              </label>
            </div>
          </div>
        </div>

        <div class="zyyo-card">
          <div class="zyyo-card__head">
            <h3>首页区块开关与页脚备案</h3>
          </div>

          <div class="zyyo-switches-row">
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_sites" type="checkbox" />
              <span>显示站点导航区块</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_portal_art" type="checkbox" />
              <span>显示站点区右侧配图</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_projects" type="checkbox" />
              <span>显示软件作品集区块</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_skills" type="checkbox" />
              <span>显示技能栈区块</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_ai_usage" type="checkbox" />
              <span>显示 AI 协作用量区块</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_timeline" type="checkbox" />
              <span>显示履历时间线区块</span>
            </label>
            <label class="zyyo-switch">
              <input v-model="form.appearance.show_contact" type="checkbox" />
              <span>显示联系与支持区块</span>
            </label>
          </div>

          <div class="zyyo-form-3col">
            <div class="zyyo-field">
              <label class="zyyo-label">站点区块标题</label>
              <input
                v-model="form.appearance.sites_title"
                type="text"
                class="zyyo-input"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">作品集区块标题</label>
              <input
                v-model="form.appearance.projects_title"
                type="text"
                class="zyyo-input"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">技能区块标题</label>
              <input
                v-model="form.appearance.skills_title"
                type="text"
                class="zyyo-input"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">履历区块标题</label>
              <input
                v-model="form.appearance.timeline_title"
                type="text"
                class="zyyo-input"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">联系支持区块标题</label>
              <input
                v-model="form.appearance.contact_title"
                type="text"
                class="zyyo-input"
              />
            </div>
          </div>

          <div class="zyyo-form-2col">
            <div class="zyyo-field">
              <label class="zyyo-label">ICP 备案号（可选）</label>
              <input
                v-model="form.appearance.icp"
                type="text"
                class="zyyo-input"
                placeholder="例如：浙ICP备2026000000号"
              />
            </div>
            <div class="zyyo-field">
              <label class="zyyo-label">公安联网备案号（可选）</label>
              <input
                v-model="form.appearance.police_icp"
                type="text"
                class="zyyo-input"
                placeholder="例如：浙公网安备..."
              />
            </div>
          </div>

          <div class="zyyo-field">
            <label class="zyyo-label">页脚附加文案（可选）</label>
            <input
              v-model="form.appearance.footer_note"
              type="text"
              class="zyyo-input"
              placeholder="例如：Crafted with care."
            />
          </div>

          <div class="zyyo-danger-zone">
            <span>重置操作：</span>
            <button
              type="button"
              class="zyyo-btn zyyo-btn--danger"
              @click="resetToDefaults"
            >
              恢复默认空白配置
            </button>
          </div>
        </div>
      </section>
    </main>

    <AttachmentPickerModal
      v-model:open="pickerState.open"
      :title="pickerState.title"
      :model-value="pickerState.value"
      @select="pickerState.apply"
    />
  </div>
</template>

<style scoped>
.zyyo-admin {
  --adm-surface: #ffffff;
  --adm-surface-subtle: #faf9f6;
  --adm-border: #e7e5e0;
  --adm-border-strong: #d6d3cc;
  --adm-ink: #181613;
  --adm-ink-2: #57534e;
  --adm-ink-muted: #78716c;
  --adm-accent: #d97706;
  --adm-accent-hover: #b45309;
  --adm-accent-soft: rgba(217, 119, 6, 0.1);
  --adm-r-sm: 8px;
  --adm-r-md: 12px;
  --adm-r-lg: 14px;
  padding: 16px 22px 44px;
  max-width: 1280px;
  margin: 0 auto;
  color: var(--adm-ink);
  font-family: inherit;
}

.zyyo-admin.is-embedded {
  padding: 12px 4px 28px;
}

.zyyo-sticky-dock {
  position: sticky;
  top: 0;
  z-index: 25;
  margin-bottom: 16px;
  border: 1px solid var(--adm-border);
  border-radius: var(--adm-r-lg);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 8px 24px -14px rgba(24, 22, 19, 0.12);
  overflow: hidden;
}

.zyyo-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 11px 16px;
  border-bottom: 1px solid var(--adm-border);
}

.zyyo-brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--adm-r-sm);
  background: var(--adm-accent-soft);
  color: var(--adm-accent);
  flex-shrink: 0;
}

.zyyo-topbar__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.zyyo-topbar__badges h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--adm-ink);
}

.zyyo-topbar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.zyyo-status-pill,
.zyyo-version-pill,
.zyyo-dirty-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.zyyo-status-pill.is-active {
  background: #dcfce7;
  color: #15803d;
}

.zyyo-status-pill.is-inactive {
  background: #fef3c7;
  color: #b45309;
}

.zyyo-version-pill {
  background: #f1f5f9;
  color: #475569;
}

.zyyo-dirty-pill {
  background: #fee2e2;
  color: #b91c1c;
}

.zyyo-autosave-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.zyyo-autosave-pill.is-saving {
  background: #e0f2fe;
  color: #0369a1;
}

.zyyo-autosave-pill.is-saved {
  background: #dcfce7;
  color: #15803d;
}

.zyyo-quick-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.zyyo-quick-label {
  font-size: 12px;
  color: #64748b;
}

.zyyo-mini-chip {
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}

.zyyo-mini-chip:hover {
  border-color: #2563eb;
  color: #2563eb;
}

.zyyo-select--compact {
  height: 28px;
  width: auto;
  max-width: 210px;
  font-size: 12px;
  padding: 0 8px;
}

.zyyo-blocks-card {
  background: #ffffff;
}

.zyyo-block-item {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.zyyo-toast {
  position: fixed;
  top: 18px;
  right: 24px;
  z-index: 90;
  padding: 10px 16px;
  border-radius: var(--adm-r-md);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 12px 30px -10px rgba(24, 22, 19, 0.22);
  animation: zyyoToastIn 180ms cubic-bezier(0.23, 1, 0.32, 1);
}

@keyframes zyyoToastIn {
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.zyyo-toast.is-success {
  background: #181613;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #faf9f6;
}

.zyyo-toast.is-error,
.zyyo-error-banner {
  margin-bottom: 14px;
  padding: 11px 16px;
  border-radius: var(--adm-r-md);
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.zyyo-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 12px;
  background: var(--adm-surface-subtle);
  overflow-x: auto;
  scrollbar-width: none;
}

.zyyo-tabs::-webkit-scrollbar {
  display: none;
}

.zyyo-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--adm-ink-2);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: color 140ms ease, border-color 140ms ease, background-color 140ms ease;
}

.zyyo-tab:hover {
  color: var(--adm-ink);
  background: rgba(24, 22, 19, 0.03);
}

.zyyo-tab.is-active {
  color: var(--adm-ink);
  border-bottom-color: var(--adm-accent);
  background: transparent;
}

.zyyo-tab__count {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  background: rgba(24, 22, 19, 0.06);
  color: var(--adm-ink-2);
}

.zyyo-tab.is-active .zyyo-tab__count {
  background: var(--adm-accent-soft);
  color: var(--adm-accent-hover);
}

.zyyo-panel-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.zyyo-panel-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.zyyo-span-full {
  grid-column: 1 / -1;
}

.zyyo-card {
  background: var(--adm-surface);
  border: 1px solid var(--adm-border);
  border-radius: var(--adm-r-lg);
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 2px 8px -6px rgba(24, 22, 19, 0.08);
}

.zyyo-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--adm-border);
}

.zyyo-card__head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--adm-ink);
}

.zyyo-hint {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--adm-ink-muted);
}

.zyyo-avatar-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.zyyo-avatar-preview {
  width: 64px;
  height: 64px;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
  font-size: 12px;
  color: #94a3b8;
}

.zyyo-avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.zyyo-brand-logo-preview {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  color: var(--adm-accent);
  background: var(--adm-surface-subtle);
  border-color: var(--adm-border);
}

.zyyo-brand-logo-preview img {
  padding: 4px;
  object-fit: contain;
}

.zyyo-form-2col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.zyyo-form-3col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.zyyo-cards-2col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.zyyo-field,
.zyyo-field-grow {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.zyyo-field-grow {
  flex: 1;
}

.zyyo-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--adm-ink-2);
}

.zyyo-input,
.zyyo-select,
.zyyo-textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid var(--adm-border-strong);
  border-radius: var(--adm-r-sm);
  background: var(--adm-surface);
  color: var(--adm-ink);
  font-size: 13px;
  padding: 0 11px;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.zyyo-input,
.zyyo-select {
  height: 36px;
}

.zyyo-textarea {
  padding: 9px 11px;
  resize: vertical;
  font-family: inherit;
  line-height: 1.5;
}

.zyyo-input:focus,
.zyyo-select:focus,
.zyyo-textarea:focus {
  outline: none;
  border-color: var(--adm-accent);
  box-shadow: 0 0 0 3px var(--adm-accent-soft);
}

.zyyo-input-action {
  display: flex;
  gap: 6px;
}

.zyyo-w-sm {
  width: 130px;
  flex-shrink: 0;
}

.zyyo-w-md {
  width: 210px;
  flex-shrink: 0;
}

.zyyo-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 34px;
  padding: 0 13px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
  transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.zyyo-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.zyyo-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.zyyo-btn--primary {
  background: var(--adm-ink);
  border-color: var(--adm-ink);
  color: #faf9f6;
}

.zyyo-btn--primary:hover:not(:disabled) {
  background: #2c2823;
  border-color: #2c2823;
}

.zyyo-btn--ghost {
  background: var(--adm-surface-subtle);
  color: var(--adm-ink-2);
  border-color: var(--adm-border);
}

.zyyo-btn--ghost:hover:not(:disabled) {
  background: #f2efe9;
  color: var(--adm-ink);
  border-color: var(--adm-border-strong);
}

.zyyo-btn--icon {
  width: 32px;
  padding: 0;
  background: var(--adm-surface-subtle);
  color: var(--adm-ink-2);
  border-color: var(--adm-border);
}

.zyyo-btn--danger {
  background: #fef2f2;
  color: #dc2626;
  border-color: #fecaca;
}

.zyyo-btn--danger:hover:not(:disabled) {
  background: #fee2e2;
}

.zyyo-list-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.zyyo-inline-row,
.zyyo-item-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
}

.zyyo-inline-row > .zyyo-input,
.zyyo-item-row > .zyyo-input:not(.zyyo-w-md) {
  flex: 1;
}

.zyyo-row-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}

.zyyo-index-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 24px;
  padding: 0 6px;
  border-radius: 6px;
  background: #e2e8f0;
  color: #334155;
  font-size: 12px;
  font-weight: 700;
}

.zyyo-subcard {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.zyyo-subcard__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.zyyo-subcard__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #0f172a;
}

.zyyo-site-mini-icon {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  object-fit: cover;
}

.zyyo-collapse-trigger {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  color: #0f172a;
  font-size: 14px;
  text-align: left;
}

.zyyo-mini-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #334155;
  font-size: 11px;
  font-weight: 600;
}

.zyyo-mini-tag.is-on {
  background: #dcfce7;
  color: #15803d;
}

.zyyo-mini-tag.is-off {
  background: #f1f5f9;
  color: #64748b;
}

.zyyo-proj-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 10px;
  border-top: 1px dashed #cbd5e1;
}

.zyyo-proj-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
}

.zyyo-filter-bar,
.zyyo-toolbar-right,
.zyyo-tags-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.zyyo-pill-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.zyyo-pill-btn.is-active {
  background: #111827;
  border-color: #111827;
  color: #ffffff;
}

.zyyo-switch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: #334155;
  cursor: pointer;
  user-select: none;
}

.zyyo-switches-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
}

.zyyo-switches-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.zyyo-preset-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.zyyo-preset-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 2px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.zyyo-preset-card:hover {
  transform: translateY(-2px);
  border-color: #94a3b8;
}

.zyyo-preset-card.is-selected {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.zyyo-preset-swatch {
  height: 54px;
  border-radius: 8px;
  padding: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1px solid rgba(148, 163, 184, 0.25);
}

.zyyo-swatch-card {
  width: 60%;
  height: 26px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.zyyo-swatch-dot {
  width: 14px;
  height: 14px;
  border-radius: 999px;
}

.zyyo-preset-info strong {
  display: block;
  font-size: 13px;
  color: #0f172a;
}

.zyyo-preset-info span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: #64748b;
}

.zyyo-wallpaper-preview {
  height: 130px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
}

.zyyo-wallpaper-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.zyyo-danger-zone {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px dashed #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: #64748b;
}

.zyyo-loading-box,
.zyyo-empty-box,
.zyyo-empty-inline {
  padding: 36px 20px;
  text-align: center;
  border-radius: 12px;
  border: 1px dashed #cbd5e1;
  background: #f8fafc;
  color: #64748b;
  font-size: 13px;
}

.zyyo-empty-inline {
  padding: 18px;
}

.zyyo-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.zyyo-inline-art-card {
  padding: 16px 20px;
}

.zyyo-inline-art-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.zyyo-inline-art-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.zyyo-inline-art-picker {
  flex: 1 1 320px;
  max-width: 540px;
}

.zyyo-qr-admin-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
}

.zyyo-qr-thumb {
  width: 78px;
  height: 78px;
  flex-shrink: 0;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  padding: 6px;
}

.zyyo-qr-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.zyyo-tab__hidden {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
}

.zyyo-tab.is-active .zyyo-tab__hidden {
  background: rgba(255, 255, 255, 0.2);
  color: #fef3c7;
}

.zyyo-head-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
}

.zyyo-subcard__title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.zyyo-drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 26px;
  border-radius: 6px;
  color: #94a3b8;
  font-size: 14px;
  letter-spacing: -1px;
  cursor: grab;
  user-select: none;
  flex-shrink: 0;
  transition: background-color 140ms ease, color 140ms ease;
}

.zyyo-drag-handle:hover {
  background: #e2e8f0;
  color: #334155;
}

.zyyo-drag-handle:active {
  cursor: grabbing;
}

.zyyo-subcard.is-dragging {
  opacity: 0.55;
}

.zyyo-subcard.is-drag-over {
  border-color: #f59e0b;
  box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.25);
}

.zyyo-mini-tag.is-featured {
  background: rgba(245, 158, 11, 0.16);
  color: #b45309;
  font-weight: 700;
}

.zyyo-mini-tag.is-warn {
  background: rgba(244, 63, 94, 0.14);
  color: #be123c;
  font-weight: 600;
}

.zyyo-mini-tag.is-st-released {
  background: rgba(34, 197, 94, 0.14);
  color: #15803d;
}

.zyyo-mini-tag.is-st-active {
  background: rgba(16, 185, 129, 0.14);
  color: #047857;
}

.zyyo-mini-tag.is-st-wip {
  background: rgba(217, 119, 6, 0.14);
  color: #b45309;
}

.zyyo-mini-tag.is-st-paused {
  background: rgba(244, 63, 94, 0.14);
  color: #be123c;
}

.zyyo-mini-tag.is-st-archived {
  background: rgba(120, 113, 108, 0.14);
  color: #57534e;
}

.zyyo-proj-switches {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.zyyo-ai-provider-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(134px, 1fr));
  gap: 8px;
}

.zyyo-ai-provider-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 11px;
  border-radius: var(--adm-r-sm);
  border: 1px solid var(--adm-border);
  background: var(--adm-surface-subtle);
  color: var(--adm-ink-2);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease, transform 120ms ease;
}

.zyyo-ai-provider-btn:hover {
  border-color: var(--adm-border-strong);
  color: var(--adm-ink);
  background: #f5f2eb;
}

.zyyo-ai-provider-btn.is-active {
  border-color: var(--adm-accent);
  background: var(--adm-accent-soft);
  color: var(--adm-ink);
  box-shadow: 0 0 0 1px var(--adm-accent);
}

.zyyo-ai-provider-btn:active {
  transform: scale(0.98);
}

.zyyo-ai-provider-btn__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.zyyo-ai-provider-btn__key {
  font-size: 11px;
  opacity: 0.85;
  flex-shrink: 0;
}

.zyyo-ai-key-box,
.zyyo-ai-manual-box {
  padding: 14px 16px;
  border-radius: var(--adm-r-md);
  border: 1px solid var(--adm-border);
  background: var(--adm-surface-subtle);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.zyyo-ai-key-box {
  border-color: rgba(217, 119, 6, 0.35);
  background: rgba(217, 119, 6, 0.045);
}

.zyyo-ai-key-box__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.zyyo-ai-key-box__head strong {
  font-size: 13.5px;
  color: var(--adm-ink);
}

.zyyo-ai-log-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--adm-border);
  border-radius: var(--adm-r-sm);
  overflow: hidden;
}

.zyyo-ai-log-row {
  display: grid;
  grid-template-columns: 108px minmax(120px, 1fr) 120px 80px auto;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--adm-border);
  font-size: 13px;
}

.zyyo-ai-log-row:last-child {
  border-bottom: 0;
}

.zyyo-ai-log-row__date,
.zyyo-ai-log-row__val {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  color: var(--adm-ink-2);
}

.zyyo-ai-log-row__provider {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--adm-ink);
}

.zyyo-advanced-details {
  border: 1px solid var(--adm-border);
  border-radius: var(--adm-r-sm);
  background: var(--adm-surface-subtle);
  padding: 10px 14px;
}

.zyyo-advanced-details summary {
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: var(--adm-ink-2);
}

.zyyo-advanced-details__body {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (max-width: 680px) {
  .zyyo-ai-log-row {
    grid-template-columns: 1fr auto;
    gap: 4px 10px;
  }
}

@media (max-width: 1024px) {
  .zyyo-panel-grid,
  .zyyo-cards-2col,
  .zyyo-form-3col,
  .zyyo-preset-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .zyyo-panel-grid,
  .zyyo-cards-2col,
  .zyyo-form-2col,
  .zyyo-form-3col,
  .zyyo-preset-grid {
    grid-template-columns: 1fr;
  }

  .zyyo-w-sm,
  .zyyo-w-md {
    width: 100%;
  }
}
</style>
