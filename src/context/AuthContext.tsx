import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, SharedDateState, AppNotification } from '../types/index';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  backendError: string | null;
  retryConnection: () => Promise<void>;
  login: (usernameOrEmail: string, pass: string) => Promise<User>;
  logout: () => void;
  sharedDate: SharedDateState | null;
  refreshSharedDate: () => Promise<void>;
  setSimulatedDate: (date: string | null) => Promise<void>;
  notifications: AppNotification[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('campuspilot_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [sharedDate, setSharedDate] = useState<SharedDateState | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Load user profile on startup if token exists
  useEffect(() => {
    let isMounted = true;
    async function loadUser() {
      if (token) {
        try {
          const res = await api.getMe();
          if (isMounted) {
            setUser(res.user);
            setBackendError(null);
          }
        } catch (err: any) {
          console.warn('Session check failed:', err.message);
          if (err.message?.includes('HTML') || err.message?.includes('Cannot connect')) {
            if (isMounted) setBackendError(err.message);
          } else {
            localStorage.removeItem('campuspilot_token');
            if (isMounted) {
              setToken(null);
              setUser(null);
            }
          }
        }
      }
      if (isMounted) setIsLoading(false);
    }
    loadUser();

    // Safeguard: Never let loading spinner hang indefinitely (max 6s timeout)
    const timer = setTimeout(() => {
      if (isMounted) setIsLoading(false);
    }, 6000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [token]);

  // Load shared current date
  const refreshSharedDate = async () => {
    try {
      const data = await api.getSharedCurrentDate();
      setSharedDate(data);
      setBackendError(null);
    } catch (e: any) {
      console.error('Failed to load shared date:', e);
      if (e.message?.includes('HTML') || e.message?.includes('Cannot connect') || e.message?.includes('Unexpected')) {
        setBackendError(e.message);
      }
    }
  };

  useEffect(() => {
    refreshSharedDate();
  }, []);

  const retryConnection = async () => {
    setBackendError(null);
    setIsLoading(true);
    await refreshSharedDate();
    if (token) {
      try {
        const res = await api.getMe();
        setUser(res.user);
      } catch (err: any) {
        if (err.message?.includes('HTML') || err.message?.includes('Cannot connect')) {
          setBackendError(err.message);
        }
      }
    }
    setIsLoading(false);
  };

  // Load notifications when user is authenticated
  const refreshNotifications = async () => {
    if (!user) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (e) {
      console.error('Failed to fetch notifications:', e);
    }
  };

  useEffect(() => {
    if (user) {
      refreshNotifications();
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user]);

  const login = async (usernameOrEmail: string, pass: string): Promise<User> => {
    const res = await api.login(usernameOrEmail, pass);
    localStorage.setItem('campuspilot_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('campuspilot_token');
    setToken(null);
    setUser(null);
  };

  const setSimulatedDateHandler = async (date: string | null) => {
    await api.setSimulatedDate(date);
    await refreshSharedDate();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        backendError,
        retryConnection,
        login,
        logout,
        sharedDate,
        refreshSharedDate,
        setSimulatedDate: setSimulatedDateHandler,
        notifications,
        unreadCount,
        refreshNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
