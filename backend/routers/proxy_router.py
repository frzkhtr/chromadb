"""
ChromaDB HTTP API proxy with API-key authentication and operation tracking.
Exposes /api/v2/* compatible with modern chromadb.HttpClient.
User-role keys are read-only: only GET and POST to query/get/search are allowed.
"""
import os
import re
import time
import json
from typing import Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session
from database import get_db, Operation
from auth import validate_api_key, ApiKey

CHROMA_HOST = os.getenv("CHROMA_HOST", "localhost")
CHROMA_PORT = os.getenv("CHROMA_PORT", "8000")
CHROMA_BASE = f"http://{CHROMA_HOST}:{CHROMA_PORT}"

router = APIRouter(tags=["chromadb-proxy"])

_COLLECTION_OP_RE = re.compile(
    r"^/api/v2/tenants/[^/]+/databases/[^/]+/collections/([^/]+)/(\w+)$"
)
_CREATE_COLLECTION_RE = re.compile(
    r"^/api/v2/tenants/[^/]+/databases/[^/]+/collections$"
)
_DELETE_COLLECTION_RE = re.compile(
    r"^/api/v2/tenants/[^/]+/databases/[^/]+/collections/([^/]+)$"
)

_TRACKED_OPS = {"add", "upsert", "query", "delete", "update", "get"}
_READ_ONLY_POST_SUFFIXES = ("/query", "/get", "/search")


def _is_allowed_for_user_key(method: str, full_path: str) -> bool:
    if method in ("GET", "HEAD", "OPTIONS"):
        return True
    if method == "POST":
        return any(full_path.endswith(s) for s in _READ_ONLY_POST_SUFFIXES)
    return False


def _record_op(
    db: Session,
    collection: Optional[str],
    op_type: str,
    duration_ms: float,
    records: int = 0,
    status: str = "success",
):
    db.add(Operation(
        collection_name=collection or "",
        operation_type=op_type,
        duration_ms=duration_ms,
        records_affected=records,
        status=status,
    ))
    db.commit()


@router.api_route(
    "/api/v2/{path:path}",
    methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
)
async def proxy(
    path: str,
    request: Request,
    api_key: ApiKey = Depends(validate_api_key),
    db: Session = Depends(get_db),
):
    full_path = f"/api/v2/{path}"
    method = request.method.upper()

    if api_key.role == "user" and not _is_allowed_for_user_key(method, full_path):
        raise HTTPException(
            status_code=403,
            detail="This API key only has read access. Use an admin key to write data.",
        )

    url = f"{CHROMA_BASE}/api/v2/{path}"
    body = await request.body()
    headers = {
        k: v for k, v in request.headers.items()
        if k.lower() not in ("host", "x-api-key")
    }

    t0 = time.perf_counter()
    async with httpx.AsyncClient() as client:
        resp = await client.request(
            method=request.method,
            url=url,
            content=body,
            headers=headers,
            params=dict(request.query_params),
            timeout=30.0,
        )
    duration_ms = (time.perf_counter() - t0) * 1000

    col_op_match = _COLLECTION_OP_RE.match(full_path)
    if col_op_match and method == "POST":
        collection_id, op = col_op_match.group(1), col_op_match.group(2)
        if op in _TRACKED_OPS:
            records = 0
            if op in ("add", "upsert") and body:
                try:
                    records = len(json.loads(body).get("ids", []))
                except Exception:
                    pass
            _record_op(db, collection_id, op, duration_ms, records)
    elif _CREATE_COLLECTION_RE.match(full_path) and method == "POST":
        _record_op(db, None, "create_collection", duration_ms)
    elif _DELETE_COLLECTION_RE.match(full_path) and method == "DELETE":
        m = _DELETE_COLLECTION_RE.match(full_path)
        _record_op(db, m.group(1), "delete_collection", duration_ms)

    return Response(
        content=resp.content,
        status_code=resp.status_code,
        media_type=resp.headers.get("content-type", "application/json"),
    )
