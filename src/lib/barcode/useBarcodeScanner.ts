"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { NotFoundException } from "@zxing/library";

export type ScannerStatus =
  | "idle"
  | "starting"
  | "scanning"
  | "camera_unavailable"
  | "permission_denied"
  | "error";

interface UseBarcodeScannerOptions {
  onDetected: (barcode: string) => void;
  // ignore repeat reads of the same code within this window (ms)
  duplicateWindowMs?: number;
}

export function useBarcodeScanner({
  onDetected,
  duplicateWindowMs = 1500,
}: UseBarcodeScannerOptions) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const lastReadRef = useRef<{ code: string; at: number } | null>(null);

  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stop = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    if (!videoRef.current) return;
    setStatus("starting");
    setErrorMessage(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("camera_unavailable");
      setErrorMessage("This device or browser does not support camera access.");
      return;
    }

    try {
      readerRef.current = readerRef.current ?? new BrowserMultiFormatReader();

      const controls = await readerRef.current.decodeFromConstraints(
        { video: { facingMode: "environment" } },
        videoRef.current,
        (result, err) => {
          if (result) {
            const code = result.getText();
            const now = Date.now();
            const last = lastReadRef.current;
            if (last && last.code === code && now - last.at < duplicateWindowMs) {
              return; // duplicate scan within the debounce window, ignore
            }
            lastReadRef.current = { code, at: now };
            onDetected(code);
            return;
          }
          // NotFoundException fires continuously while no barcode is in
          // frame — that's normal, not an error.
          if (err && !(err instanceof NotFoundException)) {
            setErrorMessage("Could not read that barcode. Try again.");
          }
        }
      );

      controlsRef.current = controls;
      setStatus("scanning");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setStatus("permission_denied");
        setErrorMessage("Camera permission was denied. Enable it in your browser settings.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setStatus("camera_unavailable");
        setErrorMessage("No usable camera was found on this device.");
      } else {
        setStatus("error");
        setErrorMessage("Could not start the camera. Try again.");
      }
    }
  }, [duplicateWindowMs, onDetected]);

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
    };
  }, []);

  return { videoRef, status, errorMessage, start, stop };
}
