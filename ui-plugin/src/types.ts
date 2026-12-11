export interface ProfileTag {
  label: string;
}

export interface ProfileConfig {
  avatar: string;
  brand_logo: string;
  display_name: string;
  role_title: string;
  bio: string;
  location: string;
  since_year: string;
  tags: ProfileTag[];
  welcome_prefix: string;
  welcome_highlight: string;
  welcome_suffix: string;
  welcome_subtitle: string;
  show_greeting_badge: boolean;
}

export type SocialIconType =
  | "link"
  | "github"
  | "gitee"
  | "email"
  | "globe"
  | "chat"
  | "code";

export interface SocialLinkItem {
  label: string;
  url: string;
  icon: SocialIconType;
}

export interface SocialConfig {
  links: SocialLinkItem[];
}

export interface SiteCategoryItem {
  name: string;
  description: string;
}

export type SiteIconType =
  | "globe"
  | "terminal"
  | "book"
  | "cloud"
  | "wrench"
  | "grid"
  | "code"
  | "download";

export interface SiteItem {
  title: string;
  category: string;
  description: string;
  url: string;
  icon: SiteIconType;
  icon_url: string;
  new_tab: boolean;
}

export interface SitesConfig {
  categories: SiteCategoryItem[];
  items: SiteItem[];
}

export interface ProjectDetailBlock {
  text: string;
  image: string;
  caption: string;
}

export interface ProjectItem {
  title: string;
  slug: string;
  visible: boolean;
  featured: boolean;
  cover: string;
  summary: string;
  type: string;
  ownership: string;
  status: string;
  version: string;
  stack: string;
  role: string;
  period: string;
  repo_url: string;
  demo_url: string;
  docs_url: string;
  download_url: string;
  platform: string;
  package_size: string;
  mirror_url: string;
  mirror_code: string;
  changelog: string;
  description: string;
  blocks: ProjectDetailBlock[];
  page_name: string;
}

export interface ProjectsConfig {
  items: ProjectItem[];
}

export interface SkillGroupItem {
  category: string;
  tags: string;
}

export interface SkillsConfig {
  items: SkillGroupItem[];
}

export interface TimelineItem {
  period: string;
  title: string;
  org: string;
  description: string;
  tags: string;
  highlight: boolean;
}

export interface TimelineConfig {
  intro: string;
  items: TimelineItem[];
}

export interface AiUsageDayEntry {
  date: string;
  tokens: number;
  requests: number;
  cost: number;
  top_model: string;
  models?: Record<string, number>;
}

export interface AiUsageModelSummary {
  name: string;
  tokens: number;
  requests?: number;
}

export interface AiUsageDataset {
  updated_at: string;
  currency?: string;
  summary?: {
    total_tokens?: number;
    total_requests?: number;
    total_cost?: number;
    active_days?: number;
    current_streak?: number;
  };
  models: AiUsageModelSummary[];
  days: AiUsageDayEntry[];
}

export type AiUsageRange = "180" | "365";
export type AiUsageMetric = "tokens" | "requests";

export interface AiUsageConfig {
  subtitle: string;
  data_url: string;
  default_range: AiUsageRange;
  default_metric: AiUsageMetric;
  hide_cost: boolean;
  currency: string;
  demo_preview: boolean;
  snapshot_json: string;
}

export interface ContactConfig {
  headline: string;
  status_text: string;
  description: string;
  services: string;
  email: string;
  wechat_id: string;
  qq_number: string;
  qr_image: string;
  qr_caption: string;
  qr_secondary_image: string;
  qr_secondary_caption: string;
}

export type ThemePreset = "dark" | "light" | "nebula" | "mint" | "dusk";
export type ColorMode = "dark" | "light" | "system";
export type BackgroundType = "gradient" | "image";

export interface AppearanceConfig {
  theme_preset: ThemePreset;
  default_color_mode: ColorMode;
  bg_type: BackgroundType;
  bg_image: string;
  bg_blur: string;
  hero_bg: string;
  portal_bg: string;
  footer_bg: string;
  show_portal_art: boolean;
  card_blur: boolean;
  click_effect: boolean;
  show_sites: boolean;
  show_projects: boolean;
  show_skills: boolean;
  show_ai_usage: boolean;
  show_timeline: boolean;
  show_contact: boolean;
  sites_title: string;
  projects_title: string;
  skills_title: string;
  ai_usage_title: string;
  timeline_title: string;
  contact_title: string;
  icp: string;
  police_icp: string;
  footer_note: string;
}

export interface ThemeJsonConfig {
  profile: ProfileConfig;
  social: SocialConfig;
  sites: SitesConfig;
  projects: ProjectsConfig;
  skills: SkillsConfig;
  ai_usage: AiUsageConfig;
  timeline: TimelineConfig;
  contact: ContactConfig;
  appearance: AppearanceConfig;
  [key: string]: unknown;
}

export interface HaloAttachmentSummary {
  metadata: {
    name: string;
  };
  spec: {
    displayName: string;
    mediaType?: string;
    size?: number;
  };
  status?: {
    permalink?: string;
    thumbnails?: Record<string, string>;
  };
}

export interface HaloSinglePageOption {
  name: string;
  title: string;
  slug: string;
  permalink: string;
}
