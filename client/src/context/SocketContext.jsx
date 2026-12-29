import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api from '../api/client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestNotification, setLatestNotification] = useState(null);

  const fetchUnread = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/notifications?unreadOnly=true');
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      setUnreadCount(0);
      return;
    }

    fetchUnread();

    const isLocalHost =
      typeof window !== 'undefined' &&
      ['localhost', '127.0.0.1'].includes(window.location.hostname);

    // Serverless deployments (e.g. Vercel) don't keep persistent WebSockets open; poll gracefully instead
    if (!isLocalHost) {
      setConnected(true);
      const poll = setInterval(fetchUnread, 25000);
      return () => {
        clearInterval(poll);
        setConnected(false);
      };
    }

    const socket = io('/', {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notification:new', (notif) => {
      setUnreadCount((c) => c + 1);
      setLatestNotification(notif);
      if (notif.severity === 'danger') {
        toast.error(notif.message);
      } else if (notif.severity === 'warning') {
        toast.warning(notif.message);
      } else if (notif.severity === 'success') {
        toast.success(notif.message);
      } else {
        toast.info(notif.message);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, fetchUnread]);

  const joinFolderRoom = useCallback((folderId) => {
    if (socketRef.current && folderId) {
      socketRef.current.emit('folder:join', folderId);
    }
  }, []);

  const leaveFolderRoom = useCallback((folderId) => {
    if (socketRef.current && folderId) {
      socketRef.current.emit('folder:leave', folderId);
    }
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket: socketRef.current,
        connected,
        unreadCount,
        setUnreadCount,
        latestNotification,
        fetchUnread,
        joinFolderRoom,
        leaveFolderRoom,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
