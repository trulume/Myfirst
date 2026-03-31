import React, { useState, useEffect } from 'react';
import { auth, db, createUserProfile, logAuditAction } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { UserProfile } from './types';
import Layout from './components/Layout';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import TaskMarketplace from './components/TaskMarketplace';
import Wallet from './components/Wallet';
import AdminDashboard from './components/AdminDashboard';
import SubmissionList from './components/SubmissionList';
import Profile from './components/Profile';
import { motion, AnimatePresence } from 'motion/react';
import ErrorBoundary from './components/ErrorBoundary';
import { useSettings } from './context/SettingsContext';
import { AlertCircle, Hammer } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [impersonatedUser, setImpersonatedUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dashboard' | 'marketplace' | 'wallet' | 'admin' | 'submissions' | 'profile'>('dashboard');
  const [twoFactorVerified, setTwoFactorVerified] = useState(false);
  const { settings, loading: settingsLoading } = useSettings();

  console.log("App rendering, user:", user?.uid, "loading:", loading, "settingsLoading:", settingsLoading);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          console.log("User logged in:", firebaseUser.uid);
          const profile = await createUserProfile(
            firebaseUser.uid, 
            firebaseUser.email || '', 
            firebaseUser.displayName || '', 
            firebaseUser.photoURL || ''
          );
          setUser(profile);
          
          // Real-time profile updates
          const unsubProfile = onSnapshot(doc(db, 'users', firebaseUser.uid), (doc) => {
            if (doc.exists()) {
              const data = doc.data() as UserProfile;
              setUser(data);
              if (!data.twoFactorEnabled) {
                setTwoFactorVerified(true);
              }
            }
          }, (err) => {
            console.error("Profile snapshot error:", err);
            // Don't show full JSON error here to avoid scaring user on initial load
            // but log it for debugging
          });
          setLoading(false);
          return () => unsubProfile();
        } else {
          console.log("No user logged in");
          setUser(null);
          setImpersonatedUser(null);
          setTwoFactorVerified(false);
          setLoading(false);
        }
      } catch (err) {
        console.error("Auth state change error:", err);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const activeUser = impersonatedUser || user;

  if (loading || settingsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-4 border-zinc-900 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  // Maintenance Mode Check
  if (settings.general.maintenanceMode && (!user || (user.role !== 'admin' && user.role !== 'superadmin'))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-12 text-center border border-zinc-100"
        >
          <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Hammer className="text-amber-600" size={40} />
          </div>
          <h2 className="text-3xl font-bold text-zinc-900 mb-4">Under Maintenance</h2>
          <p className="text-zinc-500 mb-8 leading-relaxed">
            {settings.general.siteName} is currently undergoing scheduled maintenance to improve your experience. We'll be back online shortly.
          </p>
          <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Estimated Time</p>
            <p className="text-sm font-bold text-zinc-900 mt-1">Coming back soon</p>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  if (user.twoFactorEnabled && !twoFactorVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Two-Factor Authentication</h2>
          <p className="text-zinc-600 mb-6">Please enter the code from your authenticator app.</p>
          <input 
            type="text" 
            placeholder="000000" 
            className="w-full px-4 py-3 border rounded-xl mb-4 text-center text-2xl tracking-widest"
            maxLength={6}
          />
          <button 
            onClick={() => setTwoFactorVerified(true)}
            className="w-full bg-zinc-900 text-white py-3 rounded-xl font-semibold hover:bg-zinc-800 transition-colors"
          >
            Verify
          </button>
        </div>
      </div>
    );
  }

  if (user.isBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border-t-4 border-red-600">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Account Blocked</h2>
          <p className="text-zinc-600 mb-6">Your account has been suspended for violating our terms of service.</p>
          <button 
            onClick={() => auth.signOut()}
            className="w-full bg-zinc-900 text-white py-3 rounded-xl font-semibold hover:bg-zinc-800 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const handleImpersonate = async (targetUser: UserProfile | null) => {
    if (user.role === 'admin' || user.role === 'superadmin') {
      setImpersonatedUser(targetUser);
      if (targetUser) {
        await logAuditAction(user.uid, 'IMPERSONATION_START', `Admin impersonating user: ${targetUser.uid}`);
      } else {
        await logAuditAction(user.uid, 'IMPERSONATION_END', 'Admin stopped impersonation');
      }
    }
  };

  return (
    <ErrorBoundary>
      <Layout 
        user={activeUser} 
        currentView={view} 
        setView={setView}
        isImpersonating={!!impersonatedUser}
        onStopImpersonating={() => handleImpersonate(null)}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
          >
            {view === 'dashboard' && <Dashboard user={activeUser} setView={setView} />}
            {view === 'marketplace' && <TaskMarketplace user={activeUser} />}
            {view === 'wallet' && <Wallet user={activeUser} />}
            {view === 'submissions' && <SubmissionList user={activeUser} />}
            {view === 'admin' && (user.role === 'admin' || user.role === 'superadmin') && (
              <AdminDashboard user={user} onImpersonate={handleImpersonate} />
            )}
            {view === 'profile' && <Profile userProfile={activeUser} />}
          </motion.div>
        </AnimatePresence>
      </Layout>
    </ErrorBoundary>
  );
}
