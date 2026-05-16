import os
import datetime
from sqlalchemy import create_engine, Column, Integer, String, Boolean, DateTime, Float
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./chromadb_ui.db")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="user", nullable=False)   # 'admin' | 'user'
    is_admin = Column(Boolean, default=False)               # kept in sync with role
    is_approved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False)
    name = Column(String, nullable=False)
    key_hash = Column(String, unique=True, nullable=False)
    key_prefix = Column(String, nullable=False)
    role = Column(String, default="user", nullable=False)   # 'admin' | 'user'
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    last_used_at = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)


class Operation(Base):
    __tablename__ = "operations"

    id = Column(Integer, primary_key=True, index=True)
    collection_name = Column(String, index=True)
    operation_type = Column(String)
    duration_ms = Column(Float)
    records_affected = Column(Integer, default=0)
    status = Column(String, default="success")
    created_at = Column(DateTime, default=datetime.datetime.utcnow, index=True)


def init_db():
    Base.metadata.create_all(bind=engine)


def migrate_db():
    """Add columns introduced after initial schema without losing existing data."""
    from sqlalchemy import text
    with engine.connect() as conn:
        user_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
        if "role" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'"))
        if "is_approved" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN is_approved INTEGER NOT NULL DEFAULT 0"))
        if "email" not in user_cols:
            conn.execute(text("ALTER TABLE users ADD COLUMN email TEXT"))
        # Sync: promote existing admins to approved + admin role
        conn.execute(text("UPDATE users SET role='admin', is_approved=1 WHERE is_admin=1"))
        # Approve any non-admin users that existed before the approval flow
        conn.execute(text("UPDATE users SET is_approved=1 WHERE is_admin=0 AND is_approved=0"))

        key_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(api_keys)"))}
        if "role" not in key_cols:
            conn.execute(text("ALTER TABLE api_keys ADD COLUMN role TEXT NOT NULL DEFAULT 'user'"))

        conn.commit()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
