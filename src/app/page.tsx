import Link from "next/link";
import {
  ArrowRight,
  CalendarRange,
  Check,
  CirclePlus,
  CreditCard,
  GraduationCap,
  HardDrive,
  LayoutDashboard,
  Link2,
  Lock,
  Plus,
  Printer,
  Receipt,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import LandingNav from "@/components/landing/LandingNav";
import LandingFooter from "@/components/landing/LandingFooter";
import styles from "./page.module.css";

const FEATURES = [
  {
    icon: Users,
    title: "Complete student records",
    text: "Admission number, PEN, roll number, class and section, guardian contact and photo: everything the office asks for, on one profile.",
  },
  {
    icon: Link2,
    title: "Siblings linked together",
    text: "Connect brothers and sisters so the family's fee position is visible from either child's record. No more cross-checking registers.",
  },
  {
    icon: CalendarRange,
    title: "Fee periods that fit",
    text: "Set each student's fee as annual, term, quarterly or monthly. Add a note when a concession or scholarship changes the amount.",
  },
  {
    icon: CirclePlus,
    title: "Extra charges any time",
    text: "Transport, examination, lab or uniform charges get added to a student's ledger with a date and description, and roll into the balance.",
  },
  {
    icon: CreditCard,
    title: "Every payment mode",
    text: "Record cash, UPI, cheque or online transfers. Each entry gets a unique receipt number the moment it is saved.",
  },
  {
    icon: TrendingUp,
    title: "Outstanding at a glance",
    text: "Collected, expected and outstanding totals update as you work, with the largest pending balances ranked on the dashboard.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Set up your school once",
    text: "Add your school's name, address, contact details and logo in Settings. Every receipt you print from then on carries them.",
  },
  {
    num: "02",
    title: "Add students and their fees",
    text: "Create student profiles with their class, guardian details and the fee for the year, term or month. Link siblings as you go.",
  },
  {
    num: "03",
    title: "Collect and print",
    text: "Enter the amount, pick the payment mode and print the receipt. The student's balance and your dashboard update instantly.",
  },
];

const SECURITY = [
  {
    icon: HardDrive,
    title: "Your data stays with you",
    text: "Records live in a single database file on your own computer or server. Nothing is shipped off to someone else's cloud.",
  },
  {
    icon: Lock,
    title: "Accounts and passwords",
    text: "Staff sign in with an email and a hashed password. Every dashboard route is closed to anyone without a valid session.",
  },
  {
    icon: ShieldCheck,
    title: "One source of truth",
    text: "Payments, extra charges and balances are derived from the same ledger, so the receipt and the report can never disagree.",
  },
];

export default function Home() {
  return (
    <div className={styles.page}>
      <LandingNav />

      <main className={styles.main}>
        {/* ══ Hero ══════════════════════════════════ */}
        <section className={styles.hero}>
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroGrid} aria-hidden="true" />

          <div className={styles.shell}>
            <div className={styles.heroContent}>
              <span className={styles.pill}>
                {/* <span className={styles.pillTag}>v1.0</span> */}
                Now available for your school office
              </span>

              <h1 className={styles.heroTitle}>
                School fee collection,
                <br />
                <span className={styles.heroTitleSoft}>without the spreadsheets.</span>
              </h1>

              <p className={styles.heroLede}>
                Keep every student&apos;s fees, extra charges and payments in one
                ledger. Record a payment in seconds and hand the parent a printed
                receipt before they leave the counter.
              </p>

              <div className={styles.heroActions}>
                <Link href="/dashboard" className={styles.btnPrimary}>
                  Open dashboard
                  <ArrowRight size={17} />
                </Link>
                <Link href="/login" className={styles.btnGhost}>
                  Sign in
                </Link>
              </div>

              <div className={styles.heroNote}>
                <span>
                  <Check size={14} strokeWidth={3} />
                  Runs on your own machine
                </span>
                <span>
                  <Check size={14} strokeWidth={3} />
                  No per-student pricing
                </span>
                <span>
                  <Check size={14} strokeWidth={3} />
                  Built for Indian schools
                </span>
              </div>
            </div>

            {/* Product preview */}
            <div className={styles.previewWrap}>
              <div className={styles.preview} aria-hidden="true">
                <div className={styles.previewBar}>
                  <div className={styles.dots}>
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className={styles.urlBar}>schoolfees.local/dashboard</div>
                </div>

                <div className={styles.previewBody}>
                  <div className={styles.pvRail}>
                    <div className={styles.pvBrand}>
                      <GraduationCap size={16} />
                      School Fees
                    </div>
                    <div className={`${styles.pvNavItem} ${styles.pvNavActive}`}>
                      <LayoutDashboard size={14} />
                      Dashboard
                    </div>
                    <div className={styles.pvNavItem}>
                      <Users size={14} />
                      Students
                    </div>
                    <div className={styles.pvNavItem}>
                      <Receipt size={14} />
                      Bills &amp; Payments
                    </div>
                    <div className={styles.pvNavItem}>
                      <Settings size={14} />
                      Settings
                    </div>
                  </div>

                  <div className={styles.pvMain}>
                    <div className={styles.pvHead}>
                      <div className={styles.pvTitle}>Dashboard Overview</div>
                      <div className={styles.pvBtn}>
                        <Plus size={11} />
                        Record payment
                      </div>
                    </div>

                    <div className={styles.pvStats}>
                      <div className={styles.pvStat}>
                        <div className={styles.pvStatTop}>
                          <div className={`${styles.pvStatIcon} ${styles.pvIconBlue}`}>
                            <Users size={12} />
                          </div>
                          <div className={styles.pvStatLabel}>Students</div>
                        </div>
                        <div className={styles.pvStatValue}>642</div>
                      </div>

                      <div className={styles.pvStat}>
                        <div className={styles.pvStatTop}>
                          <div className={`${styles.pvStatIcon} ${styles.pvIconGreen}`}>
                            <Wallet size={12} />
                          </div>
                          <div className={styles.pvStatLabel}>Collected</div>
                        </div>
                        <div className={styles.pvStatValue}>₹42,18,500</div>
                      </div>

                      <div className={styles.pvStat}>
                        <div className={styles.pvStatTop}>
                          <div className={`${styles.pvStatIcon} ${styles.pvIconRed}`}>
                            <TrendingUp size={12} />
                          </div>
                          <div className={styles.pvStatLabel}>Outstanding</div>
                        </div>
                        <div className={styles.pvStatValue}>₹6,74,200</div>
                      </div>

                      <div className={styles.pvStat}>
                        <div className={styles.pvStatTop}>
                          <div className={`${styles.pvStatIcon} ${styles.pvIconAmber}`}>
                            <CalendarRange size={12} />
                          </div>
                          <div className={styles.pvStatLabel}>This month</div>
                        </div>
                        <div className={styles.pvStatValue}>₹3,86,000</div>
                      </div>
                    </div>

                    <div className={styles.pvPanel}>
                      <div className={styles.pvPanelHead}>
                        Recent Payments
                        <em>View all</em>
                      </div>
                      <table className={styles.pvTable}>
                        <thead>
                          <tr>
                            <th className={styles.pvHide}>Receipt No</th>
                            <th>Student</th>
                            <th className={styles.pvHide}>Class</th>
                            <th>Mode</th>
                            <th style={{ textAlign: "right" }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className={`${styles.pvReceipt} ${styles.pvHide}`}>
                              RCP-20260814-091204
                            </td>
                            <td className={styles.pvName}>Aarav Sharma</td>
                            <td className={styles.pvHide}>VIII-A</td>
                            <td>
                              <span className={styles.pvMode}>UPI</span>
                            </td>
                            <td className={styles.pvAmount}>+₹18,500</td>
                          </tr>
                          <tr>
                            <td className={`${styles.pvReceipt} ${styles.pvHide}`}>
                              RCP-20260814-090731
                            </td>
                            <td className={styles.pvName}>Diya Patel</td>
                            <td className={styles.pvHide}>V-B</td>
                            <td>
                              <span className={styles.pvMode}>Cash</span>
                            </td>
                            <td className={styles.pvAmount}>+₹12,000</td>
                          </tr>
                          <tr>
                            <td className={`${styles.pvReceipt} ${styles.pvHide}`}>
                              RCP-20260813-164512
                            </td>
                            <td className={styles.pvName}>Kabir Nair</td>
                            <td className={styles.pvHide}>X-A</td>
                            <td>
                              <span className={styles.pvMode}>Cheque</span>
                            </td>
                            <td className={styles.pvAmount}>+₹24,750</td>
                          </tr>
                          <tr>
                            <td className={`${styles.pvReceipt} ${styles.pvHide}`}>
                              RCP-20260813-152238
                            </td>
                            <td className={styles.pvName}>Ananya Rao</td>
                            <td className={styles.pvHide}>VII-C</td>
                            <td>
                              <span className={styles.pvMode}>Online</span>
                            </td>
                            <td className={styles.pvAmount}>+₹15,300</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                <div className={styles.previewFade} />
              </div>
            </div>
          </div>
        </section>

        {/* ══ Capability rail ═══════════════════════ */}
        <div className={styles.rail}>
          <div className={styles.shell}>
            <div className={styles.railInner}>
              <span className={styles.railItem}>
                <Users size={15} />
                Admission, PEN &amp; roll numbers
              </span>
              <span className={styles.railItem}>
                <Link2 size={15} />
                Sibling linking
              </span>
              <span className={styles.railItem}>
                <CreditCard size={15} />
                Cash · UPI · Cheque · Online
              </span>
              <span className={styles.railItem}>
                <Printer size={15} />
                A4 print-ready receipts
              </span>
            </div>
          </div>
        </div>

        {/* ══ Features ══════════════════════════════ */}
        <section id="features" className={styles.section}>
          <div className={styles.shell}>
            <div className={styles.sectionHead}>
              <div className={styles.eyebrow}>Features</div>
              <h2 className={styles.sectionTitle}>
                Everything the fee counter actually needs
              </h2>
              <p className={styles.sectionLede}>
                Built around how school offices really work: admission registers,
                sibling concessions, mid-year charges and a receipt book that has to
                balance at the end of the day.
              </p>
            </div>

            <div className={styles.featureGrid}>
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className={styles.feature}>
                    <div className={styles.featureIcon}>
                      <Icon size={19} />
                    </div>
                    <h3 className={styles.featureTitle}>{feature.title}</h3>
                    <p className={styles.featureText}>{feature.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ══ Receipts ══════════════════════════════ */}
        <section id="receipts" className={styles.section}>
          <div className={styles.shell}>
            <div className={styles.split}>
              <div>
                <div className={styles.eyebrow}>Receipts</div>
                <h2 className={styles.sectionTitle}>
                  A receipt in their hand before they leave the counter
                </h2>
                <p className={styles.sectionLede}>
                  Every payment produces a clean A4 receipt carrying your school&apos;s
                  own name, address and logo, ready to print or save as a PDF from
                  the browser.
                </p>

                <div className={styles.checkList}>
                  <div className={styles.checkItem}>
                    <span className={styles.checkMark}>
                      <Check size={11} strokeWidth={3.5} />
                    </span>
                    <span>
                      <strong>Your branding, not ours.</strong> The logo and details
                      you save in Settings appear on every receipt.
                    </span>
                  </div>
                  <div className={styles.checkItem}>
                    <span className={styles.checkMark}>
                      <Check size={11} strokeWidth={3.5} />
                    </span>
                    <span>
                      <strong>Unique receipt numbers.</strong> Generated automatically
                      and never reused, so the counter and the register agree.
                    </span>
                  </div>
                  <div className={styles.checkItem}>
                    <span className={styles.checkMark}>
                      <Check size={11} strokeWidth={3.5} />
                    </span>
                    <span>
                      <strong>The full picture.</strong> Total fee, extra charges,
                      amount paid today and the balance still due, all on one page.
                    </span>
                  </div>
                  <div className={styles.checkItem}>
                    <span className={styles.checkMark}>
                      <Check size={11} strokeWidth={3.5} />
                    </span>
                    <span>
                      <strong>Print-tuned layout.</strong> Sized for A4 with the app
                      chrome stripped out, so what you see is what comes out.
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.paperWrap}>
                <div className={styles.paperGlow} aria-hidden="true" />
                <div className={styles.paper} aria-hidden="true">
                  <div className={styles.paperHead}>
                    <div className={styles.paperSchool}>
                      <div className={styles.paperLogo}>
                        <GraduationCap size={22} />
                      </div>
                      <div>
                        <div className={styles.paperSchoolName}>
                          Green Park Public School
                        </div>
                        <div className={styles.paperSchoolMeta}>
                          14 Station Road, Nagpur 440001
                          <br />
                          office@gpps.edu.in · 0712 245 6789
                        </div>
                      </div>
                    </div>
                    <div className={styles.paperTitle}>
                      <h3>FEE RECEIPT</h3>
                      <div className={styles.paperMeta}>
                        No. RCP-20260814-091204
                        <br />
                        Date 14 Aug 2026
                      </div>
                    </div>
                  </div>

                  <div className={styles.paperDetails}>
                    <div className={styles.paperRow}>
                      <span>Student</span>
                      <strong>Aarav Sharma</strong>
                    </div>
                    <div className={styles.paperRow}>
                      <span>Admission</span>
                      <strong>ADM-2021-0148</strong>
                    </div>
                    <div className={styles.paperRow}>
                      <span>Class</span>
                      <strong>VIII-A</strong>
                    </div>
                    <div className={styles.paperRow}>
                      <span>Guardian</span>
                      <strong>Rajesh Sharma</strong>
                    </div>
                  </div>

                  <table className={styles.paperTable}>
                    <thead>
                      <tr>
                        <th>Particulars</th>
                        <th className={styles.num}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Annual fee (2026-27)</td>
                        <td className={styles.num}>₹48,000.00</td>
                      </tr>
                      <tr>
                        <td>Transport charges</td>
                        <td className={styles.num}>₹6,500.00</td>
                      </tr>
                      <tr>
                        <td>Previously paid</td>
                        <td className={styles.num}>−₹20,000.00</td>
                      </tr>
                      <tr className={styles.paperPaid}>
                        <td>Paid now (UPI)</td>
                        <td className={styles.num}>₹18,500.00</td>
                      </tr>
                      <tr className={styles.paperDue}>
                        <td>Balance due</td>
                        <td className={styles.num}>₹16,000.00</td>
                      </tr>
                    </tbody>
                  </table>

                  <div className={styles.paperFoot}>
                    <span className={styles.paperStamp}>
                      Generated 14 Aug 2026, 09:12 AM
                    </span>
                    <div className={styles.paperSign}>
                      <div className={styles.paperSignLine} />
                      <p>Authorised Signatory</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ══ How it works ══════════════════════════ */}
        <section id="how-it-works" className={styles.section}>
          <div className={styles.shell}>
            <div className={styles.sectionHead}>
              <div className={styles.eyebrow}>How it works</div>
              <h2 className={styles.sectionTitle}>
                Three steps from register to receipt
              </h2>
              <p className={styles.sectionLede}>
                No migration project and no training week. Set the school up once, and
                the counter can start collecting the same morning.
              </p>
            </div>

            <div className={styles.steps}>
              {STEPS.map((step) => (
                <div key={step.num} className={styles.step}>
                  <div className={styles.stepNum}>{step.num}</div>
                  <h3 className={styles.stepTitle}>{step.title}</h3>
                  <p className={styles.stepText}>{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ══ Security ══════════════════════════════ */}
        <section id="security" className={styles.section}>
          <div className={styles.shell}>
            <div className={styles.sectionHead}>
              <div className={styles.eyebrow}>Security</div>
              <h2 className={styles.sectionTitle}>
                Student records that never leave the school
              </h2>
              <p className={styles.sectionLede}>
                Fee data is sensitive and it belongs to your school. This runs on your
                hardware, on your terms.
              </p>
            </div>

            <div className={styles.securityGrid}>
              {SECURITY.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className={styles.securityCard}>
                    <div className={styles.securityIcon}>
                      <Icon size={18} />
                    </div>
                    <h3 className={styles.featureTitle}>{item.title}</h3>
                    <p className={styles.featureText}>{item.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ══ CTA ═══════════════════════════════════ */}
        <section className={styles.ctaSection}>
          <div className={styles.shell}>
            <div className={styles.ctaBand}>
              <div className={styles.ctaGlow} aria-hidden="true" />
              <div className={styles.ctaInner}>
                <h2 className={styles.ctaTitle}>Close the books faster this term</h2>
                <p className={styles.ctaLede}>
                  Open the dashboard to see where collection stands today, or create an
                  account for your office staff.
                </p>
                <div className={styles.ctaActions}>
                  <Link href="/dashboard" className={styles.btnPrimary}>
                    Open dashboard
                    <ArrowRight size={17} />
                  </Link>
                  <Link href="/signup" className={styles.btnGhost}>
                    Create an account
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
