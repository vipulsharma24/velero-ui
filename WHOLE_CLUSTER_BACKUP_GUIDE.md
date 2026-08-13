# Whole Cluster Backup Guide

## Overview

The Whole Cluster Backup feature allows you to create a complete snapshot of your entire Kubernetes cluster in a single operation.

## What Gets Backed Up

When you create a Whole Cluster Backup, Velero captures:

✅ **All Namespaces**
- System namespaces (kube-system, kube-public, kube-node-lease, etc.)
- All user-created namespaces
- Namespace-scoped resources

✅ **All Resource Types**
- Deployments, StatefulSets, DaemonSets
- Services, Ingresses, Network Policies
- ConfigMaps, Secrets
- Persistent Volumes and Claims
- Custom Resource Definitions (CRDs)
- RBAC (Roles, RoleBindings, ClusterRoles, ClusterRoleBindings)
- All other Kubernetes resources

✅ **Volume Data**
- PersistentVolume snapshots (if enabled)
- File-system backups for stateful data

✅ **Cluster-Level Configuration**
- Storage classes
- Cluster policies
- Custom resources

## How to Create a Whole Cluster Backup

1. Navigate to **Backups** → **Create Backup**
2. Set **Namespaces**: Select "All namespaces"
3. Set **Resources**: Select "All resources"
4. Fill in other optional settings (TTL, hooks, timeouts, etc.)
5. A **"🔐 Create Whole Cluster Backup"** button will appear
6. Click the button to open the confirmation dialog
7. Review the warning and check the confirmation checkbox
8. Click **"Create Whole Cluster Backup"** to proceed

## Restore Capabilities - Same AWS Account

### ✅ YES - You CAN Restore Within the Same AWS Account

With a Whole Cluster Backup, you can:

#### 1. **Restore to the Same Cluster**
- Useful for rolling back to a previous state
- All resources will be restored to their original namespaces
- Can specify restore policies (replace, skip, etc.)

#### 2. **Restore to a Different Cluster (Same AWS Account/Region)**
- Create a new EKS cluster in the same AWS account
- Restore the entire backup to the new cluster
- Perfect for cluster migration scenarios
- Useful for testing changes in a staging environment

#### 3. **Cross-Region Restore (Same AWS Account)**
- Create a cluster in a different AWS region
- Restore the backup (if storage location is accessible)
- Requires backup storage to be accessible from new region

#### 4. **Disaster Recovery**
- If your cluster fails catastrophically
- Spin up a new cluster
- Restore the complete backup
- Full recovery of all applications and data

### ✅ YES - You CAN Use with Same Cloud Provider

The backup is **provider-agnostic** at the Kubernetes level:
- Backup contains Kubernetes manifests and configurations
- Works with any Kubernetes distribution on AWS (EKS)
- Can restore to different node types or instance sizes
- Can restore with different networking configurations

## ❌ LIMITATIONS - What Won't Work

### Cross-Account Restore (Same AWS Region)
- **NOT POSSIBLE** by default without manual intervention
- Would require access to the backup storage location from the new account
- Can be achieved by copying/sharing the backup storage location between accounts
- Not recommended due to security implications

### Different Cloud Provider Restore
- **NOT DIRECTLY POSSIBLE**: Backup includes AWS-specific resources
- Example: AWS EBS volumes, security groups, load balancers
- Would require additional migration tools
- Better approach: Use Velero on both clouds with cross-cloud plugins

### Partial Cluster Restore Across Accounts
- Account separation prevents automatic cross-account access
- Would need IAM role assumption and manual configuration

## Best Practices

### 1. **Test Your Backups**
```
1. Create a whole cluster backup
2. Spin up a test cluster
3. Restore the backup to the test cluster
4. Verify all applications are working
5. Delete test cluster
```

### 2. **Regular Backup Schedule**
- Create daily whole cluster backups
- Set retention policy (30-90 days recommended)
- Monitor backup completion and success rates

### 3. **Backup Storage Security**
- Keep backups in AWS S3 with encryption
- Restrict IAM access to backup storage
- Enable versioning on S3 bucket
- Use private S3 endpoints in VPC

### 4. **Document Your Cluster**
- Keep records of:
  - Cluster creation date
  - Important application configurations
  - Backup schedule and retention
  - Restore procedure documentation

### 5. **Disaster Recovery Plan**
- Document steps to create new cluster
- Have backup storage location credentials ready
- Test restore procedure quarterly
- Keep runbook for emergency recovery

## Backup Timing Considerations

**Backup Duration**: 
- Depends on cluster size and data volume
- Small cluster (< 50GB): 5-15 minutes
- Medium cluster (50-500GB): 15-60 minutes
- Large cluster (> 500GB): 1-4 hours

**Best Time to Backup**:
- During low-traffic periods
- Off-peak hours
- Avoid backup during deployments

## Storage Requirements

**Storage Space Needed**:
- Roughly equivalent to total data volume
- Plus metadata and manifests (5-10% overhead)
- S3 pricing: $0.023 per GB/month

**Example**:
- 100GB cluster → ~110GB storage needed
- 100GB × $0.023 = $2.30/month per backup

## Restore Procedure

### Step-by-Step Restore

1. **Verify Backup Availability**
   - Check backup completion status
   - Confirm backup is in "Completed" state
   - Verify backup size and item count

2. **Prepare Target Cluster**
   - Create new EKS cluster (if needed)
   - Install Velero on target cluster
   - Configure same backup storage location

3. **Create Restore**
   - Navigate to **Backups** → Select your backup
   - Click **"Create Restore"**
   - Select "Restore all namespaces and resources"
   - Choose restore options (replace existing, etc.)

4. **Monitor Restore**
   - Watch restore progress in dashboard
   - Check for any errors or warnings
   - Estimated time: same as backup duration

5. **Verify Restoration**
   - Check all namespaces restored: `kubectl get ns`
   - Verify deployments are running: `kubectl get deployments -A`
   - Check application connectivity
   - Validate data persistence

## Troubleshooting

### Backup Fails to Complete
- Check storage location is available
- Verify IAM permissions
- Check cluster networking and DNS
- Review backup logs for errors

### Restore Hangs
- Check network connectivity
- Verify storage location accessibility
- Check cluster resource availability (CPU, memory)
- Monitor restore progress in detail view

### Missing Resources After Restore
- Verify backup included all namespaces
- Check for resource quotas or limits
- Review restore warnings in detail view
- Restore in stages if cluster is too small

## Security Considerations

### Backup Security
- Encrypt backup storage in transit (HTTPS)
- Encrypt at rest using S3 encryption
- Restrict IAM access to backup location
- Audit access to backups

### Restore Security
- Verify cluster identity before restoring
- Review what resources are being restored
- Test restore procedure regularly
- Keep restore credentials secure

## Cost Optimization

### Reduce Backup Costs
- Exclude non-critical namespaces
- Exclude large stateless applications
- Set appropriate retention policies
- Use incremental backups if supported

### Backup Storage Costs
- Use S3 Intelligent-Tiering for long-term storage
- Compress backups if possible
- Delete old backups after retention period
- Monitor storage usage trends

## Summary

**Whole Cluster Backups are ideal for:**
- Disaster recovery
- Cluster migration
- Complete cluster testing
- Compliance and auditing
- Regular point-in-time recovery

**Remember:**
- ✅ Can restore within same AWS account
- ✅ Can restore to different clusters in same region/account
- ✅ Can restore to different AWS regions (same account)
- ✅ Works with any EKS configuration
- ❌ Cannot cross AWS accounts by default
- ❌ Cannot directly restore to different cloud providers
