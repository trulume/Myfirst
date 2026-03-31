import React, { useState } from 'react';
import { PlatformSettings, UserProfile } from '../types';
import { updateSettings } from '../services/settingsService';
import { handleFirestoreError, OperationType } from '../firebase';
import { motion } from 'motion/react';
import { 
  Settings, Shield, CreditCard, Zap, Layout, Bell, 
  Save, RefreshCcw, AlertTriangle, Globe, Lock, 
  Eye, EyeOff, FileText, Monitor, Smartphone,
  Database, HardDrive, Search, Filter
} from 'lucide-react';

interface AdminSettingsProps {
  settings: PlatformSettings;
  adminUser: UserProfile;
}

export default function AdminSettings({ settings, adminUser }: AdminSettingsProps) {
  const [localSettings, setLocalSettings] = useState<PlatformSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'general' | 'features' | 'security' | 'payments' | 'ads' | 'notifications'>('general');

  const handleSave = async () => {
    setError(null);
    setSuccess(null);
    if (adminUser.role !== 'superadmin') {
      setError('Only Super Admins can modify global settings.');
      return;
    }

    setSaving(true);
    try {
      await updateSettings(localSettings, adminUser.uid);
      setSuccess('Settings updated successfully!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      setError(handleFirestoreError(error, OperationType.WRITE, 'settings/global'));
    } finally {
      setSaving(false);
    }
  };

  const toggleFeature = (feature: keyof PlatformSettings['features']) => {
    setLocalSettings(prev => ({
      ...prev,
      features: {
        ...prev.features,
        [feature]: !prev.features[feature]
      }
    }));
  };

  const updateGeneral = (field: keyof PlatformSettings['general'], value: any) => {
    setLocalSettings(prev => ({
      ...prev,
      general: {
        ...prev.general,
        [field]: value
      }
    }));
  };

  const updateSecurity = (field: keyof PlatformSettings['security'], value: any) => {
    setLocalSettings(prev => ({
      ...prev,
      security: {
        ...prev.security,
        [field]: value
      }
    }));
  };

  const updatePayments = (field: keyof PlatformSettings['payments'], value: any) => {
    setLocalSettings(prev => ({
      ...prev,
      payments: {
        ...prev.payments,
        [field]: value
      }
    }));
  };

  const updateAds = (field: keyof PlatformSettings['ads'], value: any) => {
    setLocalSettings(prev => ({
      ...prev,
      ads: {
        ...prev.ads,
        [field]: value
      }
    }));
  };

  const updateNotifications = (field: keyof PlatformSettings['notifications'], value: any) => {
    setLocalSettings(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [field]: value
      }
    }));
  };

  const categories = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'features', label: 'Features', icon: Zap },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'ads', label: 'Ads & Monetization', icon: Layout },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  const Toggle = ({ enabled, onToggle, label, description }: { enabled: boolean, onToggle: () => void, label: string, description?: string }) => (
    <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
      <div>
        <p className="text-sm font-bold text-zinc-900">{label}</p>
        {description && <p className="text-[10px] text-zinc-500 mt-0.5">{description}</p>}
      </div>
      <button
        onClick={onToggle}
        className={`w-12 h-6 rounded-full transition-all relative ${enabled ? 'bg-zinc-900' : 'bg-zinc-200'}`}
      >
        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${enabled ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
      {/* Sidebar */}
      <div className="lg:col-span-1 space-y-2">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id as any)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeCategory === cat.id ? 'bg-zinc-900 text-white shadow-lg shadow-zinc-200' : 'text-zinc-500 hover:bg-zinc-100'
            }`}
          >
            <cat.icon size={18} />
            {cat.label}
          </button>
        ))}
        
        <div className="pt-8">
          <button
            onClick={handleSave}
            disabled={saving || adminUser.role !== 'superadmin'}
            className="w-full flex items-center justify-center gap-2 px-4 py-4 bg-emerald-600 text-white rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50"
          >
            {saving ? <RefreshCcw size={18} className="animate-spin" /> : <Save size={18} />}
            Save Changes
          </button>
          {adminUser.role !== 'superadmin' && (
            <p className="text-[10px] text-red-500 mt-2 text-center font-bold uppercase tracking-tight">
              Super Admin Access Required
            </p>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="lg:col-span-3 space-y-8">
        {error && (
          <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
            <AlertTriangle size={20} />
            <p className="text-sm font-bold">{error}</p>
            <button onClick={() => setError(null)} className="ml-auto text-xs font-bold uppercase tracking-widest">Dismiss</button>
          </div>
        )}
        {success && (
          <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center gap-3 text-emerald-600">
            <Shield size={20} />
            <p className="text-sm font-bold">{success}</p>
          </div>
        )}
        {activeCategory === 'general' && (
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-bold text-zinc-900">General Settings</h2>
              <p className="text-sm text-zinc-500">Basic platform identity and behavior.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Site Name</label>
                <input 
                  type="text" 
                  value={localSettings.general.siteName}
                  onChange={(e) => updateGeneral('siteName', e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Default Currency</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={localSettings.general.currency}
                    onChange={(e) => updateGeneral('currency', e.target.value)}
                    className="flex-1 px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    placeholder="USD"
                  />
                  <input 
                    type="text" 
                    value={localSettings.general.currencySymbol}
                    onChange={(e) => updateGeneral('currencySymbol', e.target.value)}
                    className="w-16 px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 text-center"
                    placeholder="$"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Logo URL</label>
                <input 
                  type="text" 
                  value={localSettings.general.logoUrl}
                  onChange={(e) => updateGeneral('logoUrl', e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Favicon URL</label>
                <input 
                  type="text" 
                  value={localSettings.general.faviconUrl}
                  onChange={(e) => updateGeneral('faviconUrl', e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
            </div>

            <div className="p-6 bg-amber-50 border border-amber-100 rounded-3xl">
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="text-amber-600" size={20} />
                <h3 className="font-bold text-amber-900">Maintenance Mode</h3>
              </div>
              <Toggle 
                enabled={localSettings.general.maintenanceMode}
                onToggle={() => updateGeneral('maintenanceMode', !localSettings.general.maintenanceMode)}
                label="Enable Maintenance Mode"
                description="When enabled, only admins can access the platform. All other users will see a maintenance screen."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Max File Upload (MB)</label>
                <input 
                  type="number" 
                  value={localSettings.general.maxFileUploadSize}
                  onChange={(e) => updateGeneral('maxFileUploadSize', parseInt(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Tasks Per Page</label>
                <input 
                  type="number" 
                  value={localSettings.general.paginationLimitTasks}
                  onChange={(e) => updateGeneral('paginationLimitTasks', parseInt(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
            </div>
          </div>
        )}

        {activeCategory === 'features' && (
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-bold text-zinc-900">Feature Toggles</h2>
              <p className="text-sm text-zinc-500">Enable or disable core platform functionality instantly.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Toggle 
                enabled={localSettings.features.registration} 
                onToggle={() => toggleFeature('registration')} 
                label="User Registration" 
                description="Allow new users to create accounts."
              />
              <Toggle 
                enabled={localSettings.features.login} 
                onToggle={() => toggleFeature('login')} 
                label="User Login" 
                description="Allow existing users to sign in."
              />
              <Toggle 
                enabled={localSettings.features.taskPosting} 
                onToggle={() => toggleFeature('taskPosting')} 
                label="Task Posting" 
                description="Allow verified users to create new tasks."
              />
              <Toggle 
                enabled={localSettings.features.taskSubmissions} 
                onToggle={() => toggleFeature('taskSubmissions')} 
                label="Task Submissions" 
                description="Allow workers to submit task proofs."
              />
              <Toggle 
                enabled={localSettings.features.withdrawals} 
                onToggle={() => toggleFeature('withdrawals')} 
                label="Withdrawals" 
                description="Allow users to request payouts."
              />
              <Toggle 
                enabled={localSettings.features.deposits} 
                onToggle={() => toggleFeature('deposits')} 
                label="Deposits" 
                description="Allow users to add funds to their wallet."
              />
              <Toggle 
                enabled={localSettings.features.referralSystem} 
                onToggle={() => toggleFeature('referralSystem')} 
                label="Referral System" 
                description="Enable user referral tracking."
              />
              <Toggle 
                enabled={localSettings.features.adsSystem} 
                onToggle={() => toggleFeature('adsSystem')} 
                label="Ads System" 
                description="Enable platform-wide advertisement system."
              />
              <Toggle 
                enabled={localSettings.features.profileEditing} 
                onToggle={() => toggleFeature('profileEditing')} 
                label="Profile Editing" 
                description="Allow users to modify their profile details."
              />
            </div>
          </div>
        )}

        {activeCategory === 'security' && (
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-bold text-zinc-900">Security Settings</h2>
              <p className="text-sm text-zinc-500">Protect the platform and user data.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Toggle 
                enabled={localSettings.security.twoFactorAuth}
                onToggle={() => updateSecurity('twoFactorAuth', !localSettings.security.twoFactorAuth)}
                label="Enforce 2FA"
                description="Require all users to setup Two-Factor Authentication."
              />
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Min Password Length</label>
                <input 
                  type="number" 
                  value={localSettings.security.minPasswordLength}
                  onChange={(e) => updateSecurity('minPasswordLength', parseInt(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <Toggle 
                enabled={localSettings.security.requireSpecialCharacters}
                onToggle={() => updateSecurity('requireSpecialCharacters', !localSettings.security.requireSpecialCharacters)}
                label="Require Special Characters"
                description="Force passwords to include symbols and numbers."
              />
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Login Attempt Limit</label>
                <input 
                  type="number" 
                  value={localSettings.security.loginAttemptLimit}
                  onChange={(e) => updateSecurity('loginAttemptLimit', parseInt(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
            </div>

            <div className="p-6 bg-zinc-50 border border-zinc-100 rounded-3xl space-y-4">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Globe size={16} className="text-zinc-400" />
                IP Management
              </h3>
              <Toggle 
                enabled={localSettings.security.ipBlockingEnabled}
                onToggle={() => updateSecurity('ipBlockingEnabled', !localSettings.security.ipBlockingEnabled)}
                label="Enable IP Blocking"
                description="Block access from specific IP addresses."
              />
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Blocked IPs (Comma separated)</label>
                <textarea 
                  value={localSettings.security.blockedIps.join(', ')}
                  onChange={(e) => updateSecurity('blockedIps', e.target.value.split(',').map(s => s.trim()))}
                  className="w-full px-4 py-3 bg-white border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 h-24"
                  placeholder="192.168.1.1, 10.0.0.1"
                />
              </div>
            </div>
          </div>
        )}

        {activeCategory === 'payments' && (
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-bold text-zinc-900">Payment Settings</h2>
              <p className="text-sm text-zinc-500">Configure financial limits and methods.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Toggle 
                enabled={localSettings.payments.methods.bankTransfer}
                onToggle={() => updatePayments('methods', { ...localSettings.payments.methods, bankTransfer: !localSettings.payments.methods.bankTransfer })}
                label="Bank Transfer"
              />
              <Toggle 
                enabled={localSettings.payments.methods.walletSystem}
                onToggle={() => updatePayments('methods', { ...localSettings.payments.methods, walletSystem: !localSettings.payments.methods.walletSystem })}
                label="Wallet System"
              />
              <Toggle 
                enabled={localSettings.payments.methods.paypalEmail}
                onToggle={() => updatePayments('methods', { ...localSettings.payments.methods, paypalEmail: !localSettings.payments.methods.paypalEmail })}
                label="PayPal"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Min Withdrawal</label>
                <input 
                  type="number" 
                  value={localSettings.payments.minWithdrawal}
                  onChange={(e) => updatePayments('minWithdrawal', parseFloat(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Max Withdrawal</label>
                <input 
                  type="number" 
                  value={localSettings.payments.maxWithdrawal}
                  onChange={(e) => updatePayments('maxWithdrawal', parseFloat(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1">Transaction Fee (%)</label>
                <input 
                  type="number" 
                  value={localSettings.payments.transactionFeePercentage}
                  onChange={(e) => updatePayments('transactionFeePercentage', parseFloat(e.target.value))}
                  className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <Toggle 
                enabled={localSettings.payments.manualWithdrawalApproval}
                onToggle={() => updatePayments('manualWithdrawalApproval', !localSettings.payments.manualWithdrawalApproval)}
                label="Manual Approval"
                description="Require admin to manually approve every withdrawal."
              />
            </div>
          </div>
        )}

        {activeCategory === 'ads' && (
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-bold text-zinc-900">Ads & Monetization</h2>
              <p className="text-sm text-zinc-500">Manage platform advertisements.</p>
            </header>

            <Toggle 
              enabled={localSettings.ads.enabled}
              onToggle={() => updateAds('enabled', !localSettings.ads.enabled)}
              label="Enable Ads System"
              description="Global switch for the advertisement system."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Toggle 
                enabled={localSettings.ads.regionBasedControl}
                onToggle={() => updateAds('regionBasedControl', !localSettings.ads.regionBasedControl)}
                label="Region-Based Ads"
                description="Show ads based on user's IP/Region."
              />
              <Toggle 
                enabled={localSettings.ads.showToPremiumOnly}
                onToggle={() => updateAds('showToPremiumOnly', !localSettings.ads.showToPremiumOnly)}
                label="Premium Only"
                description="Only show ads to users with premium status (if applicable)."
              />
            </div>

            <div className="p-6 bg-zinc-50 border border-zinc-100 rounded-3xl space-y-4">
              <h3 className="font-bold text-sm">Ad Placements</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Toggle 
                  enabled={localSettings.ads.placements.dashboard}
                  onToggle={() => updateAds('placements', { ...localSettings.ads.placements, dashboard: !localSettings.ads.placements.dashboard })}
                  label="Dashboard Placement"
                />
                <Toggle 
                  enabled={localSettings.ads.placements.taskPages}
                  onToggle={() => updateAds('placements', { ...localSettings.ads.placements, taskPages: !localSettings.ads.placements.taskPages })}
                  label="Task Pages Placement"
                />
              </div>
            </div>
          </div>
        )}

        {activeCategory === 'notifications' && (
          <div className="space-y-6">
            <header>
              <h2 className="text-xl font-bold text-zinc-900">Notification Settings</h2>
              <p className="text-sm text-zinc-500">Configure in-app notification triggers.</p>
            </header>

            <Toggle 
              enabled={localSettings.notifications.enabled}
              onToggle={() => updateNotifications('enabled', !localSettings.notifications.enabled)}
              label="Enable In-App Notifications"
              description="Global switch for the notification system."
            />

            <div className="p-6 bg-zinc-50 border border-zinc-100 rounded-3xl space-y-4">
              <h3 className="font-bold text-sm">Notification Triggers</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Toggle 
                  enabled={localSettings.notifications.triggers.newTask}
                  onToggle={() => updateNotifications('triggers', { ...localSettings.notifications.triggers, newTask: !localSettings.notifications.triggers.newTask })}
                  label="New Task"
                />
                <Toggle 
                  enabled={localSettings.notifications.triggers.taskStatusChange}
                  onToggle={() => updateNotifications('triggers', { ...localSettings.notifications.triggers, taskStatusChange: !localSettings.notifications.triggers.taskStatusChange })}
                  label="Status Change"
                />
                <Toggle 
                  enabled={localSettings.notifications.triggers.paymentUpdates}
                  onToggle={() => updateNotifications('triggers', { ...localSettings.notifications.triggers, paymentUpdates: !localSettings.notifications.triggers.paymentUpdates })}
                  label="Payment Updates"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
