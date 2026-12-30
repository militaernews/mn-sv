mod ai;
pub(crate) mod analysis;
mod bias;
mod collectors;
mod dbutil;
mod engagement;
mod fwd;
mod insights;
mod newsmix;
mod respcache;
mod routes;
mod settings;
mod stories;
mod telemetry;
mod users;
mod wordcloud;

use std::sync::Arc;

use axum::extract::State;
use axum::http::Request;
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{delete, get, post};
use axum::Router;
use mn_core::http::unauthorized;
use mn_core::{auth, db, logging, Config};
use tower_http::compression::CompressionLayer;

pub struct AppState {
    pub config: Config,
    pub pool: db::Db,
    /// The free-LLM client, shared by the analysis job and word translation
    /// so both count against the same daily allowance.
    pub llm: Option<Arc<analysis::llm::OpenRouter>>,
    /// The viz vector store (Qdrant), when this deployment knows where it is.
    pub qdrant: Option<String>,
}

/// Tables owned by the site itself; the Newsmix schema has its own file.
const SITE_SCHEMA: &str = include_str!("../../../sql/site.sql");
const NEWSMIX_SCHEMA: &str = include_str!("../../../sql/newsmix.sql");

async fn authorize_request(
    State(state): State<Arc<AppState>>,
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
        .route("/pass", get(routes::pass_get).post(routes::pass_post))
        .route("/payments", get(routes::payments))
        .route("/editor-invite", get(routes::editor_invite_get).post(routes::editor_invite_post))
        .route("/editor-invites", get(routes::editor_invites))
        .route("/editor-invite/redeem", post(routes::editor_invite_redeem))
        .route("/editor-invite/revoke", post(routes::editor_invite_revoke))
        .route("/gift", get(routes::gift_get))
        .route("/gift/create", post(routes::gift_create))
        .route("/gift/update", post(routes::gift_update))
        .route("/gift/redeem", post(routes::gift_redeem))
        .route("/gifts", get(routes::gift_list))
        .route("/admin/gift", get(routes::gift_detail))
        .route("/user/profile", post(routes::user_profile))
        .route("/account/delete", post(routes::account_delete))
        .route("/ai-keys", get(ai::keys_get).post(ai::key_post).delete(ai::key_delete))
        .route("/ai-key", get(ai::key_get))
        .route("/ai-key/used", post(ai::key_used))
        .route("/push", get(routes::push_get).post(routes::push_post).delete(routes::push_delete))
        .route("/push/all", get(routes::push_all))
        .route("/push/plan", post(routes::push_plan))
        .route("/favorites", get(routes::favorites_get))
        .route("/favorite", post(routes::favorite_post).delete(routes::favorite_delete))
        .route("/setting", get(settings::get).post(settings::post))
        .route("/admin/users", get(users::list))
        .route("/admin/user", get(users::detail))
        .route("/admin/collectors", get(collectors::overview))
        .route("/admin/collectors/sources", get(collectors::sources))
        .route("/admin/collectors/assign", post(collectors::assign))
        .route("/newsmix/{*path}", get(newsmix::get).post(newsmix::post).patch(newsmix::patch).delete(newsmix::delete))
        .route("/fwd/links", get(fwd::list).post(fwd::create))
        .route("/fwd/links/{id}", delete(fwd::delete))
        .route("/fwd/stats", get(fwd::stats));

    // Short links are public; management and stats stay behind the bearer allowlist.
    let api = api.layer(middleware::from_fn_with_state(state.clone(), authorize_request));
    Router::new()
        .route("/s/{id}", get(fwd::redirect))
        .route("/s/{id}/{title}", get(fwd::redirect))
        .route("/livez", get(routes::livez))
        .merge(api)
        // Every response here is JSON, so the default predicate compresses all of
        // them; the gateway forwards the encoding untouched.
        .layer(CompressionLayer::new())
        .with_state(state)
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    logging::init("mn-data-api");
    let config = Config::from_env()?;
    let pool = db::connect(&config.database_url, 8).await?;
    db::apply_script(&pool, SITE_SCHEMA).await?;
    db::apply_script(&pool, NEWSMIX_SCHEMA).await?;
    let port = config.port;
    let llm = analysis::llm::OpenRouter::from_env().map(Arc::new);
    // Optional: without it the collection stats simply stay empty.
    let qdrant = std::env::var("QDRANT_URL").ok().filter(|value| !value.trim().is_empty());
    let state = Arc::new(AppState { config, pool, llm, qdrant });
    insights::spawn_refresh(state.clone());
    newsmix::spawn_warm(state.clone());
    analysis::spawn(state.clone());
    mn_core::http::serve(app(state), port).await
}
