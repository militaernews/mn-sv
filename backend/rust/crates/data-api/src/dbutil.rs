//! Conversion helpers between PostgreSQL rows and JSON request/response values.

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde_json::{Map, Value};
use tokio_postgres::types::ToSql;
use tokio_postgres::Row;

use crate::AppState;

pub type Rows = Vec<Row>;

pub fn row_to_json(row: &Row) -> Value {
    let mut map = Map::new();
    for (index, column) in row.columns().iter().enumerate() {
        let name = column.name().to_string();
        let value = match column.type_().name() {
            "bool" => row.get::<_, Option<bool>>(index).map(Value::Bool),
            "int2" => row.get::<_, Option<i16>>(index).map(|v| Value::from(v)),
            "int4" => row.get::<_, Option<i32>>(index).map(|v| Value::from(v)),
            "int8" => row.get::<_, Option<i64>>(index).map(|v| Value::from(v)),
            "float4" => row.get::<_, Option<f32>>(index).map(|v| Value::from(v as f64)),
            "float8" => row.get::<_, Option<f64>>(index).map(Value::from),
            "numeric" => row.get::<_, Option<f64>>(index).map(Value::from),
            "json" | "jsonb" => row.get::<_, Option<Value>>(index),
            "timestamp" => row.get::<_, Option<chrono::NaiveDateTime>>(index)
                .map(|v| Value::String(v.to_string())),
            "timestamptz" => row.get::<_, Option<chrono::DateTime<chrono::Utc>>>(index)
                .map(|v| Value::String(v.to_rfc3339())),
            "date" => row.get::<_, Option<chrono::NaiveDate>>(index)
                .map(|v| Value::String(v.to_string())),
            "_int8" => row.get::<_, Option<Vec<i64>>>(index)
                .map(|v| Value::Array(v.into_iter().map(Value::from).collect())),
            _ => row.get::<_, Option<String>>(index).map(Value::String),
        };
        map.insert(name, value.unwrap_or(Value::Null));
    }
    Value::Object(map)
}

pub fn rows_to_json(rows: &Rows) -> Value {
    Value::Array(rows.iter().map(row_to_json).collect())
}

pub fn param(value: Value) -> Box<dyn ToSql + Sync + Send> {
    match value {
        Value::Null => Box::new(Option::<String>::None),
        Value::Bool(v) => Box::new(v),
        Value::Number(n) => n.as_i64().map(|v| Box::new(v) as Box<dyn ToSql + Sync + Send>)
            .unwrap_or_else(|| Box::new(n.as_f64().unwrap_or(0.0))),
        Value::String(v) => Box::new(v),
        other => Box::new(other.to_string()),
    }
}

pub fn params(values: Vec<Value>) -> Vec<Box<dyn ToSql + Sync + Send>> {
    values.into_iter().map(param).collect()
}

pub fn refs(params: &[Box<dyn ToSql + Sync + Send>]) -> Vec<&(dyn ToSql + Sync)> {
    params.iter().map(|value| value.as_ref() as &(dyn ToSql + Sync)).collect()
}

pub fn query_params(query: &axum::http::Uri) -> std::collections::HashMap<String, String> {
    let mut out = std::collections::HashMap::new();
    if let Some(raw) = query.query() {
        for pair in raw.split('&') {
            if let Some((key, value)) = pair.split_once('=') {
                out.insert(key.to_string(), value.to_string());
            }
        }
    }
    out
}

pub fn err(status: StatusCode, message: &str) -> Response {
    (status, axum::Json(serde_json::json!({ "error": message }))).into_response()
}

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("database: {0}")]
    Pool(#[from] deadpool_postgres::PoolError),
    #[error("database: {0}")]
    Db(#[from] tokio_postgres::Error),
    #[error("{0}")]
    Bad(#[from] anyhow::Error),
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        mn_core::http::internal(&self)
    }
}

pub type ApiResult<T> = std::result::Result<T, ApiError>;
