import { definePlugin } from "@halo-dev/ui-shared";
import { defineComponent, h, markRaw } from "vue";
import HomepageAdminView from "./views/HomepageAdminView.vue";

const HomepageNavIcon = markRaw(
  defineComponent({
    name: "ZyyoHomepageNavIcon",
    render() {
      return h(
        "svg",
        {
          viewBox: "0 0 24 24",
          width: "1em",
          height: "1em",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        },
        [
          h("rect", { x: "3", y: "3", width: "7", height: "9", rx: "1.5" }),
          h("rect", { x: "14", y: "3", width: "7", height: "5", rx: "1.5" }),
          h("rect", { x: "14", y: "12", width: "7", height: "9", rx: "1.5" }),
          h("rect", { x: "3", y: "16", width: "7", height: "5", rx: "1.5" }),
        ]
      );
    },
  })
);

export default definePlugin({
  routes: [
    {
      parentName: "Root",
      route: {
        path: "/zyyo-homepage",
        name: "ZyyoHomepageAdmin",
        component: HomepageAdminView,
        meta: {
          title: "主页管理",
          searchable: true,
          permissions: ["system:themes:manage"],
          menu: {
            name: "主页管理",
            group: "interface",
            icon: HomepageNavIcon,
            priority: 25,
          },
        },
      },
    },
  ],
  extensionPoints: {
    "theme:list:tabs:create": () => [
      {
        id: "zyyo-homepage-manager",
        label: "Atelier 主页管理",
        component: markRaw(HomepageAdminView),
        props: { embedded: true },
        permissions: ["system:themes:manage"],
        priority: 20,
      },
    ],
  },
});
