import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import NotificationToast from "../components/NotificationToast";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  // Thông báo mới thay thế thông báo cũ và bắt đầu lại thời gian hiển thị.
  const showToast = useCallback(({ type = "success", title, description }, target = null) => {
    setToast({ type, title, description, target });
  }, []);
  const closeToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const clearCurrent = () => setToast((current) => current === toast ? null : current);
    const timer = setTimeout(clearCurrent, 5000);
    toast.target?.addEventListener("close", clearCurrent);
    return () => {
      clearTimeout(timer);
      toast.target?.removeEventListener("close", clearCurrent);
    };
  }, [toast]);

  const value = useMemo(() => ({ showToast, closeToast }), [showToast, closeToast]);
  const notification = toast && (
    <NotificationToast noticeKey={toast} durationMs={5000} type={toast.type} title={toast.title}
      description={toast.description} onClose={closeToast} />
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast?.target?.isConnected && toast.target.open
        ? createPortal(notification, toast.target)
        : notification}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast phải nằm trong ToastProvider");
  return context;
}
