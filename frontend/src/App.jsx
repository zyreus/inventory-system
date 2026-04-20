import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast, { Toaster } from "react-hot-toast";
import {
  Activity,
  Boxes,
  CheckCircle2,
  Laptop,
  Pencil,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const api = axios.create({ baseURL: API_BASE_URL });

const CATEGORIES = ["Laptop", "Monitor", "Peripherals", "Network"];
const STATUSES = ["Available", "Deployed", "Maintenance"];

const STATUS_STYLES = {
  Available: "bg-emerald-100 text-emerald-700",
  Deployed: "bg-blue-100 text-blue-700",
  Maintenance: "bg-amber-100 text-amber-700",
};

const PIE_COLORS = ["#4f46e5", "#7c3aed", "#0891b2", "#10b981"];

const EMPTY_FORM = {
  asset_tag: "",
  name: "",
  category: "Laptop",
  serial_number: "",
  status: "Available",
  assigned_to: "",
};

function App() {
  const [stats, setStats] = useState(null);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const fetchDashboard = async () => {
    const [statsResponse, assetsResponse] = await Promise.all([
      api.get("/api/dashboard/stats"),
      api.get("/api/assets"),
    ]);
    setStats(statsResponse.data);
    setAssets(assetsResponse.data);
  };

  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        await fetchDashboard();
      } catch (error) {
        const msg =
          error?.response?.data?.message || "Failed to load dashboard data.";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const filteredAssets = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return assets;
    return assets.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.asset_tag.toLowerCase().includes(keyword)
    );
  }, [assets, query]);

  const statusChartData = useMemo(() => {
    if (!stats) return [];
    return STATUSES.map((status) => ({
      status,
      count: stats.statusCounts?.[status] || 0,
    }));
  }, [stats]);

  const openCreateModal = () => {
    setEditingAsset(null);
    setFormData(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (asset) => {
    setEditingAsset(asset);
    setFormData({
      asset_tag: asset.asset_tag,
      name: asset.name,
      category: asset.category,
      serial_number: asset.serial_number,
      status: asset.status,
      assigned_to: asset.assigned_to || "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingAsset(null);
    setFormData(EMPTY_FORM);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this asset?")) return;
    try {
      await api.delete(`/api/assets/${id}`);
      await fetchDashboard();
      toast.success("Asset deleted successfully.");
    } catch (_error) {
      toast.error("Failed to delete asset.");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingAsset) {
        await api.put(`/api/assets/${editingAsset.id}`, formData);
        toast.success("Asset updated successfully.");
      } else {
        await api.post("/api/assets", formData);
        toast.success("Asset created successfully.");
      }
      await fetchDashboard();
      closeModal();
    } catch (error) {
      const message = error?.response?.data?.message || "Operation failed.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-700">
        Loading IT Inventory Dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <Toaster position="top-right" />
      <div className="grid min-h-screen md:grid-cols-[240px_1fr]">
        <aside className="border-r border-slate-200 bg-slate-900 p-6 text-white">
          <div>
            <h1 className="text-lg font-semibold text-indigo-300">IT Inventory</h1>
            <p className="text-sm text-slate-300">Asset Control Center</p>
          </div>
          <nav className="mt-8 space-y-2">
            <div className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium">
              Dashboard
            </div>
            <div className="rounded-lg px-4 py-2 text-sm text-slate-300">Assets</div>
            <div className="rounded-lg px-4 py-2 text-sm text-slate-300">Reports</div>
          </nav>
        </aside>

        <main className="p-4 md:p-8">
          <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
              <p className="text-sm text-slate-500">
                Track inventory status and manage all assets.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus size={16} />
              Add New Asset
            </button>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Total Assets"
              value={stats?.statusCounts?.Total || 0}
              icon={Boxes}
              accent="text-indigo-600"
            />
            <SummaryCard
              title="Available"
              value={stats?.statusCounts?.Available || 0}
              icon={CheckCircle2}
              accent="text-emerald-600"
            />
            <SummaryCard
              title="Deployed"
              value={stats?.statusCounts?.Deployed || 0}
              icon={Laptop}
              accent="text-blue-600"
            />
            <SummaryCard
              title="Maintenance"
              value={stats?.statusCounts?.Maintenance || 0}
              icon={Wrench}
              accent="text-amber-600"
            />
          </section>

          <section className="mt-6 grid gap-4 xl:grid-cols-2">
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">Category Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats?.categoryBreakdown || []}
                      dataKey="count"
                      nameKey="category"
                      outerRadius={90}
                      label
                    >
                      {(stats?.categoryBreakdown || []).map((entry, index) => (
                        <Cell key={entry.category} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="rounded-xl bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">Status Overview</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="status" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="mt-6 rounded-xl bg-white p-4 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <h3 className="text-base font-semibold text-slate-800">Inventory Table</h3>
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by asset tag or name..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 md:w-72"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Asset Tag</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Category</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Assigned To</th>
                    <th className="px-3 py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAssets.map((asset) => (
                    <tr key={asset.id} className="border-b border-slate-100">
                      <td className="px-3 py-3 font-medium text-slate-800">{asset.asset_tag}</td>
                      <td className="px-3 py-3">{asset.name}</td>
                      <td className="px-3 py-3">{asset.category}</td>
                      <td className="px-3 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-semibold ${STATUS_STYLES[asset.status]}`}
                        >
                          {asset.status}
                        </span>
                      </td>
                      <td className="px-3 py-3">{asset.assigned_to || "-"}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(asset)}
                            className="rounded-md p-2 text-indigo-600 hover:bg-indigo-50"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(asset.id)}
                            className="rounded-md p-2 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredAssets.length === 0 && (
                    <tr>
                      <td colSpan="6" className="px-3 py-8 text-center text-slate-500">
                        No assets found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-6 rounded-xl bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-base font-semibold text-slate-800">Recent Activity</h3>
            <div className="space-y-2">
              {(stats?.recentItems || []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {item.asset_tag} - {item.name}
                    </p>
                    <p className="text-xs text-slate-500">{item.category}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Activity size={14} className="text-indigo-500" />
                    <span className="text-xs text-slate-500">
                      {new Date(item.last_updated).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
              {(stats?.recentItems || []).length === 0 && (
                <p className="text-sm text-slate-500">No recent activity yet.</p>
              )}
            </div>
          </section>
        </main>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-xl rounded-xl bg-white p-6 shadow-lg">
            <h3 className="text-lg font-semibold text-slate-900">
              {editingAsset ? "Edit Asset" : "Add New Asset"}
            </h3>
            <form onSubmit={handleSubmit} className="mt-4 grid gap-3">
              <FormInput
                label="Asset Tag"
                value={formData.asset_tag}
                onChange={(value) => setFormData((prev) => ({ ...prev, asset_tag: value }))}
              />
              <FormInput
                label="Name"
                value={formData.name}
                onChange={(value) => setFormData((prev) => ({ ...prev, name: value }))}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <FormSelect
                  label="Category"
                  value={formData.category}
                  options={CATEGORIES}
                  onChange={(value) => setFormData((prev) => ({ ...prev, category: value }))}
                />
                <FormSelect
                  label="Status"
                  value={formData.status}
                  options={STATUSES}
                  onChange={(value) => setFormData((prev) => ({ ...prev, status: value }))}
                />
              </div>
              <FormInput
                label="Serial Number"
                value={formData.serial_number}
                onChange={(value) => setFormData((prev) => ({ ...prev, serial_number: value }))}
              />
              <FormInput
                label="Assigned To"
                value={formData.assigned_to}
                onChange={(value) => setFormData((prev) => ({ ...prev, assigned_to: value }))}
              />

              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSaving ? "Saving..." : editingAsset ? "Update Asset" : "Create Asset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, accent }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <Icon className={accent} />
      </div>
    </div>
  );
}

function FormInput({ label, value, onChange }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-slate-600">{label}</span>
      <input
        required={label !== "Assigned To"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
      />
    </label>
  );
}

function FormSelect({ label, value, options, onChange }) {
  return (
    <label className="text-sm">
      <span className="mb-1 block text-slate-600">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export default App;
