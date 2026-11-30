mod dbutil;
mod newsmix;
mod routes;

use std::sync::Arc;

use axum::extract::State;
use axum::http::{Request, StatusCode};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use mn_core::http::{ok, unauthorized};
use mn_core::{auth, db, logging, Config};

#[derive(Clone)]
pub struct AppState {
    pub config: Config,
    pub pool: mn_core::db::Db,
}

/// Tables owned by the site itself; the Newsmix schema has its own file.
const SITE_SCHEMA: &str = r#"
create table if not exists mn_usage (
  uid bigint primary key, used bigint[] not null default '{}', exported bigint[] not null default '{}');
create table if not exists mn_referrals (
  referrer bigint not null, invited bigint not null, converted boolean not null default false,
  primary key (referrer, invited));
create table if not exists mn_events (
  id bigserial primary key, at bigint not null, uid bigint not null default 0,
  role text not null default 'free', kind text not null, target text not null default '',
  detail jsonb not null default '{}'::jsonb);
create index if not exists mn_events_at_idx on mn_events (at desc);
create index if not exists mn_events_kind_idx on mn_events (kind, at desc);
create table if not exists mn_editor_invites (
  code text primary key, telegram_id bigint not null, created_by bigint not null,
  created_at bigint not null, expires_at bigint not null,
  used_at bigint, revoked_at bigint);
alter table mn_editor_invites add column if not exists username text;
create table if not exists mn_favorites (
  user_id text not null, channel_id bigint not null, primary key (user_id, channel_id));
create table if not exists mn_channel_stats (
  username text not null, recorded_at bigint not null,
  subscribers integer, err real, err24 real, primary key (username, recorded_at));
create table if not exists mn_push_subscriptions (
  user_id text not null, endpoint text not null, p256dh text not null, auth text not null,
  plan text not null default 'free', created_at bigint not null, primary key (user_id, endpoint));
create table if not exists mn_gift_codes (
  code text primary key, kind text not null, days integer not null default 1,
  created_at bigint not null, redeemed_by text, redeemed_at bigint);
create table if not exists mn_rewards (
  uid bigint not null, kind text not null, granted_at bigint not null, primary key (uid, kind));
create table if not exists mn_roles (
  subject text primary key, role text not null check (role in ('admin', 'editor')),
  granted_at bigint not null);
"#;

async fn authorize_request(
    State(state): State<AppState>,
    request: Request<axum::body::Body>,
    next: Next,
) -> Response {
    let header = request
        .headers()
        .get(axum::http::header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok());
    if !auth::authorized(header, &state.config.tokens) {
        return unauthorized();
    }
    next.run(request).await
}

fn app(state: Arc<AppState>) -> Router {
    let api = Router::new()
        .route("/health", get(routes::health))
        .route("/usage", get(routes::get_usage).post(routes::post_usage))
        .route("/usage/reset", post(routes::usage_reset))
        .route("/referrals", get(routes::get_referrals))
        .route("/referral/invite", post(routes::referral_invite))
        .route("/referral/convert", post(routes::referral_convert))
        .route("/reward/referral", post(routes::reward_referral))
        .route("/telemetry", get(routes::telemetry))
        .route("/event", post(routes::event))
        .route("/channel-stats", get(routes::channel_stats_get).post(routes::channel_stats_post))
        .route("/role", get(routes::role_get).post(routes::role_post))
        .route("/roles", get(routes::roles))
        .route("/editor-invite", get(routes::editor_invite_get).post(routes::editor_invite_post))
        .route("/editor-invites", get(routes::editor_invites))
        .route("/editor-invite/redeem", post(routes::editor_invite_redeem))
        .route("/editor-invite/revoke", post(routes::editor_invite_revoke))
        .route("/gift", get(routes::gift_get))
        .route("/gift/create", post(routes::gift_create))
        .route("/gift/redeem", post(routes::gift_redeem))
        .route("/push", get(routes::push_get).post(routes::push_post).delete(routes::push_delete))
        .route("/push/all", get(routes::push_all))
        .route("/favorites", get(routes::favorites_get))
        .route("/favorite", post(routes::favorite_post).delete(routes::favorite_delete))
        .route("/newsmix/{*path}", get(newsmix::get).post(newsmix::post).patch(newsmix::patch).delete(newsmix::delete));

    api.layer(middleware::from_fn(mn_core::logging::trace_request))
        .layer(middleware::from_fn_with_state((*state).clone(), authorize_request))
        .with_state(state)
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    logging::init("mn-data-api");
    let config = Config::from_env()?;
    let pool = db::connect(&config.database_url, 8)?;
    db::apply_script(&pool, SITE_SCHEMA).await?;
    db::apply_script(&pool, include_str!("../../../../server/schema_newsmix.sql")).await?;
    tracing::info!(port = config.port, "data API ready");
    let listener = tokio::net::TcpListener::bind(("0.0.0.0", config.port)).await?;
    axum::serve(listener, app(Arc::new(AppState { config, pool }))).await?;
    Ok(())
}
