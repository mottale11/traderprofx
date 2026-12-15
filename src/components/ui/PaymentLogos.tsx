import React from "react";

const MPESA_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="12" fill="#FFFFFF"/>
  <path d="M12 19C20 12 31 12 39 17L35 23C29 19 21 19 16 24L12 19Z" fill="#E1251B"/>
  <rect x="33" y="13" width="18" height="11" rx="2.5" fill="#43B02A"/>
  <circle cx="42" cy="18.5" r="2.6" fill="#FFFFFF"/>
  <text x="32" y="42" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="15.5" letter-spacing="-0.4" fill="#2FA84F">M-PESA</text>
  <rect x="13" y="47" width="38" height="3.2" rx="1.6" fill="#E1251B"/>
</svg>
`)}`;

const USDT_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="12" fill="#26A17B"/>
  <circle cx="32" cy="32" r="24" fill="#26A17B"/>
  <path d="M20 18H44V24H35.2V31.5H28.8V24H20V18Z" fill="#FFFFFF"/>
  <path d="M28.8 34.5V48H35.2V34.5H28.8Z" fill="#FFFFFF"/>
  <ellipse cx="32" cy="30.5" rx="18" ry="4.5" stroke="#FFFFFF" stroke-width="3.2"/>
</svg>
`)}`;

const VISA_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="12" fill="#FFFFFF"/>
  <rect x="6" y="11" width="52" height="5" rx="2" fill="#1A1F71"/>
  <text x="32" y="38.5" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-style="italic" font-size="19.5" letter-spacing="0.4" fill="#1A1F71">VISA</text>
  <rect x="6" y="48" width="52" height="5" rx="2" fill="#F7B600"/>
</svg>
`)}`;

export const MpesaLogo: React.FC<{ className?: string }> = ({
  className = "w-10 h-10",
}) => (
  <img
    src={MPESA_SVG}
    alt="M-Pesa logo"
    className={`${className} object-contain rounded-lg`}
  />
);

export const UsdtLogo: React.FC<{ className?: string }> = ({
  className = "w-10 h-10",
}) => (
  <img
    src={USDT_SVG}
    alt="USDT Tether logo"
    className={`${className} object-contain rounded-lg`}
  />
);

export const VisaLogo: React.FC<{ className?: string }> = ({
  className = "w-10 h-10",
}) => (
  <img
    src={VISA_SVG}
    alt="Visa logo"
    className={`${className} object-contain rounded-lg`}
  />
);
