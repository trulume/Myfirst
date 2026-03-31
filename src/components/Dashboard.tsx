import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { UserProfile, Task, Submission, Notification } from '../types';
import { motion } from 'motion/react';
import { Wallet, CheckCircle, Clock, TrendingUp, Bell, ArrowRight, Star, Gift, ShieldCheck, AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useSettings } from '../context/SettingsContext';

interface DashboardProps {
  user: UserProfile;
  setView: (view: 'dashboard' | 'marketplace' | 'wallet' | 'admin' | 'submissions' | 'profile') => void;
}

export default function Dashboard({ user, setView }: DashboardProps) {
  const [recentTasks, setRecentTasks] = useState<Task[]>([]);
  const [recentSubmissions, setRecentSubmissions] = useState<Submission[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [stats, setStats] = useState({
    completed: 0,
    pending: 0,
    earned: 0,
    activeTasks: 0
  });
  const [error, setError] = useState<string | null>(null);
  const { settings } = useSettings();

  useEffect(() => {
    setError(null);
    // Stats and recent data based on role
    const unsubTasks = onSnapshot(
      query(collection(db, 'tasks'), where('status', '==', 'active'), limit(5)),
      (snapshot) => setRecentTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task))),
      (err) => {
        setError(handleFirestoreError(err, OperationType.GET, 'tasks'));
      }
    );

    const unsubSubmissions = onSnapshot(
      query(collection(db, 'submissions'), where('workerId', '==', user.uid), limit(20)),
      (snapshot) => {
        const subs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Submission));
        // Sort in memory
        subs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const recentSubs = subs.slice(0, 5);
        setRecentSubmissions(recentSubs);
        setStats(prev => ({
          ...prev,
          completed: subs.filter(s => s.status === 'approved').length,
          pending: subs.filter(s => s.status === 'pending').length,
          earned: subs.filter(s => s.status === 'approved').reduce((acc, s) => acc + (s.payment || 0), 0)
        }));
      },
      (err) => {
        setError(handleFirestoreError(err, OperationType.GET, 'submissions'));
      }
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', user.uid), limit(20)),
      (snapshot) => {
        const notifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
        // Sort in memory
        notifs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setNotifications(notifs.slice(0, 5));
      },
      (err) => {
        setError(handleFirestoreError(err, OperationType.GET, 'notifications'));
      }
    );

    return () => {
      unsubTasks();
      unsubSubmissions();
      unsubNotifications();
    };
  }, [user.uid]);

  const getRoleBadge = () => {
    switch (user.role) {
      case 'superadmin': return { label: 'SUPER ADMIN', color: 'bg-red-50 text-red-700 border-red-100' };
      case 'admin': return { label: 'ADMIN', color: 'bg-purple-50 text-purple-700 border-purple-100' };
      case 'verified': return { label: 'VERIFIED CREATOR', color: 'bg-blue-50 text-blue-700 border-blue-100' };
      default: return { label: 'USER', color: 'bg-zinc-50 text-zinc-700 border-zinc-100' };
    }
  };

  const badge = getRoleBadge();

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Welcome back, {user.displayName || user.email.split('@')[0]}!</h1>
          <p className="text-zinc-500">Here's what's happening with your account today.</p>
        </div>
        <div className="flex items-center gap-3">
          {(user.role === 'admin' || user.role === 'superadmin') && (
            <button
              onClick={() => setView('admin')}
              className="px-6 py-2.5 bg-zinc-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-200 flex items-center gap-2"
            >
              <ShieldCheck size={16} />
              Admin Dashboard
            </button>
          )}
          <div className={`px-4 py-2 rounded-xl text-xs font-bold border ${badge.color}`}>
            {badge.label}
          </div>
          {user.isBlocked && (
            <div className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold animate-pulse">
              ACCOUNT BLOCKED
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
          <AlertCircle size={20} />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Wallet Balance', value: `${settings.general.currencySymbol}${user.walletBalance.toFixed(2)}`, icon: Wallet, color: 'text-zinc-900', bg: 'bg-zinc-100' },
          { label: 'Total Earned', value: `${settings.general.currencySymbol}${stats.earned.toFixed(2)}`, icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Tasks Completed', value: stats.completed, icon: CheckCircle, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Pending Review', value: stats.pending, icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50' },
        ].map((stat, i) => (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={stat.label}
            className="bg-white p-6 rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50 hover:shadow-2xl transition-all"
          >
            <div className={`w-12 h-12 ${stat.bg} rounded-2xl flex items-center justify-center ${stat.color} mb-4`}>
              <stat.icon size={24} />
            </div>
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1">{stat.label}</p>
            <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Activity */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50 overflow-hidden">
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
              <h3 className="font-bold text-zinc-900">Recent Submissions</h3>
              <button className="text-sm font-bold text-zinc-500 hover:text-zinc-900 flex items-center gap-1 transition-colors">
                View All <ArrowRight size={14} />
              </button>
            </div>
            <div className="divide-y divide-zinc-100">
              {recentSubmissions.length > 0 ? (
                recentSubmissions.map((sub) => (
                  <div key={sub.id} className="p-6 flex items-center justify-between hover:bg-zinc-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        sub.status === 'approved' ? 'bg-emerald-50 text-emerald-600' :
                        sub.status === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-orange-50 text-orange-600'
                      }`}>
                        {sub.status === 'approved' ? <CheckCircle size={20} /> : <Clock size={20} />}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-zinc-900">Task ID: {sub.taskId.slice(0, 8)}...</p>
                        <p className="text-xs text-zinc-500">
                          {sub.createdAt ? formatDistanceToNow(new Date(sub.createdAt), { addSuffix: true }) : 'Just now'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-zinc-900">{settings.general.currencySymbol}{sub.payment?.toFixed(2) || '0.00'}</p>
                      <p className={`text-[10px] font-bold uppercase tracking-widest ${
                        sub.status === 'approved' ? 'text-emerald-600' :
                        sub.status === 'rejected' ? 'text-red-600' : 'text-orange-600'
                      }`}>{sub.status}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-12 text-center">
                  <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto mb-4 text-zinc-300">
                    <Clock size={32} />
                  </div>
                  <p className="text-zinc-500 font-medium">No recent submissions found.</p>
                </div>
              )}
            </div>
          </div>

          {/* Referral Section */}
          {settings.features.referralSystem && (
            <div className="bg-zinc-900 rounded-3xl p-8 text-white relative overflow-hidden">
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                  <Gift className="text-emerald-400" size={24} />
                  <h3 className="text-xl font-bold">Invite Friends & Earn</h3>
                </div>
                <p className="text-zinc-400 text-sm mb-6 max-w-md">
                  Share your referral code with friends. When they complete their first task, you both get a {settings.general.currencySymbol}5.00 bonus!
                </p>
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-full sm:w-auto px-6 py-3 bg-white/10 rounded-xl font-mono font-bold text-emerald-400 border border-white/10 text-center">
                    {user.referralCode || 'REF-12345'}
                  </div>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(user.referralCode || 'REF-12345');
                      alert('Referral code copied!');
                    }}
                    className="w-full sm:w-auto px-6 py-3 bg-emerald-500 text-zinc-900 rounded-xl font-bold hover:bg-emerald-400 transition-colors"
                  >
                    Copy Code
                  </button>
                </div>
              </div>
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
            </div>
          )}
        </div>

        {/* Sidebar: Notifications & Tips */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50 overflow-hidden">
            <div className="p-6 border-b border-zinc-100 flex items-center justify-between">
              <h3 className="font-bold text-zinc-900">Notifications</h3>
              <Bell size={18} className="text-zinc-400" />
            </div>
            <div className="divide-y divide-zinc-100">
              {notifications.length > 0 ? (
                notifications.map((notif) => (
                  <div key={notif.id} className="p-4 hover:bg-zinc-50 transition-colors">
                    <p className="text-sm text-zinc-900 mb-1">{notif.message}</p>
                    <p className="text-[10px] text-zinc-400">
                      {notif.createdAt ? formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true }) : 'Just now'}
                    </p>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center">
                  <p className="text-zinc-400 text-xs">No new notifications.</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-blue-600 rounded-3xl p-6 text-white shadow-xl shadow-blue-200">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-4">
              <Star size={20} />
            </div>
            <h4 className="font-bold mb-2">Pro Tip</h4>
            <p className="text-xs text-blue-100 leading-relaxed">
              Verified creators get 20% more visibility on their tasks. Apply for verification in your profile settings!
            </p>
          </div>

          {user.role === 'superadmin' && (
            <div className="bg-zinc-900 rounded-3xl p-6 text-white shadow-xl shadow-zinc-200">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-4">
                <ShieldCheck size={20} />
              </div>
              <h4 className="font-bold mb-2">Super Admin</h4>
              <p className="text-xs text-zinc-400 leading-relaxed">
                You have full control over the platform. Use the Admin Panel to manage users, tasks, and security settings.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
