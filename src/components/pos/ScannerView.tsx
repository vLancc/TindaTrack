"use client";

import { useEffect } from "react";
import { useBarcodeScanner } from "@/lib/barcode/useBarcodeScanner";

export function ScannerView({ onDetected }: { onDetected: (barcode: string) => void }) {
  const { videoRef, status, errorMessage, start, stop } = useBarcodeScanner({ onDetected });

  useEffect(() => {
    start();
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative w-full aspect-square bg-surface rounded overflow-hidden border border-border">
      <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />

      {status === "scanning" && (
        <div className="absolute inset-8 border-2 border-accent rounded pointer-events-none" />
      )}

      {(status === "starting" || status === "idle") && (
        <div className="absolute inset-0 flex items-center justify-center text-muted text-sm">
          Starting camera...
        </div>
      )}

      {(status === "permission_denied" || status === "camera_unavailable" || status === "error") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-bad text-sm">{errorMessage}</p>
          <button onClick={start} className="text-accent text-sm underline">
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
