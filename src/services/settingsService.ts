import { db, handleFirestoreError, OperationType } from '../firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { PlatformSettings } from '../types';

const SETTINGS_DOC_ID = 'global';
const settingsRef = doc(db, 'settings', SETTINGS_DOC_ID);

export const DEFAULT_SETTINGS: PlatformSettings = {
  id: 'global',
  features: {
    registration: true,
    login: true,
    taskPosting: true,
    taskSubmissions: true,
    withdrawals: true,
    deposits: true,
    referralSystem: true,
    adsSystem: true,
    profileEditing: true,
  },
  general: {
    siteName: 'TaskFlow',
    logoUrl: '',
    faviconUrl: '',
    maintenanceMode: false,
    defaultUserRole: 'user',
    timezone: 'UTC',
    dateFormat: 'YYYY-MM-DD',
    currency: 'USD',
    currencySymbol: '$',
    language: 'en',
    maxFileUploadSize: 10,
    allowedFileTypes: ['.jpg', '.png', '.pdf', '.zip'],
    paginationLimitTasks: 10,
    paginationLimitUsers: 20,
  },
  security: {
    twoFactorAuth: false,
    minPasswordLength: 8,
    requireSpecialCharacters: true,
    loginAttemptLimit: 5,
    sessionTimeout: 60,
    ipBlockingEnabled: false,
    blockedIps: [],
    whitelistedIps: [],
  },
  payments: {
    methods: {
      bankTransfer: true,
      walletSystem: true,
      paypalEmail: true,
    },
    minDeposit: 10,
    maxDeposit: 1000,
    minWithdrawal: 20,
    maxWithdrawal: 5000,
    transactionFeePercentage: 2,
    transactionFeeFixed: 0.5,
    manualWithdrawalApproval: true,
  },
  ads: {
    enabled: true,
    regionBasedControl: false,
    placements: {
      dashboard: true,
      taskPages: true,
    },
    showToPremiumOnly: false,
  },
  notifications: {
    enabled: true,
    triggers: {
      newTask: true,
      taskStatusChange: true,
      paymentUpdates: true,
    },
  },
  updatedAt: new Date().toISOString(),
  updatedBy: 'system',
};

export async function getSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(settingsRef);
    if (snap.exists()) {
      return snap.data() as PlatformSettings;
    } else {
      // Initialize with defaults if not exists
      await setDoc(settingsRef, DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/global');
    return DEFAULT_SETTINGS; // Unreachable but for TS
  }
}

export async function updateSettings(settings: Partial<PlatformSettings>, adminId: string): Promise<void> {
  try {
    const current = await getSettings();
    const updated = {
      ...current,
      ...settings,
      updatedAt: new Date().toISOString(),
      updatedBy: adminId,
    };
    await setDoc(settingsRef, updated);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/global');
  }
}

export function subscribeToSettings(callback: (settings: PlatformSettings) => void) {
  return onSnapshot(
    settingsRef,
    (snap) => {
      if (snap.exists()) {
        callback(snap.data() as PlatformSettings);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/global');
    }
  );
}
