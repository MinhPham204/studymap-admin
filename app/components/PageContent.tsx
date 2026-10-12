"use client";

import React from "react";

interface PageContentProps {
  children: React.ReactNode;
  title?: string;
  extra?: React.ReactNode;
}

export default function PageContent({
  children,
  title,
  extra,
}: PageContentProps) {
  return (
    <div style={{ padding: "0" }}>
      {(title || extra) && (
        <div className="flex justify-between items-center mb-4">
          {title && (
            <h1
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight: 600,
              }}
            >
              {title}
            </h1>
          )}
          {extra && <div>{extra}</div>}
        </div>
      )}
      <div className="page-content">{children}</div>
    </div>
  );
}
