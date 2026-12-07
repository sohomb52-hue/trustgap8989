use crate::errors::{AppError, AppResult};
use crate::utils::sha256_hex;
use std::path::{Path, PathBuf};
use tokio::fs;

pub struct EvidenceStorage {
    base_dir: PathBuf,
}

impl EvidenceStorage {
    pub async fn init(dir: &str) -> AppResult<Self> {
        let path = PathBuf::from(dir);
        fs::create_dir_all(&path)
            .await
            .map_err(|e| AppError::Internal(format!("Failed to create storage directory: {e}")))?;
        let canonical = fs::canonicalize(&path)
            .await
            .map_err(|e| AppError::Internal(format!("Failed to canonicalize storage dir: {e}")))?;
        Ok(Self {
            base_dir: canonical,
        })
    }

    pub async fn store_bytes(&self, bytes: &[u8]) -> AppResult<(String, String)> {
        let sha256 = sha256_hex(bytes);
        let key = format!("{}/{sha256}", &sha256[0..2]);
        let target = self.resolve_confined_path(&key)?;
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .await
                .map_err(|e| AppError::Internal(format!("Storage subdir failed: {e}")))?;
        }
        if !target.exists() {
            fs::write(&target, bytes)
                .await
                .map_err(|e| AppError::Internal(format!("Failed to write evidence blob: {e}")))?;
        }
        Ok((key, sha256))
    }

    pub async fn delete_key(&self, key: &str) -> AppResult<()> {
        let target = self.resolve_confined_path(key)?;
        if target.exists() {
            fs::remove_file(&target)
                .await
                .map_err(|e| AppError::Internal(format!("Failed to delete evidence blob: {e}")))?;
        }
        Ok(())
    }

    fn resolve_confined_path(&self, key: &str) -> AppResult<PathBuf> {
        if key.contains("..") || key.starts_with('/') || key.starts_with('\\') {
            return Err(AppError::Forbidden("Invalid storage key".to_string()));
        }
        let candidate = self.base_dir.join(Path::new(key));
        if !candidate.starts_with(&self.base_dir) {
            return Err(AppError::Forbidden("Storage path traversal blocked".to_string()));
        }
        Ok(candidate)
    }
}
