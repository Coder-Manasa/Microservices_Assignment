import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Loader2,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { CurrencyCode, ExpiryStatus, VehicleService } from '../types';
import { formatCurrency, formatShortDate, getExpiryStatus, getTodayIso } from '../lib/dateUtils';
import {
  createServiceRecord,
  removeServiceRecord,
  updateServiceRecord,
} from '../lib/db';
import { MaintenanceGearGraphic } from './CockpitGraphics';

interface ServiceMaintenanceViewProps {
  uid: string;
  services: VehicleService[];
  defaultCurrency: CurrencyCode;
  onAskAboutService: (prompt: string) => void;
  onError: (msg: string) => void;
}

const SERVICE_PRESETS = [
  'Engine Oil Change',
  'Oil Filter',
  'Fuel Filter',
  'Brake Disc & Pads',
  'Tire Rotation & Alignment',
  'Battery Health Check',
  'Coolant Flush',
  'Air Filter Replacement',
  'General Periodic Service',
];

interface ServiceFormState {
  vehicleName: string;
  serviceName: string;
  serviceDate: string;
  expiryDate: string;
  odometerKm: string;
  cost: string;
  notes: string;
}

const EMPTY_FORM: ServiceFormState = {
  vehicleName: '',
  serviceName: '',
  serviceDate: getTodayIso(),
  expiryDate: '',
  odometerKm: '',
  cost: '',
  notes: '',
};

export function ServiceMaintenanceView({
  uid,
  services,
  defaultCurrency,
  onAskAboutService,
  onError,
}: ServiceMaintenanceViewProps) {
  const [search, setSearch] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpiryStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const enriched = useMemo(
    () =>
      services.map((service) => {
        const decision = getExpiryStatus(service.expiryDate);
        const statusLabel =
          decision.status === 'expired'
            ? 'Expired'
            : decision.status === 'expiring'
            ? decision.daysLeft === 0
              ? 'Due today'
              : `${decision.daysLeft} days left`
            : decision.status === 'valid'
            ? `Active · ${decision.daysLeft} days left`
            : 'No due date';
        return { service, decision, statusLabel };
      }),
    [services]
  );

  const vehicles = useMemo(() => {
    const names = Array.from(new Set(services.map((s) => s.vehicleName).filter(Boolean))).sort();
    return ['All', ...names];
  }, [services]);

  const counts = useMemo(() => {
    let expired = 0;
    let expiring = 0;
    let active = 0;
    let totalCost = 0;
    for (const row of enriched) {
      totalCost += Number(row.service.cost) || 0;
      if (row.decision.status === 'expired') expired += 1;
      else if (row.decision.status === 'expiring') expiring += 1;
      else if (row.decision.status === 'valid') active += 1;
    }
    return { expired, expiring, active, totalCost };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ service, decision }) => {
      if (vehicleFilter !== 'All' && service.vehicleName !== vehicleFilter) return false;
      if (statusFilter !== 'all' && decision.status !== statusFilter) return false;
      if (!q) return true;
      return (
        service.vehicleName.toLowerCase().includes(q) ||
        service.serviceName.toLowerCase().includes(q) ||
        service.notes.toLowerCase().includes(q)
      );
    });
  }, [enriched, search, vehicleFilter, statusFilter]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, serviceDate: getTodayIso() });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (service: VehicleService) => {
    setEditingId(service.id);
    setForm({
      vehicleName: service.vehicleName,
      serviceName: service.serviceName,
      serviceDate: service.serviceDate,
      expiryDate: service.expiryDate,
      odometerKm: service.odometerKm > 0 ? String(service.odometerKm) : '',
      cost: service.cost > 0 ? String(service.cost) : '',
      notes: service.notes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.vehicleName.trim() || !form.serviceName.trim()) {
      setFormError('Vehicle name and service type are required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        vehicleName: form.vehicleName.trim(),
        serviceName: form.serviceName.trim(),
        serviceDate: form.serviceDate.trim(),
        expiryDate: form.expiryDate.trim(),
        odometerKm: Number(form.odometerKm) || 0,
        cost: Number(form.cost) || 0,
        notes: form.notes.trim(),
      };
      if (editingId) {
        await updateServiceRecord(editingId, payload);
      } else {
        await createServiceRecord(uid, payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save service record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await removeServiceRecord(id);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete service record.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-grad-emerald cockpit-shimmer border border-[#00E29F]/25 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 card-3d">
        <div className="flex items-center gap-4 min-w-0">
          <MaintenanceGearGraphic className="w-24 h-16 shrink-0 hidden sm:block" />
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#E6FFF4]">
              Service & Maintenance
            </h2>
            <p className="text-sm text-[#C8FFE1]/85 mt-0.5">
              Track oil changes, brakes, filters, and upcoming due dates with automatic status alerts.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-mint-btn rounded-full transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Log Service</span>
        </button>
      </div>

      {/* Signature Cockpit Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-3d bg-grad-rose border border-[#FF8890]/25 rounded-xl p-5">
          <p className="text-xs font-semibold text-[#FFEFEF]/85">Overdue / Expired</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#FFEFEF] mt-1">
            {counts.expired}
          </p>
        </div>
        <div className="card-3d bg-grad-cyan border border-[#6CD3F7]/25 rounded-xl p-5">
          <p className="text-xs font-semibold text-[#E2F6FF]/85">Due within 30 days</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#E6FFF4] mt-1">
            {counts.expiring}
          </p>
        </div>
        <div className="card-3d bg-grad-emerald border border-[#00E29F]/25 rounded-xl p-5">
          <p className="text-xs font-semibold text-[#C8FFE1]/85">Active records</p>
          <p className="font-mono tabular-nums text-3xl font-semibold text-[#E6FFF4] mt-1">
            {counts.active}
          </p>
        </div>
        <div className="card-3d bg-grad-obsidian border border-[#185142] rounded-xl p-5">
          <p className="text-xs font-semibold text-[#6CD3F7]">Total service spend</p>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#E6FFF4] mt-1 truncate">
            {formatCurrency(counts.totalCost, defaultCurrency)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-cyber-card border border-[#185142] rounded-full overflow-x-auto w-fit max-w-full">
          {(
            [
              ['all', 'All'],
              ['expired', 'Expired'],
              ['expiring', 'Due Soon'],
              ['valid', 'Active'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === val
                  ? 'bg-mint-btn text-[#003825]'
                  : 'text-[#7FB6A4] hover:text-[#E6FFF4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            aria-label="Filter by vehicle"
            className="px-3.5 py-2 text-xs font-semibold cockpit-input rounded-full"
          >
            {vehicles.map((v) => (
              <option key={v} value={v}>
                {v === 'All' ? 'All vehicles' : v}
              </option>
            ))}
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#7FB6A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search vehicle or service..."
              className="w-full pl-9 pr-3.5 py-2 text-sm cockpit-input rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Service Records List */}
      {services.length === 0 ? (
        <div className="bg-cyber-card border border-[#185142] rounded-2xl p-12 text-center space-y-4 card-3d">
          <MaintenanceGearGraphic className="w-28 h-20 mx-auto" />
          <div>
            <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">
              No service logs yet
            </h3>
            <p className="text-sm text-[#7FB6A4] mt-1 max-w-md mx-auto">
              Add engine oil changes, brake discs, filters, or periodic services to get automatic expiry reminders in your Notifications center.
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-mint-btn rounded-full whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log First Service</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-cyber-card border border-[#185142] rounded-2xl p-10 text-center text-sm text-[#7FB6A4]">
          No service records match the selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(({ service, decision, statusLabel }) => (
            <div
              key={service.id}
              className={`card-3d rounded-2xl p-5 flex flex-col justify-between gap-4 border ${
                decision.status === 'expired'
                  ? 'bg-[#2a0c16] border-[#7d1d38]'
                  : decision.status === 'expiring'
                  ? 'bg-[#032630] border-[#16596e]'
                  : 'bg-cyber-card border-[#185142]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#7FB6A4]">{service.vehicleName}</p>
                  <h3 className="font-display text-base font-semibold text-[#E6FFF4] mt-0.5">
                    {service.serviceName}
                  </h3>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onAskAboutService(
                        `My vehicle "${service.vehicleName}" has "${service.serviceName}" (serviced: ${service.serviceDate || 'unknown'}, due/expiry: ${service.expiryDate || 'none'}, odometer: ${service.odometerKm || 'n/a'} km). Give me a quick checklist of what to inspect or replace at the next service.`
                      )
                    }
                    aria-label={`Ask assistant about ${service.serviceName}`}
                    className="p-1.5 text-[#6CD3F7] hover:text-[#00FEB4] rounded-lg hover:bg-[#003327] transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(service)}
                    aria-label={`Edit ${service.serviceName}`}
                    className="p-1.5 text-[#C1FAE6] hover:text-[#E6FFF4] rounded-lg hover:bg-[#003327] transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(service.id)}
                    aria-label={`Delete ${service.serviceName}`}
                    className="p-1.5 text-[#FF8890] hover:text-white rounded-lg hover:bg-[#B90035] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs border-t border-[#185142]/70 pt-3">
                <div>
                  <span className="text-[#7FB6A4]">Service date</span>
                  <p className="font-mono tabular-nums text-[#E6FFF4] mt-0.5">
                    {formatShortDate(service.serviceDate)}
                  </p>
                </div>
                <div>
                  <span className="text-[#7FB6A4]">Next due / expiry</span>
                  <p className="font-mono tabular-nums text-[#E6FFF4] mt-0.5">
                    {formatShortDate(service.expiryDate)}
                  </p>
                </div>
                {service.odometerKm > 0 && (
                  <div>
                    <span className="text-[#7FB6A4]">Odometer</span>
                    <p className="font-mono tabular-nums text-[#E6FFF4] mt-0.5">
                      {service.odometerKm.toLocaleString('en-US')} km
                    </p>
                  </div>
                )}
                {service.cost > 0 && (
                  <div>
                    <span className="text-[#7FB6A4]">Cost</span>
                    <p className="font-mono tabular-nums text-[#E6FFF4] mt-0.5">
                      {formatCurrency(service.cost, defaultCurrency)}
                    </p>
                  </div>
                )}
              </div>

              {service.notes && (
                <p className="text-xs text-[#9bd1be] leading-relaxed">{service.notes}</p>
              )}

              <div className="flex items-center gap-2 text-xs font-semibold pt-1">
                {decision.status === 'expired' ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-[#FF8890] shrink-0" />
                    <span className="text-[#FF8890]">{statusLabel}</span>
                  </>
                ) : decision.status === 'expiring' ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-[#6CD3F7] shrink-0" />
                    <span className="text-[#6CD3F7]">{statusLabel}</span>
                  </>
                ) : decision.status === 'valid' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00FEB4] shrink-0" />
                    <span className="text-[#00FEB4]">{statusLabel}</span>
                  </>
                ) : (
                  <span className="text-[#7FB6A4]">{statusLabel}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00110C]/80 backdrop-blur-xs overflow-y-auto">
          <div className="animate-modal-enter bg-cyber-card border border-[#185142] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#185142] flex items-center justify-between sticky top-0 bg-[#001711]">
              <h3 className="font-display text-lg font-semibold text-[#E6FFF4]">
                {editingId ? 'Edit service record' : 'Log vehicle service'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#7FB6A4] hover:text-[#E6FFF4] rounded-lg"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label htmlFor="svcVehicle" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                  Vehicle name
                </label>
                <input
                  id="svcVehicle"
                  type="text"
                  required
                  maxLength={100}
                  value={form.vehicleName}
                  onChange={(e) => setForm({ ...form, vehicleName: e.target.value })}
                  placeholder="e.g. Dominar 400, Activa 5G, Ola S1"
                  className="w-full px-3 py-2 text-sm cockpit-input rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="svcName" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                  Service type
                </label>
                <input
                  id="svcName"
                  type="text"
                  list="service-presets"
                  required
                  maxLength={120}
                  value={form.serviceName}
                  onChange={(e) => setForm({ ...form, serviceName: e.target.value })}
                  placeholder="e.g. Engine Oil Change"
                  className="w-full px-3 py-2 text-sm cockpit-input rounded-lg"
                />
                <datalist id="service-presets">
                  {SERVICE_PRESETS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="svcDate" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                    Service date
                  </label>
                  <input
                    id="svcDate"
                    type="date"
                    value={form.serviceDate}
                    onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono cockpit-input rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="svcExpiry" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                    Next due / expiry
                  </label>
                  <input
                    id="svcExpiry"
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono cockpit-input rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="svcOdo" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                    Odometer (km)
                  </label>
                  <input
                    id="svcOdo"
                    type="number"
                    min={0}
                    value={form.odometerKm}
                    onChange={(e) => setForm({ ...form, odometerKm: e.target.value })}
                    placeholder="e.g. 12500"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums cockpit-input rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="svcCost" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                    Cost ({defaultCurrency})
                  </label>
                  <input
                    id="svcCost"
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.cost}
                    onChange={(e) => setForm({ ...form, cost: e.target.value })}
                    placeholder="e.g. 2400"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums cockpit-input rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="svcNotes" className="block text-xs font-medium text-[#C1FAE6] mb-1">
                  Workshop notes
                </label>
                <textarea
                  id="svcNotes"
                  rows={2}
                  maxLength={600}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Parts replaced, service center name, warranty info..."
                  className="w-full px-3 py-2 text-sm cockpit-input rounded-lg resize-none"
                />
              </div>

              {formError && (
                <div className="flex items-start gap-2 text-xs text-[#FFEFEF] bg-grad-rose border border-[#FF8890]/40 rounded-lg p-3">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#185142]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-[#C1FAE6] border border-[#185142] rounded-full hover:bg-[#00251C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-mint-btn rounded-full disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingId ? 'Save Changes' : 'Save Service'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
