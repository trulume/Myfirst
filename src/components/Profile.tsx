import React, { useState } from 'react';
import { UserProfile } from '../types';
import { db, auth, logAuditAction, handleFirestoreError, OperationType } from '../firebase';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { sendPasswordResetEmail } from 'firebase/auth';
import { User, Shield, Key, Mail, Globe, UserCheck, Smartphone, AlertCircle, CheckCircle, FileText, Plus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSettings } from '../context/SettingsContext';

interface ProfileProps {
  userProfile: UserProfile;
}

export default function Profile({ userProfile }: ProfileProps) {
  const [displayName, setDisplayName] = useState(userProfile.displayName || '');
  const [photoURL, setPhotoURL] = useState(userProfile.photoURL || '');
  const [region, setRegion] = useState(userProfile.region || 'Global');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [docUrl, setDocUrl] = useState('');
  const { settings } = useSettings();

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.features.profileEditing) return alert('Profile editing is currently disabled.');
    setLoading(true);
    setMessage(null);
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        displayName,
        photoURL,
        region,
      });
      await logAuditAction(userProfile.uid, 'PROFILE_UPDATE', 'User updated profile info');
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
      setMessage({ type: 'error', text: 'Failed to update profile.' });
    } finally {
      setLoading(false);
    }
  };

  const handleAddDoc = async () => {
    if (!docUrl) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        verificationDocs: arrayUnion(docUrl)
      });
      setDocUrl('');
      setMessage({ type: 'success', text: 'Document added for verification!' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setLoading(true);
    setMessage(null);
    try {
      await sendPasswordResetEmail(auth, userProfile.email);
      setMessage({ type: 'success', text: 'Password reset email sent! Please check your inbox.' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'auth/password-reset');
      setMessage({ type: 'error', text: 'Failed to send reset email.' });
    } finally {
      setLoading(false);
    }
  };

  const requestVerification = async () => {
    if (!userProfile.verificationDocs || userProfile.verificationDocs.length === 0) {
      return setMessage({ type: 'error', text: 'Please upload at least one document for verification.' });
    }
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        verificationStatus: 'pending'
      });
      await logAuditAction(userProfile.uid, 'VERIFICATION_REQUEST', 'User requested account verification');
      setMessage({ type: 'success', text: 'Verification request submitted!' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
      setMessage({ type: 'error', text: 'Failed to submit request.' });
    } finally {
      setLoading(false);
    }
  };

  const toggle2FA = async () => {
    setLoading(true);
    try {
      const newState = !userProfile.twoFactorEnabled;
      await updateDoc(doc(db, 'users', userProfile.uid), {
        twoFactorEnabled: newState,
        twoFactorSecret: newState ? 'MOCK_SECRET_123456' : null
      });
      await logAuditAction(userProfile.uid, '2FA_TOGGLE', `User ${newState ? 'enabled' : 'disabled'} 2FA`);
      setShow2FAModal(false);
      setMessage({ type: 'success', text: `2FA ${newState ? 'enabled' : 'disabled'} successfully!` });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
      setMessage({ type: 'error', text: 'Failed to toggle 2FA.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-zinc-900">Profile Settings</h1>
          <p className="text-zinc-500">Manage your account information and security</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Info */}
        <div className="lg:col-span-2 space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-8 rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100"
          >
            <div className="flex items-center gap-3 mb-6">
              <User className="w-6 h-6 text-zinc-900" />
              <h2 className="text-xl font-bold">Personal Information</h2>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-6">
              {!settings.features.profileEditing && (
                <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex items-center gap-3 text-amber-600 mb-6">
                  <AlertCircle size={20} />
                  <p className="text-xs font-bold uppercase tracking-widest">Profile Editing is Disabled</p>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Display Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={!settings.features.profileEditing}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:ring-2 focus:ring-zinc-900 outline-none disabled:opacity-50"
                    placeholder="Your Name"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Email Address</label>
                  <div className="flex items-center gap-2 px-4 py-3 bg-zinc-100 border border-zinc-100 rounded-xl text-zinc-500">
                    <Mail className="w-4 h-4" />
                    <span className="text-sm">{userProfile.email}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Region</label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    disabled={!settings.features.profileEditing}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:ring-2 focus:ring-zinc-900 outline-none disabled:opacity-50"
                  >
                    <option value="Global">Global</option>
                    <option value="US">United States</option>
                    <option value="EU">Europe</option>
                    <option value="AS">Asia</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Avatar URL</label>
                  <input
                    type="text"
                    value={photoURL}
                    onChange={(e) => setPhotoURL(e.target.value)}
                    disabled={!settings.features.profileEditing}
                    className="w-full px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:ring-2 focus:ring-zinc-900 outline-none disabled:opacity-50"
                    placeholder="https://example.com/avatar.jpg"
                  />
                </div>
              </div>

              {message && (
                <div className={`p-4 rounded-xl text-sm font-medium flex items-center gap-2 ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                  {message.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
                  {message.text}
                </div>
              )}

              {settings.features.profileEditing && (
                <button
                  type="submit"
                  disabled={loading}
                  className="bg-zinc-900 text-white px-8 py-3 rounded-xl font-bold hover:bg-zinc-800 transition-all shadow-lg shadow-zinc-200 disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              )}
            </form>
          </motion.div>

          {/* Security */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white p-8 rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100"
          >
            <div className="flex items-center gap-3 mb-6">
              <Shield className="w-6 h-6 text-zinc-900" />
              <h2 className="text-xl font-bold">Security & Privacy</h2>
            </div>

            <div className="space-y-6">
              <div className="flex items-center justify-between p-6 bg-zinc-50 rounded-2xl border border-zinc-100">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white rounded-xl shadow-sm">
                    <Smartphone className="w-5 h-5 text-zinc-900" />
                  </div>
                  <div>
                    <p className="font-bold text-zinc-900">Two-Factor Authentication</p>
                    <p className="text-sm text-zinc-500">Add an extra layer of security to your account</p>
                  </div>
                </div>
                <button
                  onClick={() => setShow2FAModal(true)}
                  className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${
                    userProfile.twoFactorEnabled 
                      ? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-100' 
                      : 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-lg shadow-zinc-200'
                  }`}
                >
                  {userProfile.twoFactorEnabled ? 'Disable' : 'Enable'}
                </button>
              </div>

              <div className="flex items-center justify-between p-6 bg-zinc-50 rounded-2xl border border-zinc-100">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white rounded-xl shadow-sm">
                    <Key className="w-5 h-5 text-zinc-900" />
                  </div>
                  <div>
                    <p className="font-bold text-zinc-900">Password Management</p>
                    <p className="text-sm text-zinc-500">Update your account password regularly</p>
                  </div>
                </div>
                <button 
                  onClick={handleChangePassword}
                  disabled={loading}
                  className="px-6 py-2 bg-white border border-zinc-200 rounded-xl text-sm font-bold hover:bg-zinc-50 transition-all disabled:opacity-50"
                >
                  Change Password
                </button>
              </div>
            </div>
          </motion.div>

          {/* Verification Documents */}
          {!userProfile.isVerified && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-white p-8 rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100"
            >
              <div className="flex items-center gap-3 mb-6">
                <FileText className="w-6 h-6 text-zinc-900" />
                <h2 className="text-xl font-bold">Verification Documents</h2>
              </div>

              <div className="space-y-6">
                <div className="flex gap-3">
                  <input 
                    type="text" 
                    value={docUrl}
                    onChange={(e) => setDocUrl(e.target.value)}
                    placeholder="Document URL (ID Card, Passport, etc.)"
                    className="flex-1 px-4 py-3 bg-zinc-50 border border-zinc-100 rounded-xl focus:ring-2 focus:ring-zinc-900 outline-none"
                  />
                  <button 
                    onClick={handleAddDoc}
                    disabled={loading || !docUrl}
                    className="px-6 py-3 bg-zinc-900 text-white rounded-xl font-bold hover:bg-zinc-800 transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    <Plus size={18} />
                    Add
                  </button>
                </div>

                {userProfile.verificationDocs && userProfile.verificationDocs.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {userProfile.verificationDocs.map((url, idx) => (
                      <div key={idx} className="p-4 bg-zinc-50 rounded-2xl border border-zinc-100 flex items-center justify-between">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <FileText size={16} className="text-zinc-400 flex-shrink-0" />
                          <span className="text-xs font-medium text-zinc-600 truncate">{url}</span>
                        </div>
                        <button className="text-zinc-400 hover:text-red-600 transition-colors">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-zinc-900 p-8 rounded-3xl text-white shadow-2xl relative overflow-hidden"
          >
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full border-4 border-white/20 overflow-hidden mb-4 bg-zinc-800 flex items-center justify-center">
                {userProfile.photoURL ? (
                  <img src={userProfile.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-12 h-12 text-zinc-500" />
                )}
              </div>
              <h3 className="text-xl font-bold">{userProfile.displayName || 'Anonymous User'}</h3>
              <div className="mt-2 flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-[10px] font-black uppercase tracking-widest">
                <UserCheck className="w-3 h-3" />
                {userProfile.role}
              </div>
            </div>

            <div className="mt-8 space-y-4 relative z-10">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-400">Region</span>
                <div className="flex items-center gap-1 font-bold">
                  <Globe className="w-3 h-3" />
                  {userProfile.region || 'Global'}
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-400">Joined</span>
                <span className="font-bold">{new Date(userProfile.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-400">Referral Code</span>
                <span className="font-mono font-bold text-emerald-400">{userProfile.referralCode}</span>
              </div>
            </div>
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl"></div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white p-8 rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100"
          >
            <h3 className="font-bold text-zinc-900 mb-6">Account Status</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${userProfile.isVerified ? 'bg-emerald-500' : 'bg-zinc-200'}`} />
                  <span className="text-sm font-bold text-zinc-700">{userProfile.isVerified ? 'Verified Account' : 'Unverified'}</span>
                </div>
                {!userProfile.isVerified && userProfile.role === 'user' && (
                  <button 
                    onClick={requestVerification}
                    disabled={loading || userProfile.verificationStatus === 'pending'}
                    className="text-[10px] font-black uppercase tracking-widest text-blue-600 hover:text-blue-700 disabled:opacity-50"
                  >
                    {userProfile.verificationStatus === 'pending' ? 'Pending...' : 'Request Verification'}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${userProfile.isBlocked ? 'bg-red-500' : 'bg-emerald-500'}`} />
                <span className="text-sm font-bold text-zinc-700">{userProfile.isBlocked ? 'Account Blocked' : 'Active Status'}</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* 2FA Modal */}
      <AnimatePresence>
        {show2FAModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8"
            >
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-zinc-100 rounded-2xl flex items-center justify-center mx-auto text-zinc-900">
                  <Smartphone size={32} />
                </div>
                <h2 className="text-2xl font-bold text-zinc-900">
                  {userProfile.twoFactorEnabled ? 'Disable 2FA?' : 'Enable 2FA?'}
                </h2>
                <p className="text-sm text-zinc-500">
                  {userProfile.twoFactorEnabled 
                    ? 'Disabling 2FA will make your account less secure. Are you sure?' 
                    : 'Use an authenticator app to get a verification code every time you log in.'}
                </p>
              </div>

              {!userProfile.twoFactorEnabled && (
                <div className="mt-8 p-6 bg-zinc-50 rounded-2xl border border-zinc-100 text-center">
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">Secret Key</p>
                  <p className="font-mono font-bold text-zinc-900 text-lg">MOCK-2FA-KEY-123</p>
                </div>
              )}

              <div className="mt-8 flex flex-col gap-3">
                <button
                  onClick={toggle2FA}
                  disabled={loading}
                  className={`w-full py-4 rounded-xl font-bold transition-all ${
                    userProfile.twoFactorEnabled 
                      ? 'bg-red-600 text-white hover:bg-red-700' 
                      : 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-xl shadow-zinc-200'
                  }`}
                >
                  {loading ? 'Processing...' : userProfile.twoFactorEnabled ? 'Yes, Disable' : 'Enable Now'}
                </button>
                <button
                  onClick={() => setShow2FAModal(false)}
                  className="w-full py-4 text-zinc-500 font-bold hover:text-zinc-900 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
