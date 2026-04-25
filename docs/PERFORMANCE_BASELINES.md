# Performance Baselines and Capacity Planning

## Executive Summary

This document establishes performance baselines and capacity limits for Stellar Insights API. These metrics are used to detect performance regressions, plan infrastructure scaling, and optimize system performance.

## Baseline Metrics

### Response Times (p95/p99)

| Endpoint | p50 | p95 | p99 | Max |
|----------|-----|-----|-----|-----|
| GET /api/anchors | 50ms | 200ms | 500ms | 1s |
| GET /api/anchors/:id | 30ms | 150ms | 300ms | 500ms |
| GET /api/corridors | 100ms | 300ms | 800ms | 2s |
| GET /api/corridors/:id | 80ms | 250ms | 600ms | 1.5s |
| GET /api/prices | 20ms | 100ms | 200ms | 500ms |
| POST /api/cost-calculator/estimate | 200ms | 500ms | 1000ms | 2s |
| POST /api/alerts/rules | 100ms | 300ms | 600ms | 1s |

### Throughput (Requests/Second)

| Scenario | RPS | Concurrent Users | Error Rate |
|----------|-----|------------------|-----------|
| Normal load | 1,000 | 100 | < 0.1% |
| Peak load | 5,000 | 500 | < 1% |
| Stress test | 10,000 | 1,000 | < 5% |
| Spike test | 15,000 | 5,000 | < 10% |

### Resource Utilization

| Resource | Normal | Peak | Critical |
|----------|--------|------|----------|
| CPU | 20-30% | 60-70% | > 85% |
| Memory | 40-50% | 70-80% | > 90% |
| Database connections | 10-20 | 50-80 | > 100 |
| Network bandwidth | 10-20 Mbps | 50-100 Mbps | > 200 Mbps |

## Capacity Limits

### API Server

- **Max concurrent connections:** 10,000
- **Max requests/second:** 15,000
- **Max response time (p99):** 2 seconds
- **Max error rate:** 5%

### Database

- **Max connections:** 100
- **Max query time:** 5 seconds
- **Max transaction time:** 30 seconds
- **Max replication lag:** 1 second

### WebSocket

- **Max concurrent connections:** 10,000
- **Max connections per IP:** 10
- **Max messages per second:** 100
- **Max message size:** 64 KB

## Load Test Scenarios

### Scenario 1: Normal Load (100 concurrent users)

**Duration:** 10 minutes  
**Expected Results:**
- Throughput: 1,000 RPS
- p95 latency: < 300ms
- Error rate: < 0.1%
- CPU: 20-30%
- Memory: 40-50%

**Command:**
```bash
k6 run --vus 100 --duration 10m load-tests/performance-baseline.js
```

### Scenario 2: Peak Load (500 concurrent users)

**Duration:** 10 minutes  
**Expected Results:**
- Throughput: 5,000 RPS
- p95 latency: < 500ms
- Error rate: < 1%
- CPU: 60-70%
- Memory: 70-80%

**Command:**
```bash
k6 run --vus 500 --duration 10m load-tests/performance-baseline.js
```

### Scenario 3: Stress Test (1,000 concurrent users)

**Duration:** 5 minutes  
**Expected Results:**
- Throughput: 10,000 RPS
- p95 latency: < 1000ms
- Error rate: < 5%
- CPU: > 85%
- Memory: > 90%

**Command:**
```bash
k6 run --vus 1000 --duration 5m load-tests/performance-baseline.js
```

### Scenario 4: Spike Test (5,000 concurrent users)

**Duration:** 2 minutes  
**Expected Results:**
- Throughput: 15,000 RPS
- p95 latency: < 2000ms
- Error rate: < 10%
- CPU: Maxed out
- Memory: Maxed out

**Command:**
```bash
k6 run load-tests/spike-test-advanced.js
```

## Running Load Tests

### Prerequisites

```bash
# Install k6
brew install k6  # macOS
# or
apt-get install k6  # Linux

# Set environment variables
export BASE_URL="http://localhost:8080"
export API_KEY="your-api-key"
```

### Execute Tests

```bash
# Run all tests
./backend/load-tests/run-all-tests.sh

# Run specific test
k6 run backend/load-tests/performance-baseline.js

# Run with custom settings
k6 run \
  --vus 100 \
  --duration 10m \
  --out json=results.json \
  backend/load-tests/performance-baseline.js
```

### Analyze Results

```bash
# View summary
k6 run backend/load-tests/performance-baseline.js --summary-export=summary.json

# Compare with baseline
jq '.metrics | keys[]' summary.json
```

## Performance Regression Detection

### Automated Checks

Performance tests run on every commit:

```yaml
# .github/workflows/load-tests.yml
- name: Run performance tests
  run: |
    k6 run backend/load-tests/performance-baseline.js \
      --out json=results.json
    
    # Compare with baseline
    python3 scripts/compare-baselines.py results.json baseline.json
```

### Thresholds

Regression detected if:
- p95 latency increases > 10%
- p99 latency increases > 15%
- Error rate increases > 1%
- Throughput decreases > 5%

### Action Items

If regression detected:
1. Investigate code changes
2. Profile hot paths
3. Optimize database queries
4. Scale infrastructure if needed
5. Update baselines if intentional

## Optimization Recommendations

### Database

- Add indexes on frequently queried columns
- Optimize slow queries (> 1s)
- Implement query caching
- Use connection pooling

### API

- Enable response compression
- Implement HTTP caching headers
- Use CDN for static content
- Optimize JSON serialization

### Infrastructure

- Increase server resources (CPU/RAM)
- Add load balancer
- Implement auto-scaling
- Use database replication

## Monitoring

### Key Metrics

```bash
# Monitor in real-time
watch -n 5 'curl http://localhost:8080/metrics'

# Check database performance
psql -c "SELECT query, calls, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;"

# Check WebSocket connections
curl http://localhost:8080/api/websocket/metrics
```

### Alerts

- p95 latency > 500ms
- Error rate > 1%
- CPU > 80%
- Memory > 85%
- Database connections > 80

## Quarterly Review

**Schedule:** First week of each quarter

**Activities:**
1. Run full load test suite
2. Compare with previous quarter
3. Identify trends
4. Update capacity planning
5. Document findings

**Participants:**
- Engineering lead
- DevOps engineer
- Database administrator
- Product manager

## References

- [k6 Documentation](https://k6.io/docs/)
- [Load Testing Best Practices](https://k6.io/docs/testing-guides/load-testing/)
- [Performance Optimization Guide](../docs/PERFORMANCE_OPTIMIZATION.md)
