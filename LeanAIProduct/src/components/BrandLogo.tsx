"use client";

import { useEffect, useState } from "react";

export const BrandLogo = ({ className, maxHeight = 36 }: { className?: string; maxHeight?: number }) => {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const read = () => {
      const url = document.documentElement.getAttribute("data-brand-logo");
      if (url) { setLogoUrl(url); setHasError(false); }
    };
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-brand-logo"] });
    read();
    return () => observer.disconnect();
  }, []);

  if (!logoUrl || hasError) return null;

  return <img src={logoUrl} alt="Logo" style={{ maxHeight, objectFit: "contain" }} className={className} onError={() => setHasError(true)} />;
};
