/** Whether whoever is playing would rather that nothing moved but what has to. */
export const calm: { readonly matches: boolean } = typeof window === "undefined" ? { matches: true } : window.matchMedia("(prefers-reduced-motion: reduce)");
