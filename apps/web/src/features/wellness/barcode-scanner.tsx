import { useEffect, useRef, useState } from "react";
import { barcode } from "@newfront/domain";

/** https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector */
type BarcodeDetector = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};
declare global {
  interface Window {
    BarcodeDetector?: new (options: { formats: string[] }) => BarcodeDetector;
  }
}
/** Some browsers can't read barcodes. There the number can still be typed. */
export const canScan = () =>
  !!window.BarcodeDetector && !!navigator.mediaDevices;

/** Shows the camera until it sees a product barcode. */
export function BarcodeScanner({
  onFound,
}: {
  onFound: (code: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string>();
  const found = useRef(onFound);
  useEffect(() => {
    found.current = onFound;
  });
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function run() {
      const opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (stopped) return opened.getTracks().forEach((track) => track.stop());
      stream = opened;
      const view = video.current!;
      view.srcObject = stream;
      await view.play();
      const detector = new window.BarcodeDetector!({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
      });
      const look = async () => {
        const seen = await detector.detect(view);
        if (stopped) return;
        const code = seen.find((c) => barcode.safeParse(c.rawValue).success);
        if (code) found.current(code.rawValue);
        else timer = setTimeout(() => void look().catch(fail), 150);
      };
      await look();
    }
    const fail = () => {
      if (!stopped)
        setProblem(
          "The camera isn’t available. Allow access, or type the number under the barcode.",
        );
    };
    void run().catch(fail);
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  return (
    <div className="scanner">
      {problem ? (
        <p role="alert">{problem}</p>
      ) : (
        <video ref={video} muted playsInline aria-label="Camera" />
      )}
    </div>
  );
}
