import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from database import get_db, ApiKey, User
from auth import get_current_admin, generate_api_key

router = APIRouter(prefix="/keys", tags=["api-keys"])


class ApiKeyCreate(BaseModel):
    name: str
    role: str = "user"   # 'admin' | 'user'


class ApiKeyResponse(BaseModel):
    id: int
    name: str
    key_prefix: str
    role: str
    created_at: datetime.datetime
    last_used_at: Optional[datetime.datetime]
    is_active: bool

    class Config:
        from_attributes = True


class ApiKeyCreated(ApiKeyResponse):
    full_key: str


@router.get("", response_model=List[ApiKeyResponse])
def list_keys(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return db.query(ApiKey).filter(ApiKey.is_active == True).all()


@router.post("", response_model=ApiKeyCreated)
def create_key(
    body: ApiKeyCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if body.role not in ("admin", "user"):
        raise HTTPException(status_code=400, detail="role must be 'admin' or 'user'")
    full_key, prefix, key_hash = generate_api_key()
    api_key = ApiKey(
        user_id=admin.id,
        name=body.name,
        key_hash=key_hash,
        key_prefix=prefix,
        role=body.role,
    )
    db.add(api_key)
    db.commit()
    db.refresh(api_key)
    return ApiKeyCreated(
        id=api_key.id,
        name=api_key.name,
        key_prefix=api_key.key_prefix,
        role=api_key.role,
        created_at=api_key.created_at,
        last_used_at=api_key.last_used_at,
        is_active=api_key.is_active,
        full_key=full_key,
    )


@router.delete("/{key_id}")
def delete_key(
    key_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    key = db.query(ApiKey).filter(ApiKey.id == key_id).first()
    if not key:
        raise HTTPException(status_code=404, detail="API key not found")
    key.is_active = False
    db.commit()
    return {"message": "API key revoked"}
