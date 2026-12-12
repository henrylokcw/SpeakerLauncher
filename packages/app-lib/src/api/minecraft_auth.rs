//! Authentication flow interface

use anyhow::Context;
use reqwest::StatusCode;

use crate::State;
use crate::analytics::{self, AppEventType, MicrosoftSignInFailureReason};
use crate::state::{
    Credentials, MinecraftAuthenticationError, MinecraftLoginFlow, MinecraftProfile,
};
use crate::util::fetch::INSECURE_REQWEST_CLIENT;

#[tracing::instrument]
pub async fn check_reachable() -> crate::Result<()> {
    let resp = INSECURE_REQWEST_CLIENT
        .get("https://sessionserver.mojang.com/session/minecraft/hasJoined")
        .send()
        .await?;
    if resp.status() == StatusCode::NO_CONTENT {
        return Ok(());
    }
    resp.error_for_status()?;
    Ok(())
}

#[tracing::instrument]
pub async fn begin_login() -> crate::Result<MinecraftLoginFlow> {
    let state = State::get().await?;

    crate::state::login_begin(&state.pool).await
}

#[tracing::instrument]
pub async fn finish_login(
    code: &str,
    flow: MinecraftLoginFlow,
) -> crate::Result<Credentials> {
    let state = State::get().await?;

    let credentials =
        crate::state::login_finish(code, flow, &state.pool).await?;

    if let Err(error) =
        crate::onboarding_checklist::mark_logged_into_minecraft().await
    {
        tracing::warn!(
            "Failed to mark Minecraft login in onboarding checklist: {error}"
        );
    }

    Ok(credentials)
}

#[tracing::instrument]
pub async fn get_default_user() -> crate::Result<Option<uuid::Uuid>> {
    let state = State::get().await?;
    let user = Credentials::get_default_credential(&state.pool).await?;
    Ok(user.map(|user| user.offline_profile.id))
}

#[tracing::instrument]
pub async fn set_default_user(user: uuid::Uuid) -> crate::Result<()> {
    let state = State::get().await?;
    let users = Credentials::get_all(&state.pool).await?;
    let (_, mut user) = users
        .remove(&user)
        .context(format!("tried to get nonexistent user with ID {user}"))?;

    user.active = true;
    user.upsert(&state.pool).await?;

    Ok(())
}

/// Remove a user account from the database
#[tracing::instrument]
pub async fn remove_user(uuid: uuid::Uuid) -> crate::Result<()> {
    let state = State::get().await?;

    let users = Credentials::get_all(&state.pool).await?;

    if let Some((uuid, user)) = users.remove(&uuid) {
        Credentials::remove(uuid, &state.pool).await?;

        analytics::add_event(
            "Generic",
            AppEventType::MicrosoftSignOut {
                num_accounts_left: u32::try_from(users.len())
                    .unwrap_or(u32::MAX),
                was_active_account: user.active,
            },
        );

        if user.active
            && let Some((_, mut user)) = users.into_iter().next()
        {
            user.active = true;
            user.upsert(&state.pool).await?;
        }
    }

    Ok(())
}

/// Get a copy of the list of all user credentials
#[tracing::instrument]
pub async fn users() -> crate::Result<Vec<Credentials>> {
    let state = State::get().await?;
    let users = Credentials::get_all(&state.pool).await?;
    Ok(users.into_iter().map(|x| x.1).collect())
}

/// Classifies why signing in to a Microsoft account failed with `error`.
#[must_use]
pub fn sign_in_failure_reason(
    error: &crate::Error,
) -> MicrosoftSignInFailureReason {
    if crate::error_kinds(error)
        .any(|kind| matches!(kind, crate::ErrorKind::NoMinecraftProfile))
    {
        return MicrosoftSignInFailureReason::NoMinecraftProfile;
    }

    match error
        .chain()
        .find_map(|cause| cause.downcast_ref::<MinecraftAuthenticationError>())
    {
        Some(error) => MicrosoftSignInFailureReason::Auth {
            code: error.error_code(),
            step: error.related_authentication_flow_step().map(Into::into),
        },
        None => MicrosoftSignInFailureReason::Other,
    }
}

/// Create an offline (username-only) Minecraft account.
/// UUID is deterministically derived from the username.
#[tracing::instrument]
pub async fn login_offline(username: &str) -> crate::Result<Credentials> {
    use sha2::{Digest, Sha256};

    let name = username.trim();
    if name.is_empty() || name.len() > 16 {
        anyhow::bail!("Offline username must be 1-16 characters");
    }

    let mut hasher = Sha256::new();
    hasher.update(format!("OfflinePlayer:{name}").as_bytes());
    let hash = hasher.finalize();
    let mut bytes = [0u8; 16];
    bytes.copy_from_slice(&hash[..16]);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    let id = uuid::Uuid::from_bytes(bytes);

    let state = State::get().await?;
    let credentials = Credentials {
        offline_profile: MinecraftProfile {
            id,
            name: name.to_string(),
            skins: vec![],
            capes: vec![],
            fetch_time: None,
        },
        access_token: format!("offline_{id}"),
        refresh_token: String::new(),
        expires: chrono::Utc::now() + chrono::Duration::days(3650),
        active: true,
    };
    credentials.upsert(&state.pool).await?;

    if let Err(error) =
        crate::onboarding_checklist::mark_logged_into_minecraft().await
    {
        tracing::warn!(
            "Failed to mark offline Minecraft login in onboarding checklist: {error}"
        );
    }

    Ok(credentials)
}
