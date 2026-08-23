"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, Receipt, LogOut, Menu, X, GraduationCap, Settings } from "lucide-react";
import { useState } from "react";
import { signOut } from "next-auth/react";
import styles from "./Sidebar.module.css";

function SignOutButton() {
  return (
    <button onClick={() => signOut({ callbackUrl: "/login" })} className={styles.signOutBtn}>
      <LogOut size={20} />
      <span>Sign Out</span>
    </button>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const toggleSidebar = () => setIsOpen(!isOpen);
  const closeSidebar = () => setIsOpen(false);

  const navLinks = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Students", href: "/dashboard/students", icon: Users },
    { name: "Bills & Payments", href: "/dashboard/bills", icon: Receipt },
    { name: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  return (
    <>
      <button className={styles.mobileToggle} onClick={toggleSidebar}>
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      <div 
        className={`${styles.overlay} ${isOpen ? styles.overlayOpen : ""}`} 
        onClick={closeSidebar}
      />

      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.logoArea}>
          <GraduationCap className={styles.logoIcon} size={28} />
          <span className={styles.logoText}>School Fees</span>
        </div>

        <nav className={styles.nav}>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href || (pathname.startsWith(link.href) && link.href !== "/dashboard");
            
            return (
              <Link 
                key={link.name}
                href={link.href}
                className={`${styles.link} ${isActive ? styles.linkActive : ""}`}
                onClick={() => {
                  if (window.innerWidth <= 768) closeSidebar();
                }}
              >
                <Icon size={20} />
                <span>{link.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.userArea}>
          <SignOutButton />
        </div>
      </aside>
    </>
  );
}
