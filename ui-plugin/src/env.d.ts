/// <reference types="vite/client" />

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<
    Record<string, unknown>,
    Record<string, unknown>,
    unknown
  >;
  export default component;
}

declare module "@halo-dev/ui-shared" {
  import type { Component, Raw } from "vue";

  export interface HaloMenuMeta {
    name: string;
    group?: string;
    icon?: Raw<Component> | Component;
    priority?: number;
    mobile?: boolean;
  }

  export interface HaloRouteMeta {
    title?: string;
    searchable?: boolean;
    permissions?: string[];
    menu?: HaloMenuMeta;
  }

  export interface HaloRouteRecord {
    path: string;
    name?: string;
    component: Component;
    meta?: HaloRouteMeta;
  }

  export interface RouteRecordAppend {
    parentName: string;
    route: HaloRouteRecord;
  }

  export interface ThemeListTab {
    id: string;
    label: string;
    component: Raw<Component>;
    props?: Record<string, unknown>;
    permissions?: string[];
    priority: number;
  }

  export interface PluginModule {
    routes?: Array<HaloRouteRecord | RouteRecordAppend>;
    extensionPoints?: {
      "theme:list:tabs:create"?: () => ThemeListTab[] | Promise<ThemeListTab[]>;
      [key: string]: unknown;
    };
  }

  export function definePlugin(plugin: PluginModule): PluginModule;
}
