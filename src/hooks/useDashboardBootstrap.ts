import { useEffect, useRef } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useAppLifecycleStore } from "../stores/appLifecycleStore";
import { useSystemUserStore } from "../stores/systemUserStore";
import { useSettingsStore, consumeLegacyChatWindowSettings } from "../stores/settingsStore";
import { useUpdateStore } from "../stores/updateStore";
import { useMessengerStore } from "../platforms/messenger/stores/messengerStore";
import { systemService } from "../services/systemService";
import { applyBackendUserSettings } from "../services/userSettingsSyncService";
import { messengerService } from "../platforms/messenger/services/messengerService";
import { feLog } from "../services/loggerService";

/**
 * Single startup bootstrap coordinator hydrating user settings, version, accounts, and bubble states.
 */
export function useDashboardBootstrap() {
  const isBootstrappingRef = useRef(false);
  const setDashboardStatus = useAppLifecycleStore((s) => s.setDashboardStatus);
  const markDashboardReady = useAppLifecycleStore((s) => s.markDashboardReady);
  const isDashboardReady = useAppLifecycleStore((s) => s.isDashboardReady);
  useEffect(() => {
    let isMainWindow = true;
    try {
      const label = getCurrentWindow()?.label;
      if (label && label !== "main") {
        isMainWindow = false;
      }
    } catch {
      isMainWindow = true;
    }
    if (!isMainWindow) return;
    if (isBootstrappingRef.current) return;
    isBootstrappingRef.current = true;
    feLog.info("[useDashboardBootstrap] Starting Dashboard bootstrap...");
    setDashboardStatus("initializing");
    const safetyTimer = setTimeout(() => {
      if (!useAppLifecycleStore.getState().isDashboardReady) {
        feLog.warn("[useDashboardBootstrap] [Safety 3.5s] Unlocking Dashboard due to bootstrap timeout.");
        markDashboardReady();
      }
    }, 3500);
    const runBootstrap = async () => {
      try {
        setDashboardStatus("rehydrating");
        const [usernameRes, autostartRes, settingsRes, versionRes] = await Promise.allSettled([
          systemService.getSystemUsername(),
          systemService.isAutostartEnabled(),
          systemService.getUserSettings(),
          getVersion(),
        ]);
        if (usernameRes.status === "fulfilled") {
          useSystemUserStore.getState().setSystemUser(usernameRes.value);
        } else {
          feLog.warn("[useDashboardBootstrap] Unable to get system username:", usernameRes.reason);
        }
        if (autostartRes.status === "fulfilled") {
          useSettingsStore.getState().setAutoStart(autostartRes.value);
        } else {
          feLog.warn("[useDashboardBootstrap] Unable to check autostart:", autostartRes.reason);
        }
        if (versionRes.status === "fulfilled" && versionRes.value) {
          useUpdateStore.getState().setCurrentVersion(versionRes.value);
        }
        if (settingsRes.status === "fulfilled" && settingsRes.value) {
          applyBackendUserSettings(settingsRes.value, { syncMissingUpdateMode: true });
        } else if (settingsRes.status === "rejected") {
          feLog.warn("[useDashboardBootstrap] Unable to sync user settings from cache:", settingsRes.reason);
        }
        try {
          const accounts = useMessengerStore.getState().accounts;
          await Promise.all(
            accounts.map(async (acc) => {
              try {
                const res = await messengerService.checkAuth(acc.index);
                if (res && typeof res.connected === "boolean") {
                  useMessengerStore.getState().updateAccount(acc.id, {
                    isConnected: res.connected,
                    isAuthenticating: false,
                    lastSynced: "",
                    ...(res.connected ? {} : { isBubbleVisible: false }),
                  });
                }
              } catch (err) {
                feLog.warn(`[useDashboardBootstrap] Auth check skipped for account ${acc.index}:`, err);
              }
            }),
          );
        } catch (err) {
          feLog.warn("[useDashboardBootstrap] Unable to sync Messenger accounts:", err);
        }
        try {
          const activeIndices = await messengerService.getActiveBubbleAccounts();
          const activeSet = new Set(activeIndices);
          const store = useMessengerStore.getState();
          for (const acc of store.accounts) {
            const isLive = activeSet.has(acc.index);
            if (acc.isBubbleVisible !== isLive) {
              store.setAccountBubbleVisibility(acc.index, isLive);
            }
          }
        } catch (err) {
          feLog.warn("[useDashboardBootstrap] Unable to get active bubbles snapshot:", err);
        }
        try {
          const backendChatSettings =
            settingsRes.status === "fulfilled"
              ? (settingsRes.value?.chatWindowSettings ?? settingsRes.value?.chat_window_settings)
              : undefined;
          const legacyChatSettings = consumeLegacyChatWindowSettings();
          if ((!Array.isArray(backendChatSettings) || backendChatSettings.length === 0) && legacyChatSettings.length > 0) {
            for (const s of legacyChatSettings) {
              if (s.mode === "remember_custom") {
                await messengerService.setChatWindowSizeConfig(s.accountIndex, true, s.customWidth, s.customHeight);
              }
            }
          }
        } catch (err) {
          feLog.warn("[useDashboardBootstrap] Unable to migrate legacy chat window size configs:", err);
        }
        feLog.info("[useDashboardBootstrap] Bootstrap completed! Dashboard is ready.");
        markDashboardReady();
      } catch (err) {
        feLog.error("[useDashboardBootstrap] Unhandled error during bootstrap:", err);
        markDashboardReady();
      } finally {
        clearTimeout(safetyTimer);
      }
    };
    runBootstrap();
    return () => {
      clearTimeout(safetyTimer);
    };
  }, [setDashboardStatus, markDashboardReady]);
  return { isDashboardReady };
}

export default useDashboardBootstrap;
