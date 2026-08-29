import "./globals.css";
import { NavTabs } from "./NavTabs";

export const metadata = { title: "Client Acquisition & Growth System" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <header className="brand-header">
          <div className="brand-mark" />
          <h1>Client Acquisition &amp; Growth System</h1>
        </header>
        <NavTabs />
        {children}
      </body>
    </html>
  );
}
