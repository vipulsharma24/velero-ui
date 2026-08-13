# Velero-UI Helm Chart

Velero-UI - Resilience Platform UI for Velero

## Overview

This Helm chart deploys the Velero-UI UI alongside your existing Velero installation. Velero-UI provides a modern, comprehensive web interface for managing Velero backups and disaster recovery operations.

## Prerequisites

- Kubernetes 1.19+
- Helm 3+
- Velero 1.9+ installed in your cluster
- An ingress controller (nginx recommended)

## Installation

### 1. Add the Helm Repository

```bash
helm repo add velero https://vmware-tanzu.github.io/helm-charts
helm repo update
```

### 2. Install Velero (if not already installed)

```bash
helm install velero vmware-tanzu/velero \
  --namespace velero \
  --create-namespace \
  --values velero-values.yaml
```

### 3. Install Velero-UI

```bash
helm install phoenix-guard ./phoenix-guard-chart \
  --namespace velero \
  --values values.yaml
```

## Configuration

### Basic Example

```yaml
# values.yaml
global:
  namespace: velero

replicaCount: 2

ingress:
  enabled: true
  className: nginx
  hosts:
    - host: phoenix-guard.example.com
      paths:
        - path: /

velero:
  apiEndpoint: "http://velero-api.velero.svc.cluster.local:8000"
  namespace: velero

config:
  appName: "Velero-UI"
  debug: false
  defaultRetentionDays: 30
```

### With TLS and Custom Domain

```yaml
ingress:
  enabled: true
  className: nginx
  annotations:
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
  hosts:
    - host: backups.yourdomain.com
      paths:
        - path: /
  tls:
    - secretName: phoenix-guard-tls
      hosts:
        - backups.yourdomain.com

velero:
  tls:
    enabled: true
    verify: true
```

### With High Availability

```yaml
replicaCount: 3

autoscaling:
  enabled: true
  minReplicas: 3
  maxReplicas: 10
  targetCPUUtilizationPercentage: 70

affinity:
  podAntiAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        podAffinityTerm:
          labelSelector:
            matchExpressions:
              - key: app
                operator: In
                values:
                  - phoenix-guard
          topologyKey: kubernetes.io/hostname
```

## Chart Values

### Global Configuration
- `global.namespace` - Kubernetes namespace for deployment (default: `velero`)

### Image Configuration
- `image.repository` - Container image repository (default: `node`)
- `image.tag` - Container image tag (default: `18-alpine`)
- `image.pullPolicy` - Image pull policy (default: `IfNotPresent`)

### Deployment Configuration
- `replicaCount` - Number of pod replicas (default: `2`)
- `resources.limits` - Resource limits (CPU: 500m, Memory: 512Mi)
- `resources.requests` - Resource requests (CPU: 250m, Memory: 256Mi)

### Service & Ingress
- `service.type` - Service type (default: `ClusterIP`)
- `service.port` - Service port (default: `3000`)
- `ingress.enabled` - Enable ingress (default: `true`)
- `ingress.className` - Ingress class (default: `nginx`)
- `ingress.hosts` - Ingress hosts configuration
- `ingress.tls` - TLS configuration

### Velero Configuration
- `velero.apiEndpoint` - Velero API endpoint
- `velero.namespace` - Velero namespace (default: `velero`)
- `velero.tls.enabled` - Enable TLS (default: `false`)

### Application Configuration
- `config.appName` - Application name (default: `Velero-UI`)
- `config.debug` - Debug mode (default: `false`)
- `config.defaultRetentionDays` - Default retention days (default: `30`)
- `config.sessionTimeout` - Session timeout in minutes (default: `30`)

### High Availability
- `autoscaling.enabled` - Enable HPA (default: `true`)
- `autoscaling.minReplicas` - Minimum replicas (default: `2`)
- `autoscaling.maxReplicas` - Maximum replicas (default: `5`)
- `podDisruptionBudget.enabled` - Enable PDB (default: `true`)

## Upgrading

```bash
helm upgrade phoenix-guard ./phoenix-guard-chart \
  --namespace velero \
  --values values.yaml
```

## Uninstalling

```bash
helm uninstall phoenix-guard \
  --namespace velero
```

## Troubleshooting

### Check Pod Status

```bash
kubectl get pods -n velero -l app=phoenix-guard
kubectl describe pod -n velero -l app=phoenix-guard
```

### View Logs

```bash
kubectl logs -n velero -l app=phoenix-guard -f
```

### Test API Connectivity

```bash
kubectl port-forward -n velero svc/phoenix-guard 3000:3000
# Then visit http://localhost:3000
```

## Features

✅ Modern, responsive UI for Velero  
✅ Real-time backup status monitoring  
✅ Backup creation and management  
✅ Disaster recovery operations  
✅ Comprehensive logging and auditing  
✅ Dark mode support  
✅ High availability ready  
✅ Auto-scaling support  
✅ Network policies  
✅ Pod disruption budgets  

## Support

For issues, feature requests, or contributions, please visit the [Velero-UI GitHub repository](https://github.com/yourusername/phoenix-guard).

## License

MIT License
