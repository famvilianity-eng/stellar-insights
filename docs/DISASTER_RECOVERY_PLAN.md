# Disaster Recovery Plan

## Executive Summary

This document outlines the disaster recovery procedures for Stellar Insights, ensuring business continuity and data protection. The plan defines Recovery Time Objective (RTO) and Recovery Point Objective (RPO) targets, backup procedures, and incident response protocols.

## Recovery Objectives

### RTO (Recovery Time Objective): 4 Hours
Maximum acceptable downtime before system must be operational.

### RPO (Recovery Point Objective): 1 Hour
Maximum acceptable data loss (data from last 1 hour may be lost).

## Infrastructure Overview

- **Primary Database:** PostgreSQL (production)
- **Backup Storage:** S3 (AWS)
- **Failover Region:** Secondary AWS region
- **Replication:** Continuous streaming replication

## Backup Strategy

### Database Backups

**Frequency:** Every 1 hour (meets RPO requirement)

**Types:**
- Full backups: Daily at 00:00 UTC
- Incremental backups: Hourly
- Transaction logs: Continuous archiving

**Retention:**
- Daily backups: 30 days
- Weekly backups: 12 weeks
- Monthly backups: 12 months

**Storage:**
- Primary: S3 (encrypted, versioned)
- Secondary: Cross-region S3 replica

### Application Backups

**Configuration:**
- Terraform state: Versioned in S3
- Kubernetes manifests: Git repository
- Secrets: HashiCorp Vault with replication

**Frequency:** On every deployment

### Testing

**Monthly Backup Restoration Test:**
```bash
./scripts/restore-backup.sh latest
# Verify data integrity
# Verify application functionality
# Document time taken
```

## Restore Procedures

### Database Restoration

**Prerequisites:**
- Access to backup storage (S3)
- PostgreSQL client tools
- Sufficient disk space

**Steps:**

1. **Identify backup to restore:**
   ```bash
   aws s3 ls s3://stellar-insights-backups/daily/
   ```

2. **Download backup:**
   ```bash
   aws s3 cp s3://stellar-insights-backups/daily/backup-2024-04-25.sql.gz ./
   gunzip backup-2024-04-25.sql.gz
   ```

3. **Restore to new database:**
   ```bash
   createdb stellar_insights_restore
   psql stellar_insights_restore < backup-2024-04-25.sql
   ```

4. **Verify data integrity:**
   ```bash
   psql stellar_insights_restore -c "SELECT COUNT(*) FROM anchors;"
   psql stellar_insights_restore -c "SELECT COUNT(*) FROM corridors;"
   ```

5. **Switch application to restored database:**
   ```bash
   # Update DATABASE_URL environment variable
   export DATABASE_URL="postgresql://user:pass@restored-db:5432/stellar_insights_restore"
   # Restart application
   systemctl restart stellar-insights-backend
   ```

**Estimated Time:** 30-60 minutes

### Application Restoration

1. **Restore from Git:**
   ```bash
   git checkout <backup-tag>
   cargo build --release
   ```

2. **Restore configuration:**
   ```bash
   vault kv get secret/stellar-insights/config > config.json
   ```

3. **Restart services:**
   ```bash
   systemctl restart stellar-insights-backend
   systemctl restart stellar-insights-frontend
   ```

**Estimated Time:** 15-30 minutes

## Failover Procedures

### Automatic Failover (Database)

PostgreSQL streaming replication with automatic failover:

1. **Monitor detects primary failure**
2. **Patroni promotes standby to primary** (automatic)
3. **Application reconnects to new primary**
4. **Monitoring alerts operations team**

**RTO:** < 5 minutes

### Manual Failover (Application)

1. **Identify failure:**
   ```bash
   kubectl get pods -n stellar-insights
   kubectl describe pod <failed-pod>
   ```

2. **Trigger failover:**
   ```bash
   kubectl delete pod <failed-pod> -n stellar-insights
   # New pod automatically created by deployment
   ```

3. **Verify health:**
   ```bash
   curl https://api.stellarinsights.io/health
   ```

**RTO:** < 2 minutes

### Regional Failover

1. **Activate secondary region:**
   ```bash
   terraform apply -var="active_region=us-west-2"
   ```

2. **Update DNS:**
   ```bash
   aws route53 change-resource-record-sets \
     --hosted-zone-id Z123456 \
     --change-batch file://failover.json
   ```

3. **Verify traffic routing:**
   ```bash
   dig api.stellarinsights.io
   ```

**RTO:** < 30 minutes

## Incident Response Runbook

### Severity Levels

| Level | Impact | RTO | Response |
|-------|--------|-----|----------|
| P1 | Complete outage | 1 hour | Immediate escalation |
| P2 | Partial outage | 4 hours | Urgent response |
| P3 | Degraded performance | 8 hours | Standard response |
| P4 | Minor issue | 24 hours | Scheduled response |

### P1 Incident Response

**Timeline:**
- **T+0:** Alert triggered
- **T+5:** On-call engineer acknowledges
- **T+10:** Incident commander assigned
- **T+15:** Root cause analysis begins
- **T+30:** Mitigation strategy determined
- **T+60:** System restored or failover activated

**Escalation:**
1. On-call engineer
2. Engineering lead
3. VP Engineering
4. CTO

### P2 Incident Response

**Timeline:**
- **T+0:** Alert triggered
- **T+15:** On-call engineer acknowledges
- **T+30:** Investigation begins
- **T+120:** Resolution or escalation

### Communication

**Internal:**
- Slack: #incidents channel
- Status page: incidents.stellarinsights.io
- Email: incidents@stellarinsights.io

**External:**
- Status page: status.stellarinsights.io
- Email: support@stellarinsights.io
- Twitter: @StellarInsights

## Quarterly Disaster Recovery Testing

### Test Schedule

- **Q1:** Database failover test
- **Q2:** Regional failover test
- **Q3:** Full system recovery test
- **Q4:** Backup restoration test

### Test Procedure

1. **Pre-test:**
   - Notify stakeholders
   - Schedule maintenance window
   - Prepare rollback plan

2. **Execute test:**
   - Follow recovery procedure
   - Document time taken
   - Identify issues

3. **Post-test:**
   - Verify system functionality
   - Update runbook
   - Conduct retrospective

4. **Report:**
   - Document results
   - Update RTO/RPO metrics
   - Share findings with team

## Monitoring and Alerting

### Key Metrics

- **Backup success rate:** Target 99.9%
- **Replication lag:** Target < 1 second
- **Recovery time:** Actual vs. RTO
- **Data loss:** Actual vs. RPO

### Alerts

```yaml
- name: BackupFailure
  condition: backup_success_rate < 0.99
  severity: P1
  
- name: ReplicationLag
  condition: replication_lag_seconds > 60
  severity: P2
  
- name: DatabaseDown
  condition: database_health == down
  severity: P1
```

## Maintenance Windows

**Scheduled:** Sundays 02:00-04:00 UTC

**Activities:**
- Backup verification
- Replication health check
- Security patches
- Performance optimization

## Documentation

- **Runbooks:** `/docs/runbooks/`
- **Procedures:** `/docs/procedures/`
- **Contact list:** `/docs/contacts.md`
- **Change log:** `/CHANGELOG.md`

## Compliance

- **GDPR:** Data retention and deletion procedures
- **SOC 2:** Backup and recovery controls
- **ISO 27001:** Incident response procedures

## Review and Updates

- **Quarterly:** Test procedures
- **Semi-annually:** Update RTO/RPO targets
- **Annually:** Full plan review

**Last Updated:** 2024-04-25  
**Next Review:** 2024-07-25  
**Owner:** VP Engineering
