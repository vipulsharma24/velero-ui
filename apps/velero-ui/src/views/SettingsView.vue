<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';

interface SystemInfo {
  clusterName?: string;
}

const STORAGE_KEY = 'velero_ui_settings';

const activeTab = ref<'general' | 'advanced'>('general');
const saving = ref(false);
const saveMessage = ref('');

const systemInfo = ref<SystemInfo>({});

const defaultSettings = {
  // General
  appName: 'Velero UI',
  theme: 'light',
  veleroNamespace: 'velero',
  debugMode: false,

  // Advanced
  defaultRetentionDays: 30,
  defaultSnapshotVolumes: true,
  defaultBackupTimeout: 60,
};

const settings = ref({ ...defaultSettings });

const loadSystemInfo = async () => {
  try {
    const response = await fetch('/api/cluster-info');
    if (response.ok) {
      const data = await response.json();
      systemInfo.value = {
        clusterName: data.clusterName,
      };
    }
  } catch (error) {
    console.error('Failed to load cluster info:', error);
  }
};

const loadSettingsFromStorage = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      settings.value = { ...defaultSettings, ...parsed };
      applyTheme(settings.value.theme);
    } else {
      applyTheme('light');
    }
  } catch (error) {
    console.error('Failed to load settings from storage:', error);
  }
};

const applyTheme = (theme: string) => {
  const html = document.documentElement;

  if (theme === 'dark') {
    html.setAttribute('data-theme', 'dark');
  } else if (theme === 'auto') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    html.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
  } else {
    html.setAttribute('data-theme', 'light');
  }
};

const saveSettings = async () => {
  saving.value = true;
  saveMessage.value = '';

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.value));
    applyTheme(settings.value.theme);

    await new Promise((resolve) => setTimeout(resolve, 300));

    saveMessage.value = 'Settings saved successfully!';
    setTimeout(() => {
      saveMessage.value = '';
    }, 2000);
  } catch (error) {
    saveMessage.value = 'Failed to save settings. Please try again.';
  } finally {
    saving.value = false;
  }
};

const resetSettings = () => {
  try {
    settings.value = { ...defaultSettings };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultSettings));
    applyTheme('light');
    saveMessage.value = 'Settings reset to defaults';
    setTimeout(() => {
      saveMessage.value = '';
    }, 2000);
  } catch (error) {
    saveMessage.value = 'Failed to reset settings.';
  }
};

watch(() => settings.value.theme, (newTheme) => {
  applyTheme(newTheme);
});

onMounted(() => {
  loadSettingsFromStorage();
  loadSystemInfo();
});
</script>

<template>
  <main class="settings-page">
    <div class="header">
      <h1>Settings</h1>
      <p>Configure your Velero UI</p>
    </div>

    <div class="message" v-if="saveMessage">
      {{ saveMessage }}
    </div>

    <!-- Tab Navigation -->
    <div class="tabs">
      <button
        :class="['tab-btn', { active: activeTab === 'general' }]"
        @click="activeTab = 'general'"
      >
        General
      </button>
      <button
        :class="['tab-btn', { active: activeTab === 'advanced' }]"
        @click="activeTab = 'advanced'"
      >
        Advanced
      </button>
    </div>

    <!-- Content -->
    <div class="content">
      <!-- General Tab -->
      <section v-if="activeTab === 'general'" class="tab-content">
        <h2>General Settings</h2>

        <div class="form-grid">
          <div class="form-group">
            <label for="appName">Application Name</label>
            <input
              id="appName"
              v-model="settings.appName"
              type="text"
              placeholder="Velero UI"
              :disabled="saving"
            />
          </div>

          <div class="form-group">
            <label for="theme">Theme</label>
            <select id="theme" v-model="settings.theme" :disabled="saving">
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
              <option value="auto">Auto (System Preference)</option>
            </select>
          </div>

          <div class="form-group">
            <label for="namespace">Velero Namespace</label>
            <div class="readonly-field-wrapper">
              <input
                id="namespace"
                v-model="settings.veleroNamespace"
                type="text"
                disabled
                class="readonly"
              />
              <span class="readonly-badge">🔒 Read-only</span>
            </div>
          </div>

          <div class="form-group checkbox-group">
            <label class="checkbox-label">
              <input
                v-model="settings.debugMode"
                type="checkbox"
                :disabled="saving"
              />
              <span>Enable Debug Mode</span>
            </label>
          </div>
        </div>

        <div class="info-section">
          <h3>System Information</h3>
          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">Cluster</span>
              <strong>{{ systemInfo.clusterName || 'N/A' }}</strong>
            </div>
            <div class="info-item">
              <span class="info-label">Namespace</span>
              <strong>{{ settings.veleroNamespace }}</strong>
            </div>
          </div>
        </div>
      </section>

      <!-- Advanced Tab -->
      <section v-if="activeTab === 'advanced'" class="tab-content">
        <h2>Backup Defaults</h2>

        <div class="form-grid">
          <div class="form-group">
            <label for="retentionDays">Default Retention (Days)</label>
            <input
              id="retentionDays"
              v-model.number="settings.defaultRetentionDays"
              type="number"
              min="1"
              max="3650"
              :disabled="saving"
            />
            <div class="hint">1-3650 days</div>
          </div>

          <div class="form-group">
            <label for="backupTimeout">Default Backup Timeout (Minutes)</label>
            <input
              id="backupTimeout"
              v-model.number="settings.defaultBackupTimeout"
              type="number"
              min="1"
              max="1440"
              :disabled="saving"
            />
            <div class="hint">1-1440 minutes</div>
          </div>

          <div class="form-group checkbox-group full-width">
            <label class="checkbox-label">
              <input
                v-model="settings.defaultSnapshotVolumes"
                type="checkbox"
                :disabled="saving"
              />
              <span>Enable Volume Snapshots by Default</span>
            </label>
            <div class="hint">Automatically snapshot volumes during backups</div>
          </div>
        </div>

        <div class="note">
          Note: Individual backups can override these defaults
        </div>
        <div class="footer">
          <button class="btn btn-secondary" @click="resetSettings" :disabled="saving">
            Reset to Defaults
          </button>
          <button class="btn btn-primary" @click="saveSettings" :disabled="saving">
            {{ saving ? 'Saving...' : 'Save Settings' }}
          </button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
:root {
  --bg-primary: #ffffff;
  --bg-secondary: #f5f5f5;
  --text-primary: #333333;
  --text-secondary: #666666;
  --border-color: #dddddd;
  --input-bg: #ffffff;
  --input-border: #999999;
  --input-border-disabled: #ddd;
  --input-bg-disabled: #f5f5f5;
  --blue: #0066cc;
  --blue-hover: #0052a3;
  --blue-light: #e6f2ff;
}

html[data-theme='dark'] {
  --bg-primary: #1e1e1e;
  --bg-secondary: #2d2d2d;
  --text-primary: #ffffff;
  --text-secondary: #cccccc;
  --border-color: #444444;
  --input-bg: #333333;
  --input-border: #666666;
  --input-border-disabled: #555;
  --input-bg-disabled: #2a2a2a;
  --blue: #0099ff;
  --blue-hover: #0077cc;
  --blue-light: #1a3a52;
}

/* Dark theme - editable field styling */
html[data-theme='dark'] input[type='text']:not(:disabled):not(.readonly),
html[data-theme='dark'] input[type='number']:not(:disabled):not(.readonly),
html[data-theme='dark'] select:not(:disabled):not(.readonly) {
  border-color: #666666;
  background: #333333;
  color: #ffffff;
}

html[data-theme='dark'] input[type='text']:hover:not(:disabled):not(.readonly),
html[data-theme='dark'] input[type='number']:hover:not(:disabled):not(.readonly),
html[data-theme='dark'] select:hover:not(:disabled):not(.readonly) {
  border-color: #0099ff;
  background: #404040;
  box-shadow: 0 0 0 3px rgba(0, 153, 255, 0.15);
}

html[data-theme='dark'] input:focus:not(.readonly),
html[data-theme='dark'] select:focus:not(.readonly) {
  border-color: #0099ff;
  background: #3a3a3a;
  box-shadow: 0 0 0 3px rgba(0, 153, 255, 0.25);
}

html[data-theme='dark'] input:disabled,
html[data-theme='dark'] select:disabled,
html[data-theme='dark'] input.readonly,
html[data-theme='dark'] select.readonly {
  background: #2a2a2a;
  border-color: #555555;
  color: #888888;
}

.settings-page {
  min-height: 100vh;
  padding: 1rem;
  background: var(--bg-secondary);
  color: var(--text-primary);
  max-width: 1000px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.header {
  margin-bottom: 1rem;
}

.header h1 {
  margin: 0 0 0.25rem 0;
  font-size: 1.75rem;
  font-weight: 600;
}

.header p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.9rem;
}

.message {
  padding: 0.6rem 0.8rem;
  margin-bottom: 0.75rem;
  background: #e8f5e9;
  border-left: 4px solid #4caf50;
  color: #2e7d32;
  border-radius: 4px;
  font-size: 0.85rem;
}

html[data-theme='dark'] .message {
  background: #1b5e20;
  border-left-color: #81c784;
  color: #c8e6c9;
}

.tabs {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  border-bottom: 2px solid var(--border-color);
}

.tab-btn {
  padding: 0.5rem 1rem;
  background: transparent;
  border: none;
  border-bottom: 3px solid transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 500;
  transition: all 0.2s;
  margin-bottom: -2px;
}

.tab-btn:hover {
  color: var(--blue);
}

.tab-btn.active {
  color: var(--blue);
  border-bottom-color: var(--blue);
}

.content {
  background: var(--bg-primary);
  padding: 1rem;
  border-radius: 6px;
  margin-bottom: 1rem;
  border: 1px solid var(--border-color);
  flex: 1;
  overflow-y: auto;
}

.tab-content h2 {
  margin: 0 0 0.75rem 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--text-primary);
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.form-group {
  margin-bottom: 0;
}

.form-group.full-width {
  grid-column: 1 / -1;
}

.form-group label {
  display: block;
  margin-bottom: 0.35rem;
  font-weight: 500;
  color: var(--text-primary);
  font-size: 0.85rem;
}

input[type='text'],
input[type='number'],
select {
  width: 100%;
  padding: 10px 12px;
  border: 2px solid var(--input-border);
  border-radius: 5px;
  background: var(--input-bg);
  color: var(--text-primary);
  font-size: 0.85rem;
  box-sizing: border-box;
  transition: all 0.2s;
  min-height: 40px;
}

/* Editable fields - prominent dark border and hover effect */
input[type='text']:not(:disabled):not(.readonly),
input[type='number']:not(:disabled):not(.readonly),
select:not(:disabled):not(.readonly) {
  border-color: #333333;
  background: #ffffff;
  color: var(--text-primary);
  cursor: text;
}

input[type='text']:hover:not(:disabled):not(.readonly),
input[type='number']:hover:not(:disabled):not(.readonly),
select:hover:not(:disabled):not(.readonly) {
  border-color: #0066cc;
  background: #f0f7ff;
  box-shadow: 0 0 0 3px rgba(0, 102, 204, 0.15);
}

input:focus:not(.readonly),
select:focus:not(.readonly) {
  outline: none;
  border-color: #0066cc;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(0, 102, 204, 0.25);
}

/* Disabled/Readonly fields - grayed out appearance */
input:disabled,
select:disabled,
input.readonly,
select.readonly {
  background: #f5f5f5;
  border-color: #999999;
  color: #999999;
  cursor: not-allowed;
}

input:disabled:hover,
select:disabled:hover,
input.readonly:hover,
select.readonly:hover {
  border-color: #999999;
  box-shadow: none;
  background: #f5f5f5;
}

.readonly-field-wrapper {
  position: relative;
  display: flex;
  align-items: stretch;
  gap: 0.5rem;
}

.readonly-field-wrapper input {
  flex: 1;
  margin: 0;
}

.readonly-badge {
  display: inline-flex;
  align-items: center;
  padding: 0 10px;
  background: #eeeeee;
  border: 2px solid #999999;
  border-radius: 5px;
  color: #999999;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

html[data-theme='dark'] .readonly-badge {
  background: #2a2a2a;
  border-color: #666666;
  color: #999999;
}

.hint {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.checkbox-group {
  grid-column: 1 / -1;
  margin-bottom: 0;
  padding: 12px;
  border: 2px solid #333333;
  border-radius: 5px;
  background: #ffffff;
  transition: all 0.2s;
}

html[data-theme='dark'] .checkbox-group {
  border-color: #666666;
  background: #333333;
}

.checkbox-group:has(input[type='checkbox']:hover:not(:disabled)) {
  border-color: #0066cc;
  background: #f0f7ff;
}

html[data-theme='dark'] .checkbox-group:has(input[type='checkbox']:hover:not(:disabled)) {
  border-color: #0099ff;
  background: #404040;
  box-shadow: 0 0 0 3px rgba(0, 153, 255, 0.15);
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-weight: 400;
  cursor: pointer;
  font-size: 0.9rem;
  color: var(--text-primary);
}

input[type='checkbox'] {
  width: 18px;
  height: 18px;
  cursor: pointer;
  accent-color: #0066cc;
  flex-shrink: 0;
  transition: all 0.2s;
}

html[data-theme='dark'] input[type='checkbox'] {
  accent-color: #0099ff;
}

input[type='checkbox']:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.info-section {
  margin-top: 0.75rem;
  padding: 0.75rem;
  background: var(--bg-secondary);
  border-radius: 4px;
  border: 1px solid var(--border-color);
}

.info-section h3 {
  margin: 0 0 0.5rem 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-primary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.info-item {
  display: flex;
  flex-direction: column;
  padding: 0.5rem;
  background: var(--bg-primary);
  border: 1px solid var(--border-color);
  border-radius: 3px;
  font-size: 0.8rem;
}

.info-label {
  color: var(--text-secondary);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 0.25rem;
  font-weight: 600;
}

.info-item strong {
  color: var(--text-primary);
  font-weight: 600;
  word-break: break-word;
}

.note {
  margin-top: 0.75rem;
  padding: 0.6rem 0.8rem;
  background: #fff9e6;
  border-left: 3px solid #ffc107;
  color: #856404;
  border-radius: 3px;
  font-size: 0.8rem;
  grid-column: 1 / -1;
}

html[data-theme='dark'] .note {
  background: #3d2e1a;
  border-left-color: #ffa000;
  color: #ffb74d;
}

.footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-color);
  margin-top: auto;
}

.btn {
  padding: 0.6rem 1.2rem;
  border: none;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.btn-primary {
  background: var(--blue);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: var(--blue-hover);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: transparent;
  color: var(--text-primary);
  border: 2px solid #ff6b6b;
}

.btn-secondary:hover:not(:disabled) {
  background: #ffe0e0;
  border-color: #ff5252;
  color: #c92a2a;
}

.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

html[data-theme='dark'] .btn-secondary {
  border-color: #ff6b6b;
  color: #ff8787;
}

html[data-theme='dark'] .btn-secondary:hover:not(:disabled) {
  background: rgba(255, 107, 107, 0.15);
  border-color: #ff5252;
  color: #ff6b6b;
}

@media (max-width: 768px) {
  .settings-page {
    padding: 0.75rem;
  }

  .header h1 {
    font-size: 1.4rem;
  }

  .form-grid {
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }

  .info-grid {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .footer {
    flex-direction: column-reverse;
    gap: 0.5rem;
  }

  .btn {
    width: 100%;
  }
}
</style>
