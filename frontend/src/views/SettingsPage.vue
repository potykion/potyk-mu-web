<script setup lang="ts">
import { storeToRefs } from "pinia";
import Button from "primevue/button";
import InputText from "primevue/inputtext";
import Message from "primevue/message";
import { onMounted, ref, watch } from "vue";
import { useSettingsStore } from "@/stores/settings";

const store = useSettingsStore();
const { musicDir, loading, saving, error, saveError, saved } = storeToRefs(store);
const draft = ref("");

onMounted(() => {
  void store.fetchSettings();
});

watch(musicDir, (value) => {
  draft.value = value;
});

async function onSave(): Promise<void> {
  await store.saveMusicDir(draft.value);
}
</script>

<template>
  <main class="page">
    <h1>Настройки</h1>
    <p class="lead">Путь к каталогу с аудио на этом компьютере.</p>

    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
    <Message v-else-if="loading" severity="secondary" :closable="false">Загружаю настройки…</Message>

    <form class="form" @submit.prevent="onSave">
      <label class="field">
        <span>Каталог аудио</span>
        <InputText
          v-model="draft"
          class="w-full"
          placeholder="E:\Users\GANSOR\Music"
          :disabled="loading || saving"
        />
      </label>
      <Message v-if="saveError" severity="error" :closable="false">{{ saveError }}</Message>
      <Message v-else-if="saved" severity="success" :closable="false">Путь сохранён.</Message>
      <Button
        type="submit"
        label="Сохранить"
        icon="pi pi-save"
        :loading="saving"
        :disabled="!draft.trim() || loading"
      />
    </form>
  </main>
</template>

<style scoped>
.page {
  max-width: 48rem;
  margin: 0 auto;
  padding: 1.5rem 1.5rem 6.8rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

h1 {
  margin: 0;
  color: var(--player-text);
  font-size: 1.6rem;
}

.lead {
  margin: 0;
  color: var(--player-text-muted);
}

.form {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 1.25rem;
  border: 1px solid var(--player-glass-border);
  border-radius: 1rem;
  background: var(--player-glass-strong);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  width: 100%;
  color: var(--player-text);
}

.w-full {
  width: 100%;
}

@media (max-width: 1024px) {
  .page {
    padding-bottom: 6.8rem;
  }
}

@media (max-width: 520px) {
  .page {
    padding-bottom: 9.2rem;
  }
}
</style>
