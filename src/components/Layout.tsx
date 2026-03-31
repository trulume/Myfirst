import React from 'react';
import { UserProfile } from '../types';
import { LayoutDashboard, ShoppingBag, Wallet, ShieldCheck, LogOut, Bell, CheckCircle, User, XCircle } from 'lucide-react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useSettings } from '../context/SettingsContext';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LayoutProps {
  user: UserProfile;
  currentView: string;
  setView: (view: any) => void;
  children: React.ReactNode;
  isImpersonating?: boolean;
  onStopImpersonating?: () => void;
}

export default function Layout({ 
  user, 
  currentView, 
  setView, 
  children,
  isImpersonating,
  onStopImpersonating
}: LayoutProps) {
  const { settings } = useSettings();
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  if (user.role === 'verified' || user.role === 'admin' || user.role === 'superadmin') {
    navItems.push({ id: 'submissions', label: 'Submissions', icon: CheckCircle });
  }

  if (user.role === 'admin' || user.role === 'superadmin') {
    navItems.push({ id: 'admin', label: 'Admin', icon: ShieldCheck });
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900">
      {/* Sidebar / Desktop Nav */}
      <div className="fixed inset-y-0 left-0 w-64 bg-white border-r border-zinc-200 hidden lg:flex flex-col">
        <div className="p-6 border-b border-zinc-200 flex items-center gap-3">
          {settings.general.logoUrl ? (
            <img src={settings.general.logoUrl} alt="Logo" className="w-8 h-8 object-contain" />
          ) : (
            <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center text-white font-bold text-xs">
              {settings.general.siteName.charAt(0)}
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold tracking-tight text-zinc-900">{settings.general.siteName}</h1>
            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">Marketplace</p>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                currentView === item.id 
                  ? "bg-zinc-900 text-white shadow-lg shadow-zinc-200" 
                  : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              )}
            >
              <item.icon size={18} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-zinc-200">
          <div className="flex items-center gap-3 px-4 py-3 mb-4 bg-zinc-50 rounded-2xl border border-zinc-100">
            <div className="w-10 h-10 rounded-full bg-zinc-200 overflow-hidden flex items-center justify-center">
              {user.photoURL ? (
                <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <User className="w-6 h-6 text-zinc-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate">{user.displayName || user.email}</p>
              <p className="text-[10px] text-zinc-500 uppercase tracking-tighter">{user.role}</p>
            </div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <header className="h-16 bg-white border-b border-zinc-200 flex items-center justify-between px-8 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-widest">
              {navItems.find(i => i.id === currentView)?.label}
            </h2>
            {isImpersonating && (
              <div className="flex items-center gap-2 px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-[10px] font-bold animate-pulse">
                <ShieldCheck size={12} />
                IMPERSONATING
                <button 
                  onClick={onStopImpersonating}
                  className="ml-1 p-0.5 hover:bg-orange-200 rounded-full transition-colors"
                >
                  <XCircle size={12} />
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <button className="p-2 text-zinc-400 hover:text-zinc-900 transition-colors relative">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </button>
            <div className="h-8 w-[1px] bg-zinc-200"></div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-500">Balance:</span>
              <span className="text-sm font-bold text-zinc-900">{settings.general.currencySymbol}{user.walletBalance.toFixed(2)}</span>
            </div>
          </div>
        </header>

        <main className="flex-1">
          {children}
        </main>
      </div>

      {/* Mobile Nav */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 px-4 py-2 flex justify-around items-center z-50">
        {navItems.slice(0, 4).map((item) => (
          <button
            key={item.id}
            onClick={() => setView(item.id)}
            className={cn(
              "p-3 rounded-xl transition-all duration-200",
              currentView === item.id ? "bg-zinc-900 text-white shadow-lg" : "text-zinc-400"
            )}
          >
            <item.icon size={20} />
          </button>
        ))}
        <button
          onClick={() => signOut(auth)}
          className="p-3 text-red-400"
        >
          <LogOut size={20} />
        </button>
      </div>
    </div>
  );
}
