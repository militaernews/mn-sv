//! Conversion helpers between PostgreSQL rows and JSON request/response values.

use axum::response::{IntoResponse, Response};
use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use serde_json::{Map, Value};
use sqlx::postgres::{PgArguments, PgRow};
use sqlx::query::Query;
use sqlx::{AssertSqlSafe, Column, Postgres, Row, TypeInfo};

use crate::AppState;

pub type Rows = Vec<PgRow>;
pub type PgQuery = Query<'static, Postgres, PgArguments>;

/// A bind parameter. sqlx sends each parameter with its declared type, so
/// values are converted to the Rust type matching the target column first.
#[derive(Debug, Clone)]
pub enum Param {
    Null,
    /// NULL for an integer, bigint, timestamptz or boolean column (a text NULL is not assignable).
    NullI32,
    NullI64,
    NullTimestamptz,
    NullBool,
    Bool(bool),
    I32(i32),
    I64(i64),
    F32(f32),
    F64(f64),
    Text(String),
    /// A `text[]`, e.g. for `= any($1)`. A JSON array passed through [`param`]
    /// binds as its JSON text instead, which Postgres rejects there.
    TextArray(Vec<String>),
    Timestamptz(DateTime<Utc>),
}

impl Param {
    fn bind(self, query: PgQuery) -> PgQuery {
        match self {
            Param::Null => query.bind(Option::<String>::None),
            Param::NullI32 => query.bind(Option::<i32>::None),
            Param::NullI64 => query.bind(Option::<i64>::None),
            Param::NullTimestamptz => query.bind(Option::<DateTime<Utc>>::None),
            Param::NullBool => query.bind(Option::<bool>::None),
            Param::Bool(v) => query.bind(v),
            Param::I32(v) => query.bind(v),
            Param::I64(v) => query.bind(v),
            Param::F32(v) => query.bind(v),
            Param::F64(v) => query.bind(v),
            Param::Text(v) => query.bind(v),
            Param::TextArray(v) => query.bind(v),
            Param::Timestamptz(v) => query.bind(v),
        }
    }
}

/// Untyped conversion: integers bind as bigint, other numbers as double,
/// strings as text, arrays/objects as their JSON text (cast with `::jsonb`).
pub fn param(value: Value) -> Param {
    match value {
        Value::Null => Param::Null,
        Value::Bool(v) => Param::Bool(v),
        Value::Number(n) => n.as_i64().map(Param::I64).unwrap_or_else(|| Param::F64(n.as_f64().unwrap_or(0.0))),
        Value::String(v) => Param::Text(v),
        other => Param::Text(other.to_string()),
    }
}

/// Build a query from SQL assembled by this service (fixed text plus
/// whitelisted identifiers) and bind its parameters in order.
pub fn query(sql: &str, params: Vec<Param>) -> PgQuery {
    params.into_iter().fold(sqlx::query(AssertSqlSafe(sql.to_owned())), |query, value| value.bind(query))
}

pub async fn all(state: &AppState, sql: &str, params: Vec<Value>) -> ApiResult<Rows> {
    Ok(query(sql, params.into_iter().map(param).collect()).fetch_all(&state.pool).await?)
}

pub async fn execute(state: &AppState, sql: &str, params: Vec<Value>) -> ApiResult<u64> {
    let result = query(sql, params.into_iter().map(param).collect()).execute(&state.pool).await?;
    Ok(result.rows_affected())
}

/// Decode one column, treating NULL and undecodable values (e.g. `numeric`,
/// which needs a decimal crate) as JSON null instead of failing the request.
fn column<T, F>(row: &PgRow, index: usize, to_json: F) -> Value
where
    T: for<'r> sqlx::Decode<'r, Postgres> + sqlx::Type<Postgres>,
    F: FnOnce(T) -> Value,
{
    match row.try_get::<Option<T>, _>(index) {
        Ok(Some(value)) => to_json(value),
        _ => Value::Null,
    }
}

pub fn row_to_json(row: &PgRow) -> Value {
    let mut map = Map::new();
    for (index, col) in row.columns().iter().enumerate() {
        let value = match col.type_info().name() {
            "BOOL" => column::<bool, _>(row, index, Value::Bool),
            "INT2" => column::<i16, _>(row, index, Value::from),
            "INT4" => column::<i32, _>(row, index, Value::from),
            "INT8" => column::<i64, _>(row, index, Value::from),
            "FLOAT4" => column::<f32, _>(row, index, |v| Value::from(v as f64)),
            "FLOAT8" => column::<f64, _>(row, index, Value::from),
            "JSON" | "JSONB" => column::<Value, _>(row, index, |v| v),
            "TIMESTAMP" => column::<NaiveDateTime, _>(row, index, |v| Value::String(v.to_string())),
            "TIMESTAMPTZ" => column::<DateTime<Utc>, _>(row, index, |v| Value::String(v.to_rfc3339())),
            "DATE" => column::<NaiveDate, _>(row, index, |v| Value::String(v.to_string())),
            "INT8[]" => column::<Vec<i64>, _>(row, index, |v| Value::Array(v.into_iter().map(Value::from).collect())),
            _ => column::<String, _>(row, index, Value::String),
        };
        map.insert(col.name().to_string(), value);
    }
    Value::Object(map)
}

pub fn rows_to_json(rows: &Rows) -> Value {
    Value::Array(rows.iter().map(row_to_json).collect())
}

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("database: {0}")]
    Db(#[from] sqlx::Error),
    #[error("{0}")]
    Bad(#[from] anyhow::Error),
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        mn_core::http::internal(&self)
    }
}

pub type ApiResult<T> = std::result::Result<T, ApiError>;
