"use client";

import { useEffect, useState } from "react";
import { Copy, Trash2, Plus, Eye, EyeOff } from "lucide-react";

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsed: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export default function SettingsPage() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const fetchKeys = () => {
    fetch("/api/keys")
      .then((r) => r.json())
      .then(setKeys)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(fetchKeys, []);

  const createKey = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newKeyName || "Default" }),
      });
      const data = await res.json();
      setRevealedKey(data.raw);
      setNewKeyName("");
      fetchKeys();
    } catch (e) {
      console.error(e);
    } finally {
      setCreating(false);
    }
  };

  const revokeKey = async (id: string) => {
    if (!confirm("Revoke this API key? This cannot be undone.")) return;
    await fetch(`/api/keys/${id}`, { method: "DELETE" });
    fetchKeys();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(console.error);
  };

  const activeKeys = keys.filter((k) => !k.revokedAt);
  const revokedKeys = keys.filter((k) => k.revokedAt);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      {/* Create new key */}
      <div className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          Create API Key
        </h2>
        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Key name (optional)"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            onClick={createKey}
            disabled={creating}
            className="flex items-center gap-1.5 rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create
          </button>
        </div>

        {/* Show newly created key */}
        {revealedKey && (
          <div className="mt-4 rounded-md border border-border bg-accent p-3">
            <p className="mb-1 text-xs text-muted-foreground">
              Copy this key now — it will not be shown again.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all font-mono text-sm">
                {revealedKey}
              </code>
              <button
                onClick={() => copyToClipboard(revealedKey)}
                className="rounded-md p-1.5 hover:bg-muted"
                title="Copy"
              >
                <Copy className="h-4 w-4" />
              </button>
              <button
                onClick={() => setRevealedKey(null)}
                className="rounded-md p-1.5 hover:bg-muted"
                title="Dismiss"
              >
                <EyeOff className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active keys */}
      <div className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          Active Keys
        </h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : activeKeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active API keys.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Key</th>
                <th className="pb-2 font-medium">Created</th>
                <th className="pb-2 font-medium">Last Used</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {activeKeys.map((k) => (
                <tr
                  key={k.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-2">{k.name}</td>
                  <td className="py-2 font-mono text-xs">
                    {k.keyPrefix}...
                  </td>
                  <td className="py-2 text-xs">
                    {new Date(k.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-2 text-xs">
                    {k.lastUsed
                      ? new Date(k.lastUsed).toLocaleDateString()
                      : "Never"}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => revokeKey(k.id)}
                      className="rounded-md p-1.5 text-destructive hover:bg-red-50"
                      title="Revoke"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Revoked keys */}
      {revokedKeys.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-4 opacity-60">
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            Revoked Keys
          </h2>
          <table className="w-full text-sm">
            <tbody>
              {revokedKeys.map((k) => (
                <tr
                  key={k.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-2">{k.name}</td>
                  <td className="py-2 font-mono text-xs">
                    {k.keyPrefix}...
                  </td>
                  <td className="py-2 text-xs line-through">
                    Revoked{" "}
                    {k.revokedAt
                      ? new Date(k.revokedAt).toLocaleDateString()
                      : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
