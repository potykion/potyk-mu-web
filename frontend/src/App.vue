<script setup lang="ts">
import Button from "primevue/button";
import Menubar from "primevue/menubar";
import type { MenuItem } from "primevue/menuitem";
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import PlayerBar from "@/components/PlayerBar.vue";
import { useAuthStore } from "@/stores/auth";
import { useCoverPalette } from "@/useCoverPalette";

type NavItem = MenuItem & {
  route?: { name: string };
};

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { accentStyle } = useCoverPalette();
const showShell = computed(() => !route.meta.public);

const activeSection = computed(() => {
  const section = route.matched.find((record) => record.meta.section)?.meta.section;
  return typeof section === "string" ? section : undefined;
});

const navItems = computed<NavItem[]>(() => [
  {
    label: "Главная",
    icon: "pi pi-home",
    route: { name: "home" },
  },
  {
    label: "Настройки",
    icon: "pi pi-cog",
    route: { name: "settings" },
  },
]);

const items = computed<NavItem[]>(() =>
  navItems.value.map((item) => ({
    ...item,
    class: item.route?.name === activeSection.value ? "p-menubar-item-active" : undefined,
  })),
);

async function onLogout(): Promise<void> {
  await auth.logout();
  await router.push({ name: "login" });
}
</script>

<template>
  <div class="app-shell">
    <div v-if="showShell" class="app-top" :style="accentStyle">
      <Menubar :model="items" class="app-bar">
        <template #start>
          <RouterLink :to="{ name: 'home' }" class="brand">potyk-mu</RouterLink>
        </template>
        <template #item="{ item, props }">
          <RouterLink v-if="item.route" v-slot="{ href, navigate }" :to="item.route" custom>
            <a
              v-bind="props.action"
              :href="href"
              :aria-current="item.route.name === activeSection ? 'page' : undefined"
              @click="navigate"
            >
              <span v-if="item.icon" :class="item.icon" />
              <span>{{ item.label }}</span>
            </a>
          </RouterLink>
          <a v-else v-bind="props.action">
            <span v-if="item.icon" :class="item.icon" />
            <span>{{ item.label }}</span>
          </a>
        </template>
        <template #end>
          <div class="bar-end">
            <Button
              :label="auth.user?.login || 'Выйти'"
              icon="pi pi-sign-out"
              severity="secondary"
              text
              @click="onLogout"
            />
          </div>
        </template>
      </Menubar>
    </div>
    <RouterView />
    <PlayerBar v-if="showShell" />
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  z-index: 1;
  min-height: 100vh;
}

.app-top {
  position: sticky;
  top: 0;
  z-index: 10;
  padding: 0.65rem 0.7rem 0.15rem;
  background: transparent;
  pointer-events: none;
}

.app-bar {
  --p-menubar-background: transparent;
  --p-menubar-padding: 0;
  --p-menubar-gap: 0.45rem;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  pointer-events: auto;
}

.app-bar :deep(.p-menubar-root-list) {
  gap: 0.4rem;
  background: transparent;
  box-shadow: none;
}

.app-bar :deep(.p-menubar-item-content) {
  border: 1px solid var(--player-glass-border);
  border-radius: 0.85rem;
  background: var(--player-glass);
  color: var(--player-text);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(18px) saturate(1.15);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.app-bar :deep(.p-menubar-item-content:hover) {
  border-color: var(--player-accent-border, rgba(15, 23, 42, 0.22));
  background: var(--player-glass-strong);
  color: var(--player-text);
}

.app-bar :deep(.p-menubar-item-link) {
  color: inherit;
}

.app-bar :deep(.p-menubar-item-active > .p-menubar-item-content) {
  border-color: var(--player-accent, rgba(15, 23, 42, 0.55));
  background: var(--player-accent, #3b82f6);
  color: var(--player-on-accent, #f8fafc);
  font-weight: 600;
  box-shadow: 0 4px 14px var(--player-accent-border, rgba(15, 23, 42, 0.18));
}

.app-bar :deep(.p-menubar-item-active > .p-menubar-item-content:hover) {
  border-color: var(--player-accent-hover, #2563eb);
  background: var(--player-accent-hover, #2563eb);
  color: var(--player-on-accent, #ffffff);
}

.app-bar :deep(.p-menubar-button) {
  position: relative;
  order: -1;
  border: 1px solid var(--player-glass-border);
  border-radius: 0.85rem;
  background: var(--player-glass);
  color: var(--player-text);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(18px) saturate(1.15);
}

.app-bar :deep(.p-menubar-button:hover) {
  border-color: var(--player-accent-border, rgba(15, 23, 42, 0.22));
  background: var(--player-glass-strong);
  color: var(--player-text);
}

.bar-end :deep(.p-button) {
  border: 1px solid var(--player-glass-border);
  border-radius: 0.85rem;
  background: var(--player-glass);
  color: var(--player-text);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(18px) saturate(1.15);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.bar-end :deep(.p-button:hover) {
  border-color: var(--player-accent-border, rgba(15, 23, 42, 0.22));
  background: var(--player-glass-strong);
  color: var(--player-text);
}

.bar-end :deep(.p-button .p-button-icon) {
  color: inherit;
}

.brand {
  display: inline-flex;
  align-items: center;
  margin-right: 0.15rem;
  padding: 0.42rem 0.85rem;
  border: 1px solid var(--player-glass-border);
  border-radius: 0.85rem;
  background: var(--player-glass);
  color: var(--player-text);
  font-weight: 800;
  font-size: 1.1rem;
  letter-spacing: 0.02em;
  text-decoration: none;
  white-space: nowrap;
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(18px) saturate(1.15);
}

.bar-end {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

@media (max-width: 960px) {
  .app-top {
    padding: 0.55rem 0.5rem 0.1rem;
  }

  .app-bar.p-menubar-mobile-active :deep(.p-menubar-root-list) {
    margin-top: 0.45rem;
    padding: 0.4rem;
    border: 1px solid var(--player-glass-border);
    border-radius: 1rem;
    background: var(--player-glass);
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.12);
    backdrop-filter: blur(18px) saturate(1.15);
  }
}
</style>
