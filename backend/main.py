import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db, migrate_db, get_db, User
from auth import hash_password
from sqlalchemy.orm import Session
from routers import auth_router, keys_router, proxy_router, web_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def _seed_admin():
    db: Session = next(get_db())
    try:
        if db.query(User).count() == 0:
            username = os.getenv("ADMIN_USERNAME", "admin")
            password = os.getenv("ADMIN_PASSWORD", "admin123")
            admin = User(
                username=username,
                password_hash=hash_password(password),
                role="admin",
                is_admin=True,
                is_approved=True,
            )
            db.add(admin)
            db.commit()
            logger.info(f"Created default admin user: {username}")
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    migrate_db()
    _seed_admin()
    yield


app = FastAPI(
    title="ChromaDB UI API",
    description="Auth proxy and web API for ChromaDB Web UI",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(keys_router.router)
app.include_router(web_router.router)
app.include_router(proxy_router.router)


@app.get("/health")
def health():
    return {"status": "ok"}
