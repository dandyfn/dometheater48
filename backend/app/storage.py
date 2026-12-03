"""Penyimpanan file: folder lokal atau Azure Blob Storage (termasuk Azurite).

Container yang dipakai sesuai rancangan: uploads-raw (privat), media (publik), backup (privat).
"""
from pathlib import Path

from .config import settings

CONTAINERS = ("uploads-raw", "media", "backup")


class LocalStorage:
    def __init__(self, root: str):
        self.root = Path(root)
        for c in CONTAINERS:
            (self.root / c).mkdir(parents=True, exist_ok=True)

    def save(self, container: str, path: str, data: bytes, content_type: str = "application/octet-stream") -> None:
        target = self.root / container / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def read(self, container: str, path: str) -> bytes:
        return (self.root / container / path).read_bytes()

    def delete(self, container: str, path: str) -> None:
        p = self.root / container / path
        if p.exists():
            p.unlink()

    def list(self, container: str):
        base = self.root / container
        for p in base.rglob("*"):
            if p.is_file():
                yield str(p.relative_to(base)).replace("\\", "/"), p.stat().st_mtime

    def public_url(self, path: str) -> str:
        return f"{settings.api_url}/files/media/{path}"


class AzureBlobStorage:
    def __init__(self, conn: str):
        from azure.storage.blob import BlobServiceClient, PublicAccess

        self.client = BlobServiceClient.from_connection_string(conn)
        for c in CONTAINERS:
            cc = self.client.get_container_client(c)
            if not cc.exists():
                cc.create_container(public_access=PublicAccess.BLOB if c == "media" else None)

    def save(self, container, path, data, content_type="application/octet-stream"):
        from azure.storage.blob import ContentSettings

        self.client.get_blob_client(container, path).upload_blob(
            data, overwrite=True, content_settings=ContentSettings(content_type=content_type,
                                                                   cache_control="public, max-age=31536000"))

    def read(self, container, path):
        return self.client.get_blob_client(container, path).download_blob().readall()

    def delete(self, container, path):
        try:
            self.client.get_blob_client(container, path).delete_blob()
        except Exception:  # noqa: BLE001 - file sudah tidak ada
            pass

    def list(self, container):
        for b in self.client.get_container_client(container).list_blobs():
            yield b.name, b.last_modified.timestamp()

    def public_url(self, path):
        return f"{self.client.url.rstrip('/')}/media/{path}"


_storage = None


def get_storage():
    global _storage
    if _storage is None:
        if settings.storage_backend == "azure":
            _storage = AzureBlobStorage(settings.storage_connection_string)
        else:
            _storage = LocalStorage(settings.local_storage_dir)
    return _storage


def media_url(media) -> str | None:
    """Alamat publik file hasil olahan, atau None jika belum siap."""
    if media is None or media.status != "siap" or not media.processed_path:
        return None
    return get_storage().public_url(media.processed_path)
