/** Static decoration only: authentication remains owned by the admin route. */
export function LoginScene() {
  return <div className="admin-login-scene" aria-hidden="true">
    <img className="login-poster" src="/media/admin-login-sunset.webp" alt="" fetchPriority="high" />
    <img className="login-static-ship" src="/media/admin-login-container.webp" alt="" />
    <div className="admin-login-shade" />
  </div>;
}