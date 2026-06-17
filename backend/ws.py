"""Gestor de conexiones WebSocket por documento.

Permite empujar el estado del pipeline en vivo a los clientes suscritos a un
documento concreto (/ws/documents/{id}).
"""
from __future__ import annotations

import asyncio
from collections import defaultdict

from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: dict[int, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect(self, document_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections[document_id].add(websocket)

    async def disconnect(self, document_id: int, websocket: WebSocket) -> None:
        async with self._lock:
            self._connections[document_id].discard(websocket)
            if not self._connections[document_id]:
                self._connections.pop(document_id, None)

    async def broadcast(self, document_id: int, payload: dict) -> None:
        """Envia un mensaje a todos los clientes suscritos al documento."""
        async with self._lock:
            targets = list(self._connections.get(document_id, set()))

        dead: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)

        if dead:
            async with self._lock:
                for ws in dead:
                    self._connections[document_id].discard(ws)


manager = ConnectionManager()
