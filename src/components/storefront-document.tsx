import { useEffect } from 'react';

// Saved storefront documents own their HTML and browser scripts. A client-side
// TanStack navigation must request that document rather than render an empty leaf.
export function StorefrontDocument() {
  useEffect(() => {
    window.location.reload();
  }, []);
  return null;
}