<script setup lang="ts">
import { ref, watch } from "vue";
import {
  fetchImageAttachments,
  uploadImageAttachment,
} from "../api/themeConfig";
import type { HaloAttachmentSummary } from "../types";

const props = defineProps<{
  open: boolean;
  title?: string;
  modelValue: string;
}>();

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
  (e: "select", url: string): void;
}>();

const keyword = ref("");
const customUrl = ref("");
const loading = ref(false);
const uploading = ref(false);
const errorText = ref("");
const items = ref<HaloAttachmentSummary[]>([]);
const fileInputRef = ref<HTMLInputElement | null>(null);

async function loadAttachments() {
  loading.value = true;
  errorText.value = "";
  try {
    items.value = await fetchImageAttachments(keyword.value);
  } catch (err) {
    errorText.value =
      err instanceof Error ? err.message : "加载媒体库失败，请检查登录权限";
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      customUrl.value = props.modelValue ?? "";
      loadAttachments();
    }
  }
);

function pick(url?: string) {
  if (!url) return;
  emit("select", url);
  emit("update:open", false);
}

function close() {
  emit("update:open", false);
}

function triggerUpload() {
  fileInputRef.value?.click();
}

async function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  uploading.value = true;
  errorText.value = "";
  try {
    const url = await uploadImageAttachment(file);
    pick(url);
  } catch (err) {
    errorText.value =
      err instanceof Error ? err.message : "上传失败，请检查存储策略权限";
    await loadAttachments();
  } finally {
    uploading.value = false;
    input.value = "";
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="zyyo-modal-mask" @click.self="close">
      <div class="zyyo-modal-panel" role="dialog" aria-modal="true">
        <div class="zyyo-modal-head">
          <div>
            <h3>{{ title || "上传或选择图片" }}</h3>
            <p>支持直接上传本地图片至 Halo 附件库，或点击已有图片选用。</p>
          </div>
          <button type="button" class="zyyo-icon-btn" @click="close">✕</button>
        </div>

        <div class="zyyo-modal-upload-bar">
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            hidden
            @change="handleFileSelect"
          />
          <button
            type="button"
            class="zyyo-btn zyyo-btn--accent"
            :disabled="uploading"
            @click="triggerUpload"
          >
            {{ uploading ? "正在上传到 Halo..." : "⬆ 上传本地图片并自动选中" }}
          </button>
          <span class="zyyo-upload-tip">支持 PNG / JPG / WebP / SVG</span>
        </div>

        <div class="zyyo-modal-url-row">
          <input
            v-model="customUrl"
            type="text"
            class="zyyo-input"
            placeholder="也可以直接填入外部图片链接 https://..."
          />
          <button
            type="button"
            class="zyyo-btn zyyo-btn--primary"
            @click="pick(customUrl)"
          >
            使用链接
          </button>
          <button
            v-if="customUrl"
            type="button"
            class="zyyo-btn zyyo-btn--ghost"
            @click="emit('select', ''); close()"
          >
            恢复默认 / 清空
          </button>
        </div>

        <div class="zyyo-modal-search">
          <input
            v-model="keyword"
            type="text"
            class="zyyo-input"
            placeholder="搜索 Halo 附件库图片文件名..."
            @keyup.enter="loadAttachments"
          />
          <button
            type="button"
            class="zyyo-btn zyyo-btn--ghost"
            :disabled="loading"
            @click="loadAttachments"
          >
            {{ loading ? "加载中..." : "搜索刷新" }}
          </button>
        </div>

        <div v-if="errorText" class="zyyo-inline-error">{{ errorText }}</div>

        <div v-else-if="loading" class="zyyo-modal-empty">正在读取 Halo 附件库...</div>

        <div v-else-if="items.length === 0" class="zyyo-modal-empty">
          附件库暂无图片，点击上方「⬆ 上传本地图片」即可直接上传并使用。
        </div>

        <div v-else class="zyyo-media-grid">
          <button
            v-for="att in items"
            :key="att.metadata.name"
            type="button"
            class="zyyo-media-card"
            :class="{
              'is-selected': att.status?.permalink === modelValue,
            }"
            @click="pick(att.status?.permalink)"
          >
            <div class="zyyo-media-thumb">
              <img
                v-if="att.status?.thumbnails?.M || att.status?.permalink"
                :src="att.status?.thumbnails?.M || att.status?.permalink"
                :alt="att.spec.displayName"
                loading="lazy"
              />
            </div>
            <span class="zyyo-media-name" :title="att.spec.displayName">
              {{ att.spec.displayName }}
            </span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.zyyo-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.56);
}

.zyyo-modal-panel {
  width: min(780px, 100%);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border-radius: 16px;
  background: #ffffff;
  color: #1e293b;
  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
}

.zyyo-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.zyyo-modal-head h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.zyyo-modal-head p {
  margin: 4px 0 0;
  font-size: 13px;
  color: #64748b;
}

.zyyo-modal-upload-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px dashed #94a3b8;
  background: #f8fafc;
}

.zyyo-upload-tip {
  font-size: 12px;
  color: #64748b;
}

.zyyo-modal-url-row,
.zyyo-modal-search {
  display: flex;
  gap: 8px;
  align-items: center;
}

.zyyo-input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 13px;
  background: #fff;
  color: #0f172a;
}

.zyyo-input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
}

.zyyo-btn {
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.zyyo-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.zyyo-btn--accent {
  background: #d97706;
  color: #ffffff;
}

.zyyo-btn--accent:hover:not(:disabled) {
  background: #b45309;
}

.zyyo-btn--primary {
  background: #111827;
  color: #fff;
}

.zyyo-btn--primary:hover:not(:disabled) {
  background: #1f2937;
}

.zyyo-btn--ghost {
  background: #f8fafc;
  color: #334155;
  border-color: #e2e8f0;
}

.zyyo-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  cursor: pointer;
}

.zyyo-media-grid {
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 10px;
  padding-right: 4px;
}

.zyyo-media-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, transform 0.15s ease;
}

.zyyo-media-card:hover {
  border-color: #3b82f6;
  transform: translateY(-1px);
}

.zyyo-media-card.is-selected {
  border-color: #2563eb;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.22);
}

.zyyo-media-thumb {
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 6px;
  overflow: hidden;
  background: #e2e8f0;
}

.zyyo-media-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.zyyo-media-name {
  font-size: 12px;
  color: #334155;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zyyo-modal-empty,
.zyyo-inline-error {
  padding: 28px 16px;
  text-align: center;
  border-radius: 10px;
  background: #f8fafc;
  color: #64748b;
  font-size: 13px;
}

.zyyo-inline-error {
  background: #fef2f2;
  color: #dc2626;
}
</style>
