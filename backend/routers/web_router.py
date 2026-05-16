"""
Web UI specific endpoints — metrics, collection stats, admin user management.
All routes require JWT session auth (not API key).
"""
import os
import time
import datetime
from typing import List, Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from pydantic import BaseModel
from database import get_db, Operation, User, ApiKey
from auth import get_current_user, get_current_admin, hash_password

CHROMA_HOST = os.getenv("CHROMA_HOST", "localhost")
CHROMA_PORT = os.getenv("CHROMA_PORT", "8000")
CHROMA_V2 = f"http://{CHROMA_HOST}:{CHROMA_PORT}/api/v2/tenants/default_tenant/databases/default_database"

router = APIRouter(prefix="/web", tags=["web"])


# ── Chroma helpers ──────────────────────────────────────────────────────────

async def _chroma_get(path: str):
    async with httpx.AsyncClient() as client:
        r = await client.get(f"{CHROMA_V2}/{path}", timeout=10.0)
        r.raise_for_status()
        return r.json()


async def _get_collection_id(name: str) -> str:
    collections = await _chroma_get("collections")
    for col in collections:
        if col["name"] == name:
            return col["id"]
    raise HTTPException(status_code=404, detail=f"Collection '{name}' not found")


# ── Metrics ─────────────────────────────────────────────────────────────────

class CollectionStat(BaseModel):
    name: str
    id: str
    count: int
    metadata: Optional[dict]
    dimension: Optional[int]
    distance: Optional[str]


class MetricsResponse(BaseModel):
    total_vectors: int
    total_collections: int
    collections: List[CollectionStat]
    ops_last_24h: dict
    avg_query_latency_ms: Optional[float]
    p95_query_latency_ms: Optional[float]


@router.get("/metrics", response_model=MetricsResponse)
async def metrics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    collections_raw = await _chroma_get("collections")

    stats: List[CollectionStat] = []
    total_vectors = 0

    for col in collections_raw:
        try:
            count = await _chroma_get(f"collections/{col['id']}/count")
        except Exception:
            count = 0
        meta = col.get("metadata") or {}
        stats.append(CollectionStat(
            name=col["name"],
            id=col["id"],
            count=count if isinstance(count, int) else 0,
            metadata=meta,
            dimension=meta.get("dimension"),
            distance=meta.get("hnsw:space", "l2"),
        ))
        total_vectors += count if isinstance(count, int) else 0

    since_24h = datetime.datetime.utcnow() - datetime.timedelta(hours=24)
    ops_query = db.query(
        Operation.operation_type,
        func.count(Operation.id).label("count"),
    ).filter(Operation.created_at >= since_24h).group_by(Operation.operation_type).all()

    ops_last_24h = {op: cnt for op, cnt in ops_query}

    query_latencies = db.query(Operation.duration_ms).filter(
        Operation.operation_type == "query",
        Operation.created_at >= since_24h,
    ).all()
    latencies = sorted([r[0] for r in query_latencies])
    avg_lat = sum(latencies) / len(latencies) if latencies else None
    p95_lat = latencies[int(len(latencies) * 0.95)] if latencies else None

    return MetricsResponse(
        total_vectors=total_vectors,
        total_collections=len(stats),
        collections=stats,
        ops_last_24h=ops_last_24h,
        avg_query_latency_ms=avg_lat,
        p95_query_latency_ms=p95_lat,
    )


# ── Operation history ───────────────────────────────────────────────────────

class OperationPoint(BaseModel):
    hour: str
    upsert: int
    query: int
    delete: int
    add: int


@router.get("/ops-history", response_model=List[OperationPoint])
def ops_history(
    hours: int = 24,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    since = datetime.datetime.utcnow() - datetime.timedelta(hours=hours)
    rows = db.query(
        func.strftime("%Y-%m-%dT%H:00:00", Operation.created_at).label("hour"),
        Operation.operation_type,
        func.count(Operation.id).label("cnt"),
    ).filter(Operation.created_at >= since).group_by("hour", Operation.operation_type).all()

    buckets: dict[str, dict] = {}
    for hour, op_type, cnt in rows:
        if hour not in buckets:
            buckets[hour] = {"hour": hour, "upsert": 0, "query": 0, "delete": 0, "add": 0}
        if op_type in buckets[hour]:
            buckets[hour][op_type] = cnt

    return sorted(buckets.values(), key=lambda x: x["hour"])


# ── Collection detail with pagination ──────────────────────────────────────

@router.get("/collections/{collection_name}/items")
async def collection_items(
    collection_name: str,
    offset: int = 0,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
):
    col_id = await _get_collection_id(collection_name)
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"{CHROMA_V2}/collections/{col_id}/get",
            json={"offset": offset, "limit": limit, "include": ["metadatas", "documents", "embeddings"]},
            timeout=15.0,
        )
        r.raise_for_status()
        return r.json()


# ── Query interface ─────────────────────────────────────────────────────────

class QueryRequest(BaseModel):
    query_texts: Optional[List[str]] = None
    query_embeddings: Optional[List[List[float]]] = None
    n_results: int = 10
    where: Optional[dict] = None


@router.post("/collections/{collection_name}/query")
async def web_query(
    collection_name: str,
    body: QueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    col_id = await _get_collection_id(collection_name)
    t0 = time.perf_counter()
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"{CHROMA_V2}/collections/{col_id}/query",
            json=body.model_dump(exclude_none=True),
            timeout=30.0,
        )
        r.raise_for_status()
    duration = (time.perf_counter() - t0) * 1000
    db.add(Operation(
        collection_name=collection_name,
        operation_type="query",
        duration_ms=duration,
    ))
    db.commit()
    return r.json()


# ── Admin: user management ──────────────────────────────────────────────────

class UserInfo(BaseModel):
    id: int
    username: str
    email: Optional[str]
    role: str
    is_admin: bool
    is_approved: bool
    created_at: datetime.datetime

    class Config:
        from_attributes = True


class SetRoleRequest(BaseModel):
    role: str   # 'admin' | 'user'


@router.get("/admin/users", response_model=List[UserInfo])
def list_users(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    return db.query(User).order_by(User.created_at).all()


@router.post("/admin/users/{user_id}/approve")
def approve_user(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_approved = True
    db.commit()
    return {"message": f"User '{user.username}' approved"}


@router.post("/admin/users/{user_id}/reject")
def reject_user(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"message": "User rejected and removed"}


@router.put("/admin/users/{user_id}/role")
def set_user_role(
    user_id: int,
    body: SetRoleRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if body.role not in ("admin", "user"):
        raise HTTPException(status_code=400, detail="role must be 'admin' or 'user'")
    if admin.id == user_id:
        raise HTTPException(status_code=400, detail="Cannot change your own role")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.role = body.role
    user.is_admin = body.role == "admin"
    db.commit()
    return {"message": f"Role updated to '{body.role}'"}


@router.delete("/admin/users/{user_id}")
def delete_user(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if admin.id == user_id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"message": "User deleted"}


# ── ChromaDB create/delete collection via web ───────────────────────────────

class CreateCollectionRequest(BaseModel):
    name: str
    metadata: Optional[dict] = None
    get_or_create: bool = False


@router.post("/collections")
async def web_create_collection(
    body: CreateCollectionRequest,
    current_user: User = Depends(get_current_admin),
):
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"{CHROMA_V2}/collections",
            json=body.model_dump(),
            timeout=10.0,
        )
        r.raise_for_status()
        return r.json()


@router.delete("/collections/{collection_name}")
async def web_delete_collection(
    collection_name: str,
    current_user: User = Depends(get_current_admin),
):
    async with httpx.AsyncClient() as client:
        r = await client.delete(
            f"{CHROMA_V2}/collections/{collection_name}",
            timeout=10.0,
        )
        if r.status_code == 404:
            raise HTTPException(status_code=404, detail="Collection not found")
        r.raise_for_status()
        return {"message": f"Collection '{collection_name}' deleted"}
