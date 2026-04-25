import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const duration = new Trend('duration');

export const options = {
  stages: [
    { duration: '1m', target: 100 },    // Normal load
    { duration: '30s', target: 5000 },  // Spike to 5000 users
    { duration: '1m', target: 5000 },   // Maintain spike
    { duration: '30s', target: 100 },   // Drop back to normal
    { duration: '1m', target: 0 },      // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<1000', 'p(99)<2000'],
    'http_req_failed': ['rate<0.2'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const API_KEY = __ENV.API_KEY || 'test-key';

export default function () {
  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
  };

  const res = http.get(`${BASE_URL}/api/anchors?limit=10`, { headers });
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 2000ms': (r) => r.timings.duration < 2000,
  });
  
  errorRate.add(res.status !== 200);
  duration.add(res.timings.duration);
  
  sleep(1);
}
