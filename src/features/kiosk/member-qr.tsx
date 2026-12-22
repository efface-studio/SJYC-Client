'use client';

import { useEffect, useRef, useState } from 'react';

export const validQr = (value: string) => /^SJYC-M-[\w-]{43}$/.test(value);

/** 버튼을 누른 동안에만 단말기 메모리에서 해석하고, 영상은 전송하거나 보관하지 않는다. */
export function MemberCamera({ onCode }: { onCode: (value: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    const player = video.current;
    if (!player) return;
    let closed = false,
      stream: MediaStream | undefined,
      timer: number | undefined;
    const stop = () => {
      closed = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      player.srcObject = null;
    };
    const start = async () => {
      try {
        const { default: decode } = await import('jsqr');
        if (closed) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (closed) {
          stop();
          return;
        }
        player.srcObject = stream;
        await player.play();
        if (closed) return;
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) throw new Error();
        canvas.width = Math.min(player.videoWidth, 800);
        canvas.height = Math.round((canvas.width / player.videoWidth) * player.videoHeight);
        timer = window.setInterval(() => {
          if (player.readyState < 2 || closed) return;
          context.drawImage(player, 0, 0, canvas.width, canvas.height);
          const raw = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = decode(raw.data, raw.width, raw.height, { inversionAttempts: 'dontInvert' })?.data;
          if (code && validQr(code)) {
            stop();
            onCode(code);
          }
        }, 220);
      } catch {
        if (!closed) setFailure(true);
        stop();
      }
    };
    void start();
    return stop;
  }, [onCode]);
  return failure ? (
    <p role="alert">카메라를 열 수 없습니다. QR 리더기 또는 회원번호로 조회해 주세요.</p>
  ) : (
    <video
      ref={video}
      className="mx-auto w-full max-w-xs rounded-lg"
      muted
      playsInline
      aria-label="회원 QR 인식 화면"
    />
  );
}
