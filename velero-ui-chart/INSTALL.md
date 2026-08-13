# Velero-UI - Quick Installation Guide

## Step 1: Verify Velero Installation

```bash
kubectl get namespace velero
kubectl get pods -n velero
```

## Step 2: Check Velero API Endpoint

```bash
# Get the Velero API service
kubectl get svc -n velero

# The endpoint should be something like: http://velero:8000
```

## Step 3: Create Custom Values File

Create a `values.yaml` file for your environment:

```yaml
global:
  namespace: velero

replicaCount: 2

ingress:
  enabled: true
  className: nginx
  hosts:
    - host: velero-ui.example.com
      paths:
        - path: /
  tls:
    - secretName: velero-ui-tls
      hosts:
        - velero-ui.example.com

velero:
  namespace: velero
  apiEndpoint: "http://velero.velero.svc.cluster.local:8000"

config:
  appName: "Velero-UI"
  defaultRetentionDays: 30
```

## Step 4: Install Velero-UI

```bash
# Lint the chart first
helm lint ./velero-ui-chart

# Install the chart
helm install velero-ui ./velero-ui-chart \
  --namespace velero \
  --values values.yaml

# Or install with default values
helm install velero-ui ./velero-ui-chart \
  --namespace velero
```

## Step 5: Verify Installation

```bash
# Check deployment
kubectl get deployment -n velero -l app=velero-ui

# Check pods
kubectl get pods -n velero -l app=velero-ui

# Check service
kubectl get svc -n velero velero-ui

# Check ingress
kubectl get ingress -n velero velero-ui
```

## Step 6: Access Velero-UI

### Option 1: Port Forward
```bash
kubectl port-forward -n velero svc/velero-ui 3000:3000
# Visit: http://localhost:3000
```

### Option 2: Via Ingress
```bash
# Get the ingress IP/hostname
kubectl get ingress -n velero velero-ui

# Visit the configured host: https://velero-ui.example.com
```

## Step 7: Verify API Connectivity

```bash
# Check logs for connectivity errors
kubectl logs -n velero -l app=velero-ui -f

# Test API endpoint
kubectl exec -it <pod-name> -n velero -- curl http://velero:8000/api/backups
```

## Troubleshooting

### Pods not starting
```bash
kubectl describe pod -n velero -l app=velero-ui
kubectl logs -n velero -l app=velero-ui
```

### Can't access ingress
```bash
# Check ingress controller
kubectl get pods -n ingress-nginx

# Check ingress details
kubectl describe ingress -n velero velero-ui
```

### API connectivity issues
```bash
# Verify Velero service is running
kubectl get svc -n velero

# Test connectivity from pod
kubectl exec -it <velero-ui-pod> -n velero -- \
  curl -v http://velero:8000/api/backups
```

## Next Steps

1. Configure backup policies in Velero-UI UI
2. Create backup schedules
3. Monitor backup status and logs
4. Set up alerts and notifications
5. Test disaster recovery procedures

## Upgrade

```bash
helm upgrade velero-ui ./velero-ui-chart \
  --namespace velero \
  --values values.yaml
```

## Rollback

```bash
helm rollback velero-ui 1 \
  --namespace velero
```

## Uninstall

```bash
helm uninstall velero-ui \
  --namespace velero
```

---

For more information, see [README.md](README.md)
