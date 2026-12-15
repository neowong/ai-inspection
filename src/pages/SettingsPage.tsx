import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AiModelConfig } from "../types";
import { useShakeValidation } from "../hooks/useShakeValidation";
import { friendlyError } from "../lib/utils";
import Card from "../components/ui/Card";
import Input, { Select } from "../components/ui/Input";
import Button from "../components/ui/Button";
import DataTable from "../components/DataTable";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import { Radio, Pencil, Trash2, Sun, Moon, Monitor, Check } from "lucide-react";
import { useTheme, type Theme } from "../hooks/useTheme";

interface ConfigForm {
  name: string;
  provider: string;
  model_id: string;
  api_key: string;
  base_url: string;
}

const EMPTY_FORM: ConfigForm = { name: "", provider: "openai", model_id: "", api_key: "", base_url: "" };
const API_FORMATS = [
  { value: "openai", label: "OpenAI 兼容", placeholder: "https://api.openai.com/v1" },
  { value: "deepseek", label: "DeepSeek", placeholder: "https://api.deepseek.com" },
];

export default function SettingsPage() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  // AI config state
  const [configs, setConfigs] = useState<AiModelConfig[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AiModelConfig | null>(null);
  const [form, setForm] = useState<ConfigForm>(EMPTY_FORM);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testing, setTesting] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<{id: number; ok: boolean; msg: string} | null>(null);
  const { shakeFields, triggerShake } = useShakeValidation();

  // Load AI configs
  const loadConfigs = useCallback(() => {
    invoke<AiModelConfig[]>("list_ai_configs").then(setConfigs).catch(console.error);
  }, []);

  useEffect(() => { loadConfigs(); }, [loadConfigs]);

  // AI config handlers
  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSaveError(null);
    setModalOpen(true);
  };

  const openEdit = (cfg: AiModelConfig) => {
    setEditing(cfg);
    setForm({
      name: cfg.name,
      provider: cfg.provider,
      model_id: cfg.model_id,
      api_key: "",
      base_url: cfg.base_url || "",
    });
    setSaveError(null);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim()) { triggerShake("name"); return; }
    if (!form.model_id.trim()) { triggerShake("model_id"); return; }
    if (!editing && !form.api_key.trim()) { triggerShake("api_key"); return; }

    const data: Record<string, unknown> = {
      name: form.name,
      provider: form.provider,
      model_id: form.model_id,
    };
    if (form.api_key) data.api_key_encrypted = form.api_key;
    if (form.base_url) data.base_url = form.base_url;

    setSaving(true);
    setSaveError(null);

    const promise = editing
      ? invoke<AiModelConfig>("update_ai_config", { configId: editing.id, data })
      : invoke<AiModelConfig>("create_ai_config", { data });

    promise
      .then(() => {
        setModalOpen(false);
        loadConfigs();
      })
      .catch((e) => {
        setSaveError(friendlyError(e));
      })
      .finally(() => setSaving(false));
  };

  const handleDelete = (id: number) => {
    invoke<void>("delete_ai_config", { configId: id })
      .then(() => { setDeleteConfirm(null); loadConfigs(); })
      .catch(console.error);
  };

  const handleActivate = (id: number) => {
    invoke<void>("activate_ai_config", { configId: id }).then(loadConfigs).catch(console.error);
  };


  const handleDeactivate = (id: number) => {
    invoke<void>("deactivate_ai_config", { configId: id }).then(loadConfigs).catch(console.error);
  };

  const testIdRef = useRef(0); // 防止并发测试互相干扰
  const handleTest = (id: number) => {
    const thisTest = ++testIdRef.current;
    setTesting(id);
    setTestResult(null);
    invoke<string>("test_ai_config", { configId: id })
      .then((msg) => { if (thisTest === testIdRef.current) setTestResult({ id, ok: true, msg }); })
      .catch((e) => { if (thisTest === testIdRef.current) setTestResult({ id, ok: false, msg: typeof e === "string" ? e : e?.message || "测试失败" }); })
      .finally(() => { if (thisTest === testIdRef.current) setTesting(null); });
  };

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-20 -mt-6 pt-6 pb-3 bg-[hsl(var(--bg-content))] shadow-sm relative">
        <h1 className="text-2xl font-bold text-[hsl(var(--text-primary))]">系统设置</h1>
        <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">配置系统运行参数和 AI 模型</p>
      </div>

      {/* Theme Appearance Section */}
      <Card>
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[hsl(var(--text-primary))]">外观主题</h2>
          <p className="text-xs text-[hsl(var(--text-tertiary))] mt-0.5">
            选择界面配色模式，修改后立即生效并在标题栏与状态栏同步
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                key: "light" as Theme,
                label: "浅色",
                desc: "全界面浅色视觉，适合日间办公环境",
                icon: Sun,
              },
              {
                key: "dark" as Theme,
                label: "深色",
                desc: "深邃暗色视觉，减少弱光环境视觉疲劳",
                icon: Moon,
              },
              {
                key: "system" as Theme,
                label: "跟随系统",
                desc: `自动匹配系统外观（当前：${resolvedTheme === "dark" ? "深色" : "浅色"}）`,
                icon: Monitor,
              },
            ] as const
          ).map(opt => {
            const Icon = opt.icon;
            const active = theme === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTheme(opt.key)}
                className={`text-left rounded-lg border p-3 transition-all ${
                  active
                    ? "border-[hsl(var(--accent))] bg-[hsl(var(--accent-subtle))] ring-1 ring-[hsl(var(--accent))]"
                    : "border-[hsl(var(--border))] bg-[hsl(var(--bg-card))] hover:bg-[hsl(var(--bg-hover))]"
                }`}
              >
                {/* Mini UI Preview */}
                <div className="h-16 rounded-md border border-[hsl(var(--border))] overflow-hidden flex flex-col mb-2.5">
                  {opt.key === "light" && (
                    <>
                      <div className="h-3 bg-[#eff3f8] border-b border-[#d9e2ec] flex items-center px-1.5 gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#94a3b8]" />
                        <span className="w-6 h-1 rounded bg-[#cbd5e1]" />
                      </div>
                      <div className="flex-1 flex bg-[#f8fafc]">
                        <div className="w-6 bg-[#f1f5f9] border-r border-[#e2e8f0] p-1 space-y-1">
                          <div className="h-1 rounded bg-[#0284c7]" />
                          <div className="h-1 rounded bg-[#cbd5e1]" />
                        </div>
                        <div className="flex-1 p-1.5 space-y-1">
                          <div className="h-2 rounded bg-white border border-[#e2e8f0]" />
                          <div className="h-2 w-2/3 rounded bg-white border border-[#e2e8f0]" />
                        </div>
                      </div>
                    </>
                  )}
                  {opt.key === "dark" && (
                    <>
                      <div className="h-3 bg-[#0f172a] border-b border-[#1e293b] flex items-center px-1.5 gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#475569]" />
                        <span className="w-6 h-1 rounded bg-[#334155]" />
                      </div>
                      <div className="flex-1 flex bg-[#0b1120]">
                        <div className="w-6 bg-[#0f172a] border-r border-[#1e293b] p-1 space-y-1">
                          <div className="h-1 rounded bg-[#0ea5e9]" />
                          <div className="h-1 rounded bg-[#334155]" />
                        </div>
                        <div className="flex-1 p-1.5 space-y-1">
                          <div className="h-2 rounded bg-[#111c33] border border-[#2b3a55]" />
                          <div className="h-2 w-2/3 rounded bg-[#111c33] border border-[#2b3a55]" />
                        </div>
                      </div>
                    </>
                  )}
                  {opt.key === "system" && (
                    <div className="flex-1 flex">
                      <div className="w-1/2 flex flex-col bg-[#f8fafc] border-r border-[hsl(var(--border))]">
                        <div className="h-3 bg-[#eff3f8] border-b border-[#d9e2ec]" />
                        <div className="flex-1 p-1.5 space-y-1">
                          <div className="h-2 rounded bg-white border border-[#e2e8f0]" />
                          <div className="h-2 w-3/4 rounded bg-white border border-[#e2e8f0]" />
                        </div>
                      </div>
                      <div className="w-1/2 flex flex-col bg-[#0b1120]">
                        <div className="h-3 bg-[#0f172a] border-b border-[#1e293b]" />
                        <div className="flex-1 p-1.5 space-y-1">
                          <div className="h-2 rounded bg-[#111c33] border border-[#2b3a55]" />
                          <div className="h-2 w-3/4 rounded bg-[#111c33] border border-[#2b3a55]" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-[hsl(var(--text-primary))]">
                    <Icon size={15} className={active ? "text-[hsl(var(--accent))]" : "text-[hsl(var(--text-secondary))]"} />
                    <span>{opt.label}</span>
                  </div>
                  {active && (
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[hsl(var(--accent))] text-white shrink-0">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[hsl(var(--text-tertiary))] mt-1 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* AI Config Section */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-[hsl(var(--text-primary))]">AI 模型配置</h2>
            <p className="text-xs text-[hsl(var(--text-tertiary))] mt-0.5">管理用于巡检分析的 AI 模型连接</p>
          </div>
          <Button onClick={openAdd} size="sm">添加配置</Button>
        </div>

        <DataTable<AiModelConfig>
          columns={[
            { key: "name", header: "名称", width: "180px", maxWidth: "240px", render: (r) => r.name },
            { key: "provider", header: "API 格式", width: "100px", noTruncate: true, render: (r) => API_FORMATS.find(f => f.value === r.provider)?.label || r.provider },
            { key: "model_id", header: "模型", width: "160px", maxWidth: "240px", render: (r) => r.model_id },
            { key: "base_url", header: "Base URL", width: "200px", maxWidth: "300px", render: (r) => r.base_url || "-" },
            {
              key: "is_active", header: "状态", width: "80px", render: (r) => (
                <StatusBadge status={r.is_active ? "active" : "inactive"} />
              ),
            },
            {
              key: "actions", header: "操作", width: "160px", noTruncate: true, render: (r) => (
                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button size="sm" variant="ghost"
                    loading={testing === r.id}
                    disabled={testing !== null}
                    onClick={() => handleTest(r.id)} title="测试连接"><Radio size={14} /></Button>
                  <Button size="sm" variant="ghost" onClick={() => openEdit(r)} title="编辑"><Pencil size={14} /></Button>
                  {r.is_active
                    ? <Button size="sm" variant="ghost" onClick={() => handleDeactivate(r.id)}>停用</Button>
                    : <Button size="sm" variant="ghost" onClick={() => handleActivate(r.id)}>激活</Button>
                  }
                  <Button size="sm" variant="ghost" onClick={() => setDeleteConfirm(r.id)} title="删除"><Trash2 size={14} /></Button>
                </div>
              ),
            },
          ]}
          data={configs}
          rowKey={(r) => r.id}
          onRowDoubleClick={(r) => openEdit(r)}
          emptyText="暂无 AI 配置，点击上方按钮添加"
        />
        {testResult && (
          <div className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-lg text-xs ${
            testResult.ok
              ? "bg-[hsl(var(--success)_/_0.1)] border border-[hsl(var(--success)_/_0.3)] text-[hsl(var(--success))]"
              : "bg-[hsl(var(--danger)_/_0.1)] border border-[hsl(var(--danger)_/_0.3)] text-[hsl(var(--danger))]"
          }`}>
            <span className="font-medium">{testResult.ok ? "✓" : "✗"}</span>
            {testResult.ok ? "成功" : "失败"}
            <button onClick={() => setTestResult(null)} className="ml-auto text-[hsl(var(--text-tertiary))] hover:text-[hsl(var(--text-primary))]">✕</button>
          </div>
        )}
      </Card>

      {/* AI Config Modal */}
      <Modal
        open={modalOpen}
        title={editing ? "编辑 AI 配置" : "添加 AI 配置"}
        width="max-w-xl"
        onClose={() => setModalOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>取消</Button>
            <Button onClick={handleSave} loading={saving}>{editing ? "保存" : "添加"}</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--text-secondary))] mb-1">名称</label>
            <Input value={form.name} className={shakeFields.has("name") ? "animate-shake" : ""} onChange={(e) => { setForm({ ...form, name: e.target.value }); setSaveError(null); }} placeholder="例如: OpenAI GPT-4" />
            {saveError && <p className="mt-1 text-xs text-[hsl(var(--danger))]">{saveError}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--text-secondary))] mb-1">API 格式</label>
            <Select value={form.provider} onChange={(e) => {
              const provider = e.target.value;
              const updates: Partial<ConfigForm> = { provider };
              // 切换到 DeepSeek 时自动填入正确的 base_url（用户未手动改过才自动填）
              if (provider === "deepseek" && !form.base_url) {
                updates.base_url = "https://api.deepseek.com";
              }
              setForm({ ...form, ...updates });
            }}>
              {API_FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--text-secondary))] mb-1">模型名称</label>
            <Input value={form.model_id} className={shakeFields.has("model_id") ? "animate-shake" : ""} onChange={(e) => { setForm({ ...form, model_id: e.target.value }); setSaveError(null); }} placeholder="例如: gpt-4o, deepseek-chat, deepseek-v4-flash" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--text-secondary))] mb-1">API Key</label>
            <Input type="password" value={form.api_key} className={shakeFields.has("api_key") ? "animate-shake" : ""} onChange={(e) => { setForm({ ...form, api_key: e.target.value }); setSaveError(null); }} placeholder={editing ? "留空则不修改" : "输入 API Key"} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[hsl(var(--text-secondary))] mb-1">Base URL（可选）</label>
            <Input value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} placeholder={API_FORMATS.find(f => f.value === form.provider)?.placeholder || ""} />
          </div>
        </div>
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={deleteConfirm !== null}
        title="确认删除"
        width="max-w-sm"
        onClose={() => setDeleteConfirm(null)}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setDeleteConfirm(null)}>取消</Button>
            <Button variant="danger" onClick={() => handleDelete(deleteConfirm!)}>删除</Button>
          </div>
        }
      >
        <p>确定要删除此 AI 配置吗？此操作不可恢复。</p>
      </Modal>
    </div>
  );
}
