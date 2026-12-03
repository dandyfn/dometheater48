"""Antrean pekerjaan media: langsung (inline) atau lewat Azure Queue Storage."""
import json

from fastapi import BackgroundTasks

from .config import settings
from .media_processing import process_media


def _queue_client():
    from azure.storage.queue import QueueClient

    q = QueueClient.from_connection_string(settings.storage_connection_string, settings.queue_name)
    try:
        q.create_queue()
    except Exception:  # noqa: BLE001 - antrean sudah ada
        pass
    return q


def enqueue_media(media_id: str, background: BackgroundTasks | None = None) -> None:
    if settings.queue_backend == "azure":
        _queue_client().send_message(json.dumps({"media_id": str(media_id)}))
    elif background is not None:
        background.add_task(process_media, str(media_id))
    else:
        process_media(str(media_id))


def drain_queue(max_messages: int = 16) -> int:
    """Dipakai worker: ambil pesan dari antrean lalu proses. Mengembalikan jumlah yang diproses."""
    q = _queue_client()
    n = 0
    for msg in q.receive_messages(messages_per_page=max_messages, visibility_timeout=120):
        try:
            process_media(json.loads(msg.content)["media_id"])
        finally:
            q.delete_message(msg)
        n += 1
        if n >= max_messages:
            break
    return n
