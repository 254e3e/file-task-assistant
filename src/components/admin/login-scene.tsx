import { useEffect, useState } from 'react';

/** Decorative layers only: authentication remains owned by the admin route. */
export function LoginScene() {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const update = () => setPaused(document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return <div className="admin-login-scene" data-paused={paused} aria-hidden="true">
    <img className="login-sky" src="/media/admin-login-sunset.webp" alt="" fetchPriority="high" />
    <img className="login-clouds" src="/media/admin-login-sunset.webp" alt="" />
    <div className="login-ship-drift"><div className="login-ship-rock">
      <img src="/media/admin-login-container.webp" className="login-ship" alt="" />
      <svg className="login-deck-lights" viewBox="0 0 1100 619"><path d="M180 370 L385 328 M480 277 L515 265 M866 233 L922 221" /></svg>
    </div></div>
    <div className="login-sea"><img src="/media/admin-login-sunset.webp" alt="" /></div>
    <svg className="login-reflections" viewBox="0 0 1400 250" preserveAspectRatio="none"><g>
      <path d="M180 30h200m-240 30h310m-260 35h190m-250 35h340m-260 42h240m-310 35h390" />
      <path d="M590 50h140m-80 50h140m-150 65h210" />
    </g></svg>
    <svg className="login-wave login-wave-back" viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 55Q90 25 180 55T360 55T540 55T720 55T900 55T1080 55T1260 55T1440 55" /><path d="M0 95Q90 70 180 95T360 95T540 95T720 95T900 95T1080 95T1260 95T1440 95" /></svg>
    <svg className="login-wave login-wave-front" viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 55Q90 25 180 55T360 55T540 55T720 55T900 55T1080 55T1260 55T1440 55" /></svg>
    <svg className="login-bird login-bird-one" viewBox="0 0 80 24"><path d="M2 20Q20 0 40 18Q60 0 78 20" /></svg>
    <svg className="login-bird login-bird-two" viewBox="0 0 80 24"><path d="M2 20Q20 0 40 18Q60 0 78 20" /></svg>
    <svg className="login-bird login-bird-three" viewBox="0 0 80 24"><path d="M2 20Q20 0 40 18Q60 0 78 20" /></svg>
    <div className="admin-login-shade" />
  </div>;
}