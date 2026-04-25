# Incident Response Runbook

## Quick Reference

| Scenario | RTO | Action |
|----------|-----|--------|
| Database down | 1 hour | Failover to standby |
| API down | 30 min | Restart pods |
| Data corruption | 4 hours | Restore from backup |
| DDoS attack | 15 min | Enable WAF rules |
| Memory leak | 1 hour | Restart service |

## P1: Complete Outage

### Detection
- Monitoring alert: "API unavailable"
- Customer reports: "Service down"
- Status page: Red

### Immediate Actions (T+0 to T+5)

1. **Acknowledge incident:**
   ```bash
   # Post to #incidents Slack channel
   @channel P1 INCIDENT: API service unavailable
   ```

2. **Assess scope:**
   ```bash
   curl -I https://api.stellarinsights.io/health
   kubectl get pods -n stellar-insights
   kubectl get nodes
   ```

3. **Notify stakeholders:**
   - Update status page: "Investigating"
   - Email: support@stellarinsights.io
   - Slack: #incidents

### Investigation (T+5 to T+30)

1. **Check application logs:**
   ```bash
   kubectl logs -n stellar-insights -l app=backend --tail=100
   kubectl logs -n stellar-insights -l app=frontend --tail=100
   ```

2. **Check database:**
   ```bash
   psql -c "SELECT version();"
   psql -c "SELECT count(*) FROM pg_stat_activity;"
   ```

3. **Check infrastructure:**
   ```bash
   kubectl top nodes
   kubectl top pods -n stellar-insights
   aws ec2 describe-instances --query 'Reservations[].Instances[].[InstanceId,State.Name]'
   ```

### Mitigation (T+30 to T+60)

**If API pods are down:**
```bash
kubectl rollout restart deployment/backend -n stellar-insights
kubectl rollout status deployment/backend -n stellar-insights
```

**If database is down:**
```bash
# Check replication status
psql -c "SELECT * FROM pg_stat_replication;"

# Failover to standby
patronictl failover --cluster stellar-insights --master
```

**If infrastructure is down:**
```bash
# Activate secondary region
terraform apply -var="active_region=us-west-2"
```

### Verification (T+60+)

```bash
# Health check
curl https://api.stellarinsights.io/health

# Smoke tests
curl https://api.stellarinsights.io/api/anchors?limit=1
curl https://api.stellarinsights.io/api/corridors?limit=1

# Monitor metrics
kubectl top pods -n stellar-insights
```

### Communication

- Update status page: "Resolved"
- Post incident summary to #incidents
- Send email to support@stellarinsights.io

---

## P2: Partial Outage

### Detection
- Monitoring alert: "High error rate"
- Metrics: Error rate > 5%
- Customer reports: "Some requests failing"

### Actions

1. **Identify affected service:**
   ```bash
   kubectl logs -n stellar-insights -l app=backend | grep ERROR | head -20
   ```

2. **Check resource usage:**
   ```bash
   kubectl top pods -n stellar-insights
   ```

3. **Restart affected service:**
   ```bash
   kubectl rollout restart deployment/backend -n stellar-insights
   ```

4. **Monitor recovery:**
   ```bash
   watch kubectl get pods -n stellar-insights
   ```

---

## P3: Degraded Performance

### Detection
- Monitoring alert: "High latency"
- Metrics: p99 latency > 5s
- Customer reports: "Slow responses"

### Actions

1. **Identify bottleneck:**
   ```bash
   # Check database query performance
   psql -c "SELECT query, calls, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;"
   
   # Check cache hit rate
   curl https://api.stellarinsights.io/api/cache/stats
   ```

2. **Optimize:**
   ```bash
   # Clear cache
   curl -X POST https://api.stellarinsights.io/api/cache/reset
   
   # Scale up if needed
   kubectl scale deployment backend --replicas=5 -n stellar-insights
   ```

3. **Monitor:**
   ```bash
   watch -n 5 'curl https://api.stellarinsights.io/health'
   ```

---

## Database Corruption

### Detection
- Monitoring alert: "Data integrity check failed"
- Application error: "Constraint violation"
- Query returns unexpected results

### Actions

1. **Stop writes:**
   ```bash
   kubectl scale deployment backend --replicas=0 -n stellar-insights
   ```

2. **Backup current state:**
   ```bash
   ./scripts/backup/backup.sh full
   ```

3. **Restore from backup:**
   ```bash
   ./scripts/restore-backup.sh latest
   ```

4. **Verify integrity:**
   ```bash
   psql stellar_insights_restore -c "SELECT COUNT(*) FROM anchors;"
   ```

5. **Switch to restored database:**
   ```bash
   # Update DATABASE_URL
   kubectl set env deployment/backend DATABASE_URL="postgresql://..." -n stellar-insights
   kubectl rollout restart deployment/backend -n stellar-insights
   ```

---

## DDoS Attack

### Detection
- Monitoring alert: "Abnormal traffic spike"
- Metrics: Requests/sec > 10x normal
- AWS Shield alert

### Actions

1. **Enable WAF rules:**
   ```bash
   aws wafv2 update-web-acl \
     --name stellar-insights-waf \
     --scope REGIONAL \
     --rules file://waf-rules-ddos.json
   ```

2. **Rate limit:**
   ```bash
   # Update rate limiter config
   kubectl set env deployment/backend RATE_LIMIT_REQUESTS_PER_MINUTE=100 -n stellar-insights
   ```

3. **Monitor:**
   ```bash
   watch -n 5 'aws cloudwatch get-metric-statistics \
     --namespace AWS/ApplicationELB \
     --metric-name RequestCount \
     --start-time $(date -u -d "5 minutes ago" +%Y-%m-%dT%H:%M:%S) \
     --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
     --period 60 \
     --statistics Sum'
   ```

---

## Memory Leak

### Detection
- Monitoring alert: "Memory usage > 90%"
- Metrics: Memory increasing over time
- Pod OOMKilled

### Actions

1. **Identify leaking service:**
   ```bash
   kubectl top pods -n stellar-insights --sort-by=memory
   ```

2. **Restart service:**
   ```bash
   kubectl delete pod <pod-name> -n stellar-insights
   ```

3. **Monitor memory:**
   ```bash
   watch -n 5 'kubectl top pods -n stellar-insights'
   ```

4. **Investigate root cause:**
   ```bash
   # Check logs for patterns
   kubectl logs <pod-name> -n stellar-insights | grep -i memory
   
   # Profile memory usage
   # (requires profiling tools in container)
   ```

---

## Escalation

### Level 1: On-Call Engineer
- Acknowledges within 5 minutes
- Begins investigation
- Posts updates to #incidents

### Level 2: Engineering Lead
- Escalated if not resolved in 15 minutes
- Provides guidance
- Coordinates resources

### Level 3: VP Engineering
- Escalated if not resolved in 30 minutes
- Activates incident commander
- Coordinates with other teams

### Level 4: CTO
- Escalated if not resolved in 60 minutes
- Executive decision making
- Customer communication

---

## Post-Incident

1. **Document incident:**
   - What happened
   - Root cause
   - Timeline
   - Resolution

2. **Conduct retrospective:**
   - What went well
   - What could be improved
   - Action items

3. **Update runbook:**
   - Add new scenarios
   - Update procedures
   - Share learnings

4. **Implement fixes:**
   - Code changes
   - Infrastructure improvements
   - Monitoring enhancements

---

## Contacts

- **On-Call:** See PagerDuty
- **Engineering Lead:** See Slack #engineering
- **VP Engineering:** See Slack #leadership
- **Support:** support@stellarinsights.io
- **Status Page:** status.stellarinsights.io
