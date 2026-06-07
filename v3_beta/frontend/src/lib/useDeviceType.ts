import { useEffect, useState } from "react";

export type DeviceType = "phone" | "tablet" | "desktop";

function readDeviceType(width: number): DeviceType {
  if (width < 768) return "phone";
  if (width < 1024) return "tablet";
  return "desktop";
}

function readEffectiveDeviceType(): DeviceType {
  const fromDom = document.documentElement.dataset.effectiveDevice;
  if (fromDom === "phone" || fromDom === "tablet" || fromDom === "desktop") {
    return fromDom;
  }
  return readDeviceType(window.innerWidth);
}

export function useDeviceType() {
  const [deviceType, setDeviceType] = useState<DeviceType>(() => readEffectiveDeviceType());

  useEffect(() => {
    function syncDeviceType() {
      setDeviceType(readEffectiveDeviceType());
    }

    window.addEventListener("resize", syncDeviceType);
    window.addEventListener("claims-os-device-change", syncDeviceType);
    return () => {
      window.removeEventListener("resize", syncDeviceType);
      window.removeEventListener("claims-os-device-change", syncDeviceType);
    };
  }, []);

  return deviceType;
}
