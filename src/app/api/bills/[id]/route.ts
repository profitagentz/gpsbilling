import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getBillDetails } from '@/lib/bill';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await ctx.params;
    const bill = await getBillDetails(id);

    if (!bill) return NextResponse.json({ error: 'Bill not found' }, { status: 404 });

    return NextResponse.json(bill);
  } catch (error) {
    console.error('Error fetching bill details:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
