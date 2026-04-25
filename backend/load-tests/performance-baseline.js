import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend, Counter, Gauge } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const duration = new Trend('duration');
const throughput = new Counter('throughput');
const activeConnections = new Gauge('active_connections');

export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up to 100 users
    { duration: '5m', target: 100 },   // Stay at 100 users
    { duration: '2m', target: 500 },   // Ramp up to 500 users
    { duration: '5m', target: 500 },   // Stay at 500 users
    { duration: '2m', target: 1000 },  // Ramp up to 1000 users
    { duration: '5m', target: 1000 },  // Stay at 1000 users
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500', 'p(99)<1000'],
    'http_req_failed': ['rate<0.1'],
    'errors': ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const API_KEY = __ENV.API_KEY || 'test-key';

export default function () {
  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
  };

  activeConnections.add(1);

  group('Anchors API', () => {
    // List anchors
    let res = http.get(`${BASE_URL}/api/anchors?page=1&limit=50`, { headers });
    check(res, {
      'list anchors status is 200': (r) => r.status === 200,
      'list anchors response time < 500ms': (r) => r.timings.duration < 500,
    });
    errorRate.add(res.status !== 200);
    duration.add(res.timings.duration);
    throughput.add(1);
    sleep(1);

    // Get single anchor
    res = http.get(`${BASE_URL}/api/anchors/anchor-1`, { headers });
    check(res, {
      'get anchor status is 200': (r) => r.status === 200,
      'get anchor response time < 300ms': (r) => r.timings.duration < 300,
    });
    errorRate.add(res.status !== 200);
    duration.add(res.timings.duration);
    throughput.add(1);
    sleep(1);
  });

  group('Corridors API', () => {
    // List corridors
    let res = http.get(`${BASE_URL}/api/corridors?page=1&limit=50`, { headers });
    check(res, {
      'list corridors status is 200': (r) => r.status === 200,
      'list corridors response time < 500ms': (r) => r.timings.duration < 500,
    });
    errorRate.add(res.status !== 200);
    duration.add(res.timings.duration);
    throughput.add(1);
    sleep(1);

    // Get corridor detail
    res = http.get(`${BASE_URL}/api/corridors/USD/EUR`, { headers });
    check(res, {
      'get corridor status is 200': (r) => r.status === 200,
      'get corridor response time < 500ms': (r) => r.timings.duration < 500,
    });
    errorRate.add(res.status !== 200);
    duration.add(res.timings.duration);
    throughput.add(1);
    sleep(1);
  });

  group('Prices API', () => {
    // Get prices
    let res = http.get(`${BASE_URL}/api/prices`, { headers });
    check(res, {
      'get prices status is 200': (r) => r.status === 200,
      'get prices response time < 300ms': (r) => r.timings.duration < 300,
    });
    errorRate.add(res.status !== 200);
    duration.add(res.timings.duration);
    throughput.add(1);
    sleep(1);
  });

  group('Cost Calculator API', () => {
    // Estimate costs
    const payload = JSON.stringify({
      source_asset: 'USD:GBUQWP3BOUZX34ULNQG23RQ6F4BVWCIYHBT6RIKCEWXC5ZAZMQG5HJ5',
      destination_asset: 'EUR:GBUQWP3BOUZX34ULNQG23RQ6F4BVWCIYHBT6RIKCEWXC5ZAZMQG5HJ5',
      amount: 1000,
    });

    let res = http.post(`${BASE_URL}/api/cost-calculator/estimate`, payload, { headers });
    check(res, {
      'estimate costs status is 200': (r) => r.status === 200,
      'estimate costs response time < 1000ms': (r) => r.timings.duration < 1000,
    });
    errorRate.add(res.status !== 200);
    duration.add(res.timings.duration);
    throughput.add(1);
    sleep(1);
  });

  activeConnections.add(-1);
}

export function handleSummary(data) {
  return {
    'stdout': textSummary(data, { indent: ' ', enableColors: true }),
    'summary.json': JSON.stringify(data),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const colors = options.enableColors || false;

  let summary = '\n=== Load Test Summary ===\n';
  
  if (data.metrics) {
    summary += `\nMetrics:\n`;
    for (const [name, metric] of Object.entries(data.metrics)) {
      if (metric.values) {
        summary += `  ${name}:\n`;
        for (const [key, value] of Object.entries(metric.values)) {
          summary += `    ${key}: ${value}\n`;
        }
      }
    }
  }

  return summary;
}
