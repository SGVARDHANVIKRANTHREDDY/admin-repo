'use client';

import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      richColors
      closeButton
      toastOptions={{
        style: {
          fontSize: '12px',
        },
      }}
      {...props}
    />
  );
}
