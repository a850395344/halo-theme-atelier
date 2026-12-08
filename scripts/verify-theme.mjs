import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

const rootDir = process.cwd();

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ [verify-theme] ${message}`);
    process.exit(1);
  }
}

function readYaml(relPath) {
  const fullPath = path.join(rootDir, relPath);
  assert(fs.existsSync(fullPath), `Missing YAML file: ${relPath}`);
  const content = fs.readFileSync(fullPath, "utf8");
  return { raw: content, data: yaml.load(content) };
}

const themeYaml = readYaml("theme.yaml");
const settingsYaml = readYaml("settings.yaml");
const annotationYaml = readYaml("annotation-setting.yaml");

// 1. Verify theme.yaml
assert(
  themeYaml.data?.apiVersion === "theme.halo.run/v1alpha1" &&
    themeYaml.data?.kind === "Theme",
  "theme.yaml must declare apiVersion: theme.halo.run/v1alpha1 and kind: Theme"
);
assert(
  themeYaml.data?.metadata?.name === "theme-vcard-portfolio",
  "theme.yaml metadata.name must be theme-vcard-portfolio"
);
assert(
  themeYaml.data?.spec?.requires === ">=2.26.0",
  "theme.yaml spec.requires must be >=2.26.0"
);
assert(
  themeYaml.data?.spec?.settingName === settingsYaml.data?.metadata?.name,
  "theme.yaml spec.settingName must match settings.yaml metadata.name"
);
assert(
  themeYaml.data?.spec?.license?.[0]?.name === "MIT",
  "theme.yaml license must be MIT"
);
assert(
  !themeYaml.data?.spec?.customTemplates?.post &&
    !themeYaml.data?.spec?.customTemplates?.category,
  "theme.yaml must not register Post/Category custom templates"
);

const pageTemplates = themeYaml.data?.spec?.customTemplates?.page ?? [];
const pageTemplateFiles = new Set(pageTemplates.map((item) => item.file));
assert(
  pageTemplateFiles.has("page_project"),
  "theme.yaml customTemplates.page missing page_project"
);

// 2. Verify annotation-setting.yaml targets SinglePage and defaults are strings
assert(
  annotationYaml.data?.apiVersion === "v1alpha1" &&
    annotationYaml.data?.kind === "AnnotationSetting",
  "annotation-setting.yaml must be v1alpha1 AnnotationSetting"
);
assert(
  annotationYaml.data?.spec?.targetRef?.group === "content.halo.run" &&
    annotationYaml.data?.spec?.targetRef?.kind === "SinglePage",
  "annotation-setting.yaml targetRef must be content.halo.run / SinglePage"
);
for (const field of annotationYaml.data?.spec?.formSchema ?? []) {
  if ("value" in field) {
    assert(
      typeof field.value === "string",
      `AnnotationSetting field "${field.name}" default value must be string`
    );
  }
}

// 3. Verify settings.yaml v2.0.0 schema groups and fields
const formGroups = new Map(
  (settingsYaml.data?.spec?.forms ?? []).map((g) => [g.group, g])
);
for (const expectedGroup of [
  "profile",
  "social",
  "sites",
  "projects",
  "skills",
  "ai_usage",
  "timeline",
  "contact",
  "appearance",
]) {
  assert(formGroups.has(expectedGroup), `settings.yaml missing '${expectedGroup}' group`);
}

assert(
  !settingsYaml.raw.includes("categorySelect"),
  "settings.yaml must not contain categorySelect"
);

const sitesGroup = formGroups.get("sites");
const sitesFieldNames = new Set(
  (sitesGroup?.formSchema ?? []).map((f) => `${f.$formkit}:${f.name}`)
);
assert(
  sitesFieldNames.has("array:categories") && sitesFieldNames.has("array:items"),
  "settings.yaml sites group must define array:categories and array:items"
);

const projectsGroup = formGroups.get("projects");
const projectItemsField = (projectsGroup?.formSchema ?? []).find(
  (f) => f.name === "items"
);
assert(
  projectItemsField?.$formkit === "array",
  "settings.yaml projects.items must use $formkit: array"
);
const projectChildNames = new Set(
  (projectItemsField.children ?? []).map((c) => `${c.$formkit}:${c.name}`)
);
assert(
  projectChildNames.has("text:title") &&
    projectChildNames.has("checkbox:visible") &&
    projectChildNames.has("singlePageSelect:page_name"),
  "projects.items children must include text:title, checkbox:visible, and singlePageSelect:page_name"
);

// 4. Verify compiled templates/ output
const requiredTemplates = [
  "templates/layout.html",
  "templates/index.html",
  "templates/page.html",
  "templates/page_project.html",
  "templates/post.html",
  "templates/error/404.html",
  "templates/error/error.html",
  "templates/modules/layout.html",
  "templates/modules/site-icon.html",
  "templates/modules/project-card.html",
  "templates/modules/project-actions.html",
  "templates/modules/skills.html",
  "templates/modules/ai-usage.html",
  "templates/modules/timeline.html",
  "templates/modules/contact.html",
  "templates/modules/empty-state.html",
  "templates/modules/footer.html",
];

for (const rel of requiredTemplates) {
  const p = path.join(rootDir, rel);
  assert(fs.existsSync(p), `Missing compiled template: ${rel}`);
}

for (const obsolete of [
  "templates/archives.html",
  "templates/categories.html",
  "templates/category.html",
  "templates/tags.html",
  "templates/tag.html",
  "templates/author.html",
  "templates/page_about.html",
  "templates/page_projects.html",
  "templates/category_projects.html",
  "templates/post_project.html",
]) {
  assert(
    !fs.existsSync(path.join(rootDir, obsolete)),
    `Obsolete template must not exist in templates/: ${obsolete}`
  );
}

const assetsDir = path.join(rootDir, "templates/assets");
assert(fs.existsSync(assetsDir), "Missing templates/assets directory");
const assetFiles = fs.readdirSync(assetsDir);
assert(
  assetFiles.some((f) => f.endsWith(".css")) &&
    assetFiles.some((f) => f.endsWith(".js")),
  "templates/assets must contain bundled .css and .js files"
);

const rootLayoutContract = fs.readFileSync(
  path.join(rootDir, "templates/layout.html"),
  "utf8"
);
assert(
  rootLayoutContract.includes('th:fragment="html(head, content)"') &&
    rootLayoutContract.includes('th:href="@{/assets/') &&
    rootLayoutContract.includes('th:src="@{/assets/'),
  "templates/layout.html must implement Halo Page Layout Contract html(head, content) and include @{/assets/...} bindings"
);

const layoutCompiled = fs.readFileSync(
  path.join(rootDir, "templates/modules/layout.html"),
  "utf8"
);
assert(
  layoutCompiled.includes('th:href="@{/assets/') &&
    layoutCompiled.includes('th:src="@{/assets/'),
  "templates/modules/layout.html must include Halo th:href and th:src @{/assets/...} bindings"
);

// 5. Verify embedded ui-plugin/dist output
const uiManifestPath = path.join(rootDir, "ui-plugin/dist/ui-plugin.json");
assert(fs.existsSync(uiManifestPath), "Missing ui-plugin/dist/ui-plugin.json");
const uiManifest = JSON.parse(fs.readFileSync(uiManifestPath, "utf8"));
assert(
  uiManifest.format === "esm" &&
    typeof uiManifest.entry === "string" &&
    uiManifest.entry.startsWith("./") &&
    typeof uiManifest.style === "string" &&
    uiManifest.style.endsWith(".css"),
  "ui-plugin/dist/ui-plugin.json must declare format: 'esm', entry, and style (.css)"
);
const uiEntryPath = path.join(rootDir, "ui-plugin/dist", uiManifest.entry);
assert(fs.existsSync(uiEntryPath), `Missing ui-plugin entry file: ${uiManifest.entry}`);
const uiStylePath = path.join(rootDir, "ui-plugin/dist", uiManifest.style);
assert(fs.existsSync(uiStylePath), `Missing ui-plugin style file: ${uiManifest.style}`);

// 6. Guard against Thymeleaf precedence pitfall: th:if (300) executes BEFORE th:with (600)
for (const rel of requiredTemplates) {
  const html = fs.readFileSync(path.join(rootDir, rel), "utf8");
  const tagRegex = /<[^>]+>/g;
  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    const tag = match[0];
    const withMatch = tag.match(/\bth:with="([^"]*)"/);
    const ifMatch = tag.match(/\bth:if="([^"]*)"/);
    if (!withMatch || !ifMatch) continue;
    const definedVars = Array.from(
      withMatch[1].matchAll(/(?:^|,)\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/g)
    ).map((m) => m[1]);
    for (const v of definedVars) {
      assert(
        !new RegExp(`\\b${v}\\b`).test(ifMatch[1]),
        `${rel}: element has th:if referencing "${v}" defined in th:with on the same element (Thymeleaf evaluates th:if before th:with)`
      );
    }
  }
}

console.log(
  `✅ [verify-theme] v2.0.0 YAML schemas, ${requiredTemplates.length} templates, assets (${assetFiles.join(", ")}), and ui-plugin (${uiManifest.entry}) verified successfully.`
);
