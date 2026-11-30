//! Shared pieces for every mn backend service: configuration, structured
//! logging, authentication, database access and host metrics.

pub mod auth;
pub mod config;
pub mod db;
pub mod http;
pub mod logging;
pub mod metrics;

pub use config::Config;
