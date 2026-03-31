import React, { useState, useEffect } from 'react';
import { UserProfile, Task, Withdrawal, AuditLog } from '../types';
import { db, logAuditAction, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, onSnapshot, doc, updateDoc, increment, orderBy, limit } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Users, ShoppingBag, Wallet, CheckCircle, X, ShieldAlert, TrendingUp, Ban, UserCheck, Eye, Trash2, AlertTriangle, ShieldCheck, XCircle, Settings as SettingsIcon } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import AdminSettings from './AdminSettings';
import { useSettings } from '../context/SettingsContext';

interface AdminDashboardProps {
  user: UserProfile;
  onImpersonate: (user: UserProfile | null) => void;
}

export default function AdminDashboard({ user: adminUser, onImpersonate }: AdminDashboardProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'tasks' | 'withdrawals' | 'fraud' | 'verifications' | 'settings'>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { settings } = useSettings();

  useEffect(() => {
    // Only attach listeners if user is actually an admin
    if (adminUser.role !== 'admin' && adminUser.role !== 'superadmin') {
      setLoading(false);
      return;
    }

    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ ...doc.data() } as UserProfile)));
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'users'));
    });
    const unsubTasks = onSnapshot(collection(db, 'tasks'), (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'tasks'));
    });
    const unsubWithdrawals = onSnapshot(collection(db, 'withdrawals'), (snapshot) => {
      setWithdrawals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Withdrawal)));
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'withdrawals'));
    });
    const unsubLogs = onSnapshot(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50)), (snapshot) => {
      setAuditLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditLog)));
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'audit_logs'));
    });

    setLoading(false);
    return () => {
      unsubUsers();
      unsubTasks();
      unsubWithdrawals();
      unsubLogs();
    };
  }, [adminUser.role]);

  const handleUserAction = async (userId: string, action: 'verify' | 'block' | 'unblock' | 'makeAdmin' | 'removeAdmin' | 'rejectVerification') => {
    const userRef = doc(db, 'users', userId);
    const targetUser = users.find(u => u.uid === userId);
    
    if (!targetUser) return;
    
    // Super Admin protection
    if (targetUser.role === 'superadmin' && adminUser.role !== 'superadmin') {
      alert('Admins cannot modify Super Admins.');
      return;
    }

    try {
      let updates: Partial<UserProfile> = {};
      switch (action) {
        case 'verify': 
          updates = { isVerified: true, role: 'verified', verificationStatus: 'approved' }; 
          break;
        case 'rejectVerification':
          updates = { verificationStatus: 'rejected' };
          break;
        case 'block': updates = { isBlocked: true }; break;
        case 'unblock': updates = { isBlocked: false }; break;
        case 'makeAdmin': 
          if (adminUser.role !== 'superadmin') return;
          updates = { role: 'admin' }; 
          break;
        case 'removeAdmin':
          if (adminUser.role !== 'superadmin') return;
          updates = { role: 'user' };
          break;
      }
      await updateDoc(userRef, updates);
      await logAuditAction(adminUser.uid, `ADMIN_ACTION_${action.toUpperCase()}`, `Admin performed ${action} on user ${userId}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleApproveWithdrawal = async (withdrawal: Withdrawal) => {
    try {
      await updateDoc(doc(db, 'withdrawals', withdrawal.id), { status: 'approved' });
      await logAuditAction(adminUser.uid, 'WITHDRAWAL_APPROVED', `Admin approved withdrawal ${withdrawal.id}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `withdrawals/${withdrawal.id}`);
    }
  };

  const handleRejectWithdrawal = async (withdrawal: Withdrawal) => {
    try {
      await updateDoc(doc(db, 'withdrawals', withdrawal.id), { status: 'rejected' });
      await updateDoc(doc(db, 'users', withdrawal.userId), {
        walletBalance: increment(withdrawal.amount)
      });
      await logAuditAction(adminUser.uid, 'WITHDRAWAL_REJECTED', `Admin rejected withdrawal ${withdrawal.id}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `withdrawals/${withdrawal.id}`);
    }
  };

  const verificationRequests = users.filter(u => u.verificationStatus === 'pending');

  if (loading) return <div className="p-8 text-center">Loading Admin Panel...</div>;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Admin Control</h1>
        <p className="text-zinc-500 mt-1">Manage platform users, tasks, and financial operations.</p>
      </header>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
          <AlertTriangle size={20} />
          <p className="text-sm font-bold">{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-xs font-bold uppercase tracking-widest">Dismiss</button>
        </div>
      )}

      <div className="flex items-center gap-4 p-1 bg-zinc-100 rounded-2xl w-fit">
        {[
          { id: 'users', label: 'Users', icon: Users },
          { id: 'verifications', label: 'Verifications', icon: ShieldCheck, count: verificationRequests.length },
          { id: 'tasks', label: 'Tasks', icon: ShoppingBag },
          { id: 'withdrawals', label: 'Withdrawals', icon: Wallet },
          { id: 'fraud', label: 'Fraud Detection', icon: ShieldAlert },
          { id: 'settings', label: 'Platform Settings', icon: SettingsIcon },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === tab.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <tab.icon size={18} />
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className="ml-1 px-2 py-0.5 bg-red-500 text-white text-[10px] rounded-full">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50 overflow-hidden">
        {activeTab === 'users' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-100">
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">User</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Role</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Balance</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center font-bold text-zinc-500 overflow-hidden">
                        {u.photoURL ? <img src={u.photoURL} alt="" className="w-full h-full object-cover" /> : u.email[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-zinc-900">{u.displayName || u.email}</p>
                        <p className="text-[10px] text-zinc-400 font-mono">{u.uid.slice(0, 8)}...</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${
                      u.role === 'superadmin' ? 'bg-purple-100 text-purple-700' :
                      u.role === 'admin' ? 'bg-blue-100 text-blue-700' :
                      u.role === 'verified' ? 'bg-green-100 text-green-700' : 'bg-zinc-100 text-zinc-700'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      {u.isVerified ? (
                        <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full w-fit">Verified</span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 bg-amber-100 text-amber-700 rounded-full w-fit">Unverified</span>
                      )}
                      {u.isBlocked && (
                        <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 bg-red-100 text-red-700 rounded-full w-fit">Blocked</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm font-bold">${u.walletBalance.toFixed(2)}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => onImpersonate(u)}
                        className="p-2 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
                        title="Impersonate"
                      >
                        <Eye size={16} />
                      </button>
                      {!u.isVerified && (
                        <button 
                          onClick={() => handleUserAction(u.uid, 'verify')}
                          className="p-2 text-green-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="Verify User"
                        >
                          <UserCheck size={16} />
                        </button>
                      )}
                      {u.isBlocked ? (
                        <button 
                          onClick={() => handleUserAction(u.uid, 'unblock')}
                          className="p-2 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
                          title="Unblock"
                        >
                          <CheckCircle size={16} />
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleUserAction(u.uid, 'block')}
                          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Block User"
                        >
                          <Ban size={16} />
                        </button>
                      )}
                      {adminUser.role === 'superadmin' && u.role !== 'superadmin' && (
                        <button 
                          onClick={() => handleUserAction(u.uid, u.role === 'admin' ? 'removeAdmin' : 'makeAdmin')}
                          className="p-2 text-purple-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                          title={u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                        >
                          <ShieldCheck size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'verifications' && (
          <div className="p-8">
            {verificationRequests.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {verificationRequests.map((user) => (
                  <div key={user.uid} className="p-6 bg-zinc-50 rounded-3xl border border-zinc-100 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center overflow-hidden shadow-sm">
                        {user.photoURL ? <img src={user.photoURL} alt="" className="w-full h-full object-cover" /> : <Users size={24} className="text-zinc-400" />}
                      </div>
                      <div>
                        <p className="font-bold text-zinc-900">{user.displayName || 'Anonymous'}</p>
                        <p className="text-xs text-zinc-500">{user.email}</p>
                        <p className="text-[10px] font-bold text-zinc-400 uppercase mt-1">Requested {formatDistanceToNow(new Date(user.createdAt), { addSuffix: true })}</p>
                        {user.verificationDocs && user.verificationDocs.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {user.verificationDocs.map((doc, idx) => (
                              <a 
                                key={idx} 
                                href={doc} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="px-2 py-1 bg-white border border-zinc-200 rounded-lg text-[10px] font-bold text-zinc-600 hover:bg-zinc-100 transition-colors flex items-center gap-1"
                              >
                                <Eye size={10} />
                                Doc {idx + 1}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleUserAction(user.uid, 'rejectVerification')}
                        className="p-3 text-red-600 hover:bg-red-100 rounded-2xl transition-colors"
                        title="Reject"
                      >
                        <XCircle size={24} />
                      </button>
                      <button 
                        onClick={() => handleUserAction(user.uid, 'verify')}
                        className="p-3 bg-zinc-900 text-white hover:bg-zinc-800 rounded-2xl transition-all shadow-lg shadow-zinc-200"
                        title="Approve"
                      >
                        <CheckCircle size={24} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <ShieldCheck size={48} className="mx-auto text-zinc-200 mb-4" />
                <p className="text-zinc-500 font-medium">No pending verification requests.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'tasks' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-100">
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Task</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Creator</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Reward</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-zinc-900">{t.title}</p>
                    <p className="text-[10px] text-zinc-400">{formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}</p>
                  </td>
                  <td className="px-6 py-4 text-xs text-zinc-500">{t.creatorId.slice(0, 8)}...</td>
                  <td className="px-6 py-4 text-sm font-bold">${t.payment.toFixed(2)}</td>
                  <td className="px-6 py-4">
                    <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-1 bg-zinc-100 rounded-full">{t.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    <button 
                      onClick={async () => {
                        if (confirm('Are you sure you want to remove this task?')) {
                          await updateDoc(doc(db, 'tasks', t.id), { status: 'removed' });
                        }
                      }}
                      className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'withdrawals' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-100">
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">User</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Amount</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Status</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Date</th>
                <th className="px-6 py-4 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {withdrawals.map((w) => (
                <tr key={w.id} className="hover:bg-zinc-50 transition-colors">
                  <td className="px-6 py-4 text-xs text-zinc-500">{w.userId.slice(0, 8)}...</td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-zinc-900">${w.amount.toFixed(2)}</p>
                    {w.paymentMethod && (
                      <p className="text-[10px] text-zinc-400 uppercase tracking-widest">{w.paymentMethod.type}: {w.paymentMethod.details}</p>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${
                      w.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                      w.status === 'rejected' ? 'bg-red-100 text-red-700' :
                      'bg-amber-100 text-amber-700'
                    }`}>
                      {w.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-zinc-400">{new Date(w.createdAt).toLocaleDateString()}</td>
                  <td className="px-6 py-4">
                    {w.status === 'pending' && (
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleApproveWithdrawal(w)}
                          className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-100 transition-colors"
                        >
                          <CheckCircle size={18} />
                        </button>
                        <button 
                          onClick={() => handleRejectWithdrawal(w)}
                          className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-colors"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'fraud' && (
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-zinc-50 p-6 rounded-2xl border border-zinc-100">
                <div className="flex items-center gap-3 mb-2">
                  <AlertTriangle className="text-orange-500" size={20} />
                  <h3 className="font-bold text-sm">Security Alerts</h3>
                </div>
                <p className="text-2xl font-bold">0</p>
                <p className="text-xs text-zinc-500 mt-1">Suspicious activities detected</p>
              </div>
              <div className="bg-zinc-50 p-6 rounded-2xl border border-zinc-100">
                <div className="flex items-center gap-3 mb-2">
                  <ShieldCheck className="text-green-500" size={20} />
                  <h3 className="font-bold text-sm">Audit Logs</h3>
                </div>
                <p className="text-2xl font-bold">{auditLogs.length}</p>
                <p className="text-xs text-zinc-500 mt-1">Total system events logged</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-100 overflow-hidden">
              <div className="p-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50">
                <h3 className="font-bold text-xs uppercase tracking-widest text-zinc-500">Recent Audit Logs</h3>
              </div>
              <div className="divide-y divide-zinc-100 max-h-[400px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="p-4 flex items-start gap-4 hover:bg-zinc-50 transition-colors">
                    <div className="p-2 bg-zinc-100 rounded-lg">
                      <ShieldCheck size={16} className="text-zinc-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-bold text-zinc-900">{log.action}</p>
                        <span className="text-[10px] text-zinc-400">{new Date(log.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-zinc-500 mb-1">{log.details}</p>
                      <p className="text-[10px] font-mono text-zinc-400">User ID: {log.userId}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="p-8">
            <AdminSettings settings={settings} adminUser={adminUser} />
          </div>
        )}
      </div>
    </div>
  );
}
