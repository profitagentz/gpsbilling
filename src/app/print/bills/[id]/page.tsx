import { notFound } from "next/navigation";
import ReceiptSheet from "@/components/receipt/ReceiptSheet";
import { getBillDetails } from "@/lib/bill";

export const metadata = { title: "Fee Receipt" };

/**
 * The print target for a receipt. Rendered entirely on the server so the
 * document is complete the moment it loads — the bills list prints it through
 * a hidden iframe and needs `load` to mean "ready", not "about to fetch".
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function PrintReceiptPage({ params }: any) {
  const { id } = await params;
  const bill = await getBillDetails(id);
  if (!bill) notFound();

  return <ReceiptSheet bill={bill} generatedAt={bill.generatedAt} />;
}
