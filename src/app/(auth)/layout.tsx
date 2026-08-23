export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div 
      style={{ 
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        background: "linear-gradient(135deg, rgba(108, 92, 231, 0.1) 0%, var(--bg-primary) 100%)",
      }}
    >
      {children}
    </div>
  );
}
