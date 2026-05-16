# ChromaDB UI

A self-hosted web interface for [ChromaDB](https://www.trychroma.com/) — think Pinecone's dashboard but for your own vector database. Includes user management with approval flow, role-based access control, API key management, collection browsing, and real-time metrics.

---

## Features

### Dashboard
- Total vector count across all collections
- Number of active collections
- Operation counters (upsert, query, add, delete) for the last 24 hours
- Average and p95 query latency
- Live area chart of operation history over time

### Collections
- View all collections in a card grid
- Create collections with a custom name and distance metric (L2, Cosine, Inner Product)
- Delete collections (admin only)
- Click into any collection to browse its data

### Collection Detail
- Paginated item browser showing ID, document text, and metadata
- Built-in query interface — enter any text to find the top-N most similar vectors

### User Management
- Self-service signup with username, email, and password
- New accounts are **pending** until an admin approves them
- Admins can approve or reject signup requests
- Two roles: `admin` (full access) and `user` (read-only view)
- Admins can change any user's role or delete accounts

### API Keys
- Only admins can create and revoke API keys (`cc-…` format, shown once)
- Two API key roles:
  - **Read-only** (`user`): query and retrieve only — cannot write, upsert, or create/delete collections
  - **Full access** (`admin`): complete ChromaDB API access
- View all active keys with creation date, last-used timestamp, and role badge

### Connect Page
- Copy-paste Python and LangChain code snippets
- cURL examples for the HTTP API
- Endpoint reference table

---

## Architecture

```
Browser
  └── Frontend (Nginx) :9192
        ├── Serves React SPA
        └── Proxies /auth /keys /web /api → Backend :9193

Backend (FastAPI) :9193
  ├── JWT session auth      → Web UI routes (/web/*)
  ├── API key auth          → ChromaDB proxy (/api/v2/*)
  ├── Role-based access     → Admin vs read-only enforcement
  ├── Tracks operation metrics in SQLite
  └── Connects to ChromaDB internally

ChromaDB :9191
  └── Persistent vector storage
```

The backend proxies the full ChromaDB v2 HTTP API at `/api/v2/*`, so the standard Python `chromadb` library works without any custom client — just point it at port 9193 with your API key.

---

## Quick Start

### Option A — Pre-built images (recommended)

```bash
# Download compose.yml from this repo, then:
docker compose -f compose.yml up -d
```

### Option B — Build from source

```bash
git clone <repo-url>
cd cromadb
docker compose up -d --build
```

---

## Default Credentials

| Field    | Value      |
|----------|------------|
| Username | `admin`    |
| Password | `admin123` |

**Change the password after first login**, or set `ADMIN_PASSWORD` in your `.env` before first run.

---

## User Roles

| Role    | Dashboard | Collections | Create/Delete Collections | API Keys | User Management |
|---------|-----------|-------------|--------------------------|----------|-----------------|
| `admin` | View      | View        | Yes                      | Yes      | Yes             |
| `user`  | View      | View        | No                       | No       | No              |

New users sign up at `/signup` and cannot log in until an admin approves them at `/admin/users`.

## API Key Roles

| Role    | Query / Retrieve | Add / Upsert / Update | Create / Delete Collections |
|---------|------------------|-----------------------|-----------------------------|
| `admin` | Yes              | Yes                   | Yes                         |
| `user`  | Yes              | No                    | No                          |

---

## Configuration

| Variable         | Default                                | Description                    |
|------------------|----------------------------------------|--------------------------------|
| `JWT_SECRET`     | `supersecretkey_change_in_production`  | Secret for signing JWT tokens  |
| `ADMIN_USERNAME` | `admin`                                | Username for the default admin |
| `ADMIN_PASSWORD` | `admin123`                             | Password for the default admin |

---

## Ports

| Service     | Host Port | Notes                                          |
|-------------|-----------|------------------------------------------------|
| Web UI      | `9192`    | Open this in your browser                      |
| Backend API | `9193`    | ChromaDB proxy + auth API                      |
| ChromaDB    | `9191`    | Raw ChromaDB (no auth) — restrict in production |

---

## Connecting from Python

**1. Install ChromaDB**

```bash
pip install --upgrade chromadb
```

**2. Create an API key** on the [API Keys](http://localhost:9192/api-keys) page (admin only).

**3. Connect**

```python
import chromadb

client = chromadb.HttpClient(
    host="localhost",       # your server's hostname or IP
    port=9193,
    headers={"X-Api-Key": "cc-your-api-key-here"},
)

# Create a collection with cosine similarity
collection = client.get_or_create_collection(
    name="my_docs",
    metadata={"hnsw:space": "cosine"},  # or "l2" (default) / "ip"
)

# Insert vectors
collection.add(
    ids=["doc1", "doc2"],
    documents=["Hello world", "Another document"],
    metadatas=[{"source": "web"}, {"source": "book"}],
)

# Query
results = collection.query(
    query_texts=["hello"],
    n_results=5,
)
print(results)
```

## Connecting with LangChain

```python
import chromadb
from langchain_chroma import Chroma
from langchain_community.embeddings.openai import OpenAIEmbeddings

chroma_client = chromadb.HttpClient(
    host="localhost",
    port=9193,
    headers={"X-Api-Key": "cc-your-api-key-here"},
)

embedding = OpenAIEmbeddings(model="text-embedding-3-small")

vector_store = Chroma(
    collection_name="my_docs",
    embedding_function=embedding,
    client=chroma_client,
    collection_metadata={"hnsw:space": "cosine"},
)

vector_store.add_documents(docs)
results = vector_store.similarity_search("my query", k=5)
```

---

## Connecting via cURL

```bash
# List collections
curl -H "X-Api-Key: cc-your-api-key" \
  http://localhost:9193/api/v2/tenants/default_tenant/databases/default_database/collections

# Query a collection (replace <collection-id> with the UUID)
curl -X POST \
  -H "X-Api-Key: cc-your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"query_texts": ["my query"], "n_results": 5}' \
  http://localhost:9193/api/v2/tenants/default_tenant/databases/default_database/collections/<collection-id>/query
```

---

## Managing the Stack

```bash
# Start (pre-built images)
docker compose -f compose.yml up -d

# Start (build from source)
docker compose up -d --build

# Stop
docker compose -f compose.yml down

# View logs
docker compose -f compose.yml logs -f

# Stop and remove all data (destructive)
docker compose -f compose.yml down -v
```

---

## Docker Images

| Image    | Registry                                           |
|----------|----------------------------------------------------|
| Frontend | `gitea.farazakhtar.in/frzkhtr/cromadb-frontend:v1` |
| Backend  | `gitea.farazakhtar.in/frzkhtr/cromadb-backend:v1`  |
| ChromaDB | `chromadb/chroma:latest`                           |
