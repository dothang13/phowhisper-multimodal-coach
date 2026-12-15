import React from "react";
import logoImg from "../../assets/logo.png";

export interface BrandLogoProps extends React.HTMLAttributes<HTMLImageElement> {
  className?: string;
  height?: number | string;
  width?: number | string;
  inlineSvg?: boolean;
  alt?: string;
}

export function BrandLogo({
  className = "",
  height = 68,
  width,
  inlineSvg: _inlineSvg,
  alt = "AI Coach Logo",
  style,
  ...props
}: BrandLogoProps) {
  const computedHeight = typeof height === "number" ? `${height}px` : height;
  const computedWidth =
    width !== undefined ? (typeof width === "number" ? `${width}px` : width) : "auto";

  return (
    <img
      src={logoImg}
      alt={alt}
      className={`select-none object-contain ${className}`}
      style={{
        height: computedHeight,
        width: computedWidth,
        maxWidth: "100%",
        ...style,
      }}
      {...props}
    />
  );
}

export default BrandLogo;
