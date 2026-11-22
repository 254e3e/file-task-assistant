import { useEffect, useRef, useState } from 'react';

/** Decorative layers only: authentication remains owned by the admin route. */
export function LoginScene() {
  const video = useRef<HTMLVideoElement>(null);
  const [source, setSource] = useState<string>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = window.matchMedia('(max-width: 767px)');
    const update = () => {
      const element = video.current;
      if (reduced.matches) {
        element?.pause();
        setReady(false);
        setSource(undefined);
        return;
      }
      setSource(mobile.matches ? '/media/admin-yacht-mobile.mp4' : '/media/admin-yacht-loop.mp4');
      if (document.hidden) element?.pause();
      else element?.play().catch(() => undefined);
    };
    update();
    document.addEventListener('visibilitychange', update);
    reduced.addEventListener('change', update);
    mobile.addEventListener('change', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      reduced.removeEventListener('change', update);
      mobile.removeEventListener('change', update);
      video.current?.pause();
    };
  }, []);
  return <div className="admin-login-scene" aria-hidden="true">
    <img className="login-poster" src="/media/admin-yacht-poster.webp" alt="" fetchPriority="high" />
    <video ref={video} key={source} src={source} className="login-footage" data-ready={ready}
      muted loop autoPlay playsInline preload={source ? 'auto' : 'none'}
      onPlaying={() => setReady(true)} onError={() => setReady(false)} />
    <div className="admin-login-shade" />
  </div>;
}