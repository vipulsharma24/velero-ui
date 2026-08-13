<template>
  <div v-if="isOpen" class="modal-backdrop" @click.self="handleClose" @keydown.esc="handleClose">
    <div class="modal yaml-modal">
      <div class="modal-header">
        <div>
          <h2>{{ title }}</h2>
          <p v-if="resourceName" class="resource-name">{{ resourceName }}</p>
        </div>

        <button
          type="button"
          class="modal-close"
          @click="handleClose"
        >
          ×
        </button>
      </div>

      <div class="yaml-content">
        <div class="yaml-toolbar">
          <button
            type="button"
            class="toolbar-button"
            @click="copyToClipboard"
            :title="copyFeedback || 'Copy YAML to clipboard'"
          >
            {{ copyFeedback || '📋 Copy' }}
          </button>

          <button
            type="button"
            class="toolbar-button"
            @click="downloadYaml"
            title="Download YAML file"
          >
            ⬇ Download
          </button>
        </div>

        <pre class="yaml-pre"><code class="yaml-code">{{ yaml }}</code></pre>
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="primary"
          @click="handleClose"
        >
          Close
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';

interface Props {
  isOpen: boolean;
  title: string;
  yaml: string;
  resourceName?: string;
}

const props = withDefaults(defineProps<Props>(), {
  resourceName: undefined,
});

const emit = defineEmits<{
  close: [];
}>();

const copyFeedback = ref('');

function handleClose() {
  copyFeedback.value = '';
  emit('close');
}

async function copyToClipboard() {
  try {
    await navigator.clipboard.writeText(props.yaml);
    copyFeedback.value = '✓ Copied!';
    setTimeout(() => {
      copyFeedback.value = '';
    }, 2000);
  } catch (error) {
    console.error('Failed to copy:', error);
    alert('Failed to copy to clipboard');
  }
}

function downloadYaml() {
  try {
    const filename = props.resourceName
      ? `${props.resourceName}.yaml`
      : 'resource.yaml';

    const blob = new Blob([props.yaml], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Failed to download:', error);
    alert('Failed to download YAML');
  }
}

onMounted(() => {
  if (props.isOpen) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    });
  }
});
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1001;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.5);
}

.modal {
  width: min(900px, 100%);
  max-height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.3);
}

.yaml-modal {
  max-height: calc(100vh - 80px);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 20px;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.modal-header h2 {
  margin: 0;
  color: #0f172a;
  font-size: 18px;
  font-weight: 600;
}

.resource-name {
  margin: 6px 0 0;
  color: #64748b;
  font-size: 13px;
  font-family: monospace;
}

.modal-close {
  padding: 0;
  border: 0;
  background: transparent;
  color: #94a3b8;
  font-size: 28px;
  cursor: pointer;
  line-height: 1;
  flex-shrink: 0;
}

.modal-close:hover {
  color: #475569;
}

.yaml-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 16px;
  gap: 12px;
}

.yaml-toolbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.toolbar-button {
  padding: 8px 16px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.toolbar-button:hover {
  background: #f1f5f9;
  border-color: #2563eb;
  color: #2563eb;
}

.toolbar-button:active {
  transform: scale(0.98);
}

.yaml-pre {
  flex: 1;
  overflow: auto;
  background: #1e293b;
  color: #e2e8f0;
  border: 1px solid #334155;
  border-radius: 6px;
  padding: 16px;
  margin: 0;
  font-size: 12px;
  font-family: 'Monaco', 'Courier New', monospace;
  line-height: 1.5;
  white-space: pre-wrap;
  word-wrap: break-word;
  tab-size: 2;
}

.yaml-code {
  margin: 0;
  padding: 0;
  color: inherit;
  font-family: inherit;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 20px;
  border-top: 1px solid #e2e8f0;
  flex-shrink: 0;
}

.primary {
  border: 0;
  padding: 8px 24px;
  background: #2563eb;
  color: #ffffff;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.primary:hover {
  background: #1d4ed8;
}

@media (max-width: 700px) {
  .modal {
    width: 100%;
  }

  .yaml-pre {
    font-size: 11px;
  }

  .toolbar-button {
    padding: 6px 12px;
    font-size: 12px;
  }
}
</style>
