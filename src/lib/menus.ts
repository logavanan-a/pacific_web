import { apiUrl } from "@/config/api";
export type MenuItem = {
  id: number | string;
  name: string;
  slug?: string | null;
  app_link?: string | null;
  icon?: string | null;
  display_on_menu?: number;
  sub_menus?: MenuItem[];
};

let cachedMenuItems: MenuItem[] | null = null;
let pendingMenuItemsRequest: Promise<MenuItem[]> | null = null;

function isMenuItem(value: unknown): value is MenuItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    (typeof item.id === "number" || typeof item.id === "string") &&
    typeof item.name === "string" &&
    (item.slug === undefined || item.slug === null || typeof item.slug === "string") &&
    (item.app_link === undefined || item.app_link === null || typeof item.app_link === "string") &&
    (item.icon === undefined || item.icon === null || typeof item.icon === "string") &&
    (item.display_on_menu === undefined || typeof item.display_on_menu === "number") &&
    (item.sub_menus === undefined || (Array.isArray(item.sub_menus) && item.sub_menus.every(isMenuItem)))
  );
}

export function fetchMenuItems(): Promise<MenuItem[]> {
  if (cachedMenuItems) return Promise.resolve(cachedMenuItems);
  if (pendingMenuItemsRequest) return pendingMenuItemsRequest;

  const request = (async () => {
    const response = await fetch(
      process.env.NEXT_PUBLIC_MENUS_API_URL ?? apiUrl("/menus/"),
    );
    if (!response.ok) {
      throw new Error(`Menu request failed: ${response.status} ${response.statusText}`);
    }

    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(isMenuItem)) {
      throw new Error("Menu API returned an unexpected response format");
    }
    cachedMenuItems = data;
    return data;
  })();

  pendingMenuItemsRequest = request;
  request.then(
    () => {
      if (pendingMenuItemsRequest === request) pendingMenuItemsRequest = null;
    },
    () => {
      if (pendingMenuItemsRequest === request) pendingMenuItemsRequest = null;
    },
  );
  return request;
}

export function filterMenuItemsByDisplay(menus: MenuItem[], displayOnMenu: number): MenuItem[] {
  return menus
    .filter((menu) => menu.display_on_menu === displayOnMenu)
    .map((menu) => ({
      ...menu,
      sub_menus: filterMenuItemsByDisplay(menu.sub_menus ?? [], displayOnMenu),
    }));
}
