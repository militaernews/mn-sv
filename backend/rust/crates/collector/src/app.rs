//! State shared by the listener and the background loops of one collector instance.

use std::collections::HashSet;
use std::sync::Arc;
use std::time::{Duration, Instant};

use mn_core::db::Db;
use tokio::sync::{Mutex, RwLock};

use crate::album::AlbumBuffer;
use crate::config::Settings;
use crate::db::Account;
use crate::logic::error_report;
use crate::tg::Tg;
use crate::viz::Viz;

/// At most one error report per this interval reaches the log group; the rest are only logged.
const REPORT_EVERY: Duration = Duration::from_secs(10);

pub struct App {
    pub settings: Settings,
    pub account: Account,
    pub db: Db,
    pub tg: Arc<Tg>,
    /// Active sources assigned to this account; the listener forwards from these chats only.
    pub sources: RwLock<HashSet<i64>>,
    pub albums: Mutex<AlbumBuffer>,
    /// Backup-channel albums waiting for their remaining parts, for the processor.
    pub backup_albums: Mutex<crate::processor_runtime::BackupAlbums>,
    /// The account's own username, for `/chats@username`.
    pub me_username: RwLock<Option<String>>,
    /// Sends the photos and videos of new posts to viz; `None` when that is off.
    pub viz: Option<Arc<Viz>>,
    last_report: Mutex<Option<Instant>>,
}

impl App {
    pub fn new(settings: Settings, account: Account, db: Db, tg: Arc<Tg>) -> Arc<Self> {
        let viz = Viz::start(settings.viz.clone(), Arc::clone(&tg));
        Arc::new(Self {
            settings,
            account,
            db,
            tg,
            sources: RwLock::new(HashSet::new()),
            albums: Mutex::new(AlbumBuffer::default()),
            backup_albums: Mutex::new(crate::processor_runtime::BackupAlbums::default()),
            me_username: RwLock::new(None),
            viz,
            last_report: Mutex::new(None),
        })
    }

    /// Re-reads the active sources assigned to this account.
    pub async fn refresh_sources(&self) -> anyhow::Result<usize> {
        let ids = crate::db::active_source_ids(&self.db, self.account.api_id).await?;
        let count = ids.len();
        *self.sources.write().await = ids;
        Ok(count)
    }

    /// Logs an error and posts it to the shared log group topic. Never fails.
    pub async fn report(&self, context: &str, error: &anyhow::Error) {
        tracing::error!(account = %self.account.name, context, error = format!("{error:#}"), "collector error");
        {
            let mut last = self.last_report.lock().await;
            if last.is_some_and(|at| at.elapsed() < REPORT_EVERY) {
                return;
            }
            *last = Some(Instant::now());
        }
        let Some(group) = self.tg.peer_ref(self.settings.log_group).await else {
            tracing::warn!("log group not in the account's dialogs, error not posted");
            return;
        };
        let kind = error.root_cause().to_string().split(':').next().unwrap_or("Error").trim().to_string();
        let kind = if kind.len() > 60 { "Error".to_string() } else { kind };
        let text = error_report(&format!("[collector {}] {context}", self.account.name), &kind, &format!("{error:#}"));
        if let Err(e) = self.tg.send_rich(group, &text, Some(self.settings.log_thread)).await {
            tracing::warn!(error = format!("{e:#}"), "posting the error to the log group failed");
        }
    }
}
