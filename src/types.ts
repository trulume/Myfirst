export type UserRole = 'user' | 'verified' | 'admin' | 'superadmin';

export interface PaymentMethod {
  type: 'bank' | 'paypal' | 'wallet';
  details: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  isVerified: boolean;
  isBlocked: boolean;
  walletBalance: number;
  paymentMethods: PaymentMethod[];
  referralCode: string;
  referredBy?: string;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  region?: string;
  verificationStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  verificationDocs?: string[];
  createdAt: string;
  lastLogin: string;
}

export interface Task {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  instructions: string;
  payment: number;
  deadline: string;
  status: 'pending' | 'active' | 'completed' | 'removed';
  region: string;
  createdAt: string;
}

export interface Submission {
  id: string;
  taskId: string;
  workerId: string;
  content: string;
  documentUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  payment?: number;
  createdAt: string;
}

export interface Withdrawal {
  id: string;
  userId: string;
  amount: number;
  method: string;
  paymentMethod?: PaymentMethod;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  details: string;
  ip?: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface PlatformSettings {
  id: 'global';
  features: {
    registration: boolean;
    login: boolean;
    taskPosting: boolean;
    taskSubmissions: boolean;
    withdrawals: boolean;
    deposits: boolean;
    referralSystem: boolean;
    adsSystem: boolean;
    profileEditing: boolean;
  };
  general: {
    siteName: string;
    logoUrl: string;
    faviconUrl: string;
    maintenanceMode: boolean;
    defaultUserRole: UserRole;
    timezone: string;
    dateFormat: string;
    currency: string;
    currencySymbol: string;
    language: string;
    maxFileUploadSize: number;
    allowedFileTypes: string[];
    paginationLimitTasks: number;
    paginationLimitUsers: number;
  };
  security: {
    twoFactorAuth: boolean;
    minPasswordLength: number;
    requireSpecialCharacters: boolean;
    loginAttemptLimit: number;
    sessionTimeout: number;
    ipBlockingEnabled: boolean;
    blockedIps: string[];
    whitelistedIps: string[];
  };
  payments: {
    methods: {
      bankTransfer: boolean;
      walletSystem: boolean;
      paypalEmail: boolean;
    };
    minDeposit: number;
    maxDeposit: number;
    minWithdrawal: number;
    maxWithdrawal: number;
    transactionFeePercentage: number;
    transactionFeeFixed: number;
    manualWithdrawalApproval: boolean;
  };
  ads: {
    enabled: boolean;
    regionBasedControl: boolean;
    placements: {
      dashboard: boolean;
      taskPages: boolean;
    };
    showToPremiumOnly: boolean;
  };
  notifications: {
    enabled: boolean;
    triggers: {
      newTask: boolean;
      taskStatusChange: boolean;
      paymentUpdates: boolean;
    };
  };
  updatedAt: string;
  updatedBy: string;
}
