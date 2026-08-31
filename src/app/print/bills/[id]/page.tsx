import { notFound } from "next/navigation";
import ReceiptSheet from "@/components/receipt/ReceiptSheet";
import ReceiptPageSize from "@/components/receipt/ReceiptPageSize";
import { getBillDetails } from "@/lib/bill";
import { parsePaperSize } from "@/lib/receipt-paper";

export const metadata = { title: "Fee Receipt" };

/**
 * The print target for a receipt. Rendered entirely on the server so the
 * document is complete the moment it loads — the bills list prints it through
 * a hidden iframe and needs `load` to mean "ready", not "about to fetch".
 *
 * `?paper=` decides the page box. It cannot live in the stylesheet, because
 * `@page` takes no class selector and a thermal roll needs a genuinely
 * different page: 80mm or 58mm wide, no margin, and a length cut to this
 * particular receipt — which is what ReceiptPageSize works out.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function PrintReceiptPage({ params, searchParams }: any) {
  const { id } = await params;
  const paper = parsePaperSize((await searchParams)?.paper);

  const bill = await getBillDetails(id);
  if (!bill) notFound();

  return (
    <>
      <ReceiptPageSize paper={paper} />
      <ReceiptSheet bill={bill} generatedAt={bill.generatedAt} paper={paper} />
    </>
  );
}
