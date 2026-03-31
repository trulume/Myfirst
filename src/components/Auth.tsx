import React, { useState } from 'react';
import { auth, db, googleProvider, createUserProfile } from '../firebase';
import { signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { UserRole } from '../types';
import { LogIn, UserPlus, ShieldCheck, Briefcase, User, AlertCircle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { settings } = useSettings();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLogin && !settings.features.login) {
      setError('Login is currently disabled by the administrator.');
      return;
    }

    if (!isLogin && !settings.features.registration) {
      setError('New user registration is currently disabled.');
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        await createUserProfile(
          user.uid, 
          user.email || '', 
          '', 
          '', 
          role
        );
      }
    } catch (err: any) {
      if (err.code === 'auth/invalid-credential') {
        setError(isLogin 
          ? 'Invalid email or password. If you haven\'t created an account yet, please click "Sign Up" below.' 
          : 'Registration failed. Please check your details and try again.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('This email is already registered. Please sign in instead.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.');
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    if (isLogin && !settings.features.login) {
      setError('Login is currently disabled.');
      return;
    }
    if (!isLogin && !settings.features.registration) {
      setError('Registration is currently disabled.');
      return;
    }
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      await createUserProfile(
        user.uid, 
        user.email || '', 
        user.displayName || '', 
        user.photoURL || ''
      );
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4 font-sans">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl shadow-zinc-200 border border-zinc-100 overflow-hidden"
      >
        <div className="p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold tracking-tighter text-zinc-900">{settings.general.siteName}</h1>
            <p className="text-zinc-500 mt-2 text-sm">
              {isLogin ? 'Welcome back to the marketplace' : 'Join the future of micro-tasks'}
            </p>
          </div>

          {isLogin && !settings.features.login && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
              <AlertCircle size={20} />
              <p className="text-xs font-bold uppercase tracking-widest">Login is Disabled</p>
            </div>
          )}

          {!isLogin && !settings.features.registration && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600">
              <AlertCircle size={20} />
              <p className="text-xs font-bold uppercase tracking-widest">Registration is Disabled</p>
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {!isLogin && (
              <div className="grid grid-cols-2 gap-3 mb-6">
                <button
                  type="button"
                  onClick={() => setRole('user')}
                  className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                    role === 'user' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-100 text-zinc-500 hover:border-zinc-200'
                  }`}
                >
                  <Briefcase size={20} />
                  <span className="text-xs font-bold uppercase tracking-widest">Worker</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('verified')}
                  className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                    role === 'verified' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-100 text-zinc-500 hover:border-zinc-200'
                  }`}
                >
                  <UserPlus size={20} />
                  <span className="text-xs font-bold uppercase tracking-widest">Creator</span>
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1 ml-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-zinc-50 border border-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-1 ml-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-zinc-50 border border-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 transition-all"
                required
              />
            </div>

            {error && <p className="text-red-500 text-xs font-medium text-center">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-zinc-900 text-white rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-200 disabled:opacity-50"
            >
              {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-100"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-widest font-bold">
              <span className="px-2 bg-white text-zinc-400">Or continue with</span>
            </div>
          </div>

          <button
            onClick={handleGoogleAuth}
            className="mt-6 w-full py-4 border-2 border-zinc-100 rounded-2xl flex items-center justify-center gap-3 hover:bg-zinc-50 transition-all font-bold text-sm"
          >
            <img src="https://www.google.com/favicon.ico" className="w-4 h-4" alt="Google" />
            Google Account
          </button>

          <p className="mt-8 text-center text-sm text-zinc-500">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{' '}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-zinc-900 font-bold hover:underline"
            >
              {isLogin ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
