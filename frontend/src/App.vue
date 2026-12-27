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
}

.app-bar {
  --p-menubar-background: transparent;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.app-bar :deep(.p-menubar-item-content) {
  border: 1px solid var(--player-accent-border, rgba(15, 23, 42, 0.18));
  border-radius: 0.65rem;
  background: rgba(255, 255, 255, 0.24);
  color: var(--player-accent-ink, #1e293b);
  backdrop-filter: blur(12px);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.app-bar :deep(.p-menubar-item-content:hover) {
  border-color: var(--player-accent, rgba(15, 23, 42, 0.32));
  background: var(--player-accent-soft, rgba(255, 255, 255, 0.45));
  color: var(--player-accent-ink-hover, #0f172a);
}

.app-bar :deep(.p-menubar-item-link) {
  color: inherit;
}

.app-bar :deep(.p-menubar-item-active > .p-menubar-item-content) {
  border-color: var(--player-accent, rgba(15, 23, 42, 0.55));
  background: var(--player-accent, rgba(15, 23, 42, 0.68));
  color: var(--player-on-accent, #f8fafc);
  font-weight: 600;
  box-shadow: 0 4px 14px var(--player-accent-border, rgba(15, 23, 42, 0.18));
}

.app-bar :deep(.p-menubar-item-active > .p-menubar-item-content:hover) {
  border-color: var(--player-accent-hover, rgba(15, 23, 42, 0.7));
  background: var(--player-accent-hover, rgba(15, 23, 42, 0.8));
  color: var(--player-on-accent, #ffffff);
}

.app-bar :deep(.p-menubar-button) {
  position: relative;
  order: -1;
  border: 1px solid var(--player-accent-border, rgba(15, 23, 42, 0.18));
  border-radius: 0.65rem;
  background: rgba(255, 255, 255, 0.24);
  color: var(--player-accent-ink, #1e293b);
  backdrop-filter: blur(12px);
}

.app-bar :deep(.p-menubar-button:hover) {
  border-color: var(--player-accent, rgba(15, 23, 42, 0.32));
  background: var(--player-accent-soft, rgba(255, 255, 255, 0.45));
  color: var(--player-accent-ink-hover, #0f172a);
}

.bar-end :deep(.p-button) {
  border: 1px solid var(--player-accent-border, rgba(15, 23, 42, 0.18));
  border-radius: 0.65rem;
  background: rgba(255, 255, 255, 0.24);
  color: var(--player-accent-ink, #1e293b);
  backdrop-filter: blur(12px);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.bar-end :deep(.p-button:hover) {
  border-color: var(--player-accent, rgba(15, 23, 42, 0.32));
  background: var(--player-accent-soft, rgba(255, 255, 255, 0.45));
  color: var(--player-accent-ink-hover, #0f172a);
}

.bar-end :deep(.p-button .p-button-icon) {
  color: inherit;
}

.brand {
  margin-right: 0.75rem;
  color: #0f172a;
  font-weight: 800;
  font-size: 1.1rem;
  letter-spacing: 0.02em;
  text-decoration: none;
  white-space: nowrap;
  text-shadow:
    0 1px 0 rgba(255, 255, 255, 0.95),
    0 0 8px rgba(255, 255, 255, 0.85),
    0 0 20px rgba(255, 255, 255, 0.6);
}

.bar-end {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
</style>
