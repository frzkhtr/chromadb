import { useState } from 'react'
import Layout from '../components/Layout'

const PYTHON_SNIPPET = `import chromadb

# Connect via our auth proxy (use your API key)
client = chromadb.HttpClient(
    host="localhost",  # or your server's hostname
    port=9193,
    headers={"X-Api-Key": "cc-your-api-key-here"},
)

# List all collections
collections = client.list_collections()
print(collections)

# Get or create a collection
collection = client.get_or_create_collection(
    name="my_docs",
    metadata={"hnsw:space": "cosine"},
)

# Add documents
collection.add(
    ids=["doc1", "doc2", "doc3"],
    documents=[
        "This is a document about AI",
        "Another document about machine learning",
        "A third document about embeddings",
    ],
    metadatas=[
        {"source": "web"},
        {"source": "book"},
        {"source": "paper"},
    ],
)

# Query
results = collection.query(
    query_texts=["artificial intelligence"],
    n_results=5,
)
print(results)
`

const DOCKER_SNIPPET = `# docker-compose.yml is already set up. Just run:
docker compose up -d

# Web UI:                    http://localhost:9192
# Backend API (auth proxy):  http://localhost:9193
# ChromaDB (internal only):  chromadb:8000  (host: 9191)
`

const CURL_SNIPPET = `# List collections via the proxy with API key
curl -H "X-Api-Key: cc-your-api-key" \\
  http://localhost:9193/api/v1/collections

# Query a collection
curl -X POST \\
  -H "X-Api-Key: cc-your-api-key" \\
  -H "Content-Type: application/json" \\
  -d '{"query_texts": ["my query"], "n_results": 5}' \\
  http://localhost:9193/api/v1/collections/my_docs/query
`

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="bg-surface-0 border border-surface-3 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-surface-3">
        <span className="text-xs font-mono text-zinc-500">{language}</span>
        <button
          onClick={copy}
          className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors flex items-center gap-1.5"
        >
          {copied ? (
            <>
              <svg className="w-3.5 h-3.5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span className="text-green-400">Copied!</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs text-zinc-300 overflow-x-auto leading-relaxed font-mono whitespace-pre">
        {code}
      </pre>
    </div>
  )
}

export default function Connect() {
  return (
    <Layout>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">Connect</h1>
          <p className="mt-1 text-sm text-zinc-500">
            How to connect your Python applications to this ChromaDB instance
          </p>
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-300">Step 1 — Install ChromaDB</h2>
          <CodeBlock code="pip install chromadb" language="bash" />
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-300">Step 2 — Create an API Key</h2>
          <p className="text-sm text-zinc-500">
            Go to the <a href="/api-keys" className="text-brand-400 hover:underline">API Keys</a> page and create a new key.
            Copy the full key — it's shown only once.
          </p>
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-300">Step 3 — Connect from Python</h2>
          <CodeBlock code={PYTHON_SNIPPET} language="python" />
          <p className="text-xs text-zinc-600">
            The proxy listens on port 9193 and implements the full ChromaDB HTTP API.
            Replace <code className="text-zinc-400">cc-your-api-key-here</code> with your actual key.
          </p>
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-300">cURL / HTTP API</h2>
          <CodeBlock code={CURL_SNIPPET} language="bash" />
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-300">Docker Setup</h2>
          <CodeBlock code={DOCKER_SNIPPET} language="bash" />
        </div>

        <div className="bg-surface-2 border border-surface-3 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-zinc-300 mb-3">Endpoint Reference</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-zinc-500 uppercase">
                <th className="text-left py-2 pr-4">Service</th>
                <th className="text-left py-2 pr-4">URL</th>
                <th className="text-left py-2">Auth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-3 text-zinc-400 text-xs font-mono">
              <tr>
                <td className="py-3 pr-4 font-sans text-zinc-300">Web UI</td>
                <td className="py-3 pr-4">http://localhost:9192</td>
                <td className="py-3">Username / password</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-sans text-zinc-300">Auth proxy API</td>
                <td className="py-3 pr-4">http://localhost:9193/api/v1/*</td>
                <td className="py-3">X-Api-Key header</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-sans text-zinc-300">Web API</td>
                <td className="py-3 pr-4">http://localhost:9193/web/*</td>
                <td className="py-3">Bearer JWT</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  )
}
