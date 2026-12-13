//! tartar — shared spammer blacklist, served as a workspace service.
//!
//! Uses mn-core for configuration, structured logging and the database URL so
//! it runs alongside the other services behind the gateway on one public URL.

use std::net::SocketAddr;
use std::sync::Arc;

use axum::routing::{get, post};
use axum::{Extension, Router};
use reqwest::Url;
use teloxide::adaptors::DefaultParseMode;
use teloxide::dptree::{self, deps};
use teloxide::error_handlers::IgnoringErrorHandlerSafe;
use teloxide::prelude::*;
use teloxide::update_listeners::webhooks::{axum_to_router, Options};
use teloxide_core::types::ParseMode::Html;
use tracing::{info, warn};

use crate::bot::{callback_handler, commands, Command};
use crate::routes::{health, redirect_readme, report_user, user_by_id};

mod bot;
mod error;
mod models;
mod routes;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    mn_core::logging::init("tartar");
    let config = mn_core::Config::from_env()?;

    let port: u16 = mn_core::config::parse_or("TARTAR_PORT", 3795);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));

    let bot: DefaultParseMode<Bot> = Bot::new(&config.bot_token).parse_mode(Html);
    let host = mn_core::config::var_or("HOST", "localhost");
    let url = Url::parse(&format!("https://{host}/tartar/webhooks/{}", config.bot_token))?;

    let db_pool = mn_core::db::connect(&config.database_url, 5).await?;
    mn_core::db::apply_script(&db_pool, include_str!("../sql/schema.sql")).await?;

    let (update_listener, _stop, mut app) =
        axum_to_router(bot.clone(), Options::new(addr, url)).await?;

    let handler = dptree::entry()
        .branch(Update::filter_message().filter_command::<Command>().endpoint(commands))
        .branch(Update::filter_callback_query().endpoint(callback_handler));

    let mut built = Dispatcher::builder(bot.clone(), handler)
        .dependencies(deps![db_pool.clone()])
        .build();
    let dispatcher = built.dispatch_with_listener(
        update_listener,
        Arc::new(IgnoringErrorHandlerSafe),
    );

    let routes = Router::new()
        .route("/tartar/health", get(health))
        .route("/tartar", get(redirect_readme))
        .route("/tartar/reports", post(report_user))
        .route("/tartar/users/{user_id}", get(user_by_id))
        .layer(Extension(bot))
        .layer(Extension(db_pool))
        .layer(axum::middleware::from_fn(mn_core::logging::trace_request));
    app = Router::new().merge(app).merge(routes);

    info!(%addr, "listening");
    let listener = tokio::net::TcpListener::bind(addr).await?;
    let server = axum::serve(listener, app).with_graceful_shutdown(mn_core::http::shutdown_signal());
    tokio::select! {
        result = server => { if let Err(error) = result { warn!(%error, "server stopped"); } }
        _ = dispatcher => {}
    }
    Ok(())
}
