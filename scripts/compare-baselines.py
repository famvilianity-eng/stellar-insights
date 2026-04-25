#!/usr/bin/env python3
"""
Compare load test results with baseline to detect performance regressions.
"""

import json
import sys
from pathlib import Path
from typing import Dict, Any

REGRESSION_THRESHOLDS = {
    'p95_latency': 0.10,      # 10% increase
    'p99_latency': 0.15,      # 15% increase
    'error_rate': 0.01,       # 1% increase
    'throughput': -0.05,      # 5% decrease
}

def load_results(filepath: str) -> Dict[str, Any]:
    """Load test results from JSON file."""
    with open(filepath, 'r') as f:
        return json.load(f)

def extract_metrics(results: Dict[str, Any]) -> Dict[str, float]:
    """Extract key metrics from test results."""
    metrics = {}
    
    if 'metrics' in results:
        for metric_name, metric_data in results['metrics'].items():
            if 'values' in metric_data:
                values = metric_data['values']
                if 'p(95)' in values:
                    metrics[f'{metric_name}_p95'] = values['p(95)']
                if 'p(99)' in values:
                    metrics[f'{metric_name}_p99'] = values['p(99)']
                if 'rate' in values:
                    metrics[f'{metric_name}_rate'] = values['rate']
    
    return metrics

def compare_metrics(current: Dict[str, float], baseline: Dict[str, float]) -> Dict[str, Any]:
    """Compare current metrics with baseline."""
    regressions = []
    improvements = []
    
    for metric_name, current_value in current.items():
        if metric_name not in baseline:
            continue
        
        baseline_value = baseline[metric_name]
        if baseline_value == 0:
            continue
        
        percent_change = (current_value - baseline_value) / baseline_value
        
        # Check for regressions
        if 'latency' in metric_name and percent_change > REGRESSION_THRESHOLDS['p95_latency']:
            regressions.append({
                'metric': metric_name,
                'baseline': baseline_value,
                'current': current_value,
                'change_percent': percent_change * 100,
            })
        elif 'error_rate' in metric_name and percent_change > REGRESSION_THRESHOLDS['error_rate']:
            regressions.append({
                'metric': metric_name,
                'baseline': baseline_value,
                'current': current_value,
                'change_percent': percent_change * 100,
            })
        elif 'throughput' in metric_name and percent_change < REGRESSION_THRESHOLDS['throughput']:
            regressions.append({
                'metric': metric_name,
                'baseline': baseline_value,
                'current': current_value,
                'change_percent': percent_change * 100,
            })
        elif percent_change < -0.05:  # 5% improvement
            improvements.append({
                'metric': metric_name,
                'baseline': baseline_value,
                'current': current_value,
                'change_percent': percent_change * 100,
            })
    
    return {
        'regressions': regressions,
        'improvements': improvements,
    }

def print_report(comparison: Dict[str, Any]) -> None:
    """Print comparison report."""
    print("\n" + "="*60)
    print("PERFORMANCE COMPARISON REPORT")
    print("="*60)
    
    if comparison['regressions']:
        print("\n⚠️  REGRESSIONS DETECTED:")
        for regression in comparison['regressions']:
            print(f"\n  {regression['metric']}")
            print(f"    Baseline: {regression['baseline']:.2f}")
            print(f"    Current:  {regression['current']:.2f}")
            print(f"    Change:   {regression['change_percent']:+.1f}%")
    else:
        print("\n✅ No regressions detected")
    
    if comparison['improvements']:
        print("\n🚀 IMPROVEMENTS DETECTED:")
        for improvement in comparison['improvements']:
            print(f"\n  {improvement['metric']}")
            print(f"    Baseline: {improvement['baseline']:.2f}")
            print(f"    Current:  {improvement['current']:.2f}")
            print(f"    Change:   {improvement['change_percent']:+.1f}%")
    
    print("\n" + "="*60)
    
    return len(comparison['regressions']) == 0

def main():
    if len(sys.argv) < 3:
        print("Usage: compare-baselines.py <current-results.json> <baseline.json>")
        sys.exit(1)
    
    current_file = sys.argv[1]
    baseline_file = sys.argv[2]
    
    # Load results
    try:
        current_results = load_results(current_file)
        baseline_results = load_results(baseline_file)
    except FileNotFoundError as e:
        print(f"Error: {e}")
        sys.exit(1)
    
    # Extract metrics
    current_metrics = extract_metrics(current_results)
    baseline_metrics = extract_metrics(baseline_results)
    
    # Compare
    comparison = compare_metrics(current_metrics, baseline_metrics)
    
    # Report
    success = print_report(comparison)
    
    sys.exit(0 if success else 1)

if __name__ == '__main__':
    main()
