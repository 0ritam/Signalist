import { auth } from '@/lib/better-auth/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getPortfolio, getTransactionHistory, getPortfolioHistory, savePortfolioSnapshot } from '@/lib/actions/portfolio.actions';
import PortfolioView from '@/components/PortfolioView';

export default async function PortfolioPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect('/sign-in');

  const userId = session.user.id;

  // Save today's snapshot (non-blocking, fire-and-forget)
  savePortfolioSnapshot(userId).catch(() => {});

  const [portfolio, txResult, history] = await Promise.all([
    getPortfolio(userId),
    getTransactionHistory(userId, { page: 1, limit: 20 }),
    getPortfolioHistory(userId, 90),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-foreground mb-6">Paper Trading Portfolio</h1>
      <PortfolioView
        portfolio={portfolio}
        transactions={txResult.transactions}
        transactionTotal={txResult.total}
        transactionTotalPages={txResult.totalPages}
        userId={userId}
        history={history}
      />
    </div>
  );
}
