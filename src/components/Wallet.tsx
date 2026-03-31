import React, { useState, useEffect } from 'react';
import { UserProfile, Withdrawal } from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, increment } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Wallet as WalletIcon, ArrowUpRight, ArrowDownLeft, Clock, CheckCircle, AlertCircle, Plus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useSettings } from '../context/SettingsContext';

interface WalletProps {
  user: UserProfile;
}

export default function Wallet({ user }: WalletProps) {
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeposit, setShowDeposit] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const { settings } = useSettings();

  useEffect(() => {
    const q = query(collection(db, 'withdrawals'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Withdrawal));
      setWithdrawals(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (err) => {
      setError(handleFirestoreError(err, OperationType.GET, 'withdrawals'));
    });
    return () => unsubscribe();
  }, [user.uid]);

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!settings.features.withdrawals) return setError('Withdrawals are currently disabled.');
    const val = parseFloat(amount);
    if (isNaN(val) || val <= 0) return;
    if (val > user.walletBalance) return setError('Insufficient balance.');

    setLoading(true);
    try {
      await addDoc(collection(db, 'withdrawals'), {
        userId: user.uid,
        amount: val,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      // Balance is deducted when admin approves, or now? 
      // Usually escrow/pending balance logic is better, but for simplicity:
      await updateDoc(doc(db, 'users', user.uid), {
        walletBalance: increment(-val)
      });
      setAmount('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'withdrawals/users');
    } finally {
      setLoading(false);
    }
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!settings.features.deposits) return setError('Deposits are currently disabled.');
    const val = parseFloat(depositAmount);
    if (isNaN(val) || val <= 0) return;

    setLoading(true);
    try {
      // Simulate payment gateway
      await updateDoc(doc(db, 'users', user.uid), {
        walletBalance: increment(val)
      });
      setShowDeposit(false);
      setDepositAmount('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'users');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Wallet</h1>
        <p className="text-zinc-500 mt-1">Manage your earnings and withdrawals securely.</p>
      </header>

      {error && (
        <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
          <AlertCircle size={20} />
          <p className="text-sm font-bold">{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-xs font-bold uppercase tracking-widest">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-zinc-900 rounded-[2rem] p-8 text-white shadow-2xl shadow-zinc-200 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-8">
                <div className="p-3 bg-white/10 rounded-2xl">
                  <WalletIcon size={24} />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-50">Active Balance</span>
              </div>
              <p className="text-4xl font-bold tracking-tighter">{settings.general.currencySymbol}{user.walletBalance.toFixed(2)}</p>
              <p className="text-xs text-zinc-400 mt-2">Available for withdrawal</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-8 border border-zinc-100 shadow-xl shadow-zinc-200/50">
            <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-widest mb-6">
              {user.role === 'verified' ? 'Deposit Funds' : 'Withdraw Funds'}
            </h3>
            {((user.role === 'verified' && !settings.features.deposits) || (user.role !== 'verified' && !settings.features.withdrawals)) ? (
              <div className="p-6 bg-amber-50 border border-amber-100 rounded-2xl flex items-center gap-3 text-amber-600">
                <AlertCircle size={20} />
                <p className="text-xs font-bold uppercase tracking-widest">Feature Disabled</p>
              </div>
            ) : (
              <form onSubmit={user.role === 'verified' ? handleDeposit : handleWithdraw} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1 ml-1">Amount ({settings.general.currencySymbol})</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={user.role === 'verified' ? depositAmount : amount}
                    onChange={e => user.role === 'verified' ? setDepositAmount(e.target.value) : setAmount(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    placeholder="0.00"
                  />
                </div>
                <button 
                  disabled={loading}
                  className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold text-xs uppercase tracking-widest shadow-lg shadow-zinc-200 hover:bg-zinc-800 transition-all disabled:opacity-50"
                >
                  {loading ? 'Processing...' : user.role === 'verified' ? 'Deposit Now' : 'Request Withdrawal'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-lg font-bold text-zinc-900">Transaction History</h2>
          <div className="bg-white rounded-3xl border border-zinc-100 shadow-xl shadow-zinc-200/50 overflow-hidden">
            {withdrawals.length > 0 ? (
              <div className="divide-y divide-zinc-100">
                {withdrawals.map((w) => (
                  <div key={w.id} className="p-6 flex items-center justify-between hover:bg-zinc-50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        w.status === 'approved' ? 'bg-emerald-50 text-emerald-600' :
                        w.status === 'rejected' ? 'bg-red-50 text-red-600' :
                        'bg-amber-50 text-amber-600'
                      }`}>
                        <ArrowUpRight size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-zinc-900">Withdrawal Request</p>
                        <p className="text-xs text-zinc-500">
                          {formatDistanceToNow(new Date(w.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-zinc-900">-{settings.general.currencySymbol}{w.amount.toFixed(2)}</p>
                      <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full ${
                        w.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                        w.status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {w.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center">
                <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center mx-auto mb-4 text-zinc-300">
                  <Clock size={32} />
                </div>
                <p className="text-zinc-500 font-medium">No transactions yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
