# Restore Management Implementation - Complete

## Overview
Full implementation of Velero restore management functionality across backend and frontend.

## Backend APIs (NestJS)

### New Service Methods
**File:** `apps/velero-ui-api/src/velero/velero.service.ts`

```typescript
// List all restores
async getRestores(namespace = 'velero'): Promise<RestoreSummary[]>

// Get detailed restore information
async getRestore(name: string): Promise<RestoreDetail>

// Create a new restore
async createRestore(request: CreateRestoreRequest): Promise<void>
```

### New Controller & Routes
**File:** `apps/velero-ui-api/src/velero/restore.controller.ts`

```
GET  /api/restores           → Lists all restores
GET  /api/restores/:name     → Get restore details
POST /api/restores           → Create restore
```

### Request/Response Types

**CreateRestoreRequest**
```json
{
  "name": "my-restore",
  "backupName": "my-backup",
  "namespaceMapping": {
    "old-ns": "new-ns"
  },
  "includedNamespaces": ["namespace-a", "namespace-b"],
  "excludedNamespaces": [],
  "includedResources": [],
  "excludedResources": []
}
```

**RestoreSummary Response**
```json
[
  {
    "name": "restore-1",
    "namespace": "velero",
    "status": "Completed",
    "backupName": "backup-1",
    "createdAt": "2026-08-12T10:47:21Z",
    "startedAt": "2026-08-12T10:47:21Z",
    "completedAt": "2026-08-12T10:47:30Z",
    "itemsRestored": 42,
    "totalItems": 50
  }
]
```

**RestoreDetail Response**
```json
{
  "name": "restore-1",
  "namespace": "velero",
  "status": "Completed",
  "backupName": "backup-1",
  "createdAt": "2026-08-12T10:47:21Z",
  "startedAt": "2026-08-12T10:47:21Z",
  "completedAt": "2026-08-12T10:47:30Z",
  "itemsRestored": 42,
  "totalItems": 50,
  "kind": "Restore",
  "namespaceMapping": { "old-ns": "new-ns" },
  "includedNamespaces": ["old-ns", "another-ns"],
  "excludedNamespaces": [],
  "includedResources": [],
  "excludedResources": [],
  "warnings": 0,
  "errors": 0
}
```

## Frontend Views

### 1. Restore List View
**File:** `apps/velero-ui/src/views/RestoresView.vue`

Features:
- ✅ Table listing all restores with columns: name, source backup, status, items, created, completed
- ✅ Status badges with color coding (Completed=green, Failed=red, InProgress=blue)
- ✅ Progress bars showing restore progress
- ✅ Search across restore name, backup name, namespace
- ✅ Status filter (All, Completed, Failed, FailedValidation, InProgress)
- ✅ Summary statistics (total, completed, failed, in-progress)
- ✅ Refresh button
- ✅ Click row to view details
- ✅ Loading/error/empty states

**Route:** `/restores`
**Name:** `restores`

### 2. Create Restore View
**File:** `apps/velero-ui/src/views/CreateRestoreView.vue`

Features:
- ✅ Restore name input with validation (lowercase, hyphens, max 63 chars)
- ✅ Backup selection dropdown (shows completed backups only)
- ✅ Namespace mapping options:
  - Restore to original namespaces
  - Map namespaces (source → target)
- ✅ Optional: Filter by specific namespaces (searchable checklist)
- ✅ Form validation with helpful error messages
- ✅ Confirmation modal showing all settings
- ✅ POST to `/api/restores` on creation
- ✅ Navigate to restore details on success

**Route:** `/restores/create`
**Name:** `create-restore`

### 3. Restore Details View
**File:** `apps/velero-ui/src/views/RestoreDetailsView.vue`

Features:
- ✅ Restore name, source backup, status with color coding
- ✅ Live progress bar with percentage
- ✅ Progress polling every 3 seconds (auto-stops at terminal state)
- ✅ Live indicator (● Live) while in progress
- ✅ Warning indicator if issues detected
- ✅ Summary cards: items restored, source backup, warnings/errors
- ✅ Timeline section: created, started, completed dates
- ✅ Namespace mapping display (if applicable)
- ✅ Configuration section: included/excluded namespaces and resources
- ✅ Last updated timestamp
- ✅ Terminal states: Completed, Failed, PartiallyFailed, FailedValidation

**Route:** `/restores/:name`
**Name:** `restore-details`

## Testing Instructions

### Backend Testing

1. **Start backend** (ensure AWS_PROFILE is set for EKS):
```bash
cd ~/DevOps/projects/velero-ui
AWS_PROFILE=np-dev pnpm exec nx serve velero-ui-api
```

2. **Test endpoints with curl:**

```bash
# List restores
curl http://localhost:3000/api/restores

# Get restore details (use an existing restore name)
curl http://localhost:3000/api/restores/restore-1

# Create restore
curl -X POST http://localhost:3000/api/restores \
  -H "Content-Type: application/json" \
  -d '{
    "name": "test-restore",
    "backupName": "test-backup",
    "namespaceMapping": {"old": "new"}
  }'
```

### Frontend Testing

1. **Build frontend:**
```bash
pnpm exec nx build velero-ui
```

2. **Serve frontend** (in another terminal):
```bash
pnpm exec nx serve velero-ui
```

3. **Visit in browser:**
- http://localhost:4200/restores - List view
- http://localhost:4200/restores/create - Create restore form
- http://localhost:4200/restores/restore-1 - Details view (if restore exists)

### End-to-End Flow

1. Create a backup if one doesn't exist:
```bash
curl -X POST http://localhost:3000/api/backups \
  -H "Content-Type: application/json" \
  -d '{
    "name": "e2e-backup",
    "namespaces": ["default"],
    "storageLocation": "default",
    "ttl": "24h0m0s"
  }'
```

2. Wait for backup to complete (check `/backups/e2e-backup`)

3. Visit http://localhost:4200/restores/create

4. Create restore:
   - Name: `e2e-restore`
   - Backup: `e2e-backup`
   - Namespace: Restore to original
   - Click "Review Restore"
   - Click "Create Restore"

5. View details at http://localhost:4200/restores/e2e-restore
   - Should show progress polling
   - Status badge updates in real-time
   - Polling stops when restore reaches terminal state

## Architecture Decisions

### Design Patterns Reused from Backups
- ✅ Same K8s API interaction pattern (customObjectsApi, listNamespacedCustomObject, getNamespacedCustomObject)
- ✅ Same error handling (404→NotFoundException, 409→ConflictException, etc.)
- ✅ Same validation approach (name format, required fields)
- ✅ Same UI components (status badges, progress bars, modals)
- ✅ Same polling strategy (3-second intervals, terminal state detection)
- ✅ Same styling and layout patterns

### Restore-Specific Features
- Namespace mapping support (map source to target namespace)
- Optional resource filtering (includedResources, excludedResources)
- Warnings/errors tracking from restore status
- Source backup reference tracking

## Kubernetes CRD Details

**Velero Restore CR Structure:**
```yaml
apiVersion: velero.io/v1
kind: Restore
metadata:
  name: my-restore
  namespace: velero
spec:
  backupName: my-backup
  namespaceMapping:
    old-namespace: new-namespace
  includedNamespaces:
    - ns1
    - ns2
  excludedNamespaces: []
  includedResources: []
  excludedResources:
    - customresources
status:
  phase: Completed
  startTimestamp: "2026-08-12T10:47:21Z"
  completionTimestamp: "2026-08-12T10:47:30Z"
  progress:
    itemsRestored: 42
    totalItems: 50
  warnings: 0
  errors: 0
```

## Status Supported

- ✅ New
- ✅ InProgress / In Progress
- ✅ Completed
- ✅ Failed
- ✅ PartiallyFailed
- ✅ FailedValidation

Terminal states (polling stops): Completed, Failed, PartiallyFailed, FailedValidation

## Next Steps

1. ✅ Create restore list view
2. ✅ Create restore form with namespace mapping
3. ✅ Create restore details with live polling
4. ✅ Backend APIs fully implemented
5. TODO: Add restore deletion (DELETE /api/restores/:name)
6. TODO: Add resource preview before restore
7. TODO: Add restore history/audit logging
8. TODO: Add validation warnings (e.g., PVC handling)
9. TODO: Integrate with Dashboard for restore statistics

## Known Limitations

- Restore creation uses backup's included namespaces for mapping UI
- Resource filtering UI not yet implemented (API supports it)
- Velero warnings/errors are tracked but detailed error messages not displayed yet
- No delete/cancel restore functionality yet

## Files Summary

| File | Type | Status |
|------|------|--------|
| `apps/velero-ui-api/src/velero/velero.service.ts` | Modified | ✅ Added restore methods |
| `apps/velero-ui-api/src/velero/restore.controller.ts` | New | ✅ Created |
| `apps/velero-ui-api/src/velero/velero.module.ts` | Modified | ✅ Registered controller |
| `apps/velero-ui/src/views/RestoresView.vue` | Modified | ✅ Replaced placeholder |
| `apps/velero-ui/src/views/CreateRestoreView.vue` | New | ✅ Created |
| `apps/velero-ui/src/views/RestoreDetailsView.vue` | New | ✅ Created |
| `apps/velero-ui/src/router/index.ts` | Modified | ✅ Added 2 routes |

