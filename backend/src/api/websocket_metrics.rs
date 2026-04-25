use axum::{extract::State, Json};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use utoipa::ToSchema;

use crate::websocket::WsState;

#[derive(Debug, Serialize, Deserialize, ToSchema)]
pub struct WebSocketMetrics {
    /// Total active WebSocket connections
    pub active_connections: usize,
    /// Maximum allowed concurrent connections
    pub max_connections: usize,
    /// Connection utilization percentage
    pub utilization_percent: f64,
    /// Status message
    pub status: String,
}

/// Get WebSocket connection metrics
///
/// Returns current WebSocket connection statistics including active connections,
/// capacity, and utilization percentage.
#[utoipa::path(
    get,
    path = "/api/websocket/metrics",
    tag = "WebSocket",
    responses(
        (status = 200, description = "WebSocket metrics", body = WebSocketMetrics),
    )
)]
pub async fn get_websocket_metrics(
    State(ws_state): State<Arc<WsState>>,
) -> Json<WebSocketMetrics> {
    let active = ws_state.connection_count();
    let max = 10_000; // MAX_CONCURRENT_CONNECTIONS
    let utilization = (active as f64 / max as f64) * 100.0;

    let status = match utilization {
        u if u >= 90.0 => "critical".to_string(),
        u if u >= 70.0 => "warning".to_string(),
        _ => "healthy".to_string(),
    };

    Json(WebSocketMetrics {
        active_connections: active,
        max_connections: max,
        utilization_percent: utilization,
        status,
    })
}
